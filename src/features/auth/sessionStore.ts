import { config } from "../../config/env";
import type { AuthSession } from "./types";

/**
 * Where the logged-in session lives. Currently sessionStorage (survives a
 * page refresh, cleared when the tab closes). Tokens in web storage can be
 * read by any script on the page, so keep XSS protection tight — or move the
 * refresh token to an httpOnly cookie set by the server and keep only the
 * access token in memory. Changing strategy only touches this file.
 */
const KEY = "cst.auth.session";

/** Tokens made in the browser by `npm run dev:mock` are unsigned ("alg": "none"). */
function isUnsigned(token: string | undefined): boolean {
  try {
    const header = JSON.parse(atob((token ?? "").split(".")[0].replace(/-/g, "+").replace(/_/g, "/"))) as { alg?: string };
    return header.alg === "none";
  } catch {
    return false; // not readable here: the server decides
  }
}

export const sessionStore = {
  load(): AuthSession | null {
    try {
      const raw = sessionStorage.getItem(KEY);
      const session = raw ? (JSON.parse(raw) as AuthSession) : null;
      // A demo session left in this tab by dev:mock is no login for the server.
      if (session && !config.useMockApi && isUnsigned(session.accessToken)) {
        sessionStorage.removeItem(KEY);
        return null;
      }
      return session;
    } catch {
      return null;
    }
  },
  save(session: AuthSession): void {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(session));
    } catch {
      // storage unavailable — session stays in memory only
    }
  },
  clear(): void {
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      // ignore
    }
  },
};
