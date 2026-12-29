import { toOptions } from "../../lib/selectOptions";

const EMPTY = [];

/**
 * Read access to one module's lists of values (GET …/config: { lists: { name: [{ code, label,
 * parent?, attributes? }] } }). Options are { value: code, label, … }; the code is what is saved.
 */
export function createLists(raw) {
  const lists = raw?.lists ?? {};
  const cache = new Map();

  /** Options of a list; with `parent`, only the ones under it. Same array on every call. */
  const options = (name, parent) => {
    const key = parent === undefined ? name : `${name}\u0000${parent}`;
    if (!cache.has(key)) {
      const items = Array.isArray(lists[name]) ? lists[name] : EMPTY;
      cache.set(key, toOptions(parent === undefined ? items : items.filter((item) => item.parent === parent)));
    }
    return cache.get(key);
  };

  const find = (name, value) => options(name).find((o) => o.value === value);

  return {
    options,
    find,
    /** Text to show for a saved code; the saved text itself when it is not in the list. */
    labelOf: (name, code) => find(name, code)?.label ?? code ?? "",
    /** Code to save for a value that may still be a label (older drafts); else the value itself. */
    codeOf: (name, value) =>
      (find(name, value) ?? options(name).find((o) => o.label === value))?.value ?? value,
  };
}

export const isListsPayload = (raw) =>
  Boolean(raw && typeof raw === "object" && raw.lists && Object.keys(raw.lists).length);
