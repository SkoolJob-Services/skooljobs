import { useRef } from "react";
import { Input } from "@cloudstrytech/ui-components";

/**
 * A text field that takes digits only, up to `maxLength`, within `min`–`max`.
 *
 * Letters, spaces and symbols are blocked as they are typed or pasted, and a value
 * outside the range (e.g. month 13 or 00) is not accepted. The UI library's Input is a
 * web component that keeps showing what was typed even when React's value doesn't
 * change, so a rejected key is also removed from the field itself.
 * `padOnBlur` turns "3" into "03" when leaving the field (for day and month).
 */
export function NumericInput({
  value,
  onChange,
  maxLength = 2,
  min,
  max,
  padOnBlur = false,
  inputMode = "numeric",
  ...rest
}) {
  const ref = useRef(null);
  const current = value === undefined || value === null ? "" : String(value);

  const accept = (raw) => {
    const digits = String(raw || "").replace(/\D/g, "").slice(0, maxLength);
    if (digits === "") return "";
    const n = Number(digits);
    // A full-length value must be in range; a partial one (e.g. "1" of "12") may still grow.
    if (digits.length === maxLength) {
      if (min !== undefined && n < min) return null;
      if (max !== undefined && n > max) return null;
    } else if (max !== undefined && n > max) {
      return null;
    }
    return digits;
  };

  const handleChange = (raw) => {
    const next = accept(raw);
    const shown = next === null ? current : next;
    if (ref.current && ref.current.value !== shown) ref.current.value = shown;
    if (next !== null && next !== current) onChange(next);
  };

  const handleKeyDown = (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key.length === 1 && !/\d/.test(event.key)) event.preventDefault();
  };

  const handleBlur = () => {
    if (!padOnBlur || current === "" || current.length >= maxLength) return;
    const n = Number(current);
    if (min !== undefined && n < min) return;
    onChange(current.padStart(maxLength, "0"));
  };

  return (
    <Input
      ref={ref}
      value={current}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
      maxLength={maxLength}
      inputMode={inputMode}
      {...rest}
    />
  );
}

export default NumericInput;
