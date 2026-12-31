import { toE164 } from "../../lib/contact";

/** SchoolMember.status (school-profile) → the text on the page. */
export const MEMBER_STATUS = { ACTIVE: "Active", INVITED: "Invited", DISABLED: "Deactivated", EXPIRED: "Invitation expired" };

const clean = (value) => String(value ?? "").trim().toLowerCase();
export const memberName = (m) => [m.firstName, m.lastName].filter(Boolean).join(" ") || m.email || m.whatsapp || m.phone || "Team member";

/**
 * The team with what signup knows of the open invitations: status EXPIRED and `expiresAt`.
 * `invites`: GET /invites, or [] when it couldn't be read.
 */
export function withInvites(team, invites) {
  const byId = new Map(invites.map((invite) => [invite.inviteId, invite]));
  return team.map((member) => {
    const invite = member.status === "INVITED" ? byId.get(member.inviteId) : null;
    if (!invite) return member;
    const expired = invite.status === "EXPIRED" || (invite.expiresAt && new Date(invite.expiresAt) < new Date());
    return { ...member, expiresAt: invite.expiresAt, status: expired ? "EXPIRED" : member.status };
  });
}

/** Someone in the team who already has this email or number. */
export const findByContact = (team, contact) =>
  team.find((m) => [m.email, m.whatsapp, m.phone].some((value) => value && clean(value) === clean(contact)));

/** Where the invitation goes: the email address, or the number with its country code. */
export const inviteTarget = ({ channel, email, countryCode, number }) =>
  channel === "EMAIL" ? clean(email) : toE164(countryCode, number);

/**
 * Invites a School Member: signup creates and sends the invitation, school-profile ties it to the
 * school. When it can't be tied the invitation is taken back, so nobody gets an account without a school.
 */
export async function inviteMember(api, schoolProfileId, values) {
  const target = inviteTarget(values);
  const person = { firstName: values.firstName.trim(), lastName: values.lastName.trim() };
  const invite = await api.createInvite({ role: "SCHOOL_MEMBER", channel: values.channel, target, ...person });
  const details = {
    ...person,
    memberTitle: values.memberTitle.trim() || undefined,
    email: values.channel === "EMAIL" ? target : undefined,
    phone: values.channel === "EMAIL" ? undefined : target,
    whatsapp: values.channel === "WHATSAPP" ? target : undefined,
  };
  try {
    await api.linkSchoolMemberInvite(schoolProfileId, invite.inviteId, details);
  } catch (error) {
    await api.revokeInvite(invite.inviteId).catch((e) => console.error("Couldn't take the invitation back:", e));
    throw error;
  }
  const member = { ...details, inviteId: invite.inviteId, role: "SCHOOL_MEMBER", status: "INVITED", expiresAt: invite.expiresAt };
  return { member, inviteLink: invite.inviteLink };
}

/** Cancels an open or expired invitation. False when the person has accepted it in the meantime. */
export async function cancelInvitation(api, inviteId) {
  const invite = (await api.listInvites()).find((i) => i.inviteId === inviteId);
  if (invite?.status === "ACCEPTED") return false;
  if (invite?.status === "PENDING") await api.revokeInvite(inviteId);
  await api.removeSchoolMember({ inviteId }).catch((error) => {
    // Already gone: signup's "invite revoked" event was faster.
    if (error?.response?.status !== 404) throw error;
  });
  return true;
}
