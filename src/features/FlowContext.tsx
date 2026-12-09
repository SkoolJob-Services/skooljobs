import type { Channel } from "./tenant/otpChannels";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { InviteDetailsResponse, SignupSessionRequest } from "../api";
import { flowStore, type FlowKey } from "./flowStore";
import type { OtpChannel, SignupFormValues } from "./signup/signupForm";

/**
 * State carried from step 1 to step 2 of each OTP flow. Never in the URL. Also kept on this
 * device for 30 minutes (flowStore) so a reload, or the browser closing while the person reads
 * the code in another app (e.g. after tapping an invite link in their email), doesn't send them
 * back to step 1; removed when the flow finishes.
 */

export interface PendingSignup {
  request: SignupSessionRequest;
  channels: OtpChannel[];
  sessionId: string;
}

export interface PendingLogin {
  identifier: string;
  sessionId: string;
  /** How the code was sent (resend uses the same). */
  channel?: Channel;
  /** Where to go after login. */
  returnTo?: string;
  /** "Forgot PIN?": after the code, set a new PIN. */
  forgotPin?: boolean;
}

export interface PendingInvite {
  token: string;
  details: InviteDetailsResponse;
  firstName: string;
  lastName: string;
  sessionId: string;
}

interface FlowContextValue {
  /** Last signup form values, so "Edit details" or an expired session doesn't lose them. */
  signupDraft: SignupFormValues | null;
  setSignupDraft(values: SignupFormValues | null): void;
  pendingSignup: PendingSignup | null;
  setPendingSignup(value: PendingSignup | null): void;
  pendingLogin: PendingLogin | null;
  setPendingLogin(value: PendingLogin | null): void;
  pendingInvite: PendingInvite | null;
  setPendingInvite(value: PendingInvite | null): void;
}

const FlowContext = createContext<FlowContextValue | null>(null);

/** State that is also saved in flowStore (read once on start, written on every change). */
function useSavedState<T>(key: FlowKey): [T | null, (value: T | null) => void] {
  const [value, setValue] = useState<T | null>(() => flowStore.get<T>(key));
  const set = useCallback(
    (next: T | null) => {
      flowStore.set(key, next);
      setValue(next);
    },
    [key],
  );
  return [value, set];
}

export function FlowProvider({ children }: { children: ReactNode }) {
  const [signupDraft, setSignupDraft] = useSavedState<SignupFormValues>("signupDraft");
  const [pendingSignup, setPendingSignup] = useSavedState<PendingSignup>("pendingSignup");
  const [pendingLogin, setPendingLogin] = useSavedState<PendingLogin>("pendingLogin");
  const [pendingInvite, setPendingInvite] = useSavedState<PendingInvite>("pendingInvite");

  const value = useMemo<FlowContextValue>(
    () => ({
      signupDraft,
      setSignupDraft,
      pendingSignup,
      setPendingSignup,
      pendingLogin,
      setPendingLogin,
      pendingInvite,
      setPendingInvite,
    }),
    [signupDraft, pendingSignup, pendingLogin, pendingInvite, setSignupDraft, setPendingSignup, setPendingLogin, setPendingInvite],
  );

  return <FlowContext.Provider value={value}>{children}</FlowContext.Provider>;
}

export function useFlow(): FlowContextValue {
  const ctx = useContext(FlowContext);
  if (!ctx) throw new Error("useFlow must be used inside <FlowProvider>");
  return ctx;
}
