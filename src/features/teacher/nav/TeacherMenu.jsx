import {
  BriefcaseBusiness,
  Calendar,
  ClipboardList,
  Eye,
  FileText,
  LayoutDashboard,
  Settings,
  UserRound,
} from "lucide-react";
import { TEACHER_MENU } from "./menuItems";
import styles from "./TeacherMenu.module.css";

const ICONS = {
  dashboard: LayoutDashboard,
  jobs: BriefcaseBusiness,
  applications: ClipboardList,
  interviews: Calendar,
  profile: UserRound,
  viewProfile: Eye,
  resume: FileText,
  settings: Settings,
};

/** The grouped menu. `variant`: "side" (blue side menu) or "phone" (white panel). */
export function TeacherMenu({ variant = "side", activeId, badges = {}, onGo }) {
  return (
    <nav className={`${styles.menu} ${styles[variant]}`} aria-label="Teacher menu">
      {TEACHER_MENU.map((group) => (
        <div key={group.title} className={styles.group}>
          <p className={styles.groupTitle}>{group.title}</p>
          {group.items.map((item) => {
            const Icon = ICONS[item.id];
            const count = item.badge ? badges[item.badge] : 0;
            const active = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onGo(item.path)}
                aria-current={active ? "page" : undefined}
                className={`${styles.item} ${active ? styles.itemActive : ""}`}
              >
                <Icon size={18} aria-hidden="true" />
                <span className={styles.itemLabel}>{item.label}</span>
                {count > 0 && <span className={styles.badge}>{count}</span>}
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
