import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Button, Input } from "@cloudstrytech/ui-components";
import { authApi } from "../../api";
import { AuthLayout } from "../../components/auth/AuthLayout";
import { FormAlert } from "../../components/auth/FormAlert";
import { InAppBrowserNotice } from "../../components/auth/InAppBrowserNotice";
import { ResumeCodeNotice } from "../../components/auth/ResumeCodeNotice";
import { DEFAULT_COUNTRY_CODE, maskIdentifier, normalizeIdentifier } from "../../lib/contact";
import { PhoneNumberInput } from "../../components/PhoneNumberInput";
import { errorMessage } from "../../lib/errorMessages";
import { statusOf } from "../../api/errors";
import { useFlow } from "../FlowContext";
import { useTenant } from "../tenant/TenantContext";
import { CHANNEL_LABEL, initialLoginChannel, loginChannelFlags, type Channel } from "../tenant/otpChannels";
import { useAuth } from "../auth/AuthContext";
import { findLocalAccount, localLogin, writeLocalProfile } from "../auth/localAccounts";
import { ROLE_HOME } from "../auth/roles";
import { deviceStore } from "../pin/deviceStore";

interface LocationState {
  from?: string;
  identifier?: string;
  notice?: string;
  /** Show the code login even when this device has a PIN account. */
  useOtp?: boolean;
  /** Came from "Forgot PIN?": set a new PIN after the code. */
  forgotPin?: boolean;
  /** First PIN (not forgotten): only the wording differs. */
  settingPin?: boolean;
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state ?? {}) as LocationState;
  const { pendingLogin, setPendingLogin } = useFlow();
  const { signupAllowed, channels, tenant, pin } = useTenant();
  const pinAccounts = pin.enabled ? deviceStore.list(tenant?.tenantId) : [];
  const enabled = channels.login;
  const { signIn } = useAuth();

  const [identifier, setIdentifier] = useState(state.identifier ?? pendingLogin?.identifier ?? "");
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [chosen, setChosen] = useState<Channel | undefined>(() =>
    initialLoginChannel(enabled, state.identifier ?? pendingLogin?.identifier, pendingLogin?.channel),
  );
  // The tenant's list may arrive after the first render, or change: keep a valid choice.
  const channel = chosen && enabled.includes(chosen) ? chosen : initialLoginChannel(enabled, identifier);
  const byEmail = channel === "EMAIL";

  async function handleSubmit(event?: FormEvent) {
    event?.preventDefault();
    setFormError(null);
    setNotFound(false);

    // Head Admin / school HR / ADMIN can't log in via the backend yet — log in locally without OTP,
    // whichever channel is selected.
    const local = normalizeIdentifier(identifier);
    const localAccount = local ? findLocalAccount(local.value) : undefined;
    if (local && localAccount) {
      setFieldError(undefined);
      signIn(localLogin(localAccount), local.value);
      writeLocalProfile(localAccount);
      navigate(ROLE_HOME[localAccount.role], { replace: true });
      return;
    }

    if (!channel) {
      setFormError("Login isn't available for this organisation right now. Please contact them.");
      return;
    }
    const normalized = normalizeIdentifier(identifier);
    const wanted = byEmail ? "email" : "phone";
    if (!normalized || normalized.kind !== wanted) {
      setFieldError(
        !identifier.trim()
          ? byEmail
            ? "Enter your email address."
            : `Enter your ${channel === "WHATSAPP" ? "WhatsApp" : "mobile"} number.`
          : byEmail
            ? "Enter a valid email address."
            : `Enter a valid ${channel === "WHATSAPP" ? "WhatsApp" : "mobile"} number.`,
      );
      return;
    }
    setFieldError(undefined);

    setSubmitting(true);
    try {
      const { sessionId } = await authApi.requestLoginOtp({ identifier: normalized.value, ...loginChannelFlags(channel) });
      setPendingLogin({ identifier: normalized.value, sessionId, channel, returnTo: state.from, forgotPin: state.forgotPin });
      navigate("/login/verify");
    } catch (error) {
      setFormError(errorMessage(error, "loginRequest"));
      setNotFound(statusOf(error) === 404);
    } finally {
      setSubmitting(false);
    }
  }

  // A device with a PIN account logs in with the PIN by default.
  if (pinAccounts.length > 0 && !state.useOtp && !state.notice) {
    return <Navigate to="/login/pin" replace state={{ from: state.from }} />;
  }

  return (
    <AuthLayout
      title={state.forgotPin ? (state.settingPin ? "Set your PIN" : "Forgot PIN") : "Log in"}
      subtitle={
        state.forgotPin
          ? `Log in with a one-time code, then set ${state.settingPin ? "your" : "a new"} PIN.`
          : enabled.length === 1
          ? `We'll send a one-time code by ${CHANNEL_LABEL[enabled[0]]}.`
          : "Choose how to receive your one-time code."
      }
      step="Step 1 of 2"
      footer={
        <>
          {pinAccounts.length > 0 && (
            <p>
              <Link to="/login/pin" state={{ from: state.from }}>
                Log in with your PIN
              </Link>
            </p>
          )}
          {signupAllowed && (
            <p>
              New here? <Link to="/signup">Create an account</Link>
            </p>
          )}
          <p>Schools join SkoolJobs through an invite from their administrator.</p>
        </>
      }
    >
      <InAppBrowserNotice />
      {pendingLogin && <ResumeCodeNotice to="/login/verify" sentTo={maskIdentifier(pendingLogin.identifier)} />}
      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        <FormAlert message={state.notice} tone="success" />
        {enabled.length > 1 && (
          <div className="segmented" role="radiogroup" aria-label="Send the code by">
            {enabled.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={channel === c}
                className={`segmented__option${channel === c ? " is-selected" : ""}`}
                onClick={() => {
                  setChosen(c);
                  setFieldError(undefined);
                  setFormError(null);
                  setNotFound(false);
                }}
                disabled={submitting}
              >
                {CHANNEL_LABEL[c]}
              </button>
            ))}
          </div>
        )}
        {byEmail ? (
          <Input
            label="Email address"
            name="identifier"
            value={identifier}
            onChange={(value: string) => {
              setIdentifier(value);
              if (fieldError) setFieldError(undefined);
            }}
            type="email"
            autoComplete="email"
            placeholder="john.doe@example.com"
            error={fieldError}
            supportingText="The email address you signed up with."
            required
            disabled={submitting}
          />
        ) : (
          <div className="field">
            <label className="field-label" htmlFor="login-identifier">
              {channel === "WHATSAPP" ? "WhatsApp number" : "Mobile number"}
            </label>
            <PhoneNumberInput
              id="login-identifier"
              name="identifier"
              value={identifier}
              onChange={(digits) => {
                setIdentifier(digits);
                if (fieldError) setFieldError(undefined);
              }}
              error={fieldError}
              supportingText={`Enter the 10-digit number (country code ${DEFAULT_COUNTRY_CODE}).${
                channel === "WHATSAPP" ? " Your WhatsApp number, or your phone number if you didn't give one." : ""
              }`}
              required
              disabled={submitting}
            />
          </div>
        )}
        <FormAlert message={formError} />
        {notFound && signupAllowed && (
          <p className="inline-hint">
            <Link to="/signup">Sign up instead</Link>
          </p>
        )}
        <Button type="submit" variant="filled" fullWidth loading={submitting} disabled={submitting}>
          Send code
        </Button>
      </form>
    </AuthLayout>
  );
}
