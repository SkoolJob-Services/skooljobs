import styles from "./PageHeader.module.css";

/** Title of a page: where it is in the menu ("Track / Interviews", when the menu has groups), name, one line of help, buttons. */
export function PageHeader({ group, title, description, children }) {
  return (
    <div className={styles.header}>
      <div className={styles.text}>
        {group && (
          <p className={styles.crumb}>
            {group} / {title}
          </p>
        )}
        <h1 className={styles.title}>{title}</h1>
        {description && <p className={styles.description}>{description}</p>}
      </div>
      {children && <div className={styles.actions}>{children}</div>}
    </div>
  );
}
