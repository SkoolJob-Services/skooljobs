import { useState } from "react";
import { changeJobStatus } from "../../services/jobService";
import { showError, showSuccess, showWarning } from "../notifications/messages";

// Status changes go to the job service (POST /jobs/status). Its rules: ACTIVE needs the
// job approved by SkoolJobs; only a Draft (or a rejected job, which is a Draft) can be sent
// for approval; only an Active job can be paused; any job can be closed.
const STATUS_API = { Active: "ACTIVE", Paused: "PAUSED", Closed: "CLOSED", "Pending Approval": "PENDING_APPROVAL" };

const errorMessage = (error, target) => {
  const message = error?.response?.data?.message || "";
  if (/not approved/i.test(message)) {
    return "This job isn't approved by SkoolJobs yet, so it can't go live. It becomes active once it's approved.";
  }
  if (error?.response?.status === 409 && message) return `Can't change the status: ${message}`;
  if (error?.response?.status === 403) return "You don't have permission to change this job's status.";
  if (!error?.response) return "Couldn't reach the job service. Check your connection and try again.";
  return message ? `Couldn't change the status to ${target}: ${message}` : `Couldn't change the status to ${target}. Please try again.`;
};

/** { saving, setJobStatus(job, status) }: shown at once, put back when the service refuses. */
export function useJobStatus(setJobs) {
  const [saving, setSaving] = useState(false);

  const setJobStatus = async (job, status) => {
    const apiStatus = STATUS_API[status];
    if (!apiStatus || saving) return;
    // Drafts saved before drafts went to the job service exist only in this browser (a
    // numeric id, not the service's UUID): the service can't find them (JOB_002).
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(job.id))) {
      showWarning(
        "This draft was only saved on this device, not on SkoolJobs, so it can't be sent for approval. " +
          "Please create it again from Post a Job: drafts are now saved on SkoolJobs.",
      );
      return;
    }
    if (status === "Closed" && !window.confirm("Close this job? Teachers won't be able to apply any more.")) return;
    const previous = job.status;
    setSaving(true);
    setJobs((p) => p.map((j) => (j.id === job.id ? { ...j, status } : j)));
    try {
      await changeJobStatus(job.id, apiStatus);
      if (status === "Pending Approval") showSuccess("Sent to SkoolJobs for approval. The job goes live once it's approved.");
    } catch (error) {
      console.error("Failed to change job status:", error);
      setJobs((p) => p.map((j) => (j.id === job.id ? { ...j, status: previous } : j)));
      showError(errorMessage(error, status));
    } finally {
      setSaving(false);
    }
  };

  return { saving, setJobStatus };
}
