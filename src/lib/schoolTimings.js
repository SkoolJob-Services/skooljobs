// "School Timings / Working Hours" on the school profile: a time range, optionally with
// days, e.g. "8:00 AM – 2:30 PM, Mon–Sat" or "08:00-14:30 Mon to Fri, Sat 8 AM to 12 PM".
// Anything else (an email, a website, a sentence) is refused.

export const SCHOOL_TIMINGS_MAX_LENGTH = 120;
export const SCHOOL_TIMINGS_EXAMPLE = "8:00 AM – 2:30 PM, Mon–Sat";

/** Characters a timing can contain; others are dropped while typing. */
const DISALLOWED_CHARS = /[^0-9A-Za-z :.,\-–—/&()]/g;
const HAS_DISALLOWED_CHAR = /[^0-9A-Za-z :.,\-–—/&()]/;

const DAY_WORDS = [
  "mon", "monday", "tue", "tues", "tuesday", "wed", "wednesday", "thu", "thur", "thurs", "thursday",
  "fri", "friday", "sat", "saturday", "sun", "sunday",
];
const OTHER_WORDS = [
  "am", "pm", "a", "p", "m", "to", "and", "till", "until", "from", "daily", "everyday", "weekdays",
  "weekday", "weekends", "weekend", "closed", "hrs", "hr", "hours", "except", "on", "summer",
  "winter", "half", "day", "days", "noon", "midnight", "only", "all",
];
const ALLOWED_WORDS = new Set([...DAY_WORDS, ...OTHER_WORDS]);

const TIME = String.raw`(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?`;
const RANGE = new RegExp(`${TIME}\\s*(?:-|–|—|to|till|until)\\s*${TIME}`, "gi");

/** Keeps only characters a timing can have (no "@", no other symbols), at most 120. */
export function sanitizeSchoolTimings(value) {
  return String(value ?? "").replace(DISALLOWED_CHARS, "").slice(0, SCHOOL_TIMINGS_MAX_LENGTH);
}

const validTime = (hour, minute, meridiem) => {
  const h = Number(hour);
  const m = minute === undefined ? 0 : Number(minute);
  if (m > 59) return false;
  return meridiem ? h >= 1 && h <= 12 : h >= 0 && h <= 23;
};

/** "" when valid (or empty), otherwise the message to show. */
export function validateSchoolTimings(value) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  const hint = `Enter only the school timings, e.g. ${SCHOOL_TIMINGS_EXAMPLE}.`;
  if (text.length > SCHOOL_TIMINGS_MAX_LENGTH) return `Use ${SCHOOL_TIMINGS_MAX_LENGTH} characters or fewer.`;
  if (/@|https?:|www\./i.test(text) || HAS_DISALLOWED_CHAR.test(text)) return hint;
  const words = text.toLowerCase().match(/[a-z]+/g) || [];
  if (words.some((word) => !ALLOWED_WORDS.has(word))) return hint;

  const ranges = [...text.matchAll(RANGE)];
  if (ranges.length === 0) return `Add the opening and closing time, e.g. ${SCHOOL_TIMINGS_EXAMPLE}.`;
  for (const r of ranges) {
    if (!validTime(r[1], r[2], r[3]) || !validTime(r[4], r[5], r[6])) {
      return "Check the times: hours 1–12 with AM/PM (or 0–23), minutes 00–59.";
    }
  }
  return "";
}
