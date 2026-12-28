import { Plus } from "lucide-react";

/** Shown wherever a profile value is missing, so every screen looks the same. */
export const EMPTY_TEXT = "Not provided";

/**
 * "Not provided" in a muted style. On the person's OWN profile, pass `actionLabel` and
 * `onAction` to add a small prompt that opens the section where the value is filled in
 * (e.g. "Add in Qualification"). Other people's profiles show the text only.
 */
export function EmptyValue({ text = EMPTY_TEXT, actionLabel, onAction }) {
  return (
    <span className="empty-value">
      <span className="empty-value__text">{text}</span>
      {actionLabel && onAction && (
        <button type="button" className="empty-value__action" onClick={onAction}>
          <Plus size={13} aria-hidden="true" />
          {actionLabel}
        </button>
      )}
    </span>
  );
}

export default EmptyValue;
