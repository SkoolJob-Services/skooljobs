import { getWebSocketOrigin } from "./apiConfig";
import { sessionStore } from "../features/auth/sessionStore";

const NOTIFICATION_PATH = "/ws/notifications";

// Reconnecting after a drop: 1 s, 2 s, 4 s … at most 30 s apart.
const FIRST_RETRY_MS = 1000;
const MAX_RETRY_MS = 30000;
// The access token is the first message; it is repeated until the service confirms it (a message
// sent in the instant the socket opens can get lost). A service without this step never answers.
const AUTH_REPEAT_MS = 2000;
const AUTH_ATTEMPTS = 5;

export const buildNotificationSocketUrl = (userId) =>
  `${getWebSocketOrigin()}${NOTIFICATION_PATH}?userId=${encodeURIComponent(userId)}`;

export const retryDelay = (attempt) => Math.min(FIRST_RETRY_MS * 2 ** attempt, MAX_RETRY_MS);

let current = null; // the open (or reconnecting) connection of the signed-in user

/** Whether the notification socket is open (notifications can arrive). */
export const isConnected = () => current?.socket?.readyState === WebSocket.OPEN;

function open(connection) {
  const ws = new WebSocket(buildNotificationSocketUrl(connection.userId));
  connection.socket = ws;
  const isCurrent = () => current === connection && connection.socket === ws;

  ws.onopen = () => {
    if (!isCurrent()) return;
    connection.failures = 0;
    let attempts = 0;
    const sendToken = () => {
      const token = sessionStore.load()?.accessToken;
      if (!token || attempts >= AUTH_ATTEMPTS || ws.readyState !== WebSocket.OPEN) return;
      attempts += 1;
      ws.send(JSON.stringify({ type: "AUTH", token }));
      connection.authTimer = setTimeout(sendToken, AUTH_REPEAT_MS);
    };
    sendToken();
    connection.onOpen?.();
  };

  ws.onmessage = (event) => {
    if (!isCurrent()) return;
    let message;
    try {
      message = JSON.parse(event.data);
    } catch (error) {
      console.warn("Ignoring non-JSON notification message:", event.data, error);
      return;
    }
    if (message?.type === "AUTHENTICATED") {
      clearTimeout(connection.authTimer);
      return;
    }
    try {
      connection.onMessage?.(message);
    } catch (error) {
      console.error("Notification handler failed:", error);
    }
  };

  // An error is always followed by close.
  ws.onclose = (event) => {
    if (!isCurrent()) return;
    clearTimeout(connection.authTimer);
    const delay = retryDelay(connection.failures);
    connection.failures += 1;
    console.info(`Notification WebSocket closed (code ${event.code}); connecting again in ${delay / 1000} s.`);
    connection.retryTimer = setTimeout(() => open(connection), delay);
  };
}

/** Back online (network, laptop woken up): don't wait for the next retry. */
function reconnectNow() {
  const ws = current?.socket;
  if (!ws || ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) return;
  clearTimeout(current.retryTimer);
  open(current);
}

/** Closes the socket and stops reconnecting (leaving the area, logout). */
export const disconnect = () => {
  const connection = current;
  current = null;
  if (!connection) return;
  window.removeEventListener("online", reconnectNow);
  clearTimeout(connection.retryTimer);
  clearTimeout(connection.authTimer);
  connection.socket?.close(1000, "Client disconnect");
};

/**
 * Opens the user's notification socket and keeps it open. `onMessage(notification)` gets every
 * message; `onOpen()` runs on every (re)connect, so the caller can load what it missed.
 */
export const connect = (userId, { onMessage, onOpen } = {}) => {
  disconnect();
  const id = userId == null ? "" : String(userId).trim();
  if (!id) {
    console.warn("Notification WebSocket not connected: userId is missing.");
    return;
  }
  current = { userId: id, onMessage, onOpen, failures: 0, socket: null };
  window.addEventListener("online", reconnectNow);
  open(current);
};
