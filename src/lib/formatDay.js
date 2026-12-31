/** "2027-01-02" or an ISO time → "2 Jan 2027"; "" when there is no date, the text itself when it isn't one. */
export function formatDay(value) {
  if (!value) return "";
  const day = String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const date = day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])) : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
