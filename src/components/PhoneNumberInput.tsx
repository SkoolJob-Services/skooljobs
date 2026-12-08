import { useId, type FormEvent } from "react";
import { PHONE_NUMBER_LENGTH, sanitizePhoneInput } from "../lib/contact";
import styles from "./PhoneNumberInput.module.css";

/**
 * Mobile / WhatsApp number field used across the app: only digits can be typed
 * (letters and symbols are refused as you type), at most 10. The digits not yet
 * typed show as light grey zeros — 98765 then 00000 — until all 10 are filled.
 * A pasted "+91 98765 43210" or "098765 43210" keeps its 10 national digits.
 *
 * onChange receives the digits only. `error` may be a message (shown under the
 * field) or just true to colour the border when the message is shown elsewhere.
 */
export interface PhoneNumberInputProps {
  value: string | null | undefined;
  onChange(digits: string): void;
  countryCode?: string;
  id?: string;
  name?: string;
  disabled?: boolean;
  required?: boolean;
  error?: string | boolean | null;
  supportingText?: string;
  autoFocus?: boolean;
  className?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
}

export function PhoneNumberInput({
  value,
  onChange,
  countryCode,
  id,
  name,
  disabled = false,
  required = false,
  error,
  supportingText,
  autoFocus = false,
  className = "",
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
}: PhoneNumberInputProps) {
  const generatedId = useId();
  const inputId = id || `phone-${generatedId}`;
  const messageId = `${inputId}-message`;
  const digits = sanitizePhoneInput(value, countryCode);
  const remaining = "0".repeat(PHONE_NUMBER_LENGTH - digits.length);
  const message = typeof error === "string" && error ? error : supportingText;

  return (
    <div className={`${styles.root} ${className}`}>
      <div
        className={`${styles.box} ${error ? styles.boxError : ""} ${disabled ? styles.boxDisabled : ""}`}
      >
        {/* Typed digits (invisible here, the input shows them) + grey zeros for the rest. */}
        <span className={styles.ghost} aria-hidden="true">
          <span className={styles.ghostTyped}>{digits}</span>
          <span className={styles.ghostRest}>{remaining}</span>
        </span>
        <input
          id={inputId}
          name={name}
          className={styles.input}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          value={digits}
          disabled={disabled}
          required={required}
          autoFocus={autoFocus}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledby}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          onBeforeInput={(event: FormEvent<HTMLInputElement>) => {
            // Typed letters / symbols never reach the field; a paste is cleaned in onChange.
            const native = event.nativeEvent as InputEvent;
            const typed = native.data;
            const pasted = native.inputType === "insertFromPaste";
            if (pasted || !typed) return;
            if (/\D/.test(typed)) event.preventDefault();
            else if (digits.length >= PHONE_NUMBER_LENGTH && !hasSelection(event.currentTarget)) event.preventDefault();
          }}
          onChange={(event) => onChange(sanitizePhoneInput(event.target.value, countryCode))}
        />
      </div>
      {message && (
        <p
          id={messageId}
          className={typeof error === "string" && error ? styles.error : styles.hint}
          role={typeof error === "string" && error ? "alert" : undefined}
        >
          {message}
        </p>
      )}
    </div>
  );
}

const hasSelection = (input: HTMLInputElement) =>
  typeof input.selectionStart === "number" && input.selectionStart !== input.selectionEnd;

export default PhoneNumberInput;
