import { useCallback, useEffect, useState } from "react";
import { listInvitations } from "../../services/applicationService";

/** InvitationStatus (application-contracts) → the text on the pages. */
export const INVITATION_STATUS = {
  PENDING: "Pending",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
  WITHDRAWN: "Withdrawn",
  EXPIRED: "Expired",
};

const LIST_LIMIT = 100;

/** What the applications service says when it refuses, else `fallback`. */
export const invitationError = (error, fallback) => {
  const status = error?.response?.status;
  return (status >= 400 && status < 500 && error.response.data?.message) || fallback;
};

/** A pushed notification about an invitation: the list is read again. */
export const isInvitationNews = (notification) => /_JOB_INVITATION$/.test(String(notification?.function || ""));

const toItem = (invitation) => ({ ...invitation, label: INVITATION_STATUS[invitation.status] || invitation.status });

/**
 * The invitations of the signed-in user (POST /invitations/search): the ones their school sent, or
 * the ones a teacher received; the last sent first. Changes answer 202 and are stored a moment
 * later: `patch` shows them at once, `refresh(delayMs)` reads the list again.
 */
export function useInvitations({ enabled = true, schoolId } = {}) {
  const [state, setState] = useState({ invitations: [], sentThisMonth: null, status: "loading" });
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    listInvitations({ ...(schoolId ? { school_id: schoolId } : {}), page: 1, limit: LIST_LIMIT })
      .then(({ data }) => {
        if (!cancelled) {
          setState({
            invitations: (data?.data || []).map(toItem),
            sentThisMonth: data?.sent_this_month ?? null,
            status: "ready",
          });
        };
      })
      .catch((error) => {
        console.error("Failed to load the invitations:", error);
        if (!cancelled) setState((prev) => ({ ...prev, status: "error" }));
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, schoolId, reloads]);

  const refresh = useCallback((delayMs = 0) => {
    if (delayMs > 0) setTimeout(() => setReloads((n) => n + 1), delayMs);
    else setReloads((n) => n + 1);
  }, []);

  const patch = useCallback((id, changes) => {
    setState((prev) => ({
      ...prev,
      invitations: prev.invitations.map((i) => (i.invitation_id === id ? toItem({ ...i, ...changes }) : i)),
    }));
  }, []);

  return { ...state, refresh, patch };
}

export const isPending = (invitation) => invitation.status === "PENDING";
