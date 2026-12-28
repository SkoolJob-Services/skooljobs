import { Undo2 } from "lucide-react";
import styles from "./styles/UndoAiButton.module.css";

/**
 * "Undo" next to an AI Generate button: brings back the text the last AI generation
 * replaced. Shown only when there is something to restore.
 */
export function UndoAiButton({ onClick, disabled, label = "Undo AI text", count }) {
  return (
    <button
      type="button"
      className={styles.undoBtn}
      onClick={onClick}
      disabled={disabled}
      title="Restore the text from before the last AI generation"
    >
      <Undo2 size={15} aria-hidden="true" />
      <span>{label}</span>
      {count > 1 && <span className={styles.count}>{count}</span>}
    </button>
  );
}

export default UndoAiButton;
