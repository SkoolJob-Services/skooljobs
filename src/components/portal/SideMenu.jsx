import styles from "./SideMenu.module.css";

/**
 * The menu of a signed-in area. `menu`: [{ title?, items: [{ id, label, path, icon, badge?, alert? }] }];
 * `badges`: the counts by `badge` name (`alert`: shown in red). `variant`: "side" (blue side menu)
 * or "phone" (white panel).
 */
export function SideMenu({ menu, label, variant = "side", activeId, badges = {}, onGo }) {
  return (
    <nav className={`${styles.menu} ${styles[variant]}`} aria-label={label}>
      {menu.map((group, index) => (
        <div key={group.title || index} className={styles.group}>
          {group.title && <p className={styles.groupTitle}>{group.title}</p>}
          {group.items.map((item) => {
            const Icon = item.icon;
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
                {count > 0 && (
                  <span className={`${styles.badge} ${item.alert ? styles.badgeAlert : ""}`}>
                    {count > 99 ? "99+" : count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
