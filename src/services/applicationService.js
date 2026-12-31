import {
    CommandsApi,
    Configuration,
    QueriesApi,
} from "@skooljobs/application-api";
import { serviceHttp } from "../api/httpClient";
import { API_BASE_PATHS } from "./apiConfig";
import { mockApiEnabled } from "../api";
import { mockApplicationService } from "./mockApplicationService";
import { mockInvitationService } from "./mockInvitationService";

const configuration = new Configuration({
    basePath: API_BASE_PATHS.application,
});

const commandsApi = new CommandsApi(configuration, undefined, serviceHttp);
const queriesApi = new QueriesApi(configuration, undefined, serviceHttp);

// Under `npm run dev:mock` every call goes to the in-browser mockApplicationService.

// --- Commands (all return CommandAcceptedResponse: { commandId, status, message }) ---

// POST /applications — { job_id, resume_id, cover_letter_id? }
export const applyToJob = async (payload) => {
    if (mockApiEnabled) return mockApplicationService.applyToJob(payload);
    return commandsApi.applyToJob(payload);
};

// POST /applications/withdraw — { application_id }
export const withdrawApplication = async (applicationId) => {
    if (mockApiEnabled) return mockApplicationService.withdrawApplication({ application_id: applicationId });
    return commandsApi.withdrawApplication({ application_id: applicationId });
};

// The next two endpoints are newer than the published @skooljobs/application-api client: called
// directly with the same base path, axios instance and headers until it is regenerated.

// POST /applications/review/batch (ADMIN) — { application_ids (1–100), action: "approve"|"reject",
// notes } (notes = the reason, required to reject). approve shares them with the job's school.
// → { accepted: [id], refused: [{ application_id, code, message }] }
export const reviewApplications = async (payload) => {
    if (mockApiEnabled) return mockApplicationService.reviewApplications(payload);
    return serviceHttp.post(`${API_BASE_PATHS.application}/applications/review/batch`, payload);
};

// POST /applications/history (ADMIN) — { application_id } → { data: [{ event_type, occurred_at, actor, note, interview }] }
export const getApplicationHistory = async (applicationId) => {
    if (mockApiEnabled) return mockApplicationService.getApplicationHistory({ application_id: applicationId });
    return serviceHttp.post(`${API_BASE_PATHS.application}/applications/history`, { application_id: applicationId });
};

// POST /applications/review — { application_id, action: "approve"|"reject", notes? } (ADMIN)
export const reviewApplication = async (payload) => {
    if (mockApiEnabled) return mockApplicationService.reviewApplication(payload);
    return commandsApi.reviewApplication(payload);
};

// POST /applications/status — { application_id, status, school_notes? }
export const setApplicationStatus = async (payload) => {
    if (mockApiEnabled) return mockApplicationService.setApplicationStatus(payload);
    return commandsApi.setApplicationStatus(payload);
};

// POST /applications/interview/schedule — ScheduleInterviewCommand
export const scheduleInterview = async (payload) => {
    if (mockApiEnabled) return mockApplicationService.scheduleInterview(payload);
    return commandsApi.scheduleInterview(payload);
};

// POST /applications/interview/update — UpdateInterviewCommand
export const updateInterview = async (payload) => {
    if (mockApiEnabled) return mockApplicationService.updateInterview(payload);
    return commandsApi.updateInterview(payload);
};

// --- Queries ---

// POST /applications/get — { application_id } -> ApplicationResponse
export const getApplication = async (applicationId) => {
    if (mockApiEnabled) return mockApplicationService.getApplication({ application_id: applicationId });
    return queriesApi.getApplication({ application_id: applicationId });
};

// POST /applications/search — ListApplicationsQuery -> ApplicationListResponse
export const listApplications = async (query = {}) => {
    if (mockApiEnabled) return mockApplicationService.listApplications(query);
    return queriesApi.listApplications(query);
};

// POST /applications/interviews/search — ListInterviewsQuery -> InterviewListResponse
// ({ school_id?, teacher_user_id?, job_id?, status?, from_date?, to_date?, page?, limit? }).
export const listInterviews = async (query = {}) => {
    if (mockApiEnabled) return mockApplicationService.listInterviews(query);
    return queriesApi.listInterviews(query);
};

// --- Invitations: a school invites a teacher from the talent pool to apply ---
// Newer than the published @skooljobs/application-api client: called directly, like the ones above.
// The changes answer 202 CommandAcceptedResponse; 400 with the reason when it isn't possible.
const invitations = (action, payload) =>
    mockApiEnabled
        ? mockInvitationService[action](payload)
        : serviceHttp.post(`${API_BASE_PATHS.application}/invitations/${action}`, payload);

// School: { talent_id, job_id, message? }
export const sendInvitation = (payload) => invitations("send", payload);
export const resendInvitation = (invitationId) => invitations("resend", { invitation_id: invitationId });
export const withdrawInvitation = (invitationId) => invitations("withdraw", { invitation_id: invitationId });

// Teacher: { invitation_id, resume_id } becomes an application the school sees at once.
export const acceptInvitation = (payload) => invitations("accept", payload);
// { invitation_id, reason? }
export const declineInvitation = (payload) => invitations("decline", payload);

// { status?, job_id?, page?, limit? } → { data: [JobInvitation], total }: the caller's own.
export const listInvitations = (query = {}) => invitations("search", query);
