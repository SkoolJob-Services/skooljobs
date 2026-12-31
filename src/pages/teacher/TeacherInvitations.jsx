import { useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { Building2, Mail } from "lucide-react";
import { Button, Dialog } from "@cloudstrytech/ui-components";
import { ListRow } from "../../components/portal/ListRow";
import { PageHeader } from "../../components/portal/PageHeader";
import { PageTabs } from "../../components/portal/PageTabs";
import { invitationError, isPending } from "../../features/invitations/useInvitations";
import { showSuccess } from "../../features/notifications/messages";
import { formatDay } from "../../lib/formatDay";
import { declineInvitation } from "../../services/applicationService";
import styles from "./styles/TeacherInvitations.module.css";

const MAX_REASON = 200;

/** Asks before saying no; the reason is optional and goes to the school. */
function DeclineDialog({ invitation, onDeclined, onClose }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const decline = async () => {
    setBusy(true);
    setError("");
    try {
      await declineInvitation({ invitation_id: invitation.invitation_id, reason: reason.trim() || undefined });
      onDeclined();
    } catch (err) {
      console.error("Declining the invitation failed:", err);
      setError(invitationError(err, "Couldn't decline the invitation. Please try again."));
      setBusy(false);
    }
  };

  return (
    <div className="over-topbar">
      <Dialog
        open
        size="md"
        onClose={onClose}
        headline="Decline this invitation?"
        actions={
          <>
            <Button type="button" variant="text" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="button" variant="filled" onClick={() => void decline()} loading={busy} disabled={busy}>
              Decline
            </Button>
          </>
        }
      >
        <div className={styles.dialogBody}>
          <p>The school can&apos;t invite you to {invitation.job.role} again. You can still apply yourself.</p>
          <label className={styles.field}>
            <span>Reason for the school (optional)</span>
            <textarea value={reason} maxLength={MAX_REASON} onChange={(e) => setReason(e.target.value)} />
          </label>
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

/** Schools that invite the teacher to apply (POST /invitations/search, loaded by TeacherLayout). */
const TeacherInvitations = () => {
  const navigate = useNavigate();
  const { invitations: center, startAccepting, teacherProfile } = useOutletContext();
  const { invitations, status } = center;
  const [tab, setTab] = useState("all");
  const [declining, setDeclining] = useState(null);
  const pending = invitations.filter(isPending);
  const answered = invitations.filter((i) => !isPending(i));
  const shown = { all: invitations, pending, answered }[tab];

  const declined = () => {
    center.patch(declining.invitation_id, { status: "DECLINED" });
    center.refresh(2000);
    setDeclining(null);
    showSuccess("You declined the invitation.");
  };

  const row = (invitation) => {
    const { job } = invitation;
    return (
      <ListRow
        key={invitation.invitation_id}
        avatar={
          <span className={styles.icon}>
            <Building2 size={20} aria-hidden="true" />
          </span>
        }
        title={job.role}
        status={invitation.label}
        lines={[
          [job.school, job.location].filter(Boolean).join(" · ") || "School",
          [job.type, job.salary, isPending(invitation) && `Answer by ${formatDay(invitation.expires_at)}`]
            .filter(Boolean)
            .join(" · "),
        ]}
        footer={invitation.message && <p className={styles.message}>{invitation.message}</p>}
      >
        {isPending(invitation) && (
          <>
            <Button type="button" variant="filled" onClick={() => startAccepting(invitation)}>
              Accept
            </Button>
            <Button type="button" variant="outlined" onClick={() => setDeclining(invitation)}>
              Decline
            </Button>
          </>
        )}
        <Button type="button" variant="text" onClick={() => navigate(`/teacher/jobs/${encodeURIComponent(job.id)}`)}>
          View Job
        </Button>
      </ListRow>
    );
  };

  const empty = () => {
    if (status === "loading") return <p className={styles.empty}>Loading your invitations…</p>;
    if (status === "error") {
      return (
        <p className={styles.empty} role="alert">
          Couldn&apos;t load your invitations.{" "}
          <Button type="button" variant="text" onClick={() => center.refresh()}>
            Try again
          </Button>
        </p>
      );
    }
    if (invitations.length > 0) return <p className={styles.empty}>Nothing here.</p>;
    return (
      <div className={styles.empty}>
        <Mail size={36} aria-hidden="true" />
        <p>No invitations yet.</p>
        {!teacherProfile?.profileVisible && (
          <>
            <p>Schools can invite you once you turn on &ldquo;Schools can find me&rdquo; in your settings.</p>
            <Button type="button" variant="outlined" onClick={() => navigate("/teacher/settings")}>
              Open Settings
            </Button>
          </>
        )}
      </div>
    );
  };

  return (
    <div className={styles.page}>
      <PageHeader group="Track" title="Invitations" description="Schools that would like you to apply to their jobs." />
      <section className={styles.section}>
        <PageTabs
          tabs={[
            { id: "all", label: "All", count: invitations.length },
            { id: "pending", label: "Pending", count: pending.length },
            { id: "answered", label: "Answered or closed", count: answered.length },
          ]}
          active={tab}
          onChange={setTab}
          label="Invitations"
        />
        {shown.length > 0 ? shown.map(row) : empty()}
      </section>
      {declining && <DeclineDialog invitation={declining} onDeclined={declined} onClose={() => setDeclining(null)} />}
    </div>
  );
};

export default TeacherInvitations;
