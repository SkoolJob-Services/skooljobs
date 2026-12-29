// Dropdowns take { label, value } options. Lists of values have { code, label }, and lists built
// from records (school names, job titles) are plain strings: normalize both here.
export const toOptions = (list) =>
  (list || []).map((item) => {
    if (typeof item !== "object" || item === null) return { label: item, value: item };
    return item.value === undefined && item.code !== undefined ? { ...item, value: item.code } : item;
  });

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Predictive search, from the first character: true when any word of the label starts with the
 * typed text ("s" finds Science and Social Science, "so sc" does not; "social s" does).
 */
export function matchesQuery(label, query) {
  const text = String(query ?? "").trim();
  if (!text) return true;
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegExp(text)}`, "iu").test(String(label ?? ""));
}

/** Labels that start with the typed text first, then matches on a later word; list order otherwise. */
export function rankOptions(options, query) {
  const text = String(query ?? "").trim().toLowerCase();
  if (!text) return options;
  const starts = (o) => String(o.label).toLowerCase().startsWith(text);
  return [...options.filter(starts), ...options.filter((o) => !starts(o))];
}

/** One entry per value, plus the saved value when it is no longer in the list, so it still shows. */
export function withSavedValue(options, value) {
  const unique = [...new Map((options || []).map((o) => [o.value, o])).values()];
  const missing = value !== undefined && value !== null && value !== "" && !unique.some((o) => o.value === value);
  return missing ? [{ label: String(value), value }, ...unique] : unique;
}
