import { decodeJwtClaims } from "../features/auth/roles";
import { sessionStore } from "../features/auth/sessionStore";
import { mockPlanLimits, planLimitReached } from "./mockBillingService";
import { mockTeacherService } from "./mockTeacherService";

/**
 * In-browser stand-in for the applications service's invitations, under `npm run dev:mock` only
 * (see applicationService.js). Same shapes and rules (InvitationRules); a change is applied at once.
 */
const KEY = "skooljobs_mock_invitations";
const APPLICATIONS_KEY = "skooljobs_mock_applications";
const JOBS_KEY = "skooljobs_mock_server_jobs";
const ANSWER_WITHIN_DAYS = 14;

const load = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]");
  } catch {
    return [];
  }
};
const save = (key, list) => localStorage.setItem(key, JSON.stringify(list));

const claims = () => decodeJwtClaims(sessionStore.load()?.accessToken) || {};
const isTeacher = () => [].concat(claims().roles || claims().role || []).includes("TEACHER");
const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

function refuse(message, status = 400, code = "APP_014") {
  const error = new Error(message);
  error.response = { status, data: { code, message } };
  return error;
}
const accepted = (message) => ({ status: 202, data: { commandId: crypto.randomUUID(), status: "ACCEPTED", message } });

const dates = () => ({
  sent_at: new Date().toISOString(),
  expires_at: new Date(Date.now() + ANSWER_WITHIN_DAYS * 86400000).toISOString(),
});
const statusOf = (invitation) =>
  invitation.status === "PENDING" && new Date(invitation.expires_at) <= new Date() ? "EXPIRED" : invitation.status;

const CLOSED = {
  ACCEPTED: "This invitation was already accepted.",
  DECLINED: "This invitation was already declined.",
  WITHDRAWN: "This invitation was withdrawn by the school.",
  EXPIRED: "This invitation has expired.",
};

async function change(invitationId, update) {
  await delay();
  const list = load(KEY);
  const invitation = list.find((i) => i.invitation_id === invitationId);
  if (!invitation || (isTeacher() && invitation.teacher_user_id !== claims().sub)) {
    throw refuse("Invitation not found.", 404, "APP_013");
  }
  if (statusOf(invitation) !== "PENDING") throw refuse(CLOSED[statusOf(invitation)]);
  Object.assign(invitation, update(invitation));
  save(KEY, list);
  return accepted("Invitation changed.");
}

const sentThisMonth = (schoolId) => {
  const month = new Date().toISOString().slice(0, 7);
  return load(KEY).filter((i) => i.school_id === schoolId && (i.first_sent_at || i.sent_at).startsWith(month)).length;
};

const openApplication = (jobId, teacherId) =>
  load(APPLICATIONS_KEY).find(
    (a) => a.job_id === jobId && a.teacher_user_id === teacherId && a.status !== "withdrawn",
  );

export const mockInvitationService = {
  async send({ talent_id, job_id, message }) {
    await delay();
    const found = mockTeacherService.talentReference(talent_id);
    if (!found) throw refuse("This teacher can't be invited any more.", 404);
    const job = load(JOBS_KEY).find((j) => j.jobId === job_id);
    if (!job) throw refuse("Job not found.", 404);
    const allowed = (await mockPlanLimits()).invitationsPerMonth;
    if (allowed != null && sentThisMonth(job.schoolProfileId) >= allowed) {
      throw planLimitReached(`Your plan allows ${allowed} invitations a month, and they are used up.`);
    }
    if (openApplication(job_id, found.teacher_user_id)) throw refuse("This teacher has already applied to this job.");
    const list = load(KEY);
    for (const earlier of list.filter((i) => i.job_id === job_id && i.teacher_user_id === found.teacher_user_id)) {
      if (statusOf(earlier) === "PENDING") throw refuse("This teacher is already invited to this job.");
      if (statusOf(earlier) === "DECLINED") throw refuse("This teacher has declined an invitation to this job.");
    }
    const { masked_name, main_subject, experience_years, highest_qualification, city } = found.profile;
    list.unshift({
      invitation_id: crypto.randomUUID(),
      job_id,
      job_title: job.title,
      school_id: job.schoolProfileId,
      teacher_user_id: found.teacher_user_id,
      candidate: { talent_id, masked_name, main_subject, experience_years, highest_qualification, city },
      status: "PENDING",
      message: message || null,
      resend_count: 0,
      first_sent_at: new Date().toISOString(),
      ...dates(),
    });
    save(KEY, list);
    return accepted("Invitation sent.");
  },

  resend: ({ invitation_id }) => change(invitation_id, (i) => ({ ...dates(), resend_count: i.resend_count + 1 })),

  withdraw: ({ invitation_id }) => change(invitation_id, () => ({ status: "WITHDRAWN" })),

  decline: ({ invitation_id, reason }) =>
    change(invitation_id, () => ({
      status: "DECLINED",
      decline_reason: reason || null,
      responded_at: new Date().toISOString(),
    })),

  accept: ({ invitation_id, resume_id }) =>
    change(invitation_id, (invitation) => {
      const now = new Date().toISOString();
      const list = load(APPLICATIONS_KEY);
      const shared = {
        status: "admin_approved",
        admin_review: { action: "approve", notes: "Invited by the school", actioned_at: now },
        updated_at: now,
      };
      let application = list.find(
        (a) =>
          a.job_id === invitation.job_id && a.teacher_user_id === invitation.teacher_user_id && a.status !== "withdrawn",
      );
      if (!application) {
        application = {
          application_id: invitation.invitation_id,
          job_id: invitation.job_id,
          teacher_user_id: invitation.teacher_user_id,
          school_id: invitation.school_id,
          applied_date: now,
          interview_count: 0,
          resume_id,
          cover_letter_id: null,
          interviews: [],
          history: [{ event_type: "APPLIED", occurred_at: now, actor: "TEACHER", note: "Invited by the school" }],
          ...shared,
        };
        list.unshift(application);
      } else if (["submitted", "admin_rejected"].includes(application.status)) {
        Object.assign(application, shared);
      }
      save(APPLICATIONS_KEY, list);
      return { status: "ACCEPTED", responded_at: now, application_id: application.application_id };
    }),

  async search({ school_id, job_id, status, page = 1, limit = 20 } = {}) {
    await delay();
    const items = load(KEY)
      .filter((i) => (isTeacher() ? i.teacher_user_id === claims().sub : !school_id || i.school_id === school_id))
      .filter((i) => !job_id || i.job_id === job_id)
      .map(({ teacher_user_id, candidate, ...i }) => ({
        ...i,
        candidate: isTeacher() || !teacher_user_id ? null : candidate,
        status: statusOf(i),
      }))
      .filter((i) => !status || i.status === status)
      .sort((a, b) => b.sent_at.localeCompare(a.sent_at));
    return {
      status: 200,
      data: {
        success: true,
        data: items.slice((page - 1) * limit, page * limit),
        total: items.length,
        page,
        limit,
        sent_this_month: isTeacher() || !school_id ? null : sentThisMonth(school_id),
      },
    };
  },
};
