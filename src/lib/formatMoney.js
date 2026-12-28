// Indian number formatting for rupee amounts (e.g. 3500000 → 35,00,000).

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

/** A number or digit string → "35,00,000" (Indian grouping). Other input is returned unchanged. */
export const formatIndianNumber = (value) => {
  if (value === null || value === undefined || value === "") return "";
  const n = Number(String(value).replace(/,/g, "").trim());
  return Number.isFinite(n) ? inr.format(n) : String(value);
};

/**
 * Re-formats every "₹<amount>" inside a text with Indian grouping, so
 * "₹3500000 – ₹4500000 per annum" (or "₹35,000,00 …") shows as
 * "₹35,00,000 – ₹45,00,000 per annum". Safe to run more than once.
 */
export const formatSalaryText = (text) => {
  if (!text) return text || "";
  return String(text).replace(/₹\s*([\d,]+(?:\.\d+)?)/g, (_, amount) => `₹${formatIndianNumber(amount)}`);
};
