import { config } from "../config/env";

export interface CountryCode {
  label: string;
  value: string;
}

/** Country codes offered in phone fields. Extend as needed. */
export const COUNTRY_CODES: CountryCode[] = [
  { label: "IN +91", value: "+91" },
  { label: "US +1", value: "+1" },
  { label: "UK +44", value: "+44" },
  { label: "AE +971", value: "+971" },
  { label: "SG +65", value: "+65" },
  { label: "AU +61", value: "+61" },
  { label: "DE +49", value: "+49" },
];

export const DEFAULT_COUNTRY_CODE = COUNTRY_CODES.some((c) => c.value === config.defaultCountryCode)
  ? config.defaultCountryCode
  : "+91";

export const digitsOnly = (value: string) => value.replace(/\D/g, "");

/** Combine a country code and a local number into E.164, e.g. "+91" + "98765 43210" → "+919876543210". */
export function toE164(countryCode: string, localNumber: string): string {
  const digits = digitsOnly(localNumber).replace(/^0+/, "");
  return digits ? `${countryCode}${digits}` : "";
}

/** E.164: "+", then 8–15 digits, first digit not 0. */
export function isValidE164(value: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(value);
}

/** Mobile and WhatsApp numbers are entered as exactly 10 digits everywhere in the app. */
export const PHONE_NUMBER_LENGTH = 10;
export const PHONE_PLACEHOLDER = "0000000000";

/** Props of every mobile / WhatsApp number input: digits only, at most 10. */
export const PHONE_INPUT_PROPS = {
  type: "tel",
  inputMode: "numeric",
  maxLength: PHONE_NUMBER_LENGTH,
  placeholder: PHONE_PLACEHOLDER,
  autoComplete: "tel-national",
} as const;

/**
 * What a phone input keeps of a typed or pasted value: digits only, at most 10.
 * A pasted "+91 98765 43210" or "098765 43210" keeps its 10 national digits.
 */
export function sanitizePhoneInput(value: string | null | undefined, countryCode: string = DEFAULT_COUNTRY_CODE): string {
  let digits = digitsOnly(String(value ?? ""));
  const code = digitsOnly(countryCode);
  if (digits.length > PHONE_NUMBER_LENGTH && code && digits.startsWith(code)) digits = digits.slice(code.length);
  if (digits.length > PHONE_NUMBER_LENGTH) digits = digits.replace(/^0+/, "");
  return digits.slice(0, PHONE_NUMBER_LENGTH);
}

/** Exactly 10 national digits; spaces, a leading 0 or the country code (+91…) are ignored. */
export function isTenDigitNumber(localNumber: string | null | undefined, countryCode: string = DEFAULT_COUNTRY_CODE): boolean {
  let digits = digitsOnly(String(localNumber ?? ""));
  const code = digitsOnly(countryCode);
  if (digits.length > PHONE_NUMBER_LENGTH && code && digits.startsWith(code)) digits = digits.slice(code.length);
  return digits.replace(/^0+/, "").length === PHONE_NUMBER_LENGTH;
}

export function isValidLocalNumber(countryCode: string, localNumber: string): boolean {
  return isTenDigitNumber(localNumber, countryCode) && isValidE164(toE164(countryCode, localNumber));
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

export type IdentifierKind = "email" | "phone";

/**
 * Normalise a login identifier. Emails are trimmed and lower-cased; phone
 * numbers become E.164 (the default country code is added when missing).
 * Returns null when the value is neither a valid email nor a valid phone.
 */
export function normalizeIdentifier(raw: string): { kind: IdentifierKind; value: string } | null {
  const value = raw.trim();
  if (!value) return null;
  if (value.includes("@")) {
    return isEmail(value) ? { kind: "email", value: value.toLowerCase() } : null;
  }
  const hasPlus = value.startsWith("+");
  const digits = digitsOnly(value);
  const e164 = hasPlus ? `+${digits}` : toE164(DEFAULT_COUNTRY_CODE, digits);
  return isValidE164(e164) ? { kind: "phone", value: e164 } : null;
}

/** j***@example.com */
export function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!user || !domain) return email;
  return `${user[0]}***@${domain}`;
}

/** +91 ******3210 */
export function maskPhone(phone: string): string {
  const digits = digitsOnly(phone);
  if (digits.length <= 4) return phone;
  return `+${"*".repeat(digits.length - 4)}${digits.slice(-4)}`;
}

export function maskIdentifier(value: string): string {
  return value.includes("@") ? maskEmail(value) : maskPhone(value);
}

/** "SHIPPER_ADMIN" → "Shipper admin" */
export function humanizeCode(code: string): string {
  const words = code.toLowerCase().split(/[_\s]+/).filter(Boolean);
  if (!words.length) return code;
  const text = words.join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
