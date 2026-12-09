import { useState } from "react";
import { Download, Plus, Share, X } from "lucide-react";
import { promptInstall, useInstallApp } from "../lib/pwaInstall";
import styles from "./InstallAppButton.module.css";

/**
 * "Install App" button: shown only when the app can be installed on this device — the
 * browser's install prompt (Android / desktop Chrome and Edge), or on iPhone / iPad Safari
 * the Share → Add to Home Screen steps. Hidden once the app is installed or running as one.
 * `variant`: "header" (website header), "sidebar" (dashboards' side menu).
 */
export function InstallAppButton({ variant = "sidebar", className = "" }) {
  const { installed, canPrompt, iosManual } = useInstallApp();
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [showDevNote, setShowDevNote] = useState(false);
  // `npm run dev` has no service worker, so the browser never offers to install: the button
  // is still shown there (to check the layout) and explains where installing works.
  const devPreview = import.meta.env.DEV && !canPrompt && !iosManual;
  if (installed || (!canPrompt && !iosManual && !devPreview)) return null;

  return (
    <>
      <button
        type="button"
        className={`${styles.button} ${styles[variant] || ""} ${className}`}
        onClick={() =>
          canPrompt ? void promptInstall() : iosManual ? setShowIosHelp(true) : setShowDevNote(true)
        }
      >
        <Download size={17} aria-hidden="true" />
        Install App
      </button>

      {showDevNote && (
        <div className={styles.backdrop} role="presentation" onClick={() => setShowDevNote(false)}>
          <div
            className={styles.sheet}
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-dev-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button type="button" className={styles.close} aria-label="Close" onClick={() => setShowDevNote(false)}>
              <X size={18} />
            </button>
            <h2 id="install-dev-title" className={styles.title}>
              Install works on the built app
            </h2>
            <p className={styles.note}>
              This is the development server (<code>npm run dev</code>), which has no service worker, so the
              browser can&apos;t install the app here. Run <code>npm run build</code> then{" "}
              <code>npm run preview</code>, or open the deployed site (https): the button then opens the
              browser&apos;s install prompt (Android / desktop Chrome and Edge) or the Add to Home Screen steps
              (iPhone Safari). This note only appears on the development server.
            </p>
            <button type="button" className={styles.done} onClick={() => setShowDevNote(false)}>
              Got it
            </button>
          </div>
        </div>
      )}

      {showIosHelp && (
        <div className={styles.backdrop} role="presentation" onClick={() => setShowIosHelp(false)}>
          <div
            className={styles.sheet}
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-ios-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button type="button" className={styles.close} aria-label="Close" onClick={() => setShowIosHelp(false)}>
              <X size={18} />
            </button>
            <h2 id="install-ios-title" className={styles.title}>
              Install SkoolJobs on your iPhone
            </h2>
            <ol className={styles.steps}>
              <li>
                Tap the <strong>Share</strong> button <Share size={16} aria-label="Share" className={styles.inlineIcon} /> in
                Safari&apos;s toolbar.
              </li>
              <li>
                Scroll down and tap <strong>Add to Home Screen</strong>{" "}
                <Plus size={16} aria-hidden="true" className={styles.inlineIcon} />.
              </li>
              <li>
                Tap <strong>Add</strong>. SkoolJobs opens from your Home Screen like an app.
              </li>
            </ol>
            <button type="button" className={styles.done} onClick={() => setShowIosHelp(false)}>
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export default InstallAppButton;
