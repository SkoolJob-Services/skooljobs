import { mockPlanLimits, planLimitReached } from "./mockBillingService";

/**
 * In-browser stand-in for the teacher-profile calls of Admin → Teachers, under
 * `npm run dev:mock` only (see teacherprofileService.js). Same response shapes as the
 * real service (Teacher JSON: snake_case fields, camelCase teacherId); teachers are
 * kept in localStorage and seeded with a few samples the first time.
 */
const TEACHERS_KEY = "skooljobs_mock_teachers";

const SAMPLES = [
  {
    teacherId: "6f1c2a3e-1111-4a1b-9c1d-000000000001",
    title: "Ms",
    first_name: "Ananya",
    last_name: "Sharma",
    main_subject: "Mathematics",
    current_job_title: "TGT Mathematics",
    highest_qualification_1: "M.Sc Mathematics",
    highest_qualification_2: "B.Ed",
    nationality: "Indian",
    summary: "Mathematics teacher with 6 years of CBSE experience.",
    status: "ACTIVE",
    profile_verified: true,
    isProfileVisible: true,
    talent_id: "9a1c2a3e-1111-4a1b-9c1d-000000000001",
    experiences: [{ start_date: "2020-06-01", is_current_employer: true }],
    contact: { mobile: "+919876500001", primary_email: "ananya.sharma@example.com" },
    address: { city: "Bhopal", state: "Madhya Pradesh", pin_code: "462001" },
  },
  {
    teacherId: "6f1c2a3e-2222-4a1b-9c1d-000000000002",
    title: "Mr",
    first_name: "Rahul",
    last_name: "Verma",
    main_subject: "Physics",
    current_job_title: "PGT Physics",
    highest_qualification_1: "M.Sc Physics",
    nationality: "Indian",
    status: "ACTIVE",
    isProfileVisible: true,
    talent_id: "9a1c2a3e-2222-4a1b-9c1d-000000000002",
    experiences: [{ start_date: "2023-06-01", is_current_employer: true }],
    contact: { mobile: "+919876500002", primary_email: "rahul.verma@example.com" },
    address: { city: "Indore", state: "Madhya Pradesh", pin_code: "452001" },
  },
  {
    teacherId: "6f1c2a3e-3333-4a1b-9c1d-000000000003",
    title: "Mrs",
    first_name: "Priya",
    last_name: "Nair",
    main_subject: "English",
    current_job_title: "Primary Teacher",
    highest_qualification_1: "M.A English",
    nationality: "Indian",
    status: "INACTIVE",
    contact: { mobile: "+919876500003", primary_email: "priya.nair@example.com" },
    address: { city: "Ujjain", state: "Madhya Pradesh" },
  },
];

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(TEACHERS_KEY) || "null");
    if (Array.isArray(saved)) return saved;
  } catch {
    // damaged: start again from the samples
  }
  const seeded = SAMPLES.map((t) => ({ ...t, createdAt: new Date().toISOString() }));
  save(seeded);
  return seeded;
}

function save(list) {
  try {
    localStorage.setItem(TEACHERS_KEY, JSON.stringify(list));
  } catch {
    // storage unavailable
  }
}

const delay = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms));
const accepted = (message) => ({ status: 202, data: { commandId: crypto.randomUUID(), status: "ACCEPTED", message } });
const has = (text, query) => !query || String(text || "").toLowerCase().includes(String(query).toLowerCase());

/** Like TalentProfileTransformer: nothing that tells who it is. */
const masked = (t) => {
  const initials = [t.first_name, t.last_name].filter(Boolean).map((name) => `${name[0].toUpperCase()}.`).join(" ");
  const days = (t.experiences || []).reduce((sum, e) => {
    const end = e.is_current_employer || !e.end_date ? new Date() : new Date(e.end_date);
    return e.start_date ? sum + Math.max(0, (end - new Date(e.start_date)) / 86400000) : sum;
  }, 0);
  return {
    talent_id: t.talent_id,
    masked_name: initials ? [t.title, initials].filter(Boolean).join(" ") : "Teacher",
    main_subject: t.main_subject || null,
    additional_subjects: t.additional_subjects || [],
    current_job_title: t.current_job_title || null,
    highest_qualification: t.highest_qualification_1 || null,
    experience_years: Math.floor(days / 365),
    city: t.address?.city || null,
    state: t.address?.state || null,
    profile_verified: t.profile_verified === true,
  };
};
const inPool = (t) => t.status === "ACTIVE" && t.isProfileVisible === true && t.talent_id;

export const mockTeacherService = {
  async searchTalentPool({ subject, city, min_experience, text, verified_only, page = 1, limit = 20 } = {}) {
    await delay();
    if ((await mockPlanLimits()).talentPool === false) throw planLimitReached("The Talent Pool isn't part of your plan.");
    const subjects = (p) => [p.main_subject, ...p.additional_subjects].join(" ");
    const found = load()
      .filter(inPool)
      .map(masked)
      .filter(
        (p) =>
          has(subjects(p), subject) &&
          has(p.city, city) &&
          p.experience_years >= (Number(min_experience) || 0) &&
          (!verified_only || p.profile_verified) &&
          has([subjects(p), p.highest_qualification, p.current_job_title, p.city, p.state].join(" "), text),
      )
      .sort((a, b) => b.profile_verified - a.profile_verified || b.experience_years - a.experience_years);
    return {
      status: 200,
      data: { data: found.slice((page - 1) * limit, page * limit), total: found.length, page, limit },
    };
  },

  /** Only for mockInvitationService: who a talent_id is. */
  talentReference(talentId) {
    const teacher = load().find((t) => inPool(t) && t.talent_id === talentId);
    return teacher ? { teacher_user_id: teacher.teacherId, profile: masked(teacher) } : null;
  },

  async setProfileVisible(teacherId, visible, profile = {}) {
    await delay();
    const list = load();
    let own = list.find((t) => t.teacherId === String(teacherId));
    if (!own) {
      own = {
        teacherId: String(teacherId),
        first_name: profile.firstName,
        last_name: profile.lastName,
        main_subject: profile.mainSubject,
        address: { city: profile.city },
        status: "ACTIVE",
      };
      list.unshift(own);
    }
    own.isProfileVisible = visible;
    if (visible) own.talent_id ||= crypto.randomUUID();
    save(list);
    return accepted("Update teacher command accepted.");
  },

  async searchTeachers({ name, subject, city, qualification, status } = {}) {
    await delay();
    const list = load().filter(
      (t) =>
        has([t.first_name, t.middle_name, t.last_name].filter(Boolean).join(" "), name) &&
        has([t.main_subject, ...(t.additional_subjects || [])].join(" "), subject) &&
        has(t.address?.city, city) &&
        has([t.highest_qualification_1, t.highest_qualification_2].join(" "), qualification) &&
        // Like the service: deleted profiles only when asked for.
        (status ? t.status === status : t.status !== "DELETED"),
    );
    return { status: 200, data: list };
  },

  async createTeacher(teacher) {
    await delay();
    const list = load();
    list.unshift({ ...teacher, teacherId: crypto.randomUUID(), createdAt: new Date().toISOString() });
    save(list);
    return accepted("Create teacher command accepted.");
  },

  async updateTeacher(teacher) {
    await delay();
    const list = load();
    const index = list.findIndex((t) => t.teacherId === teacher.teacherId);
    if (index < 0) {
      const error = new Error("Teacher not found.");
      error.response = { status: 404, data: { code: "TEACHER_NOT_FOUND", message: "Teacher not found." } };
      throw error;
    }
    const changes = { ...teacher };
    delete changes.updated_sections;
    list[index] = { ...list[index], ...changes, updatedAt: new Date().toISOString() };
    save(list);
    return accepted("Update teacher command accepted.");
  },

  async getTeachersByIds(ids) {
    await delay();
    const wanted = new Set(ids.map(String));
    return { status: 200, data: load().filter((t) => wanted.has(String(t.teacherId))) };
  },

  /** delete / deactivate / activate: only the status changes (the login status lives in signup). */
  async setStatus(teacherId, status) {
    await delay();
    const list = load();
    const index = list.findIndex((t) => t.teacherId === teacherId);
    if (index >= 0) {
      list[index] = { ...list[index], status, updatedAt: new Date().toISOString() };
      save(list);
    }
    return accepted(`Teacher status ${status} accepted.`);
  },
};
