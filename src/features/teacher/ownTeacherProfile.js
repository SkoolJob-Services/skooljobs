import { useCallback, useEffect, useRef, useState } from "react";
import { PROFILE_REFRESH } from "../../lib/profileRefresh";
import { getOwnTeacherProfile } from "../../services/teacherprofileService";
import { config } from "../../config/env";
import { highestQualification } from "../../lib/teacherProfileValidation";

// GET /teachers/me returns the Teacher contract. Its field names are mixed (some snake_case
// via @JsonProperty, some plain camelCase), so every field is read in both spellings.
const pick = (obj, ...keys) => {
  if (!obj) return undefined;
  for (const key of keys) {
    const value = obj[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return undefined;
};
const list = (obj, ...keys) => {
  const value = pick(obj, ...keys);
  return Array.isArray(value) ? value : [];
};

/** The /teachers/me response in the shape the dashboard uses. */
export function normalizeTeacherProfile(data) {
  if (!data) return null;
  const contact = pick(data, "contact") || {};
  const address = pick(data, "address") || {};
  const firstName = pick(data, "first_name", "firstName") || "";
  const lastName = pick(data, "last_name", "lastName") || "";
  return {
    teacherId: pick(data, "teacher_id", "teacherId"),
    title: pick(data, "title"),
    age: pick(data, "age"),
    firstName,
    lastName,
    fullName: [firstName, lastName].filter(Boolean).join(" "),
    email: pick(contact, "primary_email", "primaryEmail"),
    mobile: pick(contact, "mobile"),
    whatsapp: pick(contact, "whatsapp"),
    city: pick(address, "city"),
    mainSubject: pick(data, "main_subject", "mainSubject"),
    currentJobTitle: pick(data, "current_job_title", "currentJobTitle"),
    highestQualification1: pick(data, "highest_qualification_1", "highestQualification1"),
    highestQualification2: pick(data, "highest_qualification_2", "highestQualification2"),
    photoUrl: pick(data, "profile_photo_url", "profilePhotoUrl"),
    summary: pick(data, "summary"),
    dob: pick(data, "dob"),
    languages: list(data, "languages"),
    qualifications: list(data, "qualifications"),
    experiences: list(data, "experiences"),
    achievements: list(data, "achievements"),
    resumes: list(data, "resumes"),
    resumeTemplates: list(data, "resume_templates"),
    savedJobs: list(data, "saved_jobs", "savedJobs"),
    // "Schools can find me": off until the teacher turned it on.
    profileVisible: pick(data, "isProfileVisible", "is_profile_visible") === true,
    profileScore: pick(data, "profile_score", "profileScore"),
  };
}

const year = (date) => (date ? String(date).slice(0, 4) : "");

/**
 * Copy of the teacher's real profile stored on an application, so the school sees the applicant's
 * actual details (there is no API yet that lets a school read a teacher's profile by id).
 * Only what the teacher has filled in: nothing is made up.
 */
export function applicantSnapshot(profile, { displayName = "", currentUser = {} } = {}) {
  const p = profile || normalizeTeacherProfile({});
  const qualifications = p.qualifications.map((q) => ({
    degree: pick(q, "degree", "course") || "",
    school: pick(q, "college", "school_name", "schoolName", "university") || "",
    university: pick(q, "university") || "",
    year: pick(q, "year_passed", "yearPassed") || "",
    score: pick(q, "percentage") || "",
  }));
  const experiences = p.experiences.map((e) => {
    const start = pick(e, "start_date", "startDate");
    const end = pick(e, "end_date", "endDate");
    const current = !!pick(e, "is_current_employer", "isCurrentEmployer");
    return {
      jobTitle: pick(e, "post_held", "postHeld") || "",
      schoolName: pick(e, "school_name", "schoolName") || "",
      startYear: year(start),
      endYear: current ? "Present" : year(end),
      details: pick(e, "details") || "",
      startDate: start || "",
      endDate: end || "",
      currentEmployer: current,
    };
  });
  const achievements = p.achievements.map((a) => ({
    name: pick(a, "name", "type") || "",
    year: pick(a, "year") || "",
    by: pick(a, "issued_by", "issuedBy") || "",
  }));
  return {
    name: p.fullName || displayName,
    title: p.title || "",
    firstName: p.firstName || "",
    lastName: p.lastName || "",
    email: p.email || currentUser.email || "",
    phone: p.mobile || currentUser.phone || "",
    city: p.city || "",
    age: p.age != null ? String(p.age) : "",
    mainSubject: p.mainSubject || "",
    currentJob: p.currentJobTitle || "",
    highestDegree: p.highestQualification1 || highestQualification(qualifications)?.degree || "",
    university: highestQualification(qualifications)?.university || "",
    summary: p.summary || "",
    qualifications,
    experiences,
    achievements,
  };
}

/** Total years of experience from a snapshot's experiences (one decimal), or "". */
export function experienceYears(experiences = []) {
  const years = experiences.reduce((sum, e) => {
    if (!e.startDate) return sum;
    const end = e.currentEmployer || !e.endDate ? new Date() : new Date(e.endDate);
    return sum + Math.max(0, (end - new Date(e.startDate)) / (365 * 24 * 60 * 60 * 1000));
  }, 0);
  return years > 0 ? `${years.toFixed(1)} years` : "";
}

// What makes a complete teacher profile: each item is one equal share of 100%.
// `section`: the My Profile tab where it is filled in.
const COMPLETION_ITEMS = [
  { label: "Add your name", section: "basic", done: (p) => p.firstName && p.lastName },
  { label: "Add your email", section: "contact", done: (p) => p.email },
  { label: "Add your mobile number", section: "contact", done: (p) => p.mobile },
  { label: "Add your photo", section: "basic", done: (p) => p.photoUrl },
  { label: "Add your date of birth", section: "basic", done: (p) => p.dob },
  { label: "Add your city", section: "contact", done: (p) => p.city },
  { label: "Choose your main subject", section: "basic", done: (p) => p.mainSubject },
  { label: "Choose your highest qualification", section: "basic", done: (p) => p.highestQualification1 },
  { label: "Write your professional write-up", section: "basic", done: (p) => p.summary },
  { label: "Add the languages you speak", section: "basic", done: (p) => p.languages.length > 0 },
  { label: "Add a qualification", section: "qualification", done: (p) => p.qualifications.length > 0 },
  { label: "Add teaching experience", section: "experience", done: (p) => p.experiences.length > 0 },
];

/** What is still missing for 100%: [{ label, section }]; empty until the profile is loaded. */
export const missingProfileItems = (profile) =>
  profile ? COMPLETION_ITEMS.filter((item) => !item.done(profile)).map(({ label, section }) => ({ label, section })) : [];

/** Profile strength 0–100: the backend's profile_score when it sends one, else computed. */
export function profileCompletion(profile) {
  if (!profile) return 0;
  const score = Number(profile.profileScore);
  if (Number.isFinite(score) && score > 0) return Math.min(100, Math.round(score));
  const done = COMPLETION_ITEMS.filter((item) => item.done(profile)).length;
  return Math.round((done / COMPLETION_ITEMS.length) * 100);
}

/** Input for computeJobMatch (lib/jobMatch.js) built from the backend profile. */
export function toMatchProfile(profile) {
  if (!profile) return null;
  return {
    teacherData: {
      mainSubject: profile.mainSubject,
      highestQualificationOne: profile.highestQualification1,
      highestQualificationTwo: profile.highestQualification2,
    },
    qualifications: profile.qualifications.map((q) => ({ degree: pick(q, "degree") })),
    experiences: profile.experiences.map((e) => ({
      startDate: pick(e, "start_date", "startDate"),
      endDate: pick(e, "end_date", "endDate"),
      currentEmployer: pick(e, "is_current_employer", "isCurrentEmployer"),
    })),
  };
}

/** `npm run dev:mock` has no teacher-profile service: a profile from the signed-in user. */
function mockProfile() {
  let user = {};
  try {
    user = JSON.parse(localStorage.getItem("currentUser") || "{}");
  } catch {
    /* ignore */
  }
  return normalizeTeacherProfile({
    teacher_id: user.id,
    first_name: user.firstName || user.name?.split(" ")[0],
    last_name: user.lastName,
    contact: { primary_email: user.email, mobile: user.phone },
    profile_photo_url: user.profilePhoto,
  });
}

// ---- one shared GET /teachers/me ----------------------------------------------------------
//
// The layout, the profile page and Settings all need the profile. They share one request (a
// read already on its way is reused) and its result (kept CACHE_MS, per user), and every fresh
// read is pushed to all of them, so the API is not called once per screen.

const CACHE_MS = 60_000;
let cached = null; // { userId, data, at }
let inFlight = null; // { userId, promise }
const listeners = new Set();

const currentUserId = () => {
  try {
    return JSON.parse(localStorage.getItem("currentUser") || "{}").id || null;
  } catch {
    return null;
  }
};

function publish(data) {
  listeners.forEach((listener) => listener(data));
}

/**
 * The signed-in teacher's GET /teachers/me data. `fresh: true` skips the cached copy (after a
 * save, on a notification); a request already on its way is shared either way. Rejects like
 * the API (404 while the profile doesn't exist yet).
 */
export function fetchOwnTeacherProfile({ fresh = false } = {}) {
  const userId = currentUserId();
  if (!fresh && cached && cached.userId === userId && Date.now() - cached.at < CACHE_MS) {
    return Promise.resolve(cached.data);
  }
  if (inFlight && inFlight.userId === userId) return inFlight.promise;
  const promise = getOwnTeacherProfile()
    .then(({ data }) => {
      cached = { userId, data, at: Date.now() };
      publish(data);
      return data;
    })
    .finally(() => {
      if (inFlight?.promise === promise) inFlight = null;
    });
  inFlight = { userId, promise };
  return promise;
}

/** Profile data read elsewhere (e.g. by a refresh loop): store it and show it everywhere. */
export function shareOwnTeacherProfile(data) {
  if (!data) return;
  cached = { userId: currentUserId(), data, at: Date.now() };
  publish(data);
}

/** Called with every fresh profile; returns the unsubscribe function. */
export function subscribeOwnTeacherProfile(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Right after signup the profile is still being created from the signup event (Kafka), so a
// 404 is retried (PROFILE_REFRESH: VITE_PROFILE_REFRESH_DELAY_MS × VITE_PROFILE_REFRESH_ATTEMPTS).

/**
 * The signed-in teacher's own profile from GET /teachers/me (shared, see fetchOwnTeacherProfile).
 * Returns { profile, raw, status: "loading" | "ready" | "missing" | "error", error, refresh, apply }.
 */
export function useOwnTeacherProfile() {
  const [state, setState] = useState(() =>
    config.useMockApi
      ? { profile: mockProfile(), raw: null, status: "ready", error: null }
      : { profile: null, raw: null, status: "loading", error: null },
  );
  const run = useRef(0);

  const load = useCallback(async (fresh = false) => {
    if (config.useMockApi) return;
    const current = ++run.current;
    for (let attempt = 0; ; attempt += 1) {
      try {
        // Fresh reads also reach every screen through the subscription below; a cached copy
        // is only returned here.
        const data = await fetchOwnTeacherProfile({ fresh: fresh || attempt > 0 });
        if (current === run.current) {
          setState({ profile: normalizeTeacherProfile(data), raw: data, status: "ready", error: null });
        }
        return;
      } catch (error) {
        if (current !== run.current) return;
        const notFound = error?.response?.status === 404;
        // Right after signup the profile is created a moment later: read again, waiting
        // PROFILE_REFRESH.delayMs, at most PROFILE_REFRESH.attempts more times.
        if (notFound && attempt < PROFILE_REFRESH.attempts) {
          await new Promise((resolve) => setTimeout(resolve, PROFILE_REFRESH.delayMs));
          if (current !== run.current) return;
          continue;
        }
        if (!notFound) console.error("Failed to load teacher profile:", error);
        setState({ profile: null, raw: null, status: notFound ? "missing" : "error", error });
        return;
      }
    }
  }, []);

  useEffect(() => {
    if (config.useMockApi) return undefined;
    const unsubscribe = subscribeOwnTeacherProfile((data) =>
      setState({ profile: normalizeTeacherProfile(data), raw: data, status: "ready", error: null }),
    );
    // The fetch runs outside the effect body; state is only set from its callbacks.
    const timer = setTimeout(() => load(false), 0);
    return () => {
      unsubscribe();
      clearTimeout(timer);
      run.current += 1;
    };
  }, [load]);

  /** Read the profile again from the server (the dashboard's refresh button). */
  const refresh = useCallback(() => {
    setState((prev) => ({ ...prev, status: prev.profile ? prev.status : "loading" }));
    load(true);
  }, [load]);

  /** Show a profile just read elsewhere (GET /teachers/me data), without reading it again. */
  const apply = useCallback((data) => shareOwnTeacherProfile(data), []);

  return { ...state, refresh, apply };
}
