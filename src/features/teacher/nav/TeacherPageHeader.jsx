import styles from "./TeacherPageHeader.module.css";

/** Title of a teacher page: where it is in the menu ("Track / Interviews"), name, one line of help, buttons. */
export function TeacherPageHeader({ group, title, description, children }) {
  return (
    <div className={styles.header}>
      <div className={styles.text}>
        <p className={styles.crumb}>
          {group} / {title}
        </p>
        <h1 className={styles.title}>{title}</h1>
        {description && <p className={styles.description}>{description}</p>}
      </div>
      {children && <div className={styles.actions}>{children}</div>}
    </div>
  );
}
