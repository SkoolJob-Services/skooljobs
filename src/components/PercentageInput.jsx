import { useRef } from "react";
import { Input } from "@cloudstrytech/ui-components";
import { formatPercentage, sanitizePercentageInput } from "../lib/teacherProfileValidation";

/**
 * Percentage field (0–100, up to two decimals). Letters, symbols, a second decimal point,
 * leading zeros and values above 100 are refused as they are typed or pasted; leaving
 * the field tidies the value ("76." → "76"). A refused key is also removed from the
 * UI library's field itself, which otherwise keeps showing what was typed.
 */
export function PercentageInput({ value, onChange, ...rest }) {
  const ref = useRef(null);
  const current = value === undefined || value === null ? "" : String(value);

  const handleChange = (raw) => {
    const next = sanitizePercentageInput(raw);
    const shown = next === null ? current : next;
    if (ref.current && ref.current.value !== shown) ref.current.value = shown;
    if (next !== null && next !== current) onChange(next);
  };

  const handleKeyDown = (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key.length === 1 && !/[\d.]/.test(event.key)) event.preventDefault();
  };

  const handleBlur = () => {
    const tidy = formatPercentage(current);
    if (tidy !== current) onChange(tidy);
  };

  return (
    <Input
      ref={ref}
      value={current}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
      inputMode="decimal"
      maxLength={6}
      suffix="%"
      {...rest}
    />
  );
}

export default PercentageInput;
