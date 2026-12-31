import { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Button } from "@cloudstrytech/ui-components";
import { authApi, isApiError } from "../../api";
import { ListRow } from "../../components/portal/ListRow";
import { PersonAvatar } from "../../components/PersonAvatar";
import pages from "../../pages/school/styles/SchoolPages.module.css";
import { errorMessage } from "../../lib/errorMessages";
import { formatDay } from "../../lib/formatDay";
import { listSchoolMembers, removeSchoolMember, updateSchoolMember } from "../../services/schoolProfileService";
import { ownContact } from "../account/ownContact";
import { showError, showSuccess, showWarning } from "../notifications/messages";
import { InviteMemberForm } from "./InviteMemberForm";
import { cancelInvitation, MEMBER_STATUS, memberName, withInvites } from "./team";
import styles from "./TeamSection.module.css";

/** A change is stored a moment after its 202. */
const STORED_AFTER_MS = 2000;

const cancelApi = {
  listInvites: () => authApi.listInvites(),
  revokeInvite: (inviteId) => authApi.revokeInvite(inviteId),
  removeSchoolMember,
};
const keyOf = (member) => member.userId || member.inviteId;
const reasonOf = (error, fallback) =>
  isApiError(error) ? errorMessage(error, "inviteManage") : error?.response?.data?.message || fallback;

/** School Admin: everyone in the school's team, inviting, and stopping or allowing a member's access. */
export function TeamSection() {
  const { schoolProfile, currentUser, billing, notifications } = useOutletContext();
  const [state, setState] = useState({ status: "loading", team: [] });
  const [reloads, setReloads] = useState(0);
  const [inviting, setInviting] = useState(false);
  const [busyKey, setBusyKey] = useState(null);
  /** Links of the invitations sent or resent on this visit: signup shows a link only then. */
  const [links, setLinks] = useState({});

  // Someone accepting an invitation arrives in the bell: read the team again then.
  const lastNotification = notifications.items[0]?.id;
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      listSchoolMembers(),
      authApi.listInvites().catch((error) => {
        console.warn("Couldn't read the invitations:", error);
        return [];
      }),
    ])
      .then(([{ data }, invites]) => {
        if (!cancelled) setState({ status: "ready", team: withInvites(data || [], invites) });
      })
      .catch((error) => {
        console.error("Failed to load the team:", error);
        if (!cancelled) setState((prev) => (prev.status === "ready" ? prev : { ...prev, status: "error" }));
      });
    return () => {
      cancelled = true;
    };
  }, [reloads, lastNotification]);

  const refreshBilling = billing.refresh;
  const reloadSoon = useCallback(() => {
    setTimeout(() => {
      setReloads((n) => n + 1);
      refreshBilling();
    }, STORED_AFTER_MS);
  }, [refreshBilling]);
  const patch = (member, changes) =>
    setState((prev) => ({
      ...prev,
      team: prev.team.flatMap((m) => (keyOf(m) !== keyOf(member) ? [m] : changes ? [{ ...m, ...changes }] : [])),
    }));

  const limit = billing.teamMemberLimit;
  const used = state.team.filter((m) => m.role !== "SCHOOL_ADMIN" && m.status !== "DISABLED").length;
  const full = limit != null && used >= limit;
  const fullText = `Your plan allows ${limit} team ${limit === 1 ? "member" : "members"}. Deactivate one, cancel an invitation or choose a bigger plan.`;

  const run = async (member, action, fallback) => {
    setBusyKey(keyOf(member));
    try {
      await action();
    } catch (error) {
      console.error("Changing the team failed:", error);
      showError(reasonOf(error, fallback));
    } finally {
      setBusyKey(null);
    }
  };

  const setAccess = (member, active) => {
    if (
      !active &&
      !window.confirm(`Deactivate ${memberName(member)}? They are logged out and can't log in or work for your school until you activate them again.`)
    ) {
      return;
    }
    void run(
      member,
      async () => {
        const status = active ? "ACTIVE" : "DISABLED";
        await updateSchoolMember({ userId: member.userId, status });
        patch(member, { status });
        showSuccess(active ? `${memberName(member)} can log in again.` : `${memberName(member)} is deactivated.`, {
          confirmedBy: "UPDATE_SCHOOL_MEMBER",
        });
        reloadSoon();
      },
      "Couldn't change the member's access. Please try again.",
    );
  };

  const resend = (member) =>
    void run(
      member,
      async () => {
        const invite = await authApi.resendInvite(member.inviteId);
        setLinks((prev) => ({ ...prev, [member.inviteId]: invite.inviteLink }));
        patch(member, { expiresAt: invite.expiresAt });
        showSuccess("The invitation is sent again. The earlier link no longer works.");
      },
      "Couldn't send the invitation again. Please try again.",
    );

  const cancel = (member) => {
    if (!window.confirm(`Cancel the invitation for ${memberName(member)}?`)) return;
    void run(
      member,
      async () => {
        if (await cancelInvitation(cancelApi, member.inviteId)) {
          patch(member, null);
          showSuccess("The invitation is cancelled.", { confirmedBy: "REMOVE_SCHOOL_MEMBER" });
        } else {
          showWarning(`${memberName(member)} has already accepted the invitation.`);
        }
        reloadSoon();
      },
      "Couldn't cancel the invitation. Please try again.",
    );
  };

  const copyLink = async (link) => {
    try {
      await navigator.clipboard.writeText(link);
      showSuccess("Invitation link copied.");
    } catch {
      showWarning(`Couldn't copy. The link is ${link}`);
    }
  };

  const onInvited = ({ member, inviteLink }) => {
    setState((prev) => ({ ...prev, team: [...prev.team, member] }));
    setLinks((prev) => ({ ...prev, [member.inviteId]: inviteLink }));
    setInviting(false);
    showSuccess(`The invitation is sent to ${memberName(member)}.`, { confirmedBy: "LINK_SCHOOL_MEMBER_INVITE" });
    reloadSoon();
  };

  const row = (stored) => {
    const me = String(stored.userId || "") === String(currentUser.id);
    // The service knows only the School Admin's id; their own name and contact are in the session.
    const own = me ? ownContact() : null;
    const member = own
      ? { ...stored, firstName: currentUser.name || stored.firstName, lastName: currentUser.name ? "" : stored.lastName,
          email: own.email, whatsapp: own.whatsapp, phone: own.mobile }
      : stored;
    const invited = member.status === "INVITED" || member.status === "EXPIRED";
    const link = links[member.inviteId];
    const numbers = member.whatsapp && member.whatsapp === member.phone
      ? [`WhatsApp / mobile ${member.phone}`]
      : [member.whatsapp && `WhatsApp ${member.whatsapp}`, member.phone && `Mobile ${member.phone}`];
    const button = (label, onClick, disabled = false) => (
      <Button type="button" variant="outlined" disabled={disabled || busyKey != null} onClick={onClick}>
        {label}
      </Button>
    );
    return (
      <ListRow
        key={keyOf(member)}
        avatar={<PersonAvatar name={memberName(member)} className={pages.avatar} />}
        title={`${memberName(member)}${me ? " (you)" : ""}`}
        status={MEMBER_STATUS[member.status] || member.status}
        lines={[
          [member.role === "SCHOOL_ADMIN" ? "School Admin" : "School Member", member.memberTitle].filter(Boolean).join(" · "),
          [member.email, ...numbers].filter(Boolean).join(" · "),
          member.status === "INVITED" && member.expiresAt && `Invitation valid until ${formatDay(member.expiresAt)}`,
          !invited && member.joinedAt && `Joined ${formatDay(member.joinedAt)}`,
        ]}
      >
        {invited && link && button("Copy link", () => void copyLink(link))}
        {member.status === "INVITED" && button("Send again", () => resend(member))}
        {invited && button("Cancel Invitation", () => cancel(member))}
        {!me && member.role !== "SCHOOL_ADMIN" && member.status === "ACTIVE" && button("Deactivate", () => setAccess(member, false))}
        {member.status === "DISABLED" && button("Activate", () => setAccess(member, true), full)}
      </ListRow>
    );
  };

  return (
    <section className={pages.section}>
      <div className={styles.head}>
        <div>
          <h2 className={pages.sectionTitle}>Team</h2>
          <p className={pages.message}>
            Members work with your school&apos;s jobs, applicants and interviews.
            {state.status === "ready" && billing.status === "ready" &&
              ` ${limit == null ? `${used} ${used === 1 ? "member" : "members"}.` : `${used} of ${limit} places used.`}`}
          </p>
        </div>
        {!inviting && (
          <Button
            type="button"
            variant="filled"
            disabled={state.status !== "ready" || full || !schoolProfile?.schoolProfileId}
            onClick={() => setInviting(true)}
          >
            Invite Member
          </Button>
        )}
      </div>
      {full && state.status === "ready" && <p className={styles.notice}>{fullText}</p>}
      {inviting && (
        <InviteMemberForm
          schoolProfileId={schoolProfile.schoolProfileId}
          team={state.team}
          onInvited={onInvited}
          onClose={() => setInviting(false)}
        />
      )}
      {state.status === "loading" && <p className={pages.message}>Loading your team…</p>}
      {state.status === "error" && (
        <p className={pages.message} role="alert">
          Couldn&apos;t load your team.{" "}
          <Button type="button" variant="text" onClick={() => setReloads((n) => n + 1)}>
            Try again
          </Button>
        </p>
      )}
      {state.status === "ready" && <div className={pages.list}>{state.team.map(row)}</div>}
    </section>
  );
}
