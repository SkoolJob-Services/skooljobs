import { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Check, CreditCard, Minus } from "lucide-react";
import { Button, Dialog } from "@cloudstrytech/ui-components";
import { StatusChip } from "../../components/portal/ListRow";
import { PageHeader } from "../../components/portal/PageHeader";
import {
  billingError, daysLeft, ENDS_SOON_DAYS, formatAmount, formatPrice, isFreePlan, planFeatures, renewalOf, REQUEST_STATUS,
  upgradeOf, usageText,
} from "../../features/billing/billing";
import { showError, showSuccess, showWarning } from "../../features/notifications/messages";
import { formatDay } from "../../lib/formatDay";
import {
  addPaymentReference, cancelPlanRequest, getPaymentDetails, listPlans, requestPlan,
} from "../../services/billingService";
import shared from "./styles/SchoolPages.module.css";
import styles from "./styles/SchoolPlans.module.css";

/** A change is stored a moment after its 202. */
const STORED_AFTER_MS = 2000;

function Features({ limits }) {
  return (
    <ul className={styles.features}>
      {planFeatures(limits).map(({ text, included }) => (
        <li key={text} className={included ? "" : styles.notIncluded}>
          {included ? <Check size={16} aria-hidden="true" /> : <Minus size={16} aria-hidden="true" />}
          {text}
        </li>
      ))}
    </ul>
  );
}

/** "Active jobs  3 of 5" with a bar; without a limit only the number. */
function Usage({ line }) {
  const { label, used, limit, percent, full } = line;
  return (
    <div className={styles.usageBox}>
      <p className={shared.barHead}>
        <span>{label}</span>
        <strong>{usageText(line)}</strong>
      </p>
      {limit != null && used != null && (
        <div className={shared.barTrack}>
          <div className={`${shared.barFill} ${full ? styles.barFull : ""}`} style={{ width: `${percent}%` }} />
        </div>
      )}
    </div>
  );
}

const DETAIL_LABELS = [
  ["accountName", "Account name"],
  ["accountNumber", "Account number"],
  ["ifscCode", "IFSC code"],
  ["bankName", "Bank"],
  ["upiId", "UPI ID"],
];

/** The plan the school asked for: where to pay, and the transaction number after paying. */
function OpenRequest({ request, details, busy, onReference, onCancel }) {
  const [reference, setReference] = useState(request.paymentReference || "");
  const given = DETAIL_LABELS.filter(([key]) => details?.[key]);
  const send = () => {
    if (!reference.trim()) {
      showWarning("Enter the transaction number first.");
      return;
    }
    onReference(reference.trim());
  };
  return (
    <section className={shared.section}>
      <div className={styles.titleRow}>
        <h2 className={shared.sectionTitle}>Your request: {request.planName}</h2>
        <StatusChip status={REQUEST_STATUS.REQUESTED} />
      </div>
      <p className={shared.message}>
        Pay <strong>{formatAmount(request.price)}</strong>
        {given.length > 0
          ? " to the account below, then enter the transaction number. The plan starts once SkoolJobs has confirmed your payment."
          : ". SkoolJobs will contact you with the payment details."}
      </p>
      {given.length > 0 && (
        <dl className={styles.details}>
          {given.map(([key, label]) => (
            <div key={key}>
              <dt>{label}</dt>
              <dd>{details[key]}</dd>
            </div>
          ))}
        </dl>
      )}
      {details?.note && <p className={shared.message}>{details.note}</p>}
      <div className={styles.referenceRow}>
        <label className={styles.field}>
          <span>Transaction number (UTR)</span>
          <input value={reference} maxLength={50} onChange={(e) => setReference(e.target.value)} />
        </label>
        <Button type="button" variant="filled" disabled={busy} onClick={send}>
          {request.paymentReference ? "Update" : "I have paid"}
        </Button>
        <Button type="button" variant="text" disabled={busy} onClick={onCancel}>
          Cancel Request
        </Button>
      </div>
    </section>
  );
}

function Payments({ requests }) {
  if (requests.length === 0) {
    return (
      <div className={shared.emptyState}>
        <CreditCard size={40} className={shared.emptyIcon} aria-hidden="true" />
        <p>No payments yet.</p>
      </div>
    );
  }
  return (
    <div className={shared.list}>
      {requests.map((r) => (
        <div key={r.requestId} className={styles.payment}>
          <div className={styles.paymentText}>
            <p className={styles.paymentTitle}>
              {r.planName} <StatusChip status={REQUEST_STATUS[r.status] || r.status} />
            </p>
            <p className={styles.paymentMeta}>
              {[
                `Requested ${formatDay(r.requestedAt)}`,
                r.paidOn && `Paid on ${formatDay(r.paidOn)}`,
                r.status === "PAID" && `${formatDay(r.periodStart)} – ${formatDay(r.periodEnd)}`,
                r.receiptNumber && `Receipt ${r.receiptNumber}`,
                r.paymentReference && `UTR ${r.paymentReference}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {r.reason && <p className={styles.paymentMeta}>Reason: {r.reason}</p>}
          </div>
          <strong className={styles.amount}>{formatAmount(r.amountReceived ?? r.price)}</strong>
        </div>
      ))}
    </div>
  );
}

/**
 * The school's plan and what is used of it, the plans it can ask for, and its payments (school-profile
 * service, /billing). Payment is by bank transfer or UPI; the ADMIN confirms it.
 */
const SchoolPlans = () => {
  const { billing, planUsage, currentUser } = useOutletContext();
  const isAdmin = !currentUser.isMember;
  const [state, setState] = useState({ status: "loading" });
  const [reloads, setReloads] = useState(0);
  const [choosing, setChoosing] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listPlans(), isAdmin ? getPaymentDetails() : { data: {} }])
      .then(([plans, details]) => {
        if (!cancelled) setState({ status: "ready", plans: plans.data || [], details: details.data });
      })
      .catch((error) => {
        console.error("Failed to load the plans:", error);
        if (!cancelled) setState((prev) => (prev.status === "ready" ? prev : { status: "error" }));
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, reloads]);
  const refreshBilling = billing.refresh;
  const reload = useCallback(() => {
    refreshBilling();
    setReloads((n) => n + 1);
  }, [refreshBilling]);

  const change = async (save, done) => {
    setBusy(true);
    try {
      await save();
      showSuccess(done);
      setTimeout(() => {
        reload();
        setBusy(false);
      }, STORED_AFTER_MS);
    } catch (error) {
      console.error("The billing change failed:", error);
      showError(billingError(error, "Couldn't save this. Please try again."));
      reload();
      setBusy(false);
    }
  };

  const header = <PageHeader title="Plans & Billing" description="Your plan, what you have used, and your payments." />;
  if (state.status !== "ready" || billing.status !== "ready") {
    return (
      <div className={shared.page}>
        {header}
        <section className={shared.section}>
          {state.status !== "error" && billing.status !== "error" ? (
            <p className={shared.message}>Loading your plan…</p>
          ) : (
            <p className={shared.message} role="alert">
              Couldn&apos;t load your plan.{" "}
              <Button type="button" variant="text" onClick={reload}>
                Try again
              </Button>
            </p>
          )}
        </section>
      </div>
    );
  }

  const { plans, details } = state;
  const { entitlements, requests } = billing;
  const { source, planId, planName, validUntil } = entitlements;
  const open = requests.find((r) => r.status === "REQUESTED");
  const continues = renewalOf(entitlements, requests);
  const upgrade = upgradeOf(entitlements, plans);
  const left = daysLeft(validUntil);
  const endsSoon = left != null && left <= ENDS_SOON_DAYS && !continues;

  const confirmChoice = () => {
    const plan = choosing;
    setChoosing(null);
    void change(() => requestPlan(plan.planId), `You asked for the ${plan.name} plan.`);
  };

  return (
    <div className={shared.page}>
      {header}

      <section className={shared.section}>
        <div className={styles.sectionHead}>
          <h2 className={shared.sectionTitle}>Current Plan</h2>
          <StatusChip status={source === "NONE" ? "No plan" : planName} />
        </div>
        <p className={shared.message}>
          {source === "NONE" && "Nothing is limited at the moment."}
          {source === "FREE" && "Your plan and what you have used of it."}
          {source === "PLAN" &&
            (continues
              ? `Until ${formatDay(validUntil)}, then renewed until ${formatDay(continues.periodEnd)}.`
              : `Valid until ${formatDay(validUntil)}.`)}
        </p>
        {endsSoon && (
          <p className={styles.endsSoon} role="status">
            Your plan ends {left <= 1 ? "within a day" : `in ${left} days`}. Renew it below to keep its limits; the new
            period starts when this one ends.
          </p>
        )}
        <div className={styles.usage}>
          {planUsage.map((line) => (
            <Usage key={line.label} line={line} />
          ))}
        </div>
        {isAdmin && upgrade && !open && (
          <div className={styles.upgrade}>
            <div className={styles.upgradeText}>
              <h3 className={styles.upgradeTitle}>You are on the {planName} plan.</h3>
              <p>
                {upgrade.name} gives you:{" "}
                {planFeatures(upgrade.limits)
                  .filter((feature) => feature.included)
                  .map((feature) => feature.text)
                  .join(", ")}
                .
              </p>
            </div>
            <Button type="button" variant="filled" disabled={busy} onClick={() => setChoosing(upgrade)}>
              Upgrade to {upgrade.name}
            </Button>
          </div>
        )}
      </section>

      {open && (
        <OpenRequest
          key={open.requestId}
          request={open}
          details={details}
          busy={busy}
          onReference={(reference) =>
            void change(
              () => addPaymentReference(open.requestId, reference),
              "Thank you. SkoolJobs will check your payment.",
            )
          }
          onCancel={() => {
            if (window.confirm(`Cancel your request for the ${open.planName} plan?`)) {
              void change(() => cancelPlanRequest(open.requestId), "Your request is cancelled.");
            }
          }}
        />
      )}

      <section className={shared.section}>
        <div>
          <h2 className={shared.sectionTitle}>Choose a Plan</h2>
          <p className={shared.message}>You pay by bank transfer or UPI. The plan starts once SkoolJobs has confirmed your payment.</p>
        </div>
        {plans.length === 0 ? (
          <p className={shared.message}>There are no plans to choose from yet.</p>
        ) : (
          <div className={styles.plans}>
            {plans.map((plan) => {
              const current = plan.planId === planId;
              return (
                <article key={plan.planId} className={`${styles.plan} ${current ? styles.planCurrent : ""}`}>
                  {current && <span className={styles.currentBadge}>Current</span>}
                  <h3 className={styles.planName}>{plan.name}</h3>
                  <p className={styles.price}>
                    {formatAmount(plan.price)}
                    <span>/{plan.billingPeriod === "YEARLY" ? "year" : "month"}</span>
                  </p>
                  {plan.description && <p className={styles.planText}>{plan.description}</p>}
                  <Features limits={plan.limits} />
                  {isAdmin && !isFreePlan(plan) && (
                    <Button
                      type="button"
                      variant={current ? "outlined" : "filled"}
                      disabled={busy || Boolean(open)}
                      onClick={() => setChoosing(plan)}
                    >
                      {current ? "Renew" : "Choose Plan"}
                    </Button>
                  )}
                </article>
              );
            })}
          </div>
        )}
        {!isAdmin && plans.length > 0 && <p className={shared.message}>Only your School Admin can change the plan.</p>}
      </section>

      {isAdmin && (
        <section className={shared.section}>
          <h2 className={shared.sectionTitle}>Payments</h2>
          <Payments requests={requests.filter((r) => r !== open)} />
        </section>
      )}

      {choosing && (
        <div className="over-topbar">
          <Dialog
            open
            size="sm"
            onClose={() => setChoosing(null)}
            headline={`${choosing.planId === planId ? "Renew" : "Choose"} the ${choosing.name} plan?`}
            actions={
              <>
                <Button type="button" variant="text" onClick={() => setChoosing(null)}>
                  Cancel
                </Button>
                <Button type="button" variant="filled" onClick={confirmChoice}>
                  Send Request
                </Button>
              </>
            }
          >
            <p>
              {formatPrice(choosing)}. You pay by bank transfer or UPI; the plan starts once SkoolJobs has confirmed your
              payment.
            </p>
          </Dialog>
        </div>
      )}
    </div>
  );
};

export default SchoolPlans;
