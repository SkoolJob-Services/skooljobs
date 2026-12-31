import { useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { Mail } from "lucide-react";
import { Button } from "@cloudstrytech/ui-components";
import { ListRow } from "../../components/portal/ListRow";
import { PageHeader } from "../../components/portal/PageHeader";
import { PageTabs } from "../../components/portal/PageTabs";
import { INVITATION_STATUS, invitationError, isPending } from "../../features/invitations/useInvitations";
import { showError, showSuccess } from "../../features/notifications/messages";
import { formatDay } from "../../lib/formatDay";
import { resendInvitation, withdrawInvitation } from "../../services/applicationService";
import { MaskedAvatar } from "./SchoolTalentPool";
import styles from "./styles/SchoolPages.module.css";

const TABS = ["PENDING", "ACCEPTED", "DECLINED"];

const dates = (invitation) => {
  const sent = `Sent ${formatDay(invitation.sent_at)}`;
  const answered = formatDay(invitation.responded_at);
  switch (invitation.status) {
    case "PENDING":
      return `${sent} · Expires ${formatDay(invitation.expires_at)}`;
    case "EXPIRED":
      return `${sent} · Expired ${formatDay(invitation.expires_at)}`;
    case "ACCEPTED":
    case "DECLINED":
      return answered ? `${sent} · ${invitation.label} ${answered}` : sent;
    default:
      return sent;
  }
};

/** The teachers this school invited to apply to its jobs (POST /invitations/search). */
const SchoolInvitations = () => {
  const navigate = useNavigate();
  const { invitations: center } = useOutletContext();
  const { invitations, status } = center;
  const [tab, setTab] = useState("all");
  const [changingId, setChangingId] = useState(null);
  const shown = tab === "all" ? invitations : invitations.filter((i) => i.status === tab);

  const change = async (invitation, save, after, done) => {
    setChangingId(invitation.invitation_id);
    try {
      await save(invitation.invitation_id);
      center.patch(invitation.invitation_id, after);
      center.refresh(2000);
      showSuccess(done);
    } catch (error) {
      console.error("Changing the invitation failed:", error);
      showError(invitationError(error, "Couldn't change the invitation. Please try again."));
      center.refresh();
    } finally {
      setChangingId(null);
    }
  };
  const resend = (invitation) =>
    change(invitation, resendInvitation, { sent_at: new Date().toISOString() }, "The invitation was sent again.");
  const withdraw = (invitation) => {
    if (!window.confirm(`Withdraw the invitation to ${invitation.candidate?.masked_name || "this teacher"}?`)) return;
    void change(invitation, withdrawInvitation, { status: "WITHDRAWN" }, "The invitation was withdrawn.");
  };

  const row = (invitation) => {
    const busy = changingId === invitation.invitation_id;
    return (
      <ListRow
        key={invitation.invitation_id}
        avatar={<MaskedAvatar name={invitation.candidate?.masked_name} />}
        title={invitation.candidate?.masked_name || "Teacher"}
        status={invitation.label}
        lines={[
          invitation.job_title,
          dates(invitation),
          invitation.decline_reason && `Reason: ${invitation.decline_reason}`,
        ]}
      >
        {invitation.status === "ACCEPTED" && invitation.application_id && (
          <Button
            type="button"
            variant="outlined"
            onClick={() => navigate(`/school/all-applicants?applicant=${encodeURIComponent(invitation.application_id)}`)}
          >
            View in Pipeline
          </Button>
        )}
        {isPending(invitation) && (
          <>
            <Button type="button" variant="outlined" disabled={busy} onClick={() => void resend(invitation)}>
              Resend
            </Button>
            <Button type="button" variant="text" disabled={busy} onClick={() => withdraw(invitation)}>
              Withdraw
            </Button>
          </>
        )}
      </ListRow>
    );
  };

  const content = () => {
    if (shown.length > 0) return <div className={styles.list}>{shown.map(row)}</div>;
    if (status === "loading") return <p className={styles.message}>Loading invitations…</p>;
    if (status === "error") return null;
    if (invitations.length > 0) return <p className={styles.message}>No {INVITATION_STATUS[tab].toLowerCase()} invitations.</p>;
    return (
      <div className={styles.emptyState}>
        <Mail size={40} className={styles.emptyIcon} aria-hidden="true" />
        <p>No invitations yet. Find a teacher in the Talent Pool and invite them to apply to one of your jobs.</p>
        <Button type="button" variant="outlined" onClick={() => navigate("/school/talent-pool")}>
          Open Talent Pool
        </Button>
      </div>
    );
  };

  return (
    <div className={styles.page}>
      <PageHeader title="Invitations" description="Teachers you invited to apply to your jobs." />
      <section className={styles.section}>
        <PageTabs
          tabs={[
            { id: "all", label: "All", count: invitations.length },
            ...TABS.map((id) => ({
              id,
              label: INVITATION_STATUS[id],
              count: invitations.filter((i) => i.status === id).length,
            })),
          ]}
          active={tab}
          onChange={setTab}
          label="Invitation status"
        />
        {status === "error" && (
          <p className={styles.message} role="alert">
            Couldn&apos;t load the invitations.{" "}
            <Button type="button" variant="text" onClick={() => center.refresh()}>
              Try again
            </Button>
          </p>
        )}
        {content()}
      </section>
    </div>
  );
};

export default SchoolInvitations;
