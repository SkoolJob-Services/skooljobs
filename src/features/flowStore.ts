/**
 * Keeps the "enter your code" step of a login, sign-up or invite for a short while on this
 * device, so it survives the page being reloaded or closed — typically on a phone, when the
 * person leaves the browser (often the email app's built-in one) to read the code and the page
 * starts over when they come back. Each entry expires after FLOW_TTL_MS and is removed once the
 * flow finishes. The code itself is never stored. localStorage, so reopening the link in the same
 * browser finds it too.
 */

export const FLOW_TTL_MS = 30 * 60 * 1000;
const KEY = "skooljobs.flow";

export type FlowKey = "signupDraft" | "pendingSignup" | "pendingLogin" | "pendingInvite";

interface Entry {
  value: unknown;
  expiresAt: number;
}

type Saved = Partial<Record<FlowKey, Entry>>;

function readAll(now: number): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as Saved) : {};
    const fresh: Saved = {};
    for (const [key, entry] of Object.entries(parsed) as Array<[FlowKey, Entry]>) {
      if (entry && typeof entry.expiresAt === "number" && entry.expiresAt > now) fresh[key] = entry;
    }
    return fresh;
  } catch {
    return {};
  }
}

function writeAll(saved: Saved): void {
  try {
    if (Object.keys(saved).length === 0) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // storage unavailable (private mode, full): the flow just isn't resumed after a reload
  }
}

export const flowStore = {
  /** The saved value, or null when there is none or it has expired. */
  get<T>(key: FlowKey, now = Date.now()): T | null {
    const entry = readAll(now)[key];
    return entry ? (entry.value as T) : null;
  },
  /** Saves (null removes) and drops expired entries; the expiry restarts from now. */
  set(key: FlowKey, value: unknown, now = Date.now()): void {
    const saved = readAll(now);
    if (value === null || value === undefined) delete saved[key];
    else saved[key] = { value, expiresAt: now + FLOW_TTL_MS };
    writeAll(saved);
  },
  clear(): void {
    writeAll({});
  },
};
