import { useState } from "react";
import { Button } from "@cloudstrytech/ui-components";
import { authApi, isApiError } from "../../api";
import { PhoneField } from "../../components/auth/PhoneField";
import { DEFAULT_COUNTRY_CODE, isEmail, isValidLocalNumber } from "../../lib/contact";
import { errorMessage } from "../../lib/errorMessages";
import { linkSchoolMemberInvite } from "../../services/schoolProfileService";
import { CHANNEL_LABEL } from "../tenant/otpChannels";
import { useTenant } from "../tenant/TenantContext";
import { findByContact, inviteMember, inviteTarget, memberName } from "./team";
import styles from "./TeamSection.module.css";

const api = {
  createInvite: (body) => authApi.createInvite(body),
  revokeInvite: (inviteId) => authApi.revokeInvite(inviteId),
  linkSchoolMemberInvite,
};

const NUMBER_LABEL = { WHATSAPP: "WhatsApp number", SMS: "Mobile number" };

function problemIn(values, team) {
  if (!values.firstName.trim()) return "Enter the first name.";
  if (!values.lastName.trim()) return "Enter the last name.";
  if (values.channel === "EMAIL" && !isEmail(values.email.trim())) return "Enter a valid email address.";
  if (values.channel !== "EMAIL" && !isValidLocalNumber(values.countryCode, values.number)) {
    return `Enter a 10-digit ${NUMBER_LABEL[values.channel]}.`;
  }
  const known = findByContact(team, inviteTarget(values));
  return known ? `${memberName(known)} is already in your team with this contact.` : "";
}

/** The service's reason, else a general one. */
const messageOf = (error) =>
  isApiError(error)
    ? errorMessage(error, "inviteCreate")
    : error?.response?.data?.message || "Couldn't send the invitation. Please try again.";

/** Invite a School Member by email, WhatsApp or SMS (the channels the organisation has on for invitations). */
export function InviteMemberForm({ schoolProfileId, team, onInvited, onClose }) {
  const { channels } = useTenant();
  const [values, setValues] = useState({
    firstName: "",
    lastName: "",
    memberTitle: "",
    channel: channels.invite[0] || "EMAIL",
    email: "",
    countryCode: DEFAULT_COUNTRY_CODE,
    number: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (field) => (value) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setError("");
  };
  const text = (field, label, more) => (
    <label className={styles.field}>
      <span>{label}</span>
      <input value={values[field]} maxLength={100} disabled={busy} onChange={(e) => set(field)(e.target.value)} {...more} />
    </label>
  );

  const send = async (event) => {
    event.preventDefault();
    const problem = problemIn(values, team);
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      onInvited(await inviteMember(api, schoolProfileId, values));
    } catch (err) {
      console.error("Inviting a team member failed:", err);
      setError(messageOf(err));
      setBusy(false);
    }
  };

  return (
    <form className={styles.form} noValidate onSubmit={send} aria-label="Invite a team member">
      <div className={styles.fields}>
        {text("firstName", "First name", { autoFocus: true })}
        {text("lastName", "Last name")}
        {text("memberTitle", "Job title (optional)", { placeholder: "e.g. HR Manager" })}
      </div>
      {channels.invite.length > 1 && (
        <fieldset className={styles.channels} disabled={busy}>
          <legend>Send the invitation by</legend>
          {channels.invite.map((channel) => (
            <label key={channel}>
              <input
                type="radio"
                name="member-channel"
                checked={values.channel === channel}
                onChange={() => set("channel")(channel)}
              />
              {CHANNEL_LABEL[channel]}
            </label>
          ))}
        </fieldset>
      )}
      <div className={styles.fields}>
        {values.channel === "EMAIL" ? (
          text("email", "Email address", { type: "email", placeholder: "name@school.in" })
        ) : (
          <PhoneField
            label={NUMBER_LABEL[values.channel]}
            name="member-number"
            countryCode={values.countryCode}
            number={values.number}
            onCountryCodeChange={set("countryCode")}
            onNumberChange={set("number")}
            disabled={busy}
          />
        )}
      </div>
      <p className={styles.hint}>They create their login with a code sent to this contact, and then join your school.</p>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.formActions}>
        <Button type="button" variant="text" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" variant="filled" loading={busy} disabled={busy}>
          Send Invitation
        </Button>
      </div>
    </form>
  );
}
