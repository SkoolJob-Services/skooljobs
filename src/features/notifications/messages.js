import { useSyncExternalStore } from "react";

/**
 * Short messages at the bottom right, gone after 10 seconds: the ones the services push
 * (notifyType MESSAGE) and the app's own ("Enter a Job Title first."). Use these, never alert().
 */
let messages = [];
const listeners = new Set();

const update = (next) => {
  messages = next;
  listeners.forEach((listener) => listener());
};

const add = (msgType, text, more) => {
  const message = String(text ?? "").trim();
  if (!message) return;
  // The same text again takes the place of the one on screen, with its own 10 seconds.
  const others = messages.filter((m) => m.message !== message || m.msgType !== msgType);
  update([...others, { id: crypto.randomUUID(), message, msgType, ...more }]);
};

/**
 * `confirmedBy`: the function (command) the service also confirms with a pushed message, e.g.
 * UPDATE_TEACHER_PROFILE. Only this one is shown then, not both.
 */
export const showSuccess = (text, { confirmedBy } = {}) => {
  if (confirmedBy) update(messages.filter((m) => m.pushedFor !== confirmedBy));
  add("SUCCESS", text, { confirmedBy });
};
export const showError = (text) => add("ERROR", text);
export const showWarning = (text) => add("WARNING", text);
export const showInfo = (text) => add("INFO", text);

/** A MESSAGE pushed by a service: { message, msgType, function }. */
export const showPushed = ({ message, msgType, function: pushedFor }) => {
  if (pushedFor && messages.some((m) => m.confirmedBy === pushedFor)) return;
  add(String(msgType || "INFO").toUpperCase(), message, { pushedFor });
};

export const dismissMessage = (id) => update(messages.filter((m) => m.id !== id));

export const getMessages = () => messages;

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useMessages = () => useSyncExternalStore(subscribe, getMessages);
