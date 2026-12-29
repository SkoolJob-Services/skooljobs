import { Button } from "@cloudstrytech/ui-components";
import styles from "./ListsNotice.module.css";

/** Shown above a form when its dropdown lists could not be loaded and no saved copy exists. */
export function ListsNotice({ lists }) {
  if (lists.status !== "error") return null;
  return (
    <div className={styles.notice} role="alert">
      <span>The dropdown lists couldn&apos;t be loaded, so some fields have nothing to choose from.</span>
      <Button type="button" variant="outlined" onClick={lists.retry}>
        Try again
      </Button>
    </div>
  );
}
