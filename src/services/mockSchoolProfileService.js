import { decodeJwtClaims } from "../features/auth/roles";
import { sessionStore } from "../features/auth/sessionStore";

/**
 * In-browser stand-in for the school-profile calls used by the invite flow,
 * under `npm run dev:mock` only (see schoolProfileService.js). Same response
 * shapes as the real service; profiles are kept in localStorage.
 *
 * Like the real service, the caller's school is the one whose linked invite the
 * caller accepted: links are kept here (inviteId → schoolProfileId), invites and
 * their status in mockAuthApi's store, and the caller is the mock token's subject.
 */
const PROFILES_KEY = "skooljobs_mock_school_profiles";
const LINKS_KEY = "skooljobs_mock_school_admin_invitations";
// mockAuthApi's invite store (read only here).
const INVITES_KEY = "skooljobs_mock_invites";
// schoolProfileId → [SchoolMember]; mockAuthApi's accounts, to stop a deactivated member's login.
const MEMBERS_KEY = "skooljobs_mock_school_members";
const ACCOUNTS_KEY = "skooljobs_mock_accounts";
const MEMBER_LIMIT_WITHOUT_PLAN = 3;

function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
}

function store(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage unavailable
  }
}

const loadProfiles = () => load(PROFILES_KEY, {});
const saveProfiles = (profiles) => store(PROFILES_KEY, profiles);

/** Rejects like axios does, so the pages' error handling runs unchanged. */
function httpError(status, message, code) {
  const error = new Error(message);
  error.response = { status, data: { code, message } };
  return error;
}

function accepted(schoolProfileId, message) {
  return {
    data: {
      commandId: crypto.randomUUID(),
      schoolProfileId,
      status: "ACCEPTED",
      message,
      timestamp: new Date().toISOString(),
    },
  };
}

const contactOf = (member) => (member.email || member.whatsapp || member.phone || "").toLowerCase();

/** The members of a school; an invitation accepted or revoked in signup changes them, as its events do. */
export function mockMembers(schoolProfileId) {
  const invites = new Map(load(INVITES_KEY, []).map((invite) => [invite.inviteId, invite]));
  return (load(MEMBERS_KEY, {})[schoolProfileId] || [])
    .filter((member) => member.status !== "INVITED" || invites.get(member.inviteId)?.status !== "REVOKED")
    .map((member) =>
      member.status === "INVITED" && invites.get(member.inviteId)?.status === "ACCEPTED"
        ? { ...member, status: "ACTIVE", userId: `mock-${contactOf(member)}`, joinedAt: new Date().toISOString() }
        : member,
    );
}
const saveMembers = (schoolProfileId, members) =>
  store(MEMBERS_KEY, { ...load(MEMBERS_KEY, {}), [schoolProfileId]: members });
export const mockPlacesUsed = (schoolProfileId) =>
  mockMembers(schoolProfileId).filter((member) => member.status !== "DISABLED").length;

async function requirePlace(schoolProfileId) {
  const { mockTeamLimit } = await import("./mockBillingService");
  const limit = mockTeamLimit(schoolProfileId, MEMBER_LIMIT_WITHOUT_PLAN);
  if (limit != null && mockPlacesUsed(schoolProfileId) >= limit) {
    throw httpError(409, `Your plan allows ${limit} team members besides the School Admin.`, "SCH_014");
  }
}

/** The school of the accepted, linked invite sent to the mock caller (subject `mock-<identifier>`). */
function mySchool() {
  const subject = decodeJwtClaims(sessionStore.load()?.accessToken)?.sub;
  const identifier = typeof subject === "string" && subject.startsWith("mock-") ? subject.slice(5) : null;
  const links = load(LINKS_KEY, {});
  const invite = load(INVITES_KEY, []).find(
    (candidate) =>
      candidate.status === "ACCEPTED" &&
      candidate.role === "SCHOOL_ADMIN" &&
      (candidate.target ?? "").trim().toLowerCase() === identifier &&
      links[candidate.inviteId],
  );
  if (identifier && !invite) {
    const memberOf = Object.keys(load(MEMBERS_KEY, {})).find((id) =>
      mockMembers(id).some((member) => member.userId === subject && member.status === "ACTIVE"),
    );
    if (memberOf) return { schoolProfileId: memberOf };
  }
  if (!identifier || !invite) throw httpError(404, "School Profile not found.", "SCH_006");
  return { schoolProfileId: links[invite.inviteId] };
}

export const mockSchoolProfileService = {
  /** GET /school-profiles (ADMIN): every stored profile, one page. */
  async listSchoolProfiles() {
    const content = Object.values(loadProfiles()).filter((p) => p.schoolName);
    return { data: { content, page: 0, size: content.length, totalElements: content.length, totalPages: 1 } };
  },

  async createSchoolProfile(payload) {
    const profiles = loadProfiles();
    const schoolProfileId = crypto.randomUUID();
    profiles[schoolProfileId] = { ...payload, schoolProfileId };
    saveProfiles(profiles);
    return accepted(schoolProfileId, "School Profile command accepted for processing.");
  },

  async getMySchoolProfile() {
    const { schoolProfileId } = mySchool();
    return { data: loadProfiles()[schoolProfileId] ?? { schoolProfileId } };
  },

  // schoolAdminId: the subject of whoever accepted an invite linked to this school.
  async getSchoolProfile(schoolProfileId) {
    const profile = loadProfiles()[schoolProfileId];
    if (!profile) throw httpError(404, "School Profile not found.", "SCH_006");
    const links = load(LINKS_KEY, {});
    const accepted = load(INVITES_KEY, []).find(
      (invite) => invite.status === "ACCEPTED" && links[invite.inviteId] === schoolProfileId,
    );
    const schoolAdminId = accepted ? `mock-${(accepted.target ?? "").trim().toLowerCase()}` : undefined;
    return { data: { ...profile, schoolAdminId } };
  },

  async linkSchoolAdminInvite(schoolProfileId, inviteId) {
    if (!loadProfiles()[schoolProfileId]) throw httpError(404, "School Profile not found.", "SCH_006");
    const links = load(LINKS_KEY, {});
    if (links[inviteId] && links[inviteId] !== schoolProfileId) {
      throw httpError(409, "The invitation is linked to another School Profile.", "SCH_008");
    }
    store(LINKS_KEY, { ...links, [inviteId]: schoolProfileId });
    return { status: 204, data: "" };
  },

  async updateSchoolProfile(payload) {
    const { schoolProfileId } = mySchool();
    if (payload?.schoolProfileId !== schoolProfileId) throw httpError(403, "You can only update your own school.");
    const profiles = loadProfiles();
    profiles[schoolProfileId] = { ...profiles[schoolProfileId], ...payload };
    saveProfiles(profiles);
    return accepted(schoolProfileId, "Profile saved successfully!");
  },

  async listSchoolMembers() {
    const { schoolProfileId } = mySchool();
    const links = load(LINKS_KEY, {});
    const admin = load(INVITES_KEY, []).find((i) => i.status === "ACCEPTED" && links[i.inviteId] === schoolProfileId);
    const adminId = `mock-${(admin?.target ?? "").trim().toLowerCase()}`;
    return {
      data: [{ userId: adminId, role: "SCHOOL_ADMIN", status: "ACTIVE", email: admin?.target }, ...mockMembers(schoolProfileId)],
    };
  },

  async linkSchoolMemberInvite(schoolProfileId, inviteId, details) {
    await requirePlace(schoolProfileId);
    const member = { ...details, inviteId, role: "SCHOOL_MEMBER", status: "INVITED" };
    saveMembers(schoolProfileId, [...mockMembers(schoolProfileId), member]);
    return { status: 204, data: "" };
  },

  async updateSchoolMember({ userId, status }) {
    const { schoolProfileId } = mySchool();
    const member = mockMembers(schoolProfileId).find((m) => m.userId === userId);
    if (!member) throw httpError(404, "No such member in your school.", "SCH_013");
    if (status === "ACTIVE" && member.status === "DISABLED") await requirePlace(schoolProfileId);
    saveMembers(schoolProfileId, mockMembers(schoolProfileId).map((m) => (m.userId === userId ? { ...m, status } : m)));
    const accounts = load(ACCOUNTS_KEY, {});
    const key = contactOf(member);
    store(ACCOUNTS_KEY, { ...accounts, [key]: { ...accounts[key], suspended: status === "DISABLED" } });
    return accepted(schoolProfileId, "Accepted.");
  },

  async removeSchoolMember({ inviteId }) {
    const { schoolProfileId } = mySchool();
    const members = mockMembers(schoolProfileId);
    if (!members.some((m) => m.inviteId === inviteId)) throw httpError(404, "No such member in your school.", "SCH_013");
    saveMembers(schoolProfileId, members.filter((m) => m.inviteId !== inviteId));
    return accepted(schoolProfileId, "Accepted.");
  },
};
