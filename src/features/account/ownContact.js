import { CURRENT_USER_KEY } from "../auth/legacyUser";
import { decodeJwtClaims } from "../auth/roles";
import { sessionStore } from "../auth/sessionStore";

/*
 * The signed-in user's login email, WhatsApp and mobile number. They come from the access token, which
 * keeps the old values until the next login; a change made since is kept next to it in "currentUser".
 */
const readUser = () => {
  try {
    return JSON.parse(localStorage.getItem(CURRENT_USER_KEY) || "{}");
  } catch {
    return {};
  }
};
const tokenIssuedAt = () => Number(decodeJwtClaims(sessionStore.load()?.accessToken)?.iat || 0) * 1000;

/** @returns {{ email?: string, whatsapp?: string, mobile?: string }} */
export function ownContact() {
  const user = readUser();
  const changed = user.changedContact?.at > tokenIssuedAt() ? user.changedContact : {};
  return {
    email: changed.email || user.email,
    whatsapp: changed.whatsapp || user.whatsapp,
    mobile: changed.mobile || user.phone,
  };
}

/** A verified change ({ field, value } of LoginContactSection). */
export function rememberContact({ field, value }) {
  const user = readUser();
  const earlier = user.changedContact?.at > tokenIssuedAt() ? user.changedContact : {};
  const changedContact = { ...earlier, [field]: value, at: Date.now() };
  localStorage.setItem(CURRENT_USER_KEY, JSON.stringify({ ...user, changedContact }));
}
