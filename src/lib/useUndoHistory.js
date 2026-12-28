import { useCallback, useState } from "react";

/**
 * Keeps the values that AI generation replaced, so the person can go back.
 * push(entry) before overwriting; undo() returns the latest entry and removes it.
 * Each entry is { before, generated? }: `generated` (what the AI wrote) lets the caller
 * warn when the text was edited after it was generated.
 */
export function useUndoHistory(limit = 5) {
  const [stack, setStack] = useState([]);
  const push = useCallback(
    (entry) => setStack((prev) => [...prev.slice(-(limit - 1)), entry]),
    [limit],
  );
  /** Records what the AI wrote into the latest entry (once generation finishes). */
  const setGenerated = useCallback(
    (generated) =>
      setStack((prev) =>
        prev.length ? [...prev.slice(0, -1), { ...prev[prev.length - 1], generated }] : prev,
      ),
    [],
  );
  const peek = stack.length ? stack[stack.length - 1] : null;
  const undo = useCallback(() => {
    const last = stack[stack.length - 1] || null;
    setStack((prev) => prev.slice(0, -1));
    return last;
  }, [stack]);
  const clear = useCallback(() => setStack([]), []);
  return { push, setGenerated, undo, clear, peek, canUndo: stack.length > 0, count: stack.length };
}

/** True when `current` differs from what the AI generated (the person edited it since). */
export const editedSinceGenerated = (current, generated) =>
  generated !== undefined && JSON.stringify(current) !== JSON.stringify(generated);
