import { useCallback, useEffect, useMemo, useState } from "react";
import { createLists } from "./lists";
import { loadLists, readCachedLists } from "./listsApi";

const NO_LISTS = createLists(null);

/**
 * Lists of values of a module ("teacher" | "school" | "job" | "application"):
 * { options(name, parent?), labelOf, codeOf, find, status: "loading" | "ready" | "error", retry }.
 * The copy kept on the device is used at once and replaced when the service answers; the status
 * is "error" only when there is no copy to fall back on.
 */
export function useLists(module, { enabled = true } = {}) {
  const [lists, setLists] = useState(() => readCachedLists(module));
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    loadLists(module)
      .then((fresh) => {
        if (cancelled) return;
        setLists(fresh);
        setFailed(false);
      })
      .catch((error) => {
        if (cancelled) return;
        console.warn(`The ${module} lists could not be loaded.`, error);
        setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [module, enabled, attempt]);

  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  return useMemo(
    () => ({
      ...(lists ?? NO_LISTS),
      status: lists ? "ready" : failed ? "error" : "loading",
      retry,
    }),
    [lists, failed, retry],
  );
}
