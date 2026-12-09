/**
 * Built-in ("in-app") browsers of email and social apps — Gmail, Outlook, WhatsApp, Instagram,
 * Facebook… These often close or reload the page when the person switches apps to read a code,
 * and keep their own storage, so the app suggests opening the link in the phone's browser.
 */

export interface InAppInfo {
  /** Running inside another app's browser. */
  inApp: boolean;
  /** Which app, when it can be told ("Gmail", "Instagram"…). */
  app?: string;
  platform: "android" | "ios" | "other";
}

const NAMED: Array<[RegExp, string]> = [
  [/FBAN|FBAV|FB_IAB|FBIOS/i, "Facebook"],
  [/Instagram/i, "Instagram"],
  [/WhatsApp/i, "WhatsApp"],
  [/\bGSA\//i, "Google"],
  [/Outlook-(iOS|Android)|OutlookMobile/i, "Outlook"],
  [/LinkedInApp/i, "LinkedIn"],
  [/Snapchat/i, "Snapchat"],
  [/\bLine\//i, "LINE"],
  [/Twitter|TwitterAndroid/i, "X"],
];

export function inAppBrowser(userAgent: string): InAppInfo {
  const ua = userAgent || "";
  const platform = /Android/i.test(ua) ? "android" : /iPhone|iPad|iPod/i.test(ua) ? "ios" : "other";
  const named = NAMED.find(([pattern]) => pattern.test(ua));
  if (named) return { inApp: true, app: named[1], platform };
  // Android WebView marks itself with "; wv)"; Chrome Custom Tabs (Gmail on Android) are real Chrome.
  if (platform === "android" && /;\s*wv\)/i.test(ua)) return { inApp: true, platform };
  // iOS apps embedding a web view: no "Safari/" token, and not Chrome/Firefox/Edge for iOS.
  if (platform === "ios" && !/Safari\//i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)) return { inApp: true, platform };
  return { inApp: false, platform };
}

/**
 * Link that asks the phone to open `url` in its main browser: Chrome on Android (intent link),
 * Safari on iOS 17+ (x-safari-https). Undefined where there is no such link — copy the link instead.
 */
export function openInBrowserHref(url: string, platform: InAppInfo["platform"]): string | undefined {
  const match = /^(https?):\/\/(.+)$/i.exec(url);
  if (!match) return undefined;
  const [, scheme, rest] = match;
  if (platform === "android") return `intent://${rest}#Intent;scheme=${scheme.toLowerCase()};package=com.android.chrome;end`;
  if (platform === "ios") return `x-safari-${scheme.toLowerCase()}://${rest}`;
  return undefined;
}
