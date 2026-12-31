import { useState } from "react";
import { Button, Dialog } from "@cloudstrytech/ui-components";
import { sendInvitation } from "../../services/applicationService";
import { invitationError } from "./useInvitations";
import styles from "./InviteDialog.module.css";

const MAX_MESSAGE = 500;

/** "Invite to Apply": the school chooses one of its active jobs and may add a few words. */
export function InviteDialog({ teacher, jobs, onSent, onClose }) {
  const [jobId, setJobId] = useState(jobs.length === 1 ? jobs[0].id : "");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const send = async () => {
    setBusy(true);
    setError("");
    try {
      await sendInvitation({ talent_id: teacher.talent_id, job_id: jobId, message: message.trim() || undefined });
      onSent();
    } catch (err) {
      console.error("Sending the invitation failed:", err);
      setError(invitationError(err, "Couldn't send the invitation. Please try again."));
      setBusy(false);
    }
  };

  return (
    <div className="over-topbar">
      <Dialog
        open
        size="md"
        onClose={onClose}
        headline={`Invite ${teacher.masked_name}`}
        actions={
          <>
            <Button type="button" variant="text" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="button" variant="filled" onClick={() => void send()} loading={busy} disabled={busy || !jobId}>
              Send Invitation
            </Button>
          </>
        }
      >
        <div className={styles.body}>
          {jobs.length === 0 ? (
            <p>You have no active job to invite a teacher to. Post a job first.</p>
          ) : (
            <>
              <fieldset className={styles.jobs} disabled={busy}>
                <legend className={styles.label}>Invite to this job</legend>
                {jobs.map((job) => (
                  <label key={job.id} className={`${styles.job} ${job.id === jobId ? styles.jobChosen : ""}`}>
                    <input
                      type="radio"
                      name="invite-job"
                      value={job.id}
                      checked={job.id === jobId}
                      onChange={() => setJobId(job.id)}
                    />
                    <span>
                      <strong>{job.title}</strong>
                      <span className={styles.jobMeta}>{[job.subject, job.location].filter(Boolean).join(" · ")}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <label className={styles.field}>
                <span className={styles.label}>Message (optional)</span>
                <textarea
                  value={message}
                  maxLength={MAX_MESSAGE}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Why would this job suit them?"
                />
              </label>
              <p className={styles.hint}>
                The teacher has 14 days to answer. You see their name and contact details once they accept.
              </p>
            </>
          )}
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
