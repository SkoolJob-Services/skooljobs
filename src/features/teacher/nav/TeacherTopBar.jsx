import { useCallback, useState } from "react";
import { ChevronDown, LogOut, Menu, Search, Settings, UserRound, X } from "lucide-react";
import { BrandLogo } from "../../../components/BrandLogo";
import { PersonAvatar } from "../../../components/PersonAvatar";
import { useDismiss } from "../../../lib/useDismiss";
import { NotificationBell } from "../../notifications/NotificationBell";
import styles from "./TeacherTopBar.module.css";

function AccountMenu({ name, photo, onGo, onLogout }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);
  const choose = (action) => () => {
    close();
    action();
  };

  return (
    <div className={`${styles.popWrap} ${styles.account}`} ref={ref}>
      <button
        type="button"
        className={styles.accountButton}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`Account of ${name}`}
      >
        <PersonAvatar src={photo} name={name} className={styles.accountPhoto} />
        <span className={styles.accountName}>{name.split(/\s+/)[0]}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <div className={`${styles.pop} ${styles.accountPop}`}>
          <button type="button" className={styles.accountItem} onClick={choose(() => onGo("/teacher/profile"))}>
            <UserRound size={16} aria-hidden="true" /> My Profile
          </button>
          <button type="button" className={styles.accountItem} onClick={choose(() => onGo("/teacher/settings"))}>
            <Settings size={16} aria-hidden="true" /> Settings
          </button>
          <button type="button" className={`${styles.accountItem} ${styles.accountLogout}`} onClick={choose(onLogout)}>
            <LogOut size={16} aria-hidden="true" /> Logout
          </button>
        </div>
      )}
    </div>
  );
}

/** Bar above every teacher page: logo, job search, notifications, account; on a phone the menu button. */
export function TeacherTopBar({
  name,
  photo,
  onGo,
  onLogout,
  notifications,
  menuOpen,
  onToggleMenu,
}) {
  const [query, setQuery] = useState("");

  const search = (event) => {
    event.preventDefault();
    const text = query.trim();
    onGo(text ? `/teacher/all-jobs?q=${encodeURIComponent(text)}` : "/teacher/all-jobs");
    setQuery("");
  };

  /** The logo goes to the website through onGo, so unsaved changes are asked about first. */
  const openWebsite = (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    event.stopPropagation();
    onGo("/");
  };

  return (
    <header className={styles.bar}>
      <span onClickCapture={openWebsite}>
        <BrandLogo height={36} className={styles.logo} />
      </span>

      <form role="search" className={styles.search} onSubmit={search}>
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search jobs, schools, cities"
          aria-label="Search jobs, schools, cities"
        />
      </form>

      <div className={styles.actions}>
        <NotificationBell center={notifications} />
        <AccountMenu name={name} photo={photo} onGo={onGo} onLogout={onLogout} />
        <button
          type="button"
          className={`${styles.iconButton} ${styles.menuButton}`}
          onClick={onToggleMenu}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </div>
    </header>
  );
}
