import { useCallback, useEffect, useState } from "react";
import { CreditCard } from "lucide-react";
import { Button } from "@cloudstrytech/ui-components";
import { DecisionDialog, PlanDialog } from "../../components/admin/BillingDialogs";
import {
  billingError, formatAmount, formatPrice, planFeatures, REQUEST_STATUS,
} from "../../features/billing/billing";
import { showError, showSuccess } from "../../features/notifications/messages";
import { formatDay } from "../../lib/formatDay";
import {
  confirmPlanPayment, getPaymentDetails, listPlans, rejectPlanRequest, revokePlanPayment, savePaymentDetails,
  savePlan, searchPlanRequests,
} from "../../services/billingService";
import ui from "../../styles/common.module.css";
import styles from "./styles/AdminBilling.module.css";

const TABS = [
  ["requests", "Payments"],
  ["plans", "Plans"],
  ["details", "Payment details"],
];
const CHIP = { REQUESTED: ui.chipPending, PAID: ui.chipSuccess, REJECTED: ui.chipRejected, REVOKED: ui.chipRejected };
const PAGE_SIZE = 20;
const STORED_AFTER_MS = 2000;

/** Loads with `load()`; { data, status, reload(delayMs) }. */
function useLoaded(load) {
  const [state, setState] = useState({ data: null, status: "loading" });
  const [reloads, setReloads] = useState(0);
  useEffect(() => {
    let cancelled = false;
    load()
      .then(({ data }) => !cancelled && setState({ data, status: "ready" }))
      .catch((error) => {
        console.error("Failed to load billing data:", error);
        if (!cancelled) setState((prev) => ({ ...prev, status: "error" }));
      });
    return () => {
      cancelled = true;
    };
  }, [load, reloads]);
  const reload = useCallback((delayMs = 0) => setTimeout(() => setReloads((n) => n + 1), delayMs), []);
  return { ...state, reload };
}

function LoadState({ status, reload }) {
  if (status === "loading") return <p className={ui.emptyText}>Loading…</p>;
  if (status !== "error") return null;
  return (
    <p className={`${ui.notice} ${ui.noticeError}`} role="alert">
      Couldn&apos;t load this.
      <Button type="button" variant="text" onClick={() => reload()}>
        Try again
      </Button>
    </p>
  );
}

const messageOf = (error) => billingError(error, "Couldn't save this. Please try again.");

/** Requests of all schools: confirm the payment that arrived, or reject it with a reason. */
function Requests() {
  const [waitingOnly, setWaitingOnly] = useState(true);
  const [page, setPage] = useState(1);
  const load = useCallback(
    () => searchPlanRequests({ ...(waitingOnly ? { status: "REQUESTED" } : {}), page, limit: PAGE_SIZE }),
    [waitingOnly, page],
  );
  const { data, status, reload } = useLoaded(load);
  // { action: "confirm" | "reject" | "revoke", request }
  const [deciding, setDeciding] = useState(null);
  const requests = data?.data || [];
  const pages = Math.ceil((data?.total || 0) / PAGE_SIZE);

  const show = (waiting) => {
    setWaitingOnly(waiting);
    setPage(1);
  };
  const decide = async (values) => {
    const { action, request } = deciding;
    if (action === "confirm") await confirmPlanPayment({ requestId: request.requestId, ...values });
    else if (action === "reject") await rejectPlanRequest(request.requestId, values.reason);
    else await revokePlanPayment(request.requestId, values.reason);
    setDeciding(null);
    showSuccess(
      { confirm: "Payment confirmed. The school is told.", reject: "Request rejected. The school is told.", revoke: "Payment undone. The school is told." }[action],
    );
    reload(STORED_AFTER_MS);
  };

  return (
    <div className={ui.cardBody}>
      <div className={styles.toolbar}>
        <Button type="button" variant={waitingOnly ? "filled" : "outlined"} onClick={() => show(true)}>
          Waiting
        </Button>
        <Button type="button" variant={waitingOnly ? "outlined" : "filled"} onClick={() => show(false)}>
          All
        </Button>
      </div>
      <LoadState status={status} reload={reload} />
      {status === "ready" && requests.length === 0 && (
        <div className={ui.emptyState}>
          <span className={ui.emptyIcon}>
            <CreditCard size={20} aria-hidden="true" />
          </span>
          <p className={ui.emptyTitle}>{waitingOnly ? "No payment is waiting" : "No requests yet"}</p>
          <p className={ui.emptyText}>When a school asks for a plan, its request appears here.</p>
        </div>
      )}
      {requests.length > 0 && (
        <ul className={styles.list}>
          {requests.map((r) => (
            <li key={r.requestId} className={styles.item}>
              <div className={styles.itemText}>
                <p className={styles.itemTitle}>
                  {r.schoolName || "School"}{" "}
                  <span className={`${ui.chip} ${CHIP[r.status] || ui.chipNeutral}`}>{REQUEST_STATUS[r.status]}</span>
                </p>
                <p>
                  {r.planName} · {formatPrice(r)}
                </p>
                <p className={styles.meta}>
                  {[
                    `Requested ${formatDay(r.requestedAt)}`,
                    r.paymentReference ? `UTR ${r.paymentReference}` : r.status === "REQUESTED" && "No transaction number yet",
                    r.amountReceived != null && `Received ${formatAmount(r.amountReceived)} on ${formatDay(r.paidOn)}`,
                    r.receiptNumber && `Receipt ${r.receiptNumber}`,
                    r.periodEnd && `${formatDay(r.periodStart)} – ${formatDay(r.periodEnd)}`,
                    r.reason && `Reason: ${r.reason}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <div className={styles.actions}>
                {r.status === "REQUESTED" && (
                  <>
                    <Button type="button" variant="filled" onClick={() => setDeciding({ action: "confirm", request: r })}>
                      Confirm Payment
                    </Button>
                    <Button type="button" variant="outlined" onClick={() => setDeciding({ action: "reject", request: r })}>
                      Reject
                    </Button>
                  </>
                )}
                {r.status === "PAID" && (
                  <Button type="button" variant="outlined" onClick={() => setDeciding({ action: "revoke", request: r })}>
                    Undo
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {pages > 1 && (
        <div className={styles.pager}>
          <Button type="button" variant="outlined" disabled={page <= 1} onClick={() => setPage((n) => n - 1)}>
            Previous
          </Button>
          <span>
            Page {page} of {pages}
          </span>
          <Button type="button" variant="outlined" disabled={page >= pages} onClick={() => setPage((n) => n + 1)}>
            Next
          </Button>
        </div>
      )}
      {deciding && <DecisionDialog {...deciding} messageOf={messageOf} onSave={decide} onClose={() => setDeciding(null)} />}
    </div>
  );
}

function Plans() {
  const { data, status, reload } = useLoaded(listPlans);
  const [editing, setEditing] = useState(null); // a plan, or {} for a new one
  const plans = data || [];

  const save = async (plan) => {
    await savePlan(plan);
    setEditing(null);
    showSuccess("Plan saved.");
    reload(STORED_AFTER_MS);
  };

  return (
    <div className={ui.cardBody}>
      <div className={styles.toolbar}>
        <p className={styles.toolbarText}>
          The plan that costs 0 is the free plan: every school without a paid plan has its limits. Until there is one,
          nothing is limited. A change doesn&apos;t touch plans schools have already asked or paid for.
        </p>
        <Button type="button" variant="filled" onClick={() => setEditing({})}>
          Add Plan
        </Button>
      </div>
      <LoadState status={status} reload={reload} />
      {status === "ready" && plans.length === 0 && (
        <div className={ui.emptyState}>
          <p className={ui.emptyTitle}>No plans yet</p>
          <p className={ui.emptyText}>Schools see their plans here once you add them.</p>
        </div>
      )}
      <ul className={styles.list}>
        {plans.map((plan) => (
          <li key={plan.planId} className={styles.item}>
            <div className={styles.itemText}>
              <p className={styles.itemTitle}>
                {plan.name}{" "}
                <span className={`${ui.chip} ${plan.active ? ui.chipSuccess : ui.chipNeutral}`}>
                  {plan.active ? "Shown" : "Hidden"}
                </span>
              </p>
              <p>{formatPrice(plan)}</p>
              <p className={styles.meta}>{planFeatures(plan.limits).map((line) => line.text).join(" · ")}</p>
            </div>
            <div className={styles.actions}>
              <Button type="button" variant="outlined" onClick={() => setEditing(plan)}>
                Edit
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {editing && <PlanDialog plan={editing} messageOf={messageOf} onSave={save} onClose={() => setEditing(null)} />}
    </div>
  );
}

const DETAIL_FIELDS = [
  ["accountName", "Account name"],
  ["accountNumber", "Account number"],
  ["ifscCode", "IFSC code"],
  ["bankName", "Bank"],
  ["upiId", "UPI ID"],
];

function DetailsForm({ stored }) {
  const [form, setForm] = useState(stored || {});
  const [saving, setSaving] = useState(false);
  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));
  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await savePaymentDetails(form);
      showSuccess("Payment details saved.");
    } catch (error) {
      console.error("Saving the payment details failed:", error);
      showError(messageOf(error));
    } finally {
      setSaving(false);
    }
  };
  return (
    <form onSubmit={(e) => void save(e)} className={styles.form}>
      <p className={styles.toolbarText}>A School Admin sees these after asking for a plan.</p>
      <div className={ui.formGrid}>
        {DETAIL_FIELDS.map(([key, label]) => (
          <label key={key} className={styles.field}>
            <span>{label}</span>
            <input value={form[key] || ""} maxLength={100} onChange={set(key)} />
          </label>
        ))}
      </div>
      <label className={styles.field}>
        <span>Note</span>
        <textarea value={form.note || ""} maxLength={500} onChange={set("note")} />
      </label>
      <div>
        <Button type="submit" variant="filled" loading={saving} disabled={saving}>
          Save
        </Button>
      </div>
    </form>
  );
}

function Details() {
  const { data, status, reload } = useLoaded(getPaymentDetails);
  return (
    <div className={ui.cardBody}>
      <LoadState status={status} reload={reload} />
      {status === "ready" && <DetailsForm stored={data} />}
    </div>
  );
}

/** Admin → Plans & Billing: the payments of the schools, the plans, and where schools pay. */
const AdminBilling = () => {
  const [tab, setTab] = useState("requests");
  return (
    <div className={ui.page}>
      <div className={ui.pageHeader}>
        <div>
          <h2 className={ui.pageTitle}>Plans &amp; Billing</h2>
          <p className={ui.pageSubtitle}>Confirm the schools&apos; payments and set what each plan costs and allows.</p>
        </div>
      </div>
      <section className={ui.card}>
        <div className={ui.tabs} role="group" aria-label="Plans and billing">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              className={`${ui.tab} ${tab === id ? ui.tabActive : ""}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>
        {tab === "requests" && <Requests />}
        {tab === "plans" && <Plans />}
        {tab === "details" && <Details />}
      </section>
    </div>
  );
};

export default AdminBilling;
