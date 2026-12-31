import { useCallback, useState } from "react";
import { ChevronDown, LogOut, Menu, Search, X } from "lucide-react";
import { BrandLogo } from "../BrandLogo";
import { PersonAvatar } from "../PersonAvatar";
import { useDismiss } from "../../lib/useDismiss";
import { NotificationBell } from "../../features/notifications/NotificationBell";
import styles from "./TopBar.module.css";

function AccountMenu({ name, shortName, photo, items, onGo, onLogout }) {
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
        <span className={styles.accountName}>{shortName}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <div className={`${styles.pop} ${styles.accountPop}`}>
          {items.map(({ label, path, icon: Icon }) => (
            <button key={path} type="button" className={styles.accountItem} onClick={choose(() => onGo(path))}>
              <Icon size={16} aria-hidden="true" /> {label}
            </button>
          ))}
          <button type="button" className={`${styles.accountItem} ${styles.accountLogout}`} onClick={choose(onLogout)}>
            <LogOut size={16} aria-hidden="true" /> Logout
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Bar above every page of a signed-in area: logo, search, notifications, account; on a phone the
 * menu button. `accountItems`: [{ label, path, icon }]; `search`: { placeholder, path(text) };
 * `children`: a button before the bell.
 */
export function TopBar({
  name,
  shortName = name,
  photo,
  accountItems,
  search,
  onGo,
  onLogout,
  notifications,
  menuOpen,
  onToggleMenu,
  children,
}) {
  const [query, setQuery] = useState("");

  const submit = (event) => {
    event.preventDefault();
    onGo(search.path(query.trim()));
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

      <form role="search" className={styles.search} onSubmit={submit}>
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={search.placeholder}
          aria-label={search.placeholder}
        />
      </form>

      <div className={styles.actions}>
        {children}
        <NotificationBell center={notifications} />
        <AccountMenu
          name={name}
          shortName={shortName}
          photo={photo}
          items={accountItems}
          onGo={onGo}
          onLogout={onLogout}
        />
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
