import { useCallback, useEffect, useState } from "react";
import { getMyBilling } from "../../services/billingService";

/**
 * The signed-in school's plan (GET /billing/me): { status, entitlements, teamMembersUsed, teamMemberLimit, requests }.
 * Read again when `refreshOn` changes (the ADMIN's decision arrives in the bell) and by `refresh()`.
 */
export function useSchoolBilling({ enabled = true, refreshOn } = {}) {
  const [state, setState] = useState({ status: "loading", entitlements: null, teamMembersUsed: 0, teamMemberLimit: null, requests: [] });
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    getMyBilling()
      .then(({ data }) => {
        if (cancelled) return;
        setState({
          status: "ready",
          entitlements: data.entitlements,
          teamMembersUsed: data.teamMembersUsed ?? 0,
          teamMemberLimit: data.teamMemberLimit ?? null,
          requests: data.requests || [],
        });
      })
      .catch((error) => {
        console.error("Failed to load the school's plan:", error);
        if (!cancelled) setState((prev) => (prev.status === "ready" ? prev : { ...prev, status: "error" }));
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, refreshOn, reloads]);

  const refresh = useCallback(() => setReloads((n) => n + 1), []);
  return { ...state, refresh };
}
