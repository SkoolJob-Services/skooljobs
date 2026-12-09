import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { ChevronRight, Mail, MapPin, Menu, Phone, X } from "lucide-react";
import { CONTACT_INFO, FOOTER_COLUMNS, NAV_LINKS, SITE_IMAGES, SITE_TAGLINE, SOCIAL_LINKS, APP_LINKS } from "./siteConfig";
import { useSiteLinks } from "./hooks/useSiteLinks";
import SocialIcon from "./components/SocialIcon";
import { InstallAppButton } from "../components/InstallAppButton";
import styles from "./SiteLayout.module.css";

/** Header, footer and floating tool buttons shared by every website page. */
export default function SiteLayout() {
  const { pathname, hash } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [prevPath, setPrevPath] = useState(pathname);
  const links = useSiteLinks();

  // Close the mobile menu when the page changes.
  if (pathname !== prevPath) {
    setPrevPath(pathname);
    setMenuOpen(false);
  }

  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);

  // The floating tool buttons step aside while the footer is on screen, so they never
  // cover its links or the social icons.
  const footerRef = useRef(null);
  const [footerInView, setFooterInView] = useState(false);
  useEffect(() => {
    const footer = footerRef.current;
    if (!footer || typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver(([entry]) => setFooterInView(entry.isIntersecting), {
      rootMargin: "0px 0px -40px 0px",
    });
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  return (
    <div className={styles.site}>
      <a href="#site-main" className={styles.skipLink}>
        Skip to content
      </a>

      <header className={styles.navbar}>
        <div className={styles.navWrap}>
          <Link to="/" className={styles.logo} aria-label="SkoolJobs home">
            <img src={SITE_IMAGES.logo} alt="SkoolJobs Logo" />
          </Link>

          <button
            type="button"
            className={styles.navToggle}
            aria-expanded={menuOpen}
            aria-controls="site-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={28} /> : <Menu size={28} />}
          </button>

          <nav id="site-menu" className={`${styles.menu} ${menuOpen ? styles.menuOpen : ""}`} aria-label="Main">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `${styles.menuLink} ${isActive ? styles.menuLinkActive : ""}`}
              >
                {item.label}
              </NavLink>
            ))}
            <div className={styles.authButtons}>
              <InstallAppButton variant="header" />
              {links.isAuthenticated ? (
                <Link to={links.dashboard} className={styles.signupBtn}>
                  My Dashboard
                </Link>
              ) : (
                <>
                  <Link to={APP_LINKS.signup} className={styles.signupBtn}>
                    Sign Up
                  </Link>
                  <Link to={APP_LINKS.login} className={styles.loginBtn}>
                    Login
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      </header>

      <main id="site-main" className={styles.main}>
        <Outlet />
      </main>

      <div
        className={`${styles.floatingMenu} ${footerInView ? styles.floatingMenuHidden : ""}`}
        aria-hidden={footerInView || undefined}
        inert={footerInView}
      >
        <Link to="/resume-builder" className={styles.actionCard} title="Build your professional resume">
          <span className={styles.actionIcon} aria-hidden="true">
            📋
          </span>
          <span className={styles.actionText}>
            <strong>Resume</strong>
            <span>Builder</span>
          </span>
        </Link>
        <Link to="/jd-builder" className={styles.actionCard} title="Create job descriptions">
          <span className={styles.actionIcon} aria-hidden="true">
            ✍️
          </span>
          <span className={styles.actionText}>
            <strong>Job Desc</strong>
            <span>Creator</span>
          </span>
        </Link>
      </div>

      <footer ref={footerRef} className={styles.footer}>
        {/* Decorative layered waves behind the footer content, in the brand blues. */}
        <svg
          className={styles.footerWave}
          viewBox="0 0 1440 320"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          <path
            d="M0 150 C 180 110, 360 110, 540 150 S 900 190, 1080 150 S 1350 110, 1440 130 L 1440 320 L 0 320 Z"
            fill="#669aca"
            opacity="0.10"
          />
          <path
            d="M0 200 C 200 165, 400 235, 600 200 S 1000 165, 1200 200 S 1380 225, 1440 210 L 1440 320 L 0 320 Z"
            fill="#669aca"
            opacity="0.12"
          />
          <path
            d="M0 255 C 240 225, 480 285, 720 255 S 1200 225, 1440 255 L 1440 320 L 0 320 Z"
            fill="#044890"
            opacity="0.08"
          />
        </svg>
        <div className={styles.footerGrid}>
          <div className={styles.footerBrand}>
            <div className={styles.footerHead}>
              <Link to="/" aria-label="SkoolJobs home" className={styles.footerLogoLink}>
                <img src={SITE_IMAGES.logo} alt="" className={styles.footerLogo} />
              </Link>
              <h3>SkoolJobs</h3>
            </div>
            <p>{SITE_TAGLINE}</p>
          </div>

          {FOOTER_COLUMNS.map((col) => (
            <nav key={col.title} className={styles.footerCol} aria-label={col.title}>
              <div className={styles.footerHead}>
                <h3>{col.title}</h3>
              </div>
              <ul className={styles.footerLinks}>
                {col.links.map((l) => (
                  <li key={l.to}>
                    <Link to={l.to}>
                      <ChevronRight size={14} aria-hidden="true" className={styles.footerLinkIcon} />
                      <span>{l.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <div className={styles.footerCol}>
            <div className={styles.footerHead}>
              <h3>Contact Info</h3>
            </div>
            <ul className={styles.contactList}>
              <li>
                <span className={styles.contactIcon}>
                  <Phone size={16} aria-hidden="true" />
                </span>
                <div>
                  <strong>Phone</strong>
                  <a href={CONTACT_INFO.phoneHref}>{CONTACT_INFO.phone}</a>
                </div>
              </li>
              <li>
                <span className={styles.contactIcon}>
                  <Mail size={16} aria-hidden="true" />
                </span>
                <div>
                  <strong>Email</strong>
                  <a href={`mailto:${CONTACT_INFO.email}`}>{CONTACT_INFO.email}</a>
                </div>
              </li>
              <li>
                <span className={styles.contactIcon}>
                  <MapPin size={16} aria-hidden="true" />
                </span>
                <div>
                  <strong>Address</strong>
                  <span>{CONTACT_INFO.address}</span>
                </div>
              </li>
            </ul>
          </div>
        </div>

        <div className={styles.footerBottom}>
          <p>© {new Date().getFullYear()} SkoolJobs. All rights reserved.</p>
          <div className={styles.social}>
            {SOCIAL_LINKS.map((s) => (
              <a key={s.label} href={s.href} aria-label={s.label} title={s.label} target="_blank" rel="noreferrer">
                <SocialIcon label={s.label} size={16} />
              </a>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
