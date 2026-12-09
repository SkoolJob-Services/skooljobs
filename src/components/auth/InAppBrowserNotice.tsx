import { useState } from "react";
import { inAppBrowser, openInBrowserHref } from "../../lib/inAppBrowser";

/**
 * Shown on the first step of login, sign-up and invites when the page runs inside another app's
 * browser (Gmail, WhatsApp…): those can close while the person reads the code elsewhere. Offers
 * to open the same page in the phone's browser, or to copy the link.
 */
export function InAppBrowserNotice() {
  const [copied, setCopied] = useState(false);
  const [hidden, setHidden] = useState(false);
  if (typeof navigator === "undefined" || typeof window === "undefined") return null;
  const info = inAppBrowser(navigator.userAgent);
  if (!info.inApp || hidden) return null;
  const url = window.location.href;
  const open = openInBrowserHref(url, info.platform);
  const browser = info.platform === "ios" ? "Safari" : info.platform === "android" ? "Chrome" : "your browser";

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt("Copy this link and open it in your browser:", url);
    }
  }

  return (
    <div className="inapp-notice" role="note">
      <p className="inapp-notice__text">
        <strong>Open this in {browser}.</strong> You're in {info.app ? `${info.app}'s` : "an app's"} built-in browser, which can close
        while you check your code.
      </p>
      <div className="inapp-notice__actions">
        {open && (
          <a className="inapp-notice__btn inapp-notice__btn--primary" href={open}>
            Open in {browser}
          </a>
        )}
        <button type="button" className="inapp-notice__btn" onClick={() => void copy()}>
          {copied ? "Link copied" : "Copy link"}
        </button>
        <button type="button" className="inapp-notice__dismiss" onClick={() => setHidden(true)}>
          Continue here
        </button>
      </div>
    </div>
  );
}
