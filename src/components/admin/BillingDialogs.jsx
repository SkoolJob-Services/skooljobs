import { useState } from "react";
import { Button, Dialog } from "@cloudstrytech/ui-components";
import { formatAmount, isFreePlan } from "../../features/billing/billing";
import styles from "../../pages/admin/styles/AdminBilling.module.css";

/** A dialog whose save can be refused: the reason shows inside it and it stays open. */
function SaveDialog({ headline, saveLabel, disabled, messageOf, onSave, onClose, children }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await onSave();
    } catch (err) {
      console.error(`${headline} failed:`, err);
      setError(messageOf(err));
      setSaving(false);
    }
  };
  return (
    <div className="over-topbar">
      <Dialog
        open
        size="md"
        onClose={onClose}
        headline={headline}
        actions={
          <>
            <Button type="button" variant="text" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="button" variant="filled" onClick={() => void save()} loading={saving} disabled={saving || disabled}>
              {saveLabel}
            </Button>
          </>
        }
      >
        <div className={styles.dialogBody}>
          {children}
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
        </div>
      </Dialog>
    </div>
  );
}

const today = () => new Date().toLocaleDateString("en-CA"); // yyyy-mm-dd, local

const DECISIONS = {
  confirm: { headline: "Confirm the payment", saveLabel: "Confirm Payment" },
  reject: { headline: "Reject the request", saveLabel: "Reject", hint: "The school sees the reason." },
  revoke: {
    headline: "Undo this payment",
    saveLabel: "Undo Payment",
    hint: "The plan ends now and the school falls back to its other plan or the free one. The school sees the reason.",
  },
};

export function DecisionDialog({ action, request, messageOf, onSave, onClose }) {
  const { headline, saveLabel, hint } = DECISIONS[action];
  const [amount, setAmount] = useState(String(request.price));
  const [paidOn, setPaidOn] = useState(today);
  const [reference, setReference] = useState(request.paymentReference || "");
  const [reason, setReason] = useState("");
  const confirming = action === "confirm";
  const values = confirming
    ? { amountReceived: Number(amount), paidOn, paymentReference: reference.trim() || undefined }
    : { reason: reason.trim() };

  return (
    <SaveDialog
      headline={headline}
      saveLabel={saveLabel}
      disabled={confirming ? !(Number(amount) > 0) || !paidOn : !reason.trim()}
      messageOf={messageOf}
      onSave={() => onSave(values)}
      onClose={onClose}
    >
      <p>
        <strong>{request.schoolName || "School"}</strong>: {request.planName}, {formatAmount(request.price)}
      </p>
      {confirming ? (
        <>
          <label className={styles.field}>
            <span>Amount received (₹)</span>
            <input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </label>
          <label className={styles.field}>
            <span>Paid on</span>
            <input type="date" max={today()} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
          </label>
          <label className={styles.field}>
            <span>Transaction number (UTR)</span>
            <input value={reference} maxLength={50} onChange={(e) => setReference(e.target.value)} />
          </label>
        </>
      ) : (
        <>
          <p className={styles.meta}>{hint}</p>
          <label className={styles.field}>
            <span>Reason</span>
            <textarea value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
          </label>
        </>
      )}
    </SaveDialog>
  );
}

const LIMITS = [
  ["activeJobs", "Active jobs"],
  ["invitationsPerMonth", "Invitations a month"],
  ["teamMembers", "Team members"],
];
const text = (value) => (value == null ? "" : String(value));
const number = (value) => (value.trim() === "" ? null : Number(value));

/** `plan`: {} for a new one. */
export function PlanDialog({ plan, messageOf, onSave, onClose }) {
  const [form, setForm] = useState(() => ({
    name: plan.name || "",
    description: plan.description || "",
    price: text(plan.price),
    billingPeriod: plan.billingPeriod || "YEARLY",
    activeJobs: text(plan.limits?.activeJobs),
    invitationsPerMonth: text(plan.limits?.invitationsPerMonth),
    teamMembers: text(plan.limits?.teamMembers),
    talentPool: plan.limits?.talentPool !== false,
    active: plan.active ?? true,
    displayOrder: text(plan.displayOrder),
  }));
  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  const free = form.price.trim() !== "" && isFreePlan(form);

  const save = () =>
    onSave({
      ...(plan.planId ? { planId: plan.planId } : {}),
      name: form.name.trim(),
      description: form.description.trim() || null,
      price: number(form.price),
      billingPeriod: free ? null : form.billingPeriod,
      limits: {
        ...Object.fromEntries(LIMITS.map(([key]) => [key, number(form[key])])),
        talentPool: form.talentPool,
      },
      active: form.active,
      displayOrder: number(form.displayOrder),
    });

  return (
    <SaveDialog
      headline={plan.planId ? `Edit ${plan.name}` : "Add a plan"}
      saveLabel="Save Plan"
      disabled={!form.name.trim() || form.price.trim() === ""}
      messageOf={messageOf}
      onSave={save}
      onClose={onClose}
    >
      <label className={styles.field}>
        <span>Name</span>
        <input value={form.name} maxLength={60} onChange={(e) => set("name", e.target.value)} />
      </label>
      <label className={styles.field}>
        <span>Description (optional)</span>
        <textarea value={form.description} maxLength={300} onChange={(e) => set("description", e.target.value)} />
      </label>
      <div className={styles.twoColumns}>
        <label className={styles.field}>
          <span>Price (₹), 0 = free plan</span>
          <input type="number" min="0" step="0.01" value={form.price} onChange={(e) => set("price", e.target.value)} />
        </label>
        <label className={styles.field}>
          <span>Paid per</span>
          <select value={form.billingPeriod} disabled={free} onChange={(e) => set("billingPeriod", e.target.value)}>
            <option value="MONTHLY">Month</option>
            <option value="YEARLY">Year</option>
          </select>
        </label>
        {LIMITS.map(([key, label]) => (
          <label key={key} className={styles.field}>
            <span>{label}</span>
            <input
              type="number"
              min="0"
              step="1"
              value={form[key]}
              placeholder="No limit"
              onChange={(e) => set(key, e.target.value.replace(/\D/g, ""))}
            />
          </label>
        ))}
        <label className={styles.field}>
          <span>Position in the list</span>
          <input
            type="number"
            min="0"
            step="1"
            value={form.displayOrder}
            onChange={(e) => set("displayOrder", e.target.value.replace(/\D/g, ""))}
          />
        </label>
      </div>
      <label className={styles.check}>
        <input type="checkbox" checked={form.talentPool} onChange={(e) => set("talentPool", e.target.checked)} />
        Talent Pool and invitations
      </label>
      <label className={styles.check}>
        <input type="checkbox" checked={form.active} onChange={(e) => set("active", e.target.checked)} />
        Show this plan to schools
      </label>
    </SaveDialog>
  );
}
