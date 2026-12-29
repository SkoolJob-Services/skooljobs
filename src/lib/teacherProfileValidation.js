// Validation rules of the teacher "My Profile" page (TeacherProfile.jsx).
// Pure functions: each returns an error message (string) or "" when valid,
// or an { field: message } map for a whole form. Kept out of the page so
// they can be unit tested (teacherProfileValidation.test.js).

export const NAME_MAX_LENGTH = 30;
export const PERCENTAGE_MIN = 0;
export const PERCENTAGE_MAX = 100;
export const MIN_PASSING_YEAR = 1950;
export const MIN_TEACHER_AGE = 18;
export const ADDRESS_MIN_LENGTH = 15;

const isBlank = (value) => value === undefined || value === null || String(value).trim() === "";

/** Value of a select that has an "Other" text box. */
const effective = (value, otherValue, otherToken = "Other") =>
  value === otherToken ? String(otherValue || "").trim() : String(value || "").trim();

// ── Names ─────────────────────────────────────────────────────────────

const NAME_PATTERN = /^[\p{L}][\p{L}\s.'-]*$/u;

/** First / middle / last name: letters (any script), spaces, . ' - ; at most 30 characters. */
export function validateName(value, label, { required = false } = {}) {
  const text = String(value || "").trim();
  if (!text) return required ? `${label} is required.` : "";
  if (text.length > NAME_MAX_LENGTH) return `${label} can have at most ${NAME_MAX_LENGTH} characters.`;
  if (!NAME_PATTERN.test(text)) return `${label} can contain only letters, spaces, dots, apostrophes and hyphens.`;
  return "";
}

// ── Date of birth ─────────────────────────────────────────────────────

/**
 * DOB entered as day / month / year. All three empty is valid (the age can
 * be typed instead); otherwise it must be a real calendar date (no 31/02),
 * not in the future, and at least 18 years ago.
 */
export function validateDob(day, month, year, today = new Date()) {
  const d = String(day || "").trim();
  const m = String(month || "").trim();
  const y = String(year || "").trim();
  if (!d && !m && !y) return "";
  if (!d || !m || !y) return "Enter the full date of birth (day, month and year).";
  if (!/^\d{1,2}$/.test(d) || Number(d) < 1 || Number(d) > 31) return "Day must be between 1 and 31.";
  if (!/^\d{1,2}$/.test(m) || Number(m) < 1 || Number(m) > 12) return "Month must be between 1 and 12.";
  if (!/^\d{4}$/.test(y)) return "Year must have 4 digits.";

  const date = new Date(Number(y), Number(m) - 1, Number(d));
  if (date.getFullYear() !== Number(y) || date.getMonth() !== Number(m) - 1 || date.getDate() !== Number(d)) {
    return `${months[Number(m) - 1]} ${y} has only ${daysInMonth(Number(m), Number(y))} days.`;
  }
  if (date > today) return "Date of birth cannot be in the future.";
  if (ageOn(date, today) < MIN_TEACHER_AGE) return `You must be at least ${MIN_TEACHER_AGE} years old.`;
  return "";
}

const months = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const daysInMonth = (month, year) => new Date(year || 2000, month, 0).getDate();

export function ageOn(birthDate, today = new Date()) {
  let age = today.getFullYear() - birthDate.getFullYear();
  const beforeBirthday =
    today.getMonth() < birthDate.getMonth() ||
    (today.getMonth() === birthDate.getMonth() && today.getDate() < birthDate.getDate());
  if (beforeBirthday) age -= 1;
  return age;
}

// ── Languages ─────────────────────────────────────────────────────────

/** Rows of { language, languageOther, status }: completed rows, no duplicates. */
export function validateLanguages(rows) {
  const seen = new Set();
  for (const row of rows || []) {
    const language = effective(row.language, row.languageOther);
    if (!language && !row.status) continue; // empty row: ignored on save
    if (!language) return "Select a language for each proficiency you entered.";
    if (!row.status) return `Select your proficiency in ${language}.`;
    const key = language.toLowerCase();
    if (seen.has(key)) return `${language} is added more than once.`;
    seen.add(key);
  }
  return "";
}

// ── Qualifications ────────────────────────────────────────────────────

export const QUALIFICATION_SCHOOL = "school";
export const QUALIFICATION_HIGHER = "higher";

/** "school" (Class 10 / 12), "higher" (degree) or "" while nothing is chosen. */
export function qualificationLevel(q) {
  if (!q) return "";
  if (q.level === QUALIFICATION_SCHOOL || q.level === QUALIFICATION_HIGHER) return q.level;
  if (q.classLevel) return QUALIFICATION_SCHOOL;
  if (q.degree) return QUALIFICATION_HIGHER;
  return "";
}

/** 0–100, at most 2 decimals. Empty is allowed unless required. */
export function validatePercentage(value, { required = false } = {}) {
  const text = String(value ?? "").trim();
  if (!text) return required ? "Percentage is required." : "";
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return "Enter a percentage like 76 or 76.25.";
  const number = Number(text);
  if (number < PERCENTAGE_MIN || number > PERCENTAGE_MAX) {
    return `Percentage must be between ${PERCENTAGE_MIN} and ${PERCENTAGE_MAX}.`;
  }
  return "";
}

/** Four-digit year from 1950 to this year, and after the year of birth when it is known. */
export function validatePassingYear(value, { birthYear, today = new Date() } = {}) {
  const text = String(value ?? "").trim();
  if (!text) return "Year passed is required.";
  if (!/^\d{4}$/.test(text)) return "Enter the year in 4 digits, e.g. 2018.";
  const year = Number(text);
  const currentYear = today.getFullYear();
  if (year < MIN_PASSING_YEAR || year > currentYear) {
    return `Year passed must be between ${MIN_PASSING_YEAR} and ${currentYear}.`;
  }
  if (/^\d{4}$/.test(String(birthYear || "")) && year <= Number(birthYear)) {
    return "Year passed must be after your year of birth.";
  }
  return "";
}

/**
 * Field errors of the qualification form; the inactive section is not checked.
 * `existing` are the other saved qualifications (without the one being edited):
 * a class or degree that is already among them is refused.
 */
export function validateQualification(q, { birthYear, today = new Date(), existing = [] } = {}) {
  const errors = {};
  const level = qualificationLevel(q);
  if (!level) {
    errors.level = "Choose School Education or Higher Education.";
    return errors;
  }
  if (level === QUALIFICATION_SCHOOL) {
    if (isBlank(q.classLevel)) errors.classLevel = "Class is required.";
    if (isBlank(q.school)) errors.school = "School name is required.";
  } else {
    if (!effective(q.degree, q.degreeOther)) errors.degree = "Degree is required.";
    if (!effective(q.course, q.courseOther)) errors.course = "Course name is required.";
    if (!effective(q.university, q.universityOther)) errors.university = "University name is required.";
  }
  const duplicate = duplicateQualification(q, existing);
  if (duplicate && level === QUALIFICATION_SCHOOL && !errors.classLevel) {
    errors.classLevel = `${q.classLevel} is already added. Edit the saved entry instead.`;
  }
  if (duplicate && level === QUALIFICATION_HIGHER && !errors.degree) {
    errors.degree = `${effective(q.degree, q.degreeOther)} is already added. Edit the saved entry instead.`;
  }
  const year = validatePassingYear(q.year, { birthYear, today });
  if (year) errors.year = year;
  const percentage = validatePercentage(q.percentage);
  if (percentage) errors.percentage = percentage;
  return errors;
}

/** The saved qualification with the same class (school) or the same degree (higher), if any. */
export function duplicateQualification(q, existing = []) {
  const level = qualificationLevel(q);
  const keyOf = (item) =>
    qualificationLevel(item) === QUALIFICATION_SCHOOL
      ? `school:${String(item.classLevel || "").trim().toLowerCase()}`
      : `higher:${effective(item.degree, item.degreeOther).toLowerCase()}`;
  if (!level) return null;
  const key = keyOf(q);
  if (key === "school:" || key === "higher:") return null;
  return (existing || []).find((item) => keyOf(item) === key) || null;
}

// Highest first. Matched on the degree (or class) text so "Other" entries
// typed by the teacher still rank when they name a known level.
const QUALIFICATION_RANKS = [
  [/post[\s-]*doc/i, 90],
  [/ph\.?\s*d|doctor/i, 80],
  [/m\.?\s*phil/i, 70],
  [/master|^m\.|\bm\.?\s*(a|sc|com|ed|tech|ba|ca)\b|post[\s-]*grad/i, 60],
  [/professional/i, 55],
  [/bachelor|^b\.|\bb\.?\s*(a|sc|com|ed|tech|ba|ca|el\.?ed)\b|graduat/i, 50],
  [/diploma|d\.?\s*el\.?\s*ed/i, 40],
  [/12|senior secondary|higher secondary/i, 20],
  [/10|secondary/i, 10],
];

export function qualificationRank(q) {
  const text = effective(q?.degree, q?.degreeOther) || String(q?.classLevel || "");
  if (!text) return 0;
  const match = QUALIFICATION_RANKS.find(([pattern]) => pattern.test(text));
  return match ? match[1] : 30; // unknown degree: above school, below diploma
}

/** Qualifications from the highest level down (latest year first on a tie); unranked ones left out. */
export function rankedQualifications(list) {
  return (list || [])
    .filter((q) => qualificationRank(q) > 0)
    .sort(
      (a, b) =>
        qualificationRank(b) - qualificationRank(a) ||
        Number(b.year || 0) - Number(a.year || 0),
    );
}

/** Sort order of the qualification tables: latest year first, the higher level first within a year, no year last. */
export function byLatestYear(a, b) {
  return Number(b?.year || 0) - Number(a?.year || 0) || qualificationRank(b) - qualificationRank(a);
}

/** The saved qualification of the highest level, or null. */
export function highestQualification(list) {
  return rankedQualifications(list)[0] || null;
}

// ── Teaching experience ───────────────────────────────────────────────

/**
 * Field errors of the experience form. School name, board, start date,
 * current status (Yes/No), post and main subject are required; the end date
 * only when the teacher no longer works there. Dates are YYYY-MM-DD strings.
 */
export function validateExperience(e, today) {
  const errors = {};
  if (isBlank(e.school)) errors.school = "School name is required.";
  if (!effective(e.board, e.boardOther)) errors.board = "Board is required.";
  if (e.currentEmployer !== true && e.currentEmployer !== false) {
    errors.currentEmployer = "Select whether you currently work here.";
  }
  if (!effective(e.post, e.postOther)) errors.post = "Post held is required.";
  if (!effective(e.mainSubject, e.mainSubjectOther)) errors.mainSubject = "Main subject is required.";

  if (isBlank(e.startDate)) errors.startDate = "Start date is required.";
  else if (e.startDate > today) errors.startDate = "Start date cannot be in the future.";

  if (e.currentEmployer === false) {
    if (isBlank(e.endDate)) errors.endDate = "End date is required when you no longer work here.";
    else if (e.endDate > today) errors.endDate = "End date cannot be in the future.";
    else if (!isBlank(e.startDate) && e.endDate < e.startDate) errors.endDate = "End date cannot be before the start date.";
  }

  for (const [field, label] of [["salary", "Salary"], ["monthlyTakeHome", "Monthly take home"]]) {
    const value = String(e[field] ?? "").trim();
    if (value && !(Number(value) >= 0)) errors[field] = `${label} must be a positive amount.`;
  }
  return errors;
}

/** "2021-03-15" → "15 Mar 2021"; anything else unchanged. */
export function formatDisplayDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ""));
  if (!match) return value || "";
  const [, y, m, d] = match;
  return `${d} ${months[Number(m) - 1].slice(0, 3)} ${y}`;
}

// ── Contact details ───────────────────────────────────────────────────

/** Indian mobile number: 10 digits starting 6–9; +91 / 0 prefixes and spaces are ignored. */
export function normalizeIndianMobile(value) {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits;
}

export function validateMobile(value, label, { required = false } = {}) {
  const text = String(value || "").trim();
  if (!text) return required ? `${label} is required.` : "";
  const digits = normalizeIndianMobile(text);
  if (digits.length !== 10) return `${label} must have exactly 10 digits.`;
  if (!/^[6-9]/.test(digits)) return `${label} must start with 6, 7, 8 or 9.`;
  return "";
}

/**
 * Result of the PIN code lookup (api.postalpincode.in) for one PIN:
 * { pin, status: "ok" | "notfound" | "error", state, district, places: [lowercase names] }.
 */
export function pinLookupFrom(pin, postOffices) {
  if (!Array.isArray(postOffices) || postOffices.length === 0) {
    return { pin, status: "notfound", state: "", district: "", places: [] };
  }
  const places = new Set();
  for (const po of postOffices) {
    for (const name of [po.District, po.Block, po.Division, po.Region, po.Name]) {
      const clean = String(name || "").replace(/\s*(S\.O|B\.O|H\.O)$/i, "").trim().toLowerCase();
      if (clean && clean !== "na") places.add(clean);
    }
  }
  return {
    pin,
    status: "ok",
    state: postOffices[0].State || "",
    district: postOffices[0].District || "",
    places: [...places],
  };
}

const sameText = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

/** Does the city belong to the looked-up PIN (district, block, division or post office)? */
export function cityMatchesPin(city, lookup) {
  const name = String(city || "").trim().toLowerCase();
  if (!name || !lookup || lookup.status !== "ok") return true;
  return lookup.places.some((place) => place === name || place.includes(name) || name.includes(place));
}

/**
 * PIN / City / State errors. The combination is checked against the PIN
 * lookup when it is for the same PIN; without one (postal API unreachable)
 * only the formats are checked.
 */
export function validateLocation({ pinCode, city, state }, lookup) {
  const errors = {};
  const pin = String(pinCode || "").trim();
  if (!pin) errors.pinCode = "PIN code is required.";
  else if (!/^[1-9]\d{5}$/.test(pin)) errors.pinCode = "PIN code must be 6 digits and cannot start with 0.";
  if (isBlank(city)) errors.city = "City is required.";
  if (isBlank(state)) errors.state = "State is required.";
  if (errors.pinCode || !lookup || lookup.pin !== pin) return errors;

  if (lookup.status === "notfound") {
    errors.pinCode = "This PIN code does not exist. Please check it.";
    return errors;
  }
  if (lookup.status !== "ok") return errors;
  if (!errors.state && !sameText(state, lookup.state)) {
    errors.state = `PIN code ${pin} is in ${lookup.state}, not ${String(state).trim()}.`;
  }
  if (!errors.city && !cityMatchesPin(city, lookup)) {
    errors.city = `${String(city).trim()} is not in PIN code ${pin} (${lookup.district}, ${lookup.state}).`;
  }
  return errors;
}

/**
 * Correspondence address: house / flat number, street and locality. Asks for
 * at least 15 characters, 3 words and a number, so "rohini" alone is refused.
 */
export function validateAddress(value) {
  const text = String(value || "").trim().replace(/\s+/g, " ");
  if (!text) return "Full address is required.";
  const hint = "Enter the complete address: house/flat number, building, street and locality.";
  if (text.length < ADDRESS_MIN_LENGTH) return hint;
  if (text.split(/[\s,]+/).filter(Boolean).length < 3) return hint;
  if (!/\d/.test(text)) return "Include your house / flat number in the address.";
  return "";
}

/**
 * What a percentage field accepts while typing: digits and one decimal point, at most
 * two decimals, no leading zeros ("007" → "7"), and never above 100.
 * Returns null when the keystroke must be rejected.
 */
export function sanitizePercentageInput(raw) {
  let text = String(raw ?? "").replace(/[^0-9.]/g, "");
  const dot = text.indexOf(".");
  if (dot !== -1) text = text.slice(0, dot + 1) + text.slice(dot + 1).replace(/\./g, "");
  let [whole, fraction] = text.split(".");
  whole = whole.replace(/^0+(?=\d)/, "");
  if (fraction !== undefined) {
    if (whole === "") whole = "0";
    fraction = fraction.slice(0, 2);
  }
  const result = fraction === undefined ? whole : `${whole}.${fraction}`;
  if (result !== "" && Number(result) > PERCENTAGE_MAX) return null;
  return result;
}

/** A stored percentage shown consistently: "000001" → "1", "76.50" → "76.5", "76." → "76". */
export function formatPercentage(value) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  const n = Number(text);
  if (!Number.isFinite(n)) return text;
  return String(Math.round(n * 100) / 100);
}

/** Field errors of an award or course: type, name, who gave it and year are all required. */
export function validateAchievement({ type, name, by, year } = {}, { nameLabel, byLabel, ...yearOptions } = {}) {
  const errors = {};
  if (isBlank(type)) errors.type = "Select the type.";
  if (isBlank(name)) errors.name = `${nameLabel || "Name"} is required.`;
  if (isBlank(by)) errors.by = `${byLabel || "Organization"} is required.`;
  const yearError = isBlank(year) ? "Year is required." : validateAchievementYear(year, yearOptions);
  if (yearError) errors.year = yearError;
  return errors;
}

/**
 * Year of an award or course: when given, 4 digits from MIN_PASSING_YEAR to
 * this year, and not before the year of birth.
 */
export function validateAchievementYear(value, { birthYear, today = new Date(), label = "Year" } = {}) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  if (!/^\d{4}$/.test(text)) return `${label}: enter a 4-digit year, e.g. 2019.`;
  const year = Number(text);
  const currentYear = today.getFullYear();
  if (year < MIN_PASSING_YEAR || year > currentYear) {
    return `${label} must be between ${MIN_PASSING_YEAR} and ${currentYear}.`;
  }
  if (/^\d{4}$/.test(String(birthYear || "")) && year < Number(birthYear)) {
    return `${label} can't be before your year of birth.`;
  }
  return "";
}
