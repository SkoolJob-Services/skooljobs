import { useMemo, useRef, useState, useEffect } from "react";
import { EmptyValue, EMPTY_TEXT } from "../../components/EmptyValue";
import { refreshAfterSave, saveStartedAt } from "../../lib/profileRefresh";
import {
  fetchOwnTeacherProfile,
  profileCompletion,
  useOwnTeacherProfile,
} from "../../features/teacher/ownTeacherProfile";
import { useNavigate, useSearchParams } from "react-router-dom";
import "@cloudstrytech/ui-components/styles.css";
import { Button, Input, Select } from "@cloudstrytech/ui-components";
import {
  Award,
  BookOpen,
  BriefcaseBusiness,
  CheckCircle2,
  Eye,
  FileText,
  GraduationCap,
  MapPin,
  Menu,
  Phone,
  RotateCcw,
  Sparkles,
  Trophy,
  Upload,
  User,
  X,
  Wand2,
  UserRound,
} from "lucide-react";
import SelectOrOther from "../../components/ui/SelectOrOther";
import { UndoAiButton } from "../../components/UndoAiButton";
import { NumericInput } from "../../components/NumericInput";
import { PercentageInput } from "../../components/PercentageInput";
import { editedSinceGenerated, useUndoHistory } from "../../lib/useUndoHistory";
import { pinStateMap } from "../../lib/teacherdata";
import qualificationOptionsRaw from "../../../dropdown/Teacher_module/qualifications.json";
import experienceOptionsRaw from "../../../dropdown/Teacher_module/experience.json";
import common from "../../../dropdown/common/common.json";
import myprofile from "../../../dropdown/Teacher_module/myprofile.json";
import styles from "./styles/TeacherProfile.module.css";
import { toOptions, toOptionsMap } from "../../lib/selectOptions";
import { useImageUpload } from "../../lib/useImageUpload";
import {
  DOCUMENT_TYPES,
  documentIdOf,
  downloadDocument,
  uploadDocumentRef,
} from "../../services/documentService";
import { DocumentImage } from "../../components/DocumentImage";
import { PersonAvatar } from "../../components/PersonAvatar";
import { PhoneNumberInput } from "../../components/PhoneNumberInput";
import {
  NAME_MAX_LENGTH,
  QUALIFICATION_HIGHER,
  QUALIFICATION_SCHOOL,
  formatDisplayDate,
  formatPercentage,
  highestQualification,
  rankedQualifications,
  pinLookupFrom,
  qualificationLevel,
  validateAchievementYear,
  validateAddress,
  validateDob,
  validateExperience,
  validateLanguages,
  validateLocation,
  validateMobile,
  validateName,
  validateQualification,
} from "../../lib/teacherProfileValidation";
import { validateText, validateFields } from "../../lib/textValidation";
import {
  updateTeacherProfile,
} from "../../services/teacherprofileService";
import { BUILTIN_TEMPLATES, cloneStyle, defaultStyleFor, normalizeFieldVisibility } from "../../features/teacher/resumeBuilder/resumeTemplates";
import { buildResumeHtmlDocument, generateResumeText } from "../../features/teacher/resumeBuilder/resumeDocument";
import { useResumeBuilderStorage } from "../../features/teacher/resumeBuilder/useResumeBuilderStorage";
import ResumeBuilderStudio from "../../features/teacher/resumeBuilder/ResumeBuilderStudio";

import { formatIndianNumber } from "../../lib/formatMoney";
const { coursesByDegree: coursesByDegreeRaw, ...qualificationOptionsFlatRaw } =
  qualificationOptionsRaw;
const qualificationOptions = {
  ...toOptionsMap(qualificationOptionsFlatRaw),
  coursesByDegree: toOptionsMap(coursesByDegreeRaw),
};
const experienceOptions = toOptionsMap(experienceOptionsRaw);

const { Language: languageOptionsRaw, Nationality: nationalitiesRaw } = common;
const languageOptions = toOptions(languageOptionsRaw);
const nationalities = toOptions(nationalitiesRaw);

const {
  Title: TITLES_RAW,
  Current_job_title: CURRENT_JOB_TITLES_RAW,
  Main_subject: MAIN_SUBJECTS_RAW,
  Additional_subject: ALL_ADDITIONAL_SUBJECTS,
  Class: CLASSES_TAUGHT_RAW,
  Language_proficiency: languageStatusesRaw,
  Achievement_award_type: AWARD_TYPES_RAW,
  Achievement_course_type: COURSE_TYPES_RAW,
  Resume_format: RESUME_FORMATS_RAW,
  Cover_letter_sample_jobs: SAMPLE_JOB_OPENINGS_RAW,
} = myprofile;

const TITLES = toOptions(TITLES_RAW);
const CURRENT_JOB_TITLES = toOptions(CURRENT_JOB_TITLES_RAW);
const MAIN_SUBJECTS = toOptions(MAIN_SUBJECTS_RAW);
const CLASSES_TAUGHT = toOptions(CLASSES_TAUGHT_RAW);
const languageStatuses = toOptions(languageStatusesRaw);
const AWARD_TYPES = toOptions(AWARD_TYPES_RAW);
const COURSE_TYPES = toOptions(COURSE_TYPES_RAW);
// The CV Builder writes PDF (printable) or plain text; DOCX only comes from an uploaded file.
const CREATED_RESUME_FORMATS = toOptions(RESUME_FORMATS_RAW.filter((f) => f !== "DOCX"));
const SAMPLE_JOB_OPENINGS = toOptions(SAMPLE_JOB_OPENINGS_RAW);

const CURRENT_YEAR = new Date().getFullYear();
const BIRTH_YEARS = Array.from({ length: 83 }, (_, i) =>
  String(CURRENT_YEAR - 18 - i),
);
const birthYearOptions = toOptions(BIRTH_YEARS);

const OTHER_VALUE = "Other";
// Classes Taught: one row per class, up to this many.
const MAX_CLASSES_TAUGHT = 6;
// Brief Professional Write-up length, in words.
const WRITE_UP_MIN_WORDS = 50;
const WRITE_UP_MAX_WORDS = 100;
const countWords = (text) => String(text || "").split(/\s+/).filter(Boolean).length;

// UI dropdown labels (dropdown/Teacher_module/*.json) -> generated SDK enum literals
// (@teacherprofile/teacher-api). The backend rejects unrecognized enum values, so
// values collected via the human-friendly dropdowns must be translated before send.
const LANGUAGE_PROFICIENCY_MAP = {
  "Native Speaker": "Native",
  "Fluency enough to teach": "Fluent",
  "Professional Working Proficiency": "Intermediate",
  "Basic Knowledge": "Beginner",
};

const QUALIFICATION_CLASS_LEVEL_MAP = {
  "Secondary (10th)": "Class 10",
  "Senior Secondary (12th)": "Class 12",
};

const QUALIFICATION_MODE_MAP = {
  "Part Time": "Part-time",
  "Distance Learning": "Distance",
};

// Reverse of the maps above - needed to show backend enum values back in
// the same UI dropdowns they were translated from on save.
const reverseMap = (map) =>
  Object.fromEntries(Object.entries(map).map(([key, value]) => [value, key]));
const LANGUAGE_PROFICIENCY_REVERSE_MAP = reverseMap(LANGUAGE_PROFICIENCY_MAP);
const QUALIFICATION_CLASS_LEVEL_REVERSE_MAP = reverseMap(
  QUALIFICATION_CLASS_LEVEL_MAP,
);
const QUALIFICATION_MODE_REVERSE_MAP = reverseMap(QUALIFICATION_MODE_MAP);

const navItems = [
  { id: "basic", label: "My Profile", icon: User },
  { id: "contact", label: "Contact Details", icon: Phone },
  { id: "qualification", label: "Qualification", icon: GraduationCap },
  { id: "experience", label: "Experience", icon: BriefcaseBusiness },
  { id: "achievements", label: "Achievements", icon: Award },
  { id: "viewProfile", label: "View Profile", icon: Eye },
  { id: "resume", label: "Resume", icon: FileText },
];

const inputClass = styles.input;

const labelClass = styles.fieldLabel;

const SectionHeader = ({ title, description }) => (
  <div className={styles.sectionHeaderWrap}>
    <h2 className={styles.sectionHeaderTitle}>{title}</h2>
    {description && (
      <p className={styles.sectionHeaderDescription}>
        {description}
      </p>
    )}
  </div>
);

const Field = ({ label, required = false, error = "", children }) => (
  <div>
    <label className={labelClass}>
      {label}
      {required && (
        <span className={styles.requiredMark} aria-hidden="true">
          {" "}*
        </span>
      )}
    </label>
    {children}
    {error && (
      <p className={styles.errorTextSm} role="alert">
        {error}
      </p>
    )}
  </div>
);

const SelectWithOther = ({
  label,
  value,
  onChange,
  otherValue,
  onOtherChange,
  options,
  placeholder,
  required = false,
  error = "",
  disabled = false,
}) => (
  <Field label={label} required={required} error={error}>
    <SelectOrOther
      value={value}
      onChange={onChange}
      otherValue={otherValue}
      onOtherChange={onOtherChange}
      options={options}
      placeholder={placeholder}
      otherToken={OTHER_VALUE}
      disabled={disabled}
    />
  </Field>
);

/** Sections that open read-only and need "Edit Profile" first. */
const EDITABLE_SECTIONS = ["basic", "contact"];

const CURRENT_STATUS_OPTIONS = [
  { label: "Yes", value: "Yes" },
  { label: "No", value: "No" },
];

/** "600000" → "₹6,00,000"; empty stays empty. */
const formatRupees = (value) => {
  const number = Number(value);
  return value !== "" && value != null && Number.isFinite(number)
    ? `₹${number.toLocaleString("en-IN")}`
    : "";
};

/** { field: message } without the given keys (same object when none were set). */
const withoutErrors = (errors, ...keys) => {
  if (!keys.some((key) => key in errors)) return errors;
  const next = { ...errors };
  keys.forEach((key) => delete next[key]);
  return next;
};

const blankQualification = {
  // "school" (Class 10 / 12) or "higher" (degree): the other section is greyed out.
  level: "",
  classLevel: "",
  degree: "",
  degreeOther: "",
  course: "",
  courseOther: "",
  year: "",
  medium: "",
  mediumOther: "",
  mode: "",
  percentage: "",
  school: "",
  university: "",
  universityOther: "",
  college: "",
  collegeOther: "",
};

/** Today as YYYY-MM-DD in the browser's time zone (a date input's max). */
const todayInput = () => {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

/** A date from the API ("2024-06-01", "2024-06-01T00:00:00Z" or [2024, 6, 1]) as YYYY-MM-DD. */
const toDateInput = (value) => {
  if (!value) return "";
  if (Array.isArray(value)) {
    const [y, m = 1, d = 1] = value;
    return y ? `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : "";
  }
  const text = String(value);
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : "";
};

const blankExperience = {
  school: "",
  monthlyTakeHome: "",
  // null until the teacher answers "Currently working here?" (Yes = true, No = false).
  currentEmployer: null,
  board: "",
  boardOther: "",
  startDate: "",
  endDate: "",
  mainSubject: "",
  mainSubjectOther: "",
  otherSubjects: "",
  otherSubjectsOther: "",
  post: "",
  postOther: "",
  salary: "",
  reason: "",
  reasonOther: "",
  details: "",
};

const blankResumeData = {
  awardType: "",
  awardName: "",
  awardBy: "",
  awardYear: "",
  courseType: "",
  courseName: "",
  conductedBy: "",
  courseYear: "",
};

const hasValue = (item) =>
  Object.values(item).some((value) => {
    if (typeof value === "boolean") return value;
    return String(value || "").trim();
  });

const validSectionIds = navItems.map((item) => item.id);

const TeacherProfile = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const storedUser = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("currentUser") || "{}");
    } catch {
      return {};
    }
  }, []);

  const [activeSection, setActiveSectionState] = useState(() => {
    const requested = searchParams.get("section");
    return validSectionIds.includes(requested) ? requested : "basic";
  });
  // My Profile and Contact Details are read-only until "Edit Profile" is clicked, so
  // nothing changes by accident; Cancel puts back what was there before editing.
  const [editingSection, setEditingSection] = useState(null);
  const editSnapshotRef = useRef(null);
  const setActiveSection = (id) => {
    if (editingSection && id !== editingSection) cancelEdit();
    setActiveSectionState(id);
    setSearchParams(id === "basic" ? {} : { section: id }, { replace: true });
  };
  const [prevSearchParams, setPrevSearchParams] = useState(searchParams);
  if (searchParams !== prevSearchParams) {
    setPrevSearchParams(searchParams);
    const requested = searchParams.get("section");
    if (validSectionIds.includes(requested) && requested !== activeSection) {
      setActiveSectionState(requested);
    }
  }
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { profile: sharedTeacherProfile } = useOwnTeacherProfile();
  // Text replaced by "AI Generate" (write-up, cover letter), so it can be restored.
  const writeUpHistory = useUndoHistory();
  const coverLetterHistory = useUndoHistory();
  const [saving, setSaving] = useState(false);
  // Ref guard: blocks a second submit before the `saving` re-render lands.
  const savingRef = useRef(false);
  const [profileImage, setProfileImage] = useState(
    storedUser.profilePhoto || "",
  );
  // True once GET /teachers/me has filled the form: only then can a section be saved
  // without blanking fields that were never loaded.
  const [profileLoaded, setProfileLoaded] = useState(false);
  const {
    error: profileImageError,
    validating: profileImageValidating,
    validateAndProcess: validateProfilePhoto,
  } = useImageUpload("photo");
  // Photo and uploaded resumes are stored in document-management ("document:<id>" refs).
  const [photoUploading, setPhotoUploading] = useState(false);
  // The photo just uploaded in this session. The profile is updated asynchronously, so a
  // read right after the save can still return the old photo: until the server returns this
  // one, the old one must not replace it on screen.
  const pendingPhotoRef = useRef(null);
  const [photoUploadError, setPhotoUploadError] = useState(null);
  const resumeFileRef = useRef(null);
  const [resumeUploading, setResumeUploading] = useState(false);
  const [teacherData, setTeacherData] = useState(() => {
    const saved = localStorage.getItem("skooljobs_teacher_data");
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (!Array.isArray(data.classesTaught)) {
          const rows = [
            { value: data.classTaughtOne || "", other: data.classTaughtOneOther || "" },
            { value: data.classTaughtTwo || "", other: data.classTaughtTwoOther || "" },
          ].filter((row) => row.value);
          data.classesTaught = rows.length ? rows : [{ value: "", other: "" }];
        }
        return data;
      } catch {
        /* fall through to defaults below */
      }
    }
    return {
      // Empty until GET /teachers/me fills it in: no demo values that a Save would store.
      title: "",
      firstName: storedUser.firstName || "",
      middleName: "",
      lastName: storedUser.lastName || "",
      dobDay: "",
      dobMonth: "",
      dobYear: "",
      age: "",
      nationality: "",
      currentJob: "",
      currentJobOther: "",
      mainSubject: "",
      mainSubjectOther: "",
      additionalSubjects: "",
      classesTaught: [{ value: "", other: "" }],
      languageOne: "",
      languageStatusOne: "",
      languageTwo: "",
      languageStatusTwo: "",
      languageThree: "",
      languageStatusThree: "",
      highestQualificationOne: "",
      highestQualificationOneOther: "",
      highestQualificationTwo: "",
      highestQualificationTwoOther: "",
      mobile: storedUser.phone || "",
      whatsapp: "",
      sameAsMobile: false,
      primaryEmail: storedUser.email || "",
      secondaryEmail: "",
      pinCode: "",
      city: storedUser.city || "",
      state: "",
      address: "",
      briefWriteUp: "",
    };
  });

  // applyBackendProfile (maps GET /teachers/me onto local state) and the
  // fetch-on-mount effect that calls it are defined further below, after
  // the qualifications/experiences/achievements/resumes/coverLetters
  // state they populate, since they reference those setters.

  const [qualificationDraft, setQualificationDraft] =
    useState(blankQualification);
  const [savedQualifications, setSavedQualifications] = useState(() => {
    const saved = localStorage.getItem("skooljobs_teacher_qualifications");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        /* fall through to defaults below */
      }
    }
    return [];
  });
  const [editingQualificationIndex, setEditingQualificationIndex] =
    useState(null);
  const [showQualificationForm, setShowQualificationForm] = useState(false);
  const qualificationFormRef = useRef(null);
  // Field-level validation messages of each form ({ field: message }).
  const [qualificationErrors, setQualificationErrors] = useState({});
  const [experienceErrors, setExperienceErrors] = useState({});
  const [profileErrors, setProfileErrors] = useState({});
  const clearProfileError = (...keys) =>
    setProfileErrors((prev) => withoutErrors(prev, ...keys));

  const [experienceDraft, setExperienceDraft] = useState(blankExperience);
  const [savedExperiences, setSavedExperiences] = useState(() => {
    const saved = localStorage.getItem("skooljobs_teacher_experiences");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        /* fall through to defaults below */
      }
    }
    return [];
  });
  const [editingExperienceIndex, setEditingExperienceIndex] = useState(null);
  // Achievements: the award / course being edited in the form above its list (null = adding).
  const [editingAwardIndex, setEditingAwardIndex] = useState(null);
  const [editingCourseIndex, setEditingCourseIndex] = useState(null);
  const [showExperienceForm, setShowExperienceForm] = useState(false);
  const experienceFormRef = useRef(null);

  const [resumeData, setResumeData] = useState(blankResumeData);
  const [savedAwards, setSavedAwards] = useState(() => {
    const saved = localStorage.getItem("skooljobs_teacher_awards");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        /* fall through to defaults below */
      }
    }
    return [];
  });
  const [savedCourses, setSavedCourses] = useState(() => {
    const saved = localStorage.getItem("skooljobs_teacher_courses");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        /* fall through to defaults below */
      }
    }
    return [];
  });

  const [resumeDraft, setResumeDraft] = useState({
    title: "",
    fullName: "",
    email: "",
    mobile: "",
    address: "",
    currentJobTitle: "",
    summary: "",
    skills: "",
    education: "",
    experience: "",
    certifications: "",
    languages: "",
    achievements: "",
    format: "PDF",
    fileName: "",
    notes: "",
  });
  // Loaded from GET /teachers/me (resumes[]); never from this browser.
  const [savedResumes, setSavedResumes] = useState([]);
  // Custom resume templates, loaded from GET /teachers/me (resume_templates[]).
  const [resumeTemplates, setResumeTemplates] = useState([]);
  const resumeTemplatesRef = useRef(resumeTemplates);
  useEffect(() => {
    resumeTemplatesRef.current = resumeTemplates;
  }, [resumeTemplates]);
  // Applies `updater` to the templates and pushes the result to the backend as its own
  // section, so a template save/delete doesn't depend on a resumes[] save happening too. A
  // plain function (like addResume/submitSections below), not a useCallback: it closes over
  // submitSections, declared further down this component, and is only ever invoked later,
  // well after every render has initialized it - same pattern already used there.
  const syncResumeTemplates = async (updater) => {
    const next = updater(resumeTemplatesRef.current);
    setResumeTemplates(next);
    resumeTemplatesRef.current = next;
    await submitSections(["resume_templates"], { resume_templates: next });
  };
  // Persists a resume's style directly on its own resumes[] entry.
  const persistResumeStyle = async (resumeId, style) => {
    const updated = savedResumes.map((r) => (r.id === resumeId ? { ...r, style } : r));
    setSavedResumes(updated);
    await submitSections(["resumes"], { resumes: updated.map(toBackendResume) });
  };
  // Resume Builder: templates/section-order/accent/font/spacing - saved locally first, then
  // mirrored to the backend as resume_templates[] / each resume's own style field (see
  // useResumeBuilderStorage.js).
  const resumeBuilder = useResumeBuilderStorage({
    teacherId: storedUser.id || null,
    resumeTemplates,
    syncResumeTemplates,
    savedResumes,
    persistResumeStyle,
  });
  const [draftStyle, setDraftStyle] = useState(() => defaultStyleFor(BUILTIN_TEMPLATES[0]));
  // Resume id currently being restyled from the "All Resumes" list (null = none open).
  const [stylingResumeId, setStylingResumeId] = useState(null);
  const [savedCoverLetters, setSavedCoverLetters] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("skooljobs_cover_letters") || "[]");
    } catch {
      return [];
    }
  });

  // applyBackendProfile (maps GET /teachers/me onto local state) and
  // the fetch-on-mount effect that calls it are defined further below,
  // after dynamicLanguages state (which they also populate), since they
  // reference that setter too.

  const [resumeMode, setResumeMode] = useState("upload");

  const [dynamicLanguages, setDynamicLanguages] = useState(() => {
    const saved = localStorage.getItem("skooljobs_teacher_languages");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        /* fall through to defaults below */
      }
    }
    return [{ language: "", status: "", languageOther: "" }];
  });


  // Maps the GET /teachers/me response onto every piece of local state the
  // UI shows, replacing whatever localStorage/default values were there -
  // the backend is the source of truth once this has run. Reused by the
  // mount effect right below and by submitSections' read-after-write
  // refresh (defined further below buildTeacherPayload).
  const applyBackendProfile = (data) => {
    const has = (v) => v !== undefined && v !== null && v !== "";
    const mapped = {
      title: data.title,
      firstName: data.first_name,
      middleName: data.middle_name,
      lastName: data.last_name,
      nationality: data.nationality,
      mainSubject: data.main_subject,
      mobile: data.contact?.mobile,
      whatsapp: data.contact?.whatsapp,
      sameAsMobile: data.contact?.same_as_mobile,
      primaryEmail: data.contact?.primary_email,
      secondaryEmail: data.contact?.secondary_email,
      pinCode: data.address?.pin_code,
      city: data.address?.city,
      state: data.address?.state,
      address: data.address?.full_address,
      briefWriteUp: data.summary,
    };
    setTeacherData((prev) => {
      const next = { ...prev };
      Object.entries(mapped).forEach(([key, value]) => {
        if (has(value)) next[key] = value;
      });
      return next;
    });
    if (Array.isArray(data.classes_taught)) {
      const known = new Set(CLASSES_TAUGHT.map((o) => o.value));
      const rows = data.classes_taught
        .filter(Boolean)
        .slice(0, MAX_CLASSES_TAUGHT)
        .map((c) => (known.has(c) ? { value: c, other: "" } : { value: OTHER_VALUE, other: c }));
      setTeacherData((prev) => ({ ...prev, classesTaught: rows.length ? rows : [{ value: "", other: "" }] }));
    }
    if (has(data.profile_photo_url)) {
      const pending = pendingPhotoRef.current;
      if (!pending || data.profile_photo_url === pending) {
        pendingPhotoRef.current = null;
        setProfileImage(data.profile_photo_url);
      }
    }

    if (Array.isArray(data.languages) && data.languages.length > 0) {
      setDynamicLanguages(
        data.languages.map((l) => ({
          language: l.language || "",
          status:
            LANGUAGE_PROFICIENCY_REVERSE_MAP[l.proficiency] ||
            l.proficiency ||
            "",
          languageOther: "",
        })),
      );
    }

    if (Array.isArray(data.qualifications)) {
      setSavedQualifications(
        data.qualifications.map((q) => ({
          classLevel:
            QUALIFICATION_CLASS_LEVEL_REVERSE_MAP[q.class_level] ||
            q.class_level ||
            "",
          degree: q.degree || "",
          degreeOther: "",
          course: q.course || "",
          courseOther: "",
          year: q.year_passed || "",
          medium: q.medium || "",
          mediumOther: "",
          mode: QUALIFICATION_MODE_REVERSE_MAP[q.mode] || q.mode || "",
          percentage: formatPercentage(q.percentage),
          school: q.school_name || "",
          university: q.university || "",
          universityOther: "",
          college: q.college || "",
          collegeOther: "",
        })),
      );
    }

    if (Array.isArray(data.experiences)) {
      setSavedExperiences(
        data.experiences.map((e) => ({
          school: e.school_name || "",
          monthlyTakeHome: has(e.monthly_take_home) ? String(e.monthly_take_home) : "",
          currentEmployer: Boolean(e.is_current_employer),
          board: e.board || "",
          boardOther: "",
          startDate: toDateInput(e.start_date),
          // A current employer has no end date.
          endDate: e.is_current_employer ? "" : toDateInput(e.end_date),
          mainSubject: e.main_subject || "",
          mainSubjectOther: "",
          otherSubjects: e.other_subjects || "",
          otherSubjectsOther: "",
          post: e.post_held || "",
          postOther: "",
          salary: has(e.salary_ctc_annual) ? String(e.salary_ctc_annual) : "",
          reason: e.reason_for_leaving || "",
          reasonOther: "",
          details: e.details || "",
        })),
      );
    }

    if (Array.isArray(data.achievements)) {
      const toLocalAchievement = (a) => ({
        type: a.type || "",
        name: a.name || "",
        by: a.issued_by || "",
        year: a.year || "",
      });
      setSavedAwards(
        data.achievements
          .filter((a) => a.category === "award")
          .map(toLocalAchievement),
      );
      setSavedCourses(
        data.achievements
          .filter((a) => a.category === "course")
          .map(toLocalAchievement),
      );
    }

    if (Array.isArray(data.resumes)) {
      setSavedResumes(
        data.resumes.map((r) => ({
          id: r.resume_id,
          name: r.file_name || r.title,
          title: r.title || "",
          fullName: r.full_name || "",
          email: r.email || "",
          mobile: r.mobile || "",
          address: r.address || "",
          currentJobTitle: r.current_job_title || "",
          summary: r.summary || "",
          skills: r.skills || "",
          education: r.education || "",
          experience: r.experience || "",
          certifications: r.certifications || "",
          languages: r.languages || "",
          achievements: r.resume_achievements || "",
          format: r.format || "PDF",
          fileName: r.file_name || "",
          fileUrl: r.file_url || "",
          notes: r.notes || "",
          source: r.source === "uploaded" ? "Uploaded" : "Created",
          skill: r.skill || "",
          score: has(r.score) ? r.score : 0,
          style: r.style || null,
          exportedFileUrl: r.exported_file_url || "",
        })),
      );
    }

    if (Array.isArray(data.resume_templates)) {
      setResumeTemplates(data.resume_templates);
      resumeTemplatesRef.current = data.resume_templates;
    }

    // Top-level list field name is plain camelCase on the Teacher contract
    // (no snake_case @JsonProperty exists for it, unlike most other
    // fields) - confirmed against the actual contract jar.
    if (Array.isArray(data.coverLetters)) {
      setSavedCoverLetters(
        data.coverLetters.map((cl) => ({
          id: cl.cover_letter_id,
          title: cl.title || "",
          source: cl.source || "manual",
          content: cl.content || "",
          resume_id: cl.resume_id || null,
          resumeTitle: "",
          jobTitle: "",
          createdAt: cl.created_at || "",
        })),
      );
    }
  };

  // Fetch-on-mount: the Signup -> TeacherProfile Kafka consumer auto-creates
  // a Teacher record for every TEACHER signup, so one already exists by the
  // time this page is reachable.
  useEffect(() => {
    if (!storedUser.id) return;
    let cancelled = false;
    // Shared with the layout's read (one GET /teachers/me for both).
    fetchOwnTeacherProfile()
      .then((data) => {
        if (cancelled || !data) return;
        applyBackendProfile(data);
        setProfileLoaded(true);
      })
      .catch((error) => {
        if (cancelled) return;
        if (error?.response?.status === 404) {
          // Not yet projected (async signup consumer may still be catching
          // up) or genuinely absent — stay on the localStorage/default form.
          return;
        }
        console.error("Failed to load teacher profile:", error);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [selectedAdditionalSubjects, setSelectedAdditionalSubjects] = useState(
    () => {
      const saved = localStorage.getItem(
        "skooljobs_teacher_additional_subjects",
      );
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch {
          /* fall through to defaults below */
        }
      }
      return ["History", "Geography"];
    },
  );
  const [showAdditionalSubjectOther, setShowAdditionalSubjectOther] =
    useState(false);
  const [additionalSubjectOtherText, setAdditionalSubjectOtherText] =
    useState("");

  const [coverLetterState, setCoverLetterState] = useState({
    selectedJob: "",
    selectedResume: "",
    generated: "",
    loading: false,
  });

  // Persist all states on change
  useEffect(() => {
    localStorage.setItem("skooljobs_teacher_data", JSON.stringify(teacherData));
  }, [teacherData]);

  useEffect(() => {
    localStorage.setItem(
      "skooljobs_teacher_qualifications",
      JSON.stringify(savedQualifications),
    );
  }, [savedQualifications]);

  useEffect(() => {
    localStorage.setItem(
      "skooljobs_teacher_experiences",
      JSON.stringify(savedExperiences),
    );
  }, [savedExperiences]);

  useEffect(() => {
    localStorage.setItem(
      "skooljobs_teacher_awards",
      JSON.stringify(savedAwards),
    );
  }, [savedAwards]);

  useEffect(() => {
    localStorage.setItem(
      "skooljobs_teacher_courses",
      JSON.stringify(savedCourses),
    );
  }, [savedCourses]);

  useEffect(() => {
    localStorage.setItem(
      "skooljobs_teacher_languages",
      JSON.stringify(dynamicLanguages),
    );
  }, [dynamicLanguages]);

  useEffect(() => {
    localStorage.setItem(
      "skooljobs_teacher_additional_subjects",
      JSON.stringify(selectedAdditionalSubjects),
    );
  }, [selectedAdditionalSubjects]);

  const handleChange = (e) => {
    const { name, type, checked, value } = e.target;
    const nextValue = type === "checkbox" ? checked : value;
    if (name) clearProfileError(name);
    const nextState =
      name === "pinCode" && value.length >= 2
        ? pinStateMap[value.slice(0, 2)] || ""
        : undefined;

    setTeacherData((prev) => ({
      ...prev,
      [name]: nextValue,
      ...(name === "sameAsMobile" && checked ? { whatsapp: prev.mobile } : {}),
      ...(nextState !== undefined ? { state: nextState } : {}),
    }));
  };

  const setField = (name, value) =>
    setTeacherData((prev) => ({ ...prev, [name]: value }));

  const effectiveValue = (value, otherValue) =>
    value === OTHER_VALUE ? otherValue || OTHER_VALUE : value;

  const effectiveLanguage = (lang) =>
    effectiveValue(lang.language, lang.languageOther);

  // Auto-fill Highest Qualification 1/2 from the saved Qualification list
  // (kept editable — only fills fields the user hasn't already set manually).
  const [prevSavedQualifications, setPrevSavedQualifications] = useState(savedQualifications);
  if (savedQualifications !== prevSavedQualifications) {
    setPrevSavedQualifications(savedQualifications);
    // Degrees ranked PhD > MPhil > Master's > Bachelor's ...; school classes are skipped.
    const [highest, secondHighest] = rankedQualifications(savedQualifications).filter((q) => q.degree);
    setTeacherData((prev) => {
      const next = { ...prev };
      let changed = false;
      if (highest?.degree && !prev.highestQualificationOne) {
        next.highestQualificationOne = highest.degree;
        next.highestQualificationOneOther = highest.degreeOther || "";
        changed = true;
      }
      if (secondHighest?.degree && !prev.highestQualificationTwo) {
        next.highestQualificationTwo = secondHighest.degree;
        next.highestQualificationTwoOther = secondHighest.degreeOther || "";
        changed = true;
      }
      return changed ? next : prev;
    });
  }

  const [writeUpGenerating, setWriteUpGenerating] = useState(false);
  const handleGenerateWriteUp = () => {
    if (
      String(teacherData.briefWriteUp || "").trim() &&
      !window.confirm("Replace your current write-up with a newly generated one? Your current text will be lost.")
    ) {
      return;
    }
    clearProfileError("briefWriteUp");
    if (String(teacherData.briefWriteUp || "").trim()) {
      writeUpHistory.push({ before: teacherData.briefWriteUp });
    }
    setWriteUpGenerating(true);
    setTimeout(() => {
      const subject = effectiveValue(teacherData.mainSubject, teacherData.mainSubjectOther) || "my subject";
      const role = effectiveValue(teacherData.currentJob, teacherData.currentJobOther) || "educator";
      const highestQual =
        effectiveValue(
          teacherData.highestQualificationOne,
          teacherData.highestQualificationOneOther,
        ) || highestQualification(savedQualifications)?.degree;
      const expYears = savedExperiences.reduce((sum, exp) => {
        if (!exp.startDate) return sum;
        const end = exp.currentEmployer
          ? new Date()
          : exp.endDate
            ? new Date(exp.endDate)
            : new Date();
        return sum + Math.max(0, (end - new Date(exp.startDate)) / (1000 * 60 * 60 * 24 * 365));
      }, 0);
      const expPhrase =
        expYears > 0
          ? `${Math.round(expYears)}+ years of experience teaching ${subject}`
          : `a strong foundation in teaching ${subject}`;
      const qualPhrase = highestQual ? ` I hold a ${highestQual} and` : "";

      const generatedWriteUp = `Dedicated ${role} with ${expPhrase}.${qualPhrase} am committed to creating an engaging, student-centered classroom that builds curiosity and strong fundamentals. I focus on clear communication, individualized attention, and measurable learning outcomes, and I continuously adapt my teaching methods to help every student reach their full potential.`;
      setField("briefWriteUp", generatedWriteUp);
      writeUpHistory.setGenerated(generatedWriteUp);
      setWriteUpGenerating(false);
    }, 1200);
  };

  const undoWriteUp = () => {
    const entry = writeUpHistory.peek;
    if (!entry) return;
    if (
      editedSinceGenerated(teacherData.briefWriteUp, entry.generated) &&
      !window.confirm("Undo the AI text? Changes you made after generating will be lost too.")
    ) {
      return;
    }
    writeUpHistory.undo();
    clearProfileError("briefWriteUp");
    setField("briefWriteUp", entry.before);
  };

  const [pincodeLoading, setPincodeLoading] = useState(false);
  const [pincodeError, setPincodeError] = useState("");
  // Result of the last PIN lookup ({ pin, status, state, district, places }); used to
  // check that City and State belong to the PIN code before saving.
  const [pinLookup, setPinLookup] = useState(null);
  const [areaQuery, setAreaQuery] = useState("");
  const [areaResults, setAreaResults] = useState([]);
  const [areaLoading, setAreaLoading] = useState(false);
  const [areaError, setAreaError] = useState("");
  const [showAreaDropdown, setShowAreaDropdown] = useState(false);

  // Live PIN code lookup
  useEffect(() => {
    const pin = teacherData.pinCode.trim();
    if (!/^\d{6}$/.test(pin)) return;

    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- kicks off a fetch; loading/error state can't be derived during render
    setPincodeLoading(true);
    setPincodeError("");

    fetch(`https://api.postalpincode.in/pincode/${pin}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data[0].Status === "Success" && data[0].PostOffice?.length > 0) {
          const lookup = pinLookupFrom(pin, data[0].PostOffice);
          setPinLookup(lookup);
          // State always comes from the PIN; a city typed for another PIN is replaced.
          setTeacherData((p) => ({
            ...p,
            state: lookup.state,
            city: p.city && validateLocation({ pinCode: pin, city: p.city, state: lookup.state }, lookup).city === undefined
              ? p.city
              : lookup.district,
          }));
          setProfileErrors((prev) => withoutErrors(prev, "pinCode", "city", "state"));
        } else {
          setPinLookup(pinLookupFrom(pin, []));
          setPincodeError("This PIN code does not exist. Please check it.");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPinLookup({ pin, status: "error" });
          setPincodeError("Could not reach postal API. Enter manually.");
        }
      })
      .finally(() => {
        if (!cancelled) setPincodeLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [teacherData.pinCode]);

  // Debounced area/locality search
  useEffect(() => {
    const q = areaQuery.trim();
    if (q.length < 3) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- resets results when the debounced query becomes too short to search
      setAreaResults([]);
      setAreaError("");
      return;
    }

    let cancelled = false;
    setAreaLoading(true);
    setAreaError("");

    const timer = setTimeout(() => {
      fetch(`https://api.postalpincode.in/postoffice/${encodeURIComponent(q)}`)
        .then((r) => r.json())
        .then((data) => {
          if (cancelled) return;
          if (data[0].Status === "Success" && data[0].PostOffice?.length > 0) {
            setAreaResults(data[0].PostOffice.slice(0, 25));
            setShowAreaDropdown(true);
          } else {
            setAreaResults([]);
            setAreaError("No localities found. Try a different name.");
          }
        })
        .catch(() => {
          if (!cancelled)
            setAreaError("Could not reach postal API. Enter manually.");
        })
        .finally(() => {
          if (!cancelled) setAreaLoading(false);
        });
    }, 500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [areaQuery]);

  const handleSelectLocality = (po) => {
    const cleanName = po.Name.replace(/\s*(S\.O|B\.O|H\.O)$/i, "").trim();
    setTeacherData((p) => ({
      ...p,
      // The picked locality decides City, State and PIN together.
      city: po.District,
      state: po.State,
      pinCode: po.Pincode,
      address: p.address ? p.address : cleanName,
    }));
    clearProfileError("pinCode", "city", "state");
    setAreaQuery(cleanName);
    setShowAreaDropdown(false);
    setAreaResults([]);
    setPincodeError("");
  };

  const handleDobFieldChange = (field, value) => {
    const nextData = { ...teacherData, [field]: value };
    const { dobDay, dobMonth, dobYear } = nextData;

    if (!dobDay || !dobMonth || !dobYear) {
      setTeacherData(nextData);
      clearProfileError("dob");
      return;
    }

    const dobError = validateDob(dobDay, dobMonth, dobYear);
    if (dobError) {
      setTeacherData({ ...nextData, age: "" });
      setProfileErrors((prev) => ({ ...prev, dob: dobError }));
      return;
    }
    clearProfileError("dob", "age");

    const birthDate = new Date(`${dobYear}-${dobMonth}-${dobDay}`);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDifference = today.getMonth() - birthDate.getMonth();

    if (
      monthDifference < 0 ||
      (monthDifference === 0 && today.getDate() < birthDate.getDate())
    ) {
      age--;
    }

    setTeacherData({ ...nextData, age: Number.isNaN(age) ? "" : age });
  };

  const dobComplete = Boolean(
    teacherData.dobDay && teacherData.dobMonth && teacherData.dobYear,
  );

  const handleProfileImage = async (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    const url = await validateProfilePhoto(file);
    if (!url) return;
    URL.revokeObjectURL(url);
    if (!storedUser.id) {
      setPhotoUploadError("Your session is missing a user id. Please log in again.");
      return;
    }
    setPhotoUploadError(null);
    setPhotoUploading(true);
    let photoRef;
    try {
      // A "document:<id>" reference, saved on the profile as profile_photo_url.
      photoRef = await uploadDocumentRef({
        ownerId: String(storedUser.id),
        documentType: DOCUMENT_TYPES.TEACHER_PROFILE_PHOTO,
        file,
      });
      pendingPhotoRef.current = photoRef;
      setProfileImage(photoRef);
      rememberProfilePhoto(photoRef);
    } catch (error) {
      console.error("Failed to upload profile photo:", error);
      setPhotoUploadError("Couldn't upload the photo. Please try again.");
      setPhotoUploading(false);
      return;
    }
    // Saved on the profile right away, so it is still there after a refresh. While My
    // Profile / Contact is being edited it is saved with "Save Changes" instead (saving now
    // would also save the half-done edits).
    if (!editingSection && profileLoaded) {
      try {
        const savedAt = saveStartedAt();
        await updateTeacherProfile({
          ...buildTeacherPayload(["basicInfo"]),
          profile_photo_url: photoRef,
        });
        // Wait until the profile read returns the new photo (the save is processed
        // asynchronously), so every screen sharing the profile gets the new photo.
        const { result, done } = await refreshAfterSave(
          () => fetchOwnTeacherProfile({ fresh: true }),
          (data) => Boolean(data) && data.profile_photo_url === photoRef,
          { since: savedAt },
        );
        if (done) applyBackendProfile(result);
      } catch (error) {
        console.error("Failed to save profile photo:", error);
        setPhotoUploadError("The photo was uploaded but couldn't be saved to your profile. Please try again.");
      }
    }
    setPhotoUploading(false);
  };

  /** Keeps the photo in the stored user too (header avatar, and shown at once after a reload). */
  const rememberProfilePhoto = (photo) => {
    try {
      const user = JSON.parse(localStorage.getItem("currentUser") || "{}");
      localStorage.setItem("currentUser", JSON.stringify({ ...user, profilePhoto: photo }));
      window.dispatchEvent(new Event("storage"));
    } catch (err) {
      console.error("Error saving profile photo to localStorage:", err);
    }
  };

  const startEdit = () => {
    editSnapshotRef.current = {
      teacherData,
      dynamicLanguages,
      selectedAdditionalSubjects,
    };
    setProfileErrors({});
    setEditingSection(activeSection);
  };

  const cancelEdit = () => {
    const snapshot = editSnapshotRef.current;
    if (snapshot) {
      setTeacherData(snapshot.teacherData);
      setDynamicLanguages(snapshot.dynamicLanguages);
      setSelectedAdditionalSubjects(snapshot.selectedAdditionalSubjects);
    }
    editSnapshotRef.current = null;
    setProfileErrors({});
    setEditingSection(null);
  };

  const updateQualification = (field, value) => {
    setQualificationDraft((prev) => ({ ...prev, [field]: value }));
    setQualificationErrors((prev) => withoutErrors(prev, field));
  };

  // School Education and Higher Education are separate entries: choosing one
  // clears and greys out the other section, whose fields are then not required.
  const SCHOOL_FIELDS = { classLevel: "", school: "" };
  const HIGHER_FIELDS = {
    degree: "",
    degreeOther: "",
    course: "",
    courseOther: "",
    university: "",
    universityOther: "",
    college: "",
    collegeOther: "",
  };
  const chooseQualificationLevel = (level) => {
    setQualificationDraft((prev) =>
      qualificationLevel(prev) === level
        ? { ...prev, level }
        : {
            ...prev,
            ...(level === QUALIFICATION_SCHOOL ? HIGHER_FIELDS : SCHOOL_FIELDS),
            level,
          },
    );
    setQualificationErrors({});
  };

  const courseOptionsFor = (degreeOrClassLevel) =>
    qualificationOptions.coursesByDegree?.[degreeOrClassLevel] ||
    qualificationOptions.coursesByDegree?.[OTHER_VALUE] ||
    [];

  const updateQualificationClass = (classLevel) => {
    setQualificationDraft((prev) => ({
      ...prev,
      ...HIGHER_FIELDS,
      level: QUALIFICATION_SCHOOL,
      classLevel,
    }));
    setQualificationErrors((prev) => withoutErrors(prev, "classLevel", "level"));
  };

  const updateQualificationDegree = (degree) => {
    setQualificationDraft((prev) => ({
      ...prev,
      ...SCHOOL_FIELDS,
      level: QUALIFICATION_HIGHER,
      degree,
      course: "",
    }));
    setQualificationErrors((prev) => withoutErrors(prev, "degree", "level"));
  };

  const draftQualificationLevel = qualificationLevel(qualificationDraft);

  /** Field errors of the draft; alerts the first one. True when it can be saved. */
  const checkQualificationDraft = () => {
    const errors = validateQualification(qualificationDraft, {
      birthYear: teacherData.dobYear,
      // Same class / degree twice is refused; the entry being edited doesn't count.
      existing: savedQualifications.filter((_, index) => index !== editingQualificationIndex),
    });
    setQualificationErrors(errors);
    const messages = Object.values(errors);
    if (messages.length > 0) {
      alert(`Please correct the highlighted fields: ${messages[0]}`);
      return false;
    }
    return true;
  };

  /** The draft as saved: its level stored and the other section's fields cleared. */
  const completedQualificationDraft = () => {
    const level = qualificationLevel(qualificationDraft);
    return {
      ...qualificationDraft,
      ...(level === QUALIFICATION_SCHOOL ? HIGHER_FIELDS : SCHOOL_FIELDS),
      level,
      percentage: formatPercentage(qualificationDraft.percentage),
    };
  };

  const updateExperience = (field, value) => {
    setExperienceErrors((prev) =>
      withoutErrors(prev, field, ...(field === "currentEmployer" ? ["endDate"] : [])),
    );
    setExperienceDraft((prev) => {
      const next = { ...prev, [field]: value };
      // Current employer: still working there, so no end date.
      if (field === "currentEmployer" && value) next.endDate = "";
      // A start date after the chosen end date clears the end date.
      if (field === "startDate" && value && next.endDate && next.endDate < value) next.endDate = "";
      return next;
    });
  };

  const saveQualificationDraft = async () => {
    if (!checkQualificationDraft()) return false;
    const draft = completedQualificationDraft();

    const updated =
      editingQualificationIndex !== null
        ? savedQualifications.map((item, index) =>
            index === editingQualificationIndex ? draft : item,
          )
        : [...savedQualifications, draft];

    setSavedQualifications(updated);
    setQualificationDraft(blankQualification);
    setEditingQualificationIndex(null);
    setShowQualificationForm(false);

    try {
      await submitSections(["qualifications"], {
        qualifications: updated.map(toBackendQualification),
      });
    } catch (error) {
      console.error("Failed to save qualifications:", error);
      alert(
        "Qualification was added, but saving it to the server failed. Please try again.",
      );
      return false;
    }
    return true;
  };

  const addQualification = () => {
    setQualificationErrors({});
    setQualificationDraft(blankQualification);
    setEditingQualificationIndex(null);
    setShowQualificationForm(true);
    setTimeout(
      () =>
        qualificationFormRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        }),
      0,
    );
  };

  const saveAndAddQualification = async () => {
    if (!checkQualificationDraft()) return;
    const draft = completedQualificationDraft();

    const updated =
      editingQualificationIndex !== null
        ? savedQualifications.map((item, index) =>
            index === editingQualificationIndex ? draft : item,
          )
        : [...savedQualifications, draft];

    setSavedQualifications(updated);
    setQualificationDraft(blankQualification);
    setEditingQualificationIndex(null);
    setShowQualificationForm(true);

    try {
      await submitSections(["qualifications"], {
        qualifications: updated.map(toBackendQualification),
      });
    } catch (error) {
      console.error("Failed to save qualifications:", error);
      alert(
        "Qualification was added, but saving it to the server failed. Please try again.",
      );
    }
    setTimeout(
      () =>
        qualificationFormRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        }),
      0,
    );
  };

  const removeQualification = async (index) => {
    const q = savedQualifications[index];
    const name = q
      ? effectiveValue(q.degree, q.degreeOther) || q.classLevel || "this qualification"
      : "this qualification";
    if (
      !window.confirm(
        `Delete "${name}" from your qualifications?\n\nOnly this entry is removed, and it can't be undone. Choose Cancel to keep it.`,
      )
    ) {
      return;
    }
    const updated = savedQualifications.filter(
      (_, itemIndex) => itemIndex !== index,
    );
    setSavedQualifications(updated);
    if (editingQualificationIndex === index) {
      setQualificationDraft(blankQualification);
      setEditingQualificationIndex(null);
      setShowQualificationForm(false);
    }

    try {
      await submitSections(["qualifications"], {
        qualifications: updated.map(toBackendQualification),
      });
    } catch (error) {
      console.error("Failed to remove qualification on the server:", error);
      alert("Removed locally, but the server update failed. Please try again.");
    }
  };

  const editQualification = (index) => {
    setQualificationErrors({});
    const saved = savedQualifications[index];
    setQualificationDraft({ ...blankQualification, ...saved, level: qualificationLevel(saved) });
    setEditingQualificationIndex(index);
    setShowQualificationForm(true);
    qualificationFormRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const saveExperienceDraft = async () => {
    // YYYY-MM-DD strings compare as dates; "today" is the browser's local date.
    const errors = validateExperience(experienceDraft, todayInput());
    const experienceContent = validateText(experienceDraft.details);
    if (!experienceContent.valid) errors.details = experienceContent.reason;
    setExperienceErrors(errors);
    const messages = Object.values(errors);
    if (messages.length > 0) {
      alert(`Please correct the highlighted fields: ${messages[0]}`);
      return false;
    }

    const draft = {
      ...experienceDraft,
      endDate: experienceDraft.currentEmployer ? "" : experienceDraft.endDate,
    };
    const updated =
      editingExperienceIndex !== null
        ? savedExperiences.map((item, index) =>
            index === editingExperienceIndex ? draft : item,
          )
        : [...savedExperiences, draft];

    setSavedExperiences(updated);
    setExperienceDraft(blankExperience);
    setEditingExperienceIndex(null);
    setShowExperienceForm(false);

    try {
      await submitSections(["experiences"], {
        experiences: updated.map(toBackendExperience),
      });
    } catch (error) {
      console.error("Failed to save experiences:", error);
      alert(
        "Experience was added, but saving it to the server failed. Please try again.",
      );
      return false;
    }
    return true;
  };

  const addExperience = () => {
    setExperienceErrors({});
    setExperienceDraft(blankExperience);
    setEditingExperienceIndex(null);
    setShowExperienceForm(true);
    setTimeout(
      () =>
        experienceFormRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        }),
      0,
    );
  };

  const saveAndAddExperience = async () => {
    if (!(await saveExperienceDraft())) return;
    setExperienceDraft(blankExperience);
    setEditingExperienceIndex(null);
    setShowExperienceForm(true);
    setTimeout(
      () =>
        experienceFormRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        }),
      0,
    );
  };

  const removeExperience = async (index) => {
    const e = savedExperiences[index];
    const name = e ? [effectiveValue(e.post, e.postOther), e.school].filter(Boolean).join(" at ") || "this experience" : "this experience";
    if (
      !window.confirm(
        `Delete "${name}" from your teaching experience?\n\nOnly this entry is removed, and it can't be undone. Choose Cancel to keep it.`,
      )
    ) {
      return;
    }
    const updated = savedExperiences.filter(
      (_, itemIndex) => itemIndex !== index,
    );
    setSavedExperiences(updated);
    if (editingExperienceIndex === index) {
      setExperienceDraft(blankExperience);
      setEditingExperienceIndex(null);
      setShowExperienceForm(false);
    }

    try {
      await submitSections(["experiences"], {
        experiences: updated.map(toBackendExperience),
      });
    } catch (error) {
      console.error("Failed to remove experience on the server:", error);
      alert("Removed locally, but the server update failed. Please try again.");
    }
  };

  const editExperience = (index) => {
    setExperienceErrors({});
    setExperienceDraft({ ...blankExperience, ...savedExperiences[index] });
    setEditingExperienceIndex(index);
    setShowExperienceForm(true);
    experienceFormRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const handleResumeFile = (event) => {
    const file = event.target.files[0];
    resumeFileRef.current = file || null;
    if (file) {
      setResumeDraft((prev) => ({
        ...prev,
        title: prev.title || file.name.replace(/\.[^/.]+$/, ""),
        fileName: file.name,
        format: file.type === "application/pdf" || /\.pdf$/i.test(file.name)
          ? "PDF"
          : /\.docx$/i.test(file.name)
            ? "DOCX"
            : "Text",
      }));
    }
  };

  // source is stored capitalized ("Created"/"Uploaded") in local state for
  // display, but the published contract's enum is lowercase - translated
  // only at this boundary, same pattern as the other enum maps above.
  // resume_id/cover_letter_id are UUID-typed on the backend, so locally
  // generated ids must be real UUIDs, not Date.now() integers.
  const toBackendResume = (r) => ({
    resume_id: r.id,
    source: r.source === "Uploaded" ? "uploaded" : "created",
    title: r.title,
    file_name: r.fileName,
    file_url: r.fileUrl || null,
    format: r.format,
    skill: r.skill || null,
    score: typeof r.score === "number" ? r.score : null,
    full_name: r.fullName || null,
    email: r.email || null,
    mobile: r.mobile || null,
    address: r.address || null,
    current_job_title: r.currentJobTitle || null,
    summary: r.summary || null,
    skills: r.skills || null,
    education: r.education || null,
    experience: r.experience || null,
    certifications: r.certifications || null,
    languages: r.languages || null,
    resume_achievements: r.achievements || null,
    notes: r.notes || null,
    style: r.style || null,
    exported_file_url: r.exportedFileUrl || null,
    is_active: true,
  });

  // cover_letters is the actual top-level JSON key on the Teacher contract
  // for this list (plain camelCase "coverLetters" - no snake_case
  // @JsonProperty exists for it, confirmed against the contract jar), but
  // the objects inside it do use snake_case per-field names.
  const toBackendCoverLetter = (cl) => ({
    cover_letter_id: cl.id,
    title: cl.title,
    source: cl.source,
    content: cl.content,
    resume_id: cl.resume_id || null,
    job_id: null,
    file_name: null,
    file_url: null,
  });

  // CV Builder: PDF or Text only (an uploaded file's DOCX doesn't apply).
  const openCreateResume = () => {
    setResumeMode("create");
    setResumeDraft((prev) => (prev.format === "DOCX" ? { ...prev, format: "PDF" } : prev));
  };

  // Shared by addResume() (create mode) and the Resume Builder's live preview:
  // the same serialization of the canonical profile into resume content fields
  // either way, so the preview never shows something addResume() wouldn't save.
  // Employment History sub-fields (salary, reason for leaving, board,
  // subjects taught) have no separate home on the saved Resume record - the
  // backend's `experience` field is one free-form string per resume, not a
  // structured list - so a hidden field must be left out HERE, before that
  // string is composed and saved, rather than stripped out later. See the
  // fieldVisibility note at the top of resumeTemplates.js.
  const experienceLineFor = (e, fieldVisibility) => {
    const parts = [
      `${e.post} at ${e.school} (${e.startDate || "N/A"} to ${e.currentEmployer ? "Present" : e.endDate || "N/A"})`,
    ];
    if (fieldVisibility["experience_board"]) {
      const board = effectiveValue(e.board, e.boardOther);
      if (board) parts.push(`Board: ${board}`);
    }
    if (fieldVisibility["experience_subjectsTaught"]) {
      const subjects = [effectiveValue(e.mainSubject, e.mainSubjectOther), e.otherSubjects]
        .filter(Boolean)
        .join(", ");
      if (subjects) parts.push(`Subjects taught: ${subjects}`);
    }
    if (fieldVisibility["experience_salary"]) {
      const compensation = [
        e.monthlyTakeHome ? `₹${e.monthlyTakeHome}/month take-home` : null,
        e.salary ? `₹${formatIndianNumber(e.salary)}/year CTC` : null,
      ].filter(Boolean);
      if (compensation.length) parts.push(compensation.join(", "));
    }
    if (fieldVisibility["experience_reasonForLeaving"]) {
      const reason = effectiveValue(e.reason, e.reasonOther);
      if (reason) parts.push(`Reason for leaving: ${reason}`);
    }
    if (e.details) parts.push(e.details);
    return parts.join("\n");
  };

  const buildResumeContentFromProfile = (fieldVisibility = normalizeFieldVisibility()) => {
    const addressParts = [];
    if (teacherData.address) addressParts.push(teacherData.address);
    if (teacherData.city) addressParts.push(teacherData.city);
    if (teacherData.state) addressParts.push(teacherData.state);
    if (teacherData.pinCode) addressParts.push(teacherData.pinCode);

    const educationStr = savedQualifications
      .map(
        (q) =>
          `${effectiveValue(q.degree, q.degreeOther) || q.classLevel}${
            q.course ? " in " + effectiveValue(q.course, q.courseOther) : ""
          } - ${effectiveValue(q.college, q.collegeOther) || q.school} (${q.year || "N/A"})`,
      )
      .join("\n");

    const experienceStr = savedExperiences.map((e) => experienceLineFor(e, fieldVisibility)).join("\n\n");

    const certificationsStr = savedCourses
      .map((c) => `${c.name || "Course"} by ${c.by || "N/A"} (${c.year || "N/A"})`)
      .join("\n");

    const achievementsStr = savedAwards
      .map((a) => `${a.name || "Award"} by ${a.by || "N/A"} (${a.year || "N/A"})`)
      .join("\n");

    const languagesStr = dynamicLanguages
      .map((l) => `${effectiveLanguage(l)} (${l.status})`)
      .filter((l) => l.trim())
      .join(", ");

    const skillsStr = [teacherData.mainSubject, ...selectedAdditionalSubjects].filter(Boolean).join(", ");

    return {
      fullName: `${teacherData.firstName} ${teacherData.lastName}`.trim(),
      email: teacherData.primaryEmail,
      mobile: teacherData.mobile,
      address: addressParts.join(", "),
      currentJobTitle: teacherData.currentJob || "Teaching Professional",
      summary: teacherData.briefWriteUp,
      skills: skillsStr,
      education: educationStr,
      experience: experienceStr,
      certifications: certificationsStr,
      languages: languagesStr,
      achievements: achievementsStr,
    };
  };

  // Live preview for the Resume Builder Studio while in "create" mode: same
  // content a Create would save (including the current field-visibility
  // choices), so the preview never lies about the result.
  const livePreviewResume = useMemo(
    () => ({
      ...buildResumeContentFromProfile(draftStyle.fieldVisibility),
      title: resumeDraft.title.trim() || "Untitled Resume",
      format: resumeDraft.format,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      teacherData,
      savedQualifications,
      savedExperiences,
      savedCourses,
      savedAwards,
      dynamicLanguages,
      selectedAdditionalSubjects,
      resumeDraft.title,
      resumeDraft.format,
      draftStyle.fieldVisibility,
    ],
  );

  const addResume = async () => {
    if (resumeMode === "create") {
      if (!resumeDraft.title.trim()) {
        alert("Please add a resume title.");
        return;
      }
      const resumeContent = validateFields({
        title: resumeDraft.title,
        notes: resumeDraft.notes,
      });
      if (!resumeContent.valid) {
        alert(Object.values(resumeContent.errors)[0]);
        return;
      }

      const extension = resumeDraft.format === "PDF" ? "pdf" : "txt";
      const cleanTitle = resumeDraft.title.trim();
      const resumeId = crypto.randomUUID();

      const newResume = {
        id: resumeId,
        name: cleanTitle + "." + extension,
        title: cleanTitle,
        ...buildResumeContentFromProfile(draftStyle.fieldVisibility),
        format: resumeDraft.format,
        fileName: `${cleanTitle
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "")}.${extension}`,
        notes: resumeDraft.notes,
        source: "Created",
        skill: teacherData.mainSubject || "Teaching",
        score: 85,
      };

      newResume.style = cloneStyle(draftStyle);

      setResumeDraft({
        title: "",
        fullName: "",
        email: "",
        mobile: "",
        address: "",
        currentJobTitle: "",
        summary: "",
        skills: "",
        education: "",
        experience: "",
        certifications: "",
        languages: "",
        achievements: "",
        format: "PDF",
        fileName: "",
        notes: "",
      });

      // Best-effort archival copy of the rendered resume in document-management, referenced
      // directly on this resume's own exported_file_url - never read back for display or
      // download, which always re-render live from the current content/style instead.
      if (storedUser.id) {
        try {
          const html = buildResumeHtmlDocument(newResume, draftStyle);
          newResume.exportedFileUrl = await uploadDocumentRef({
            ownerId: String(storedUser.id),
            documentType: DOCUMENT_TYPES.TEACHER_RESUME,
            file: new Blob([html], { type: "text/html" }),
            fileName: `${cleanTitle}.html`,
          });
        } catch (error) {
          console.error("Failed to archive the resume export; continuing without it:", error);
        }
      }

      const updated = [...savedResumes, newResume];
      setSavedResumes(updated);

      try {
        await submitSections(["resumes"], {
          resumes: updated.map(toBackendResume),
        });
        alert("Resume created successfully!");
      } catch (error) {
        console.error("Failed to save resume:", error);
        alert("Resume was created, but saving it to the server failed. Please try again.");
      }
    } else {
      if (!resumeDraft.title.trim() && !resumeDraft.fileName.trim()) {
        alert("Please enter a resume title or choose a file.");
        return;
      }
      if (!resumeDraft.fileName.trim() || !resumeFileRef.current) {
        alert("Please choose a file to upload.");
        return;
      }
      const uploadResumeContent = validateFields({
        title: resumeDraft.title,
        notes: resumeDraft.notes,
      });
      if (!uploadResumeContent.valid) {
        alert(Object.values(uploadResumeContent.errors)[0]);
        return;
      }
      const cleanTitle =
        resumeDraft.title.trim() ||
        resumeDraft.fileName.replace(/\.[^/.]+$/, "");
      if (!storedUser.id) {
        alert("Your session is missing a user id. Please log in again before uploading.");
        return;
      }
      // The file goes to document-management; the resume keeps its reference (file_url).
      let fileUrl;
      setResumeUploading(true);
      try {
        fileUrl = await uploadDocumentRef({
          ownerId: String(storedUser.id),
          documentType: DOCUMENT_TYPES.TEACHER_RESUME,
          file: resumeFileRef.current,
          fileName: resumeDraft.fileName,
        });
      } catch (error) {
        console.error("Failed to upload resume file:", error);
        alert("Couldn't upload the resume file. Please try again.");
        return;
      } finally {
        setResumeUploading(false);
      }
      resumeFileRef.current = null;
      const newResume = {
        fileUrl,
        id: crypto.randomUUID(),
        name: resumeDraft.fileName,
        title: cleanTitle,
        fullName: `${teacherData.firstName} ${teacherData.lastName}`.trim(),
        email: teacherData.primaryEmail,
        mobile: teacherData.mobile,
        format: resumeDraft.format,
        fileName: resumeDraft.fileName,
        notes: resumeDraft.notes,
        source: "Uploaded",
        skill: teacherData.mainSubject || "Teaching",
        score: 85,
      };

      const updated = [...savedResumes, newResume];
      setSavedResumes(updated);

      setResumeDraft({
        title: "",
        fullName: "",
        email: "",
        mobile: "",
        address: "",
        currentJobTitle: "",
        summary: "",
        skills: "",
        education: "",
        experience: "",
        certifications: "",
        languages: "",
        achievements: "",
        format: "PDF",
        fileName: "",
        notes: "",
      });

      try {
        await submitSections(["resumes"], {
          resumes: updated.map(toBackendResume),
        });
        alert("Resume uploaded successfully!");
      } catch (error) {
        console.error("Failed to save resume:", error);
        alert("Resume was added, but saving it to the server failed. Please try again.");
      }
    }
  };

  const handleDeleteResume = async (index) => {
    const resume = savedResumes[index];
    if (!window.confirm(`Delete "${resume?.title || resume?.fileName || "this resume"}"?`)) return;
    const updated = savedResumes.filter((_, i) => i !== index);
    setSavedResumes(updated);

    try {
      await submitSections(["resumes"], {
        resumes: updated.map(toBackendResume),
      });
    } catch (error) {
      console.error("Failed to delete resume on the server:", error);
      alert("Removed locally, but the server update failed. Please try again.");
    }
  };

  const downloadResume = (resume) => {
    // Uploaded resume: the stored file itself.
    const documentId = documentIdOf(resume.fileUrl);
    if (documentId) {
      downloadDocument(documentId, resume.fileName || `${resume.title || "resume"}`).catch((error) => {
        console.error("Failed to download resume:", error);
        alert("Couldn't download the resume. Please try again.");
      });
      return;
    }
    // The Resume Builder's saved style for this resume (template, section
    // order/visibility, accent/font/spacing) - same renderer as the Studio's
    // live preview, see resumeBuilder/resumeDocument.js.
    const style = resumeBuilder.styleForResume(resume.id);
    if (resume.format === "PDF") {
      const printWindow = window.open("", "_blank");
      if (!printWindow) {
        alert("Please allow pop-ups for this site to download your resume as a PDF.");
        return;
      }
      printWindow.document.write(buildResumeHtmlDocument(resume, style));
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => printWindow.print(), 300);
      return;
    }

    const content = generateResumeText(resume, style);
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = resume.fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const addAward = async () => {
    const award = {
      type: resumeData.awardType,
      name: resumeData.awardName,
      by: resumeData.awardBy,
      year: resumeData.awardYear,
    };

    if (!hasValue(award)) {
      alert("Please enter award details before adding.");
      return;
    }
    const awardCheck = validateFields({ name: award.name, by: award.by });
    if (!awardCheck.valid) {
      alert(Object.values(awardCheck.errors)[0]);
      return;
    }
    const awardYearError = validateAchievementYear(award.year, {
      birthYear: teacherData.dobYear,
      label: "Award year",
    });
    if (awardYearError) {
      alert(awardYearError);
      return;
    }

    const editing = editingAwardIndex;
    const updatedAwards =
      editing !== null
        ? savedAwards.map((item, index) => (index === editing ? award : item))
        : [...savedAwards, award];
    setSavedAwards(updatedAwards);
    setEditingAwardIndex(null);
    clearAwardForm();

    try {
      await submitSections(["achievements"], {
        achievements: toBackendAchievements(updatedAwards, savedCourses),
      });
    } catch (error) {
      console.error("Failed to save achievement:", error);
      alert(
        editing !== null
          ? "Award was updated, but saving it to the server failed. Please try again."
          : "Award was added, but saving it to the server failed. Please try again.",
      );
    }
  };

  const clearAwardForm = () =>
    setResumeData((prev) => ({ ...prev, awardType: "", awardName: "", awardBy: "", awardYear: "" }));

  /** Edit: the saved award goes into the form; "Update Award" saves it back in its place. */
  const editAward = (index) => {
    const award = savedAwards[index];
    setResumeData((prev) => ({
      ...prev,
      awardType: award.type || "",
      awardName: award.name || "",
      awardBy: award.by || "",
      awardYear: award.year ? String(award.year) : "",
    }));
    setEditingAwardIndex(index);
  };

  const cancelAwardEdit = () => {
    setEditingAwardIndex(null);
    clearAwardForm();
  };

  const removeAward = async (index) => {
    if (!window.confirm("Delete this award?")) return;
    const updatedAwards = savedAwards.filter((_, i) => i !== index);
    setSavedAwards(updatedAwards);
    if (editingAwardIndex === index) cancelAwardEdit();
    else if (editingAwardIndex !== null && editingAwardIndex > index) setEditingAwardIndex(editingAwardIndex - 1);
    try {
      await submitSections(["achievements"], {
        achievements: toBackendAchievements(updatedAwards, savedCourses),
      });
    } catch (error) {
      console.error("Failed to delete achievement:", error);
      alert("Removed here, but the server update failed. Please try again.");
    }
  };

  const addCourse = async () => {
    const course = {
      type: resumeData.courseType,
      name: resumeData.courseName,
      by: resumeData.conductedBy,
      year: resumeData.courseYear,
    };

    if (!hasValue(course)) {
      alert("Please enter course details before adding.");
      return;
    }
    const courseCheck = validateFields({ name: course.name, by: course.by });
    if (!courseCheck.valid) {
      alert(Object.values(courseCheck.errors)[0]);
      return;
    }
    const courseYearError = validateAchievementYear(course.year, {
      birthYear: teacherData.dobYear,
      label: "Course year",
    });
    if (courseYearError) {
      alert(courseYearError);
      return;
    }

    const editing = editingCourseIndex;
    const updatedCourses =
      editing !== null
        ? savedCourses.map((item, index) => (index === editing ? course : item))
        : [...savedCourses, course];
    setSavedCourses(updatedCourses);
    setEditingCourseIndex(null);
    clearCourseForm();

    try {
      await submitSections(["achievements"], {
        achievements: toBackendAchievements(savedAwards, updatedCourses),
      });
    } catch (error) {
      console.error("Failed to save achievement:", error);
      alert(
        editing !== null
          ? "Course was updated, but saving it to the server failed. Please try again."
          : "Course was added, but saving it to the server failed. Please try again.",
      );
    }
  };

  const clearCourseForm = () =>
    setResumeData((prev) => ({ ...prev, courseType: "", courseName: "", conductedBy: "", courseYear: "" }));

  /** Edit: the saved course goes into the form; "Update Course" saves it back in its place. */
  const editCourse = (index) => {
    const course = savedCourses[index];
    setResumeData((prev) => ({
      ...prev,
      courseType: course.type || "",
      courseName: course.name || "",
      conductedBy: course.by || "",
      courseYear: course.year ? String(course.year) : "",
    }));
    setEditingCourseIndex(index);
  };

  const cancelCourseEdit = () => {
    setEditingCourseIndex(null);
    clearCourseForm();
  };

  const removeCourse = async (index) => {
    if (!window.confirm("Delete this course?")) return;
    const updatedCourses = savedCourses.filter((_, i) => i !== index);
    setSavedCourses(updatedCourses);
    if (editingCourseIndex === index) cancelCourseEdit();
    else if (editingCourseIndex !== null && editingCourseIndex > index) setEditingCourseIndex(editingCourseIndex - 1);
    try {
      await submitSections(["achievements"], {
        achievements: toBackendAchievements(savedAwards, updatedCourses),
      });
    } catch (error) {
      console.error("Failed to delete achievement:", error);
      alert("Removed here, but the server update failed. Please try again.");
    }
  };

  // Base identity fields every /teachers/update call needs, regardless of
  // which section(s) it scopes itself to.
  // NOTE: the Teacher contract's `teacherId` field has no snake_case
  // @JsonProperty/alias (unlike every other field) - it only binds from
  // the literal key "teacherId". Verified against the actual contract
  // jar: sending "teacher_id" throws UnrecognizedPropertyException, which
  // means every save using that key would have always been rejected.
  const baseIdentityPayload = () => ({
    teacherId: storedUser.id ? String(storedUser.id) : null,
    teacher_user_id: storedUser.id ? String(storedUser.id) : null,
  });

  // POSTs a section-scoped update, then re-fetches the profile so the UI
  // reflects what is actually in MongoDB rather than assuming the 202
  // Accepted response means the write has landed (UPDATE_TEACHER is
  // processed asynchronously off Kafka).
  const submitSections = async (sections, extraFields) => {
    const payload = {
      ...baseIdentityPayload(),
      updated_sections: sections,
      ...extraFields,
    };

    const savedAt = saveStartedAt();
    await updateTeacherProfile(payload);
    await refreshProfileFromBackend(extraFields, savedAt);
  };

  // Polls GET /teachers/me after a save. The update is processed asynchronously (202), so
  // the first reads can still return the copy from before the save: showing that would make
  // what was just added disappear (or a deleted item come back). So the server copy is only
  // applied once the lists that were sent (resumes, qualifications, ...) are on the server;
  // until then the screen keeps what was just saved.
  const refreshProfileFromBackend = async (sent = {}, savedAt = saveStartedAt()) => {
    const sentLists = Object.entries(sent || {}).filter(([, value]) => Array.isArray(value));
    const camel = (key) => key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
    const idOf = (item) =>
      item && typeof item === "object"
        ? item.resume_id ?? item.cover_letter_id ?? item.job_id ?? item.id ?? JSON.stringify(item)
        : String(item);
    const sameIds = (a, b) => {
      const left = a.map(idOf).map(String).sort();
      const right = b.map(idOf).map(String).sort();
      return left.length === right.length && left.every((v, i) => v === right[i]);
    };
    const stored = (data) =>
      sentLists.every(([key, value]) => {
        const server = data[key] ?? data[camel(key)];
        return Array.isArray(server) && sameIds(server, value);
      });

    // Reads once when teacher-profile's "profile updated" notification comes; without one,
    // waits PROFILE_REFRESH.delayMs before each read, at most PROFILE_REFRESH.attempts reads
    // (VITE_PROFILE_REFRESH_DELAY_MS / VITE_PROFILE_REFRESH_ATTEMPTS, default 2500 ms × 3).
    // Reads are shared, so the layout and dashboard get the new profile too.
    const { result, done } = await refreshAfterSave(
      () => fetchOwnTeacherProfile({ fresh: true }),
      (data) => Boolean(data) && (sentLists.length === 0 || stored(data)),
      { since: savedAt },
    );
    if (done) {
      applyBackendProfile(result);
      return result;
    }
    return null;
  };

  // Extracted so qualification/experience/achievement saves can send the
  // exact array they just computed (explicit value) instead of reading
  // savedQualifications/savedExperiences/savedAwards/savedCourses back out
  // of component state, which would still hold the pre-update value until
  // the next render (classic stale-closure risk right after setState).
  const toBackendQualification = (q) => ({
    class_level: q.classLevel
      ? QUALIFICATION_CLASS_LEVEL_MAP[q.classLevel] || q.classLevel
      : null,
    school_name: q.school || null,
    degree: effectiveValue(q.degree, q.degreeOther),
    course: effectiveValue(q.course, q.courseOther) || null,
    year_passed: q.year,
    medium: effectiveValue(q.medium, q.mediumOther) || null,
    mode: q.mode ? QUALIFICATION_MODE_MAP[q.mode] || q.mode : undefined,
    percentage: q.percentage || null,
    university: effectiveValue(q.university, q.universityOther) || null,
    college: effectiveValue(q.college, q.collegeOther) || null,
  });

  const toBackendExperience = (e) => ({
    school_name: e.school,
    is_current_employer: Boolean(e.currentEmployer),
    board: effectiveValue(e.board, e.boardOther) || null,
    start_date: e.startDate || undefined,
    end_date: e.currentEmployer ? null : e.endDate || null,
    main_subject: effectiveValue(e.mainSubject, e.mainSubjectOther) || undefined,
    other_subjects: effectiveValue(e.otherSubjects, e.otherSubjectsOther) || null,
    post_held: effectiveValue(e.post, e.postOther),
    salary_ctc_annual: e.salary ? Number(e.salary) : null,
    monthly_take_home: e.monthlyTakeHome ? Number(e.monthlyTakeHome) : null,
    reason_for_leaving: effectiveValue(e.reason, e.reasonOther) || null,
    details: e.details || null,
  });

  const toBackendAchievements = (awards, courses) => [
    ...awards.map((a) => ({
      category: "award",
      type: a.type || undefined,
      name: a.name,
      issued_by: a.by || undefined,
      year: a.year || undefined,
    })),
    ...courses.map((c) => ({
      category: "course",
      type: c.type || undefined,
      name: c.name,
      issued_by: c.by || undefined,
      year: c.year || undefined,
    })),
  ];

  const buildTeacherPayload = (sections) => {
    const dob =
      teacherData.dobDay && teacherData.dobMonth && teacherData.dobYear
        ? {
            day: Number(teacherData.dobDay),
            month: Number(teacherData.dobMonth),
            year: Number(teacherData.dobYear),
          }
        : undefined;

    const classesTaught = [
      ...new Set(
        (teacherData.classesTaught || [])
          .map((row) => effectiveValue(row.value, row.other))
          .filter((c) => c && c !== OTHER_VALUE),
      ),
    ];

    const languages = dynamicLanguages
      .filter((lang) => effectiveLanguage(lang))
      .map((lang) => ({
        language: effectiveLanguage(lang),
        proficiency: LANGUAGE_PROFICIENCY_MAP[lang.status] || lang.status,
      }));

    const qualifications = savedQualifications.map(toBackendQualification);
    const experiences = savedExperiences.map(toBackendExperience);
    const achievements = toBackendAchievements(savedAwards, savedCourses);

    // The Signup → TeacherProfile Kafka consumer auto-creates a Teacher
    // record (teacher_id === the signed-up user's id) for every TEACHER
    // signup, so by the time this page is reachable that record already
    // exists — every save from here is logically an UPDATE against it.
    // Only the fields belonging to the requested section(s) are included;
    // the backend merges by section, so anything left out here is simply
    // never touched rather than blanked out.
    const sectionSet = new Set(sections || []);
    const payload = {
      ...baseIdentityPayload(),
      updated_sections: sections,
    };

    if (sectionSet.has("basicInfo")) {
      Object.assign(payload, {
        title: teacherData.title || undefined,
        first_name: teacherData.firstName,
        middle_name: teacherData.middleName || null,
        last_name: teacherData.lastName,
        dob,
        age: teacherData.age ? Number(teacherData.age) : null,
        nationality: teacherData.nationality || undefined,
        current_job_title:
          effectiveValue(teacherData.currentJob, teacherData.currentJobOther) ||
          null,
        main_subject: effectiveValue(
          teacherData.mainSubject,
          teacherData.mainSubjectOther,
        ),
        additional_subjects: selectedAdditionalSubjects,
        classes_taught: classesTaught,
        languages,
        highest_qualification_1:
          effectiveValue(
            teacherData.highestQualificationOne,
            teacherData.highestQualificationOneOther,
          ) || null,
        highest_qualification_2:
          effectiveValue(
            teacherData.highestQualificationTwo,
            teacherData.highestQualificationTwoOther,
          ) || null,
        profile_photo_url: profileImage || null,
        summary: teacherData.briefWriteUp || null,
      });
    }

    if (sectionSet.has("contact")) {
      Object.assign(payload, {
        contact: {
          mobile: teacherData.mobile,
          whatsapp: teacherData.whatsapp || null,
          same_as_mobile: teacherData.sameAsMobile,
          primary_email: teacherData.primaryEmail,
          secondary_email: teacherData.secondaryEmail || null,
        },
        address: {
          pin_code: teacherData.pinCode || null,
          city: teacherData.city || null,
          state: teacherData.state || null,
          full_address: teacherData.address || null,
        },
      });
    }

    if (sectionSet.has("qualifications")) {
      payload.qualifications = qualifications;
    }
    if (sectionSet.has("experiences")) {
      payload.experiences = experiences;
    }
    if (sectionSet.has("achievements")) {
      payload.achievements = achievements;
    }

    return payload;
  };

  /** Field errors of My Profile (names, DOB / age, languages). */
  const basicInfoErrorsOf = () => {
    const errors = {};
    const put = (key, message) => {
      if (message) errors[key] = message;
    };
    put("firstName", validateName(teacherData.firstName, "First name", { required: true }));
    put("middleName", validateName(teacherData.middleName, "Middle name"));
    put("lastName", validateName(teacherData.lastName, "Last name"));
    put("dob", validateDob(teacherData.dobDay, teacherData.dobMonth, teacherData.dobYear));
    const age = String(teacherData.age || "").trim();
    if (!dobComplete && age && (Number(age) < 18 || Number(age) > 100)) {
      errors.age = "Age must be between 18 and 100.";
    }
    put("languages", validateLanguages(dynamicLanguages));
    const writeUpWords = countWords(teacherData.briefWriteUp);
    if (writeUpWords > 0 && writeUpWords < WRITE_UP_MIN_WORDS) {
      errors.briefWriteUp = `The professional write-up needs at least ${WRITE_UP_MIN_WORDS} words (now ${writeUpWords}).`;
    } else if (writeUpWords > WRITE_UP_MAX_WORDS) {
      errors.briefWriteUp = `The professional write-up can have at most ${WRITE_UP_MAX_WORDS} words (now ${writeUpWords}).`;
    }
    return errors;
  };

  /** Field errors of Contact Details (numbers, PIN / City / State, address). */
  const contactErrorsOf = () => {
    const errors = {
      ...validateLocation(teacherData, pinLookup),
    };
    const put = (key, message) => {
      if (message) errors[key] = message;
    };
    put("mobile", validateMobile(teacherData.mobile, "Mobile number", { required: true }));
    put("whatsapp", validateMobile(teacherData.whatsapp, "WhatsApp number"));
    put("address", validateAddress(teacherData.address));
    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Enter in a read-only section must not save anything.
    if (EDITABLE_SECTIONS.includes(activeSection) && editingSection !== activeSection) return;
    if (activeSection === "qualification" && showQualificationForm) {
      if (await saveQualificationDraft()) alert("Qualification saved successfully");
      return;
    }

    if (activeSection === "experience" && showExperienceForm) {
      if (await saveExperienceDraft()) alert("Experience saved successfully");
      return;
    }

    const sectionErrors =
      activeSection === "contact" ? contactErrorsOf() : basicInfoErrorsOf();
    setProfileErrors(sectionErrors);
    const sectionMessages = Object.values(sectionErrors);
    if (sectionMessages.length > 0) {
      alert(`Please correct the highlighted fields: ${sectionMessages[0]}`);
      return;
    }

    const profileContent = validateFields({
      briefWriteUp: teacherData.briefWriteUp,
      address: teacherData.address,
    });
    if (!profileContent.valid) {
      alert(Object.values(profileContent.errors)[0]);
      return;
    }

    if (savingRef.current) return;

    try {
      const user = JSON.parse(localStorage.getItem("currentUser") || "{}");
      const updatedUser = {
        ...user,
        firstName: teacherData.firstName,
        lastName: teacherData.lastName,
        name: `${teacherData.firstName} ${teacherData.lastName}`.trim(),
        phone: teacherData.mobile,
        email: teacherData.primaryEmail,
        city: teacherData.city,
        profilePhoto: profileImage,
      };
      localStorage.setItem("currentUser", JSON.stringify(updatedUser));
      window.dispatchEvent(new Event("storage"));
    } catch (err) {
      console.error("Error saving profile to localStorage:", err);
    }

    if (!storedUser.id) {
      alert("Your session is missing a user id. Please log in again before saving.");
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      // UPDATE: POST /teachers/update → 202 CommandAcceptedResponse.
      // The signup-driven auto-created record (teacherId = storedUser.id)
      // already exists by the time a logged-in TEACHER reaches this page,
      // so this always updates it rather than creating a second one.
      // Section-scoped: the footer Save button only ever appears on the
      // My Profile / Contact / Achievements tabs; Achievements has its
      // own Add buttons that already save themselves, so a footer submit
      // from that tab is harmless (just re-saves basicInfo) rather than a
      // silent achievements no-op.
      const sections = activeSection === "contact" ? ["contact"] : ["basicInfo"];
      const payload = buildTeacherPayload(sections);
      const savedAt = saveStartedAt();
      await updateTeacherProfile(payload);
      await refreshProfileFromBackend({}, savedAt);
      editSnapshotRef.current = null;
      setEditingSection(null);
      alert("Profile saved successfully");
    } catch (error) {
      console.error("Error saving teacher profile:", error);
      // ErrorResponse { code, message } from the API, when present.
      const serverMessage = error?.response?.data?.message;
      alert(
        serverMessage
          ? `Failed to save profile: ${serverMessage}`
          : "Failed to save profile. Please try again.",
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  // Same score as the dashboard and side menu: calculated from the saved profile
  // (GET /teachers/me, shared), so every teacher screen shows the same number.
  const completion = profileCompletion(sharedTeacherProfile);
  const renderBasicInfo = () => (
    <>
      <SectionHeader
        title="My Profile"
        description="Keep your identity, teaching preferences, and profile details accurate for schools."
      />
      <div className={styles.basicInfoNameGrid}>
        <Field label="Title">
          <Select
            value={teacherData.title}
            onChange={(v) => setField("title", v)}
            options={TITLES}
          />
        </Field>
        <Field label="First Name" required error={profileErrors.firstName}>
          <Input
            value={teacherData.firstName}
            maxLength={NAME_MAX_LENGTH}
            onChange={(value) => {
              clearProfileError("firstName");
              setTeacherData((prev) => ({
                ...prev,
                firstName: value.slice(0, NAME_MAX_LENGTH),
              }));
            }}
          />
        </Field>
        <Field label="Middle Name" error={profileErrors.middleName}>
          <Input
            value={teacherData.middleName}
            maxLength={NAME_MAX_LENGTH}
            placeholder="Optional"
            onChange={(value) => {
              clearProfileError("middleName");
              setTeacherData((prev) => ({
                ...prev,
                middleName: value.slice(0, NAME_MAX_LENGTH),
              }));
            }}
          />
        </Field>
        <Field label="Last Name" error={profileErrors.lastName}>
          <Input
            value={teacherData.lastName}
            maxLength={NAME_MAX_LENGTH}
            onChange={(value) => {
              clearProfileError("lastName");
              setTeacherData((prev) => ({
                ...prev,
                lastName: value.slice(0, NAME_MAX_LENGTH),
              }));
            }}
          />
        </Field>
      </div>

      <div className={styles.basicInfoDobGrid}>
        <div className={styles.flexColStart}>
          <label className={labelClass}>DOB</label>
          <div className={styles.dobInputGrid}>
            {/* Digits only: day 01–31, month 01–12, two digits at most. */}
            <NumericInput
              value={teacherData.dobDay}
              placeholder="DD"
              aria-label="Day of birth (01–31)"
              min={1}
              max={31}
              padOnBlur
              onChange={(value) => handleDobFieldChange("dobDay", value)}
            />
            <NumericInput
              value={teacherData.dobMonth}
              placeholder="MM"
              aria-label="Month of birth (01–12)"
              min={1}
              max={12}
              padOnBlur
              onChange={(value) => handleDobFieldChange("dobMonth", value)}
            />

            <Select
              value={teacherData.dobYear}
              onChange={(value) => handleDobFieldChange("dobYear", value)}
              placeholder="YYYY"
              options={birthYearOptions}
            />
          </div>
          {profileErrors.dob && (
            <p className={styles.errorTextSm} role="alert">
              {profileErrors.dob}
            </p>
          )}
        </div>
        <div className={styles.flexColStart}>
          <label className={labelClass}>Age (Years Only)</label>
          <NumericInput
            value={teacherData.age}
            placeholder="Auto calculated"
            aria-label="Age in years"
            disabled={dobComplete}
            maxLength={3}
            max={100}
            onChange={(value) =>
              setTeacherData((prev) => ({
                ...prev,
                age: value,
              }))
            }
          />
          {profileErrors.age ? (
            <p className={styles.errorTextSm} role="alert">
              {profileErrors.age}
            </p>
          ) : (
            <p className={styles.helperText}>
              If DOB not entered, user can enter age.
            </p>
          )}
        </div>
        <div className={styles.flexColStart}>
          <label className={labelClass}>Nationality</label>
          <Select
            value={teacherData.nationality}
            onChange={(v) => setField("nationality", v)}
            placeholder="Select nationality"
            options={nationalities}
          />
        </div>
      </div>

      <div className={styles.basicInfoLowerGrid}>
        <SelectWithOther
          label="Current Job Title"
          value={teacherData.currentJob}
          onChange={(v) => setField("currentJob", v)}
          otherValue={teacherData.currentJobOther}
          onOtherChange={(v) => setField("currentJobOther", v)}
          placeholder="Select..."
          options={CURRENT_JOB_TITLES}
        />
        <div>
          <SelectWithOther
            label="Main Subject"
            value={teacherData.mainSubject}
            onChange={(v) => setField("mainSubject", v)}
            otherValue={teacherData.mainSubjectOther}
            onOtherChange={(v) => setField("mainSubjectOther", v)}
            placeholder="Select Subject"
            options={MAIN_SUBJECTS}
          />
          <p className={styles.helperTextTight}>
            Only one can be selected.
          </p>
        </div>
        <div className={styles.lgColSpan2}>
          <label className={labelClass}>Additional Subject(s)</label>
          {/* Selected subjects as removable tags */}
          {selectedAdditionalSubjects.length > 0 && (
            <div className={styles.subjectTagsRow}>
              {selectedAdditionalSubjects.map((subject) => (
                <span
                  key={subject}
                  className={styles.subjectTag}
                >
                  {subject}
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedAdditionalSubjects((prev) =>
                        prev.filter((s) => s !== subject),
                      )
                    }
                    className={styles.subjectTagRemoveBtn}
                  >
                    <X size={13} />
                  </button>
                </span>
              ))}
            </div>
          )}
          {/* Dropdown + manual input row (same slot, no extra field appears) */}
          <div className={styles.subjectPickerRow}>
            {showAdditionalSubjectOther ? (
              <>
                <Input
                  value={additionalSubjectOtherText}
                  placeholder="Type custom subject"
                  onChange={setAdditionalSubjectOtherText}
                  autoFocus
                />
                <Button
                  type="button"
                  variant="filled"
                  onClick={() => {
                    const val = additionalSubjectOtherText.trim();
                    if (val && !selectedAdditionalSubjects.includes(val)) {
                      setSelectedAdditionalSubjects((prev) => [...prev, val]);
                    }
                    setAdditionalSubjectOtherText("");
                    setShowAdditionalSubjectOther(false);
                  }}
                >
                  Add
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    setAdditionalSubjectOtherText("");
                    setShowAdditionalSubjectOther(false);
                  }}
                  className={styles.subjectOtherBackBtn}
                  aria-label="Choose from list instead"
                  title="Choose from list instead"
                >
                  <RotateCcw size={14} />
                </button>
              </>
            ) : (
              <select
                value=""
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === OTHER_VALUE) {
                    setShowAdditionalSubjectOther(true);
                    return;
                  }
                  if (val && !selectedAdditionalSubjects.includes(val)) {
                    setSelectedAdditionalSubjects((prev) => [...prev, val]);
                  }
                }}
                className={`${inputClass} ${styles.subjectSelectFlex}`}
              >
                <option value="">Select additional subject...</option>
                {ALL_ADDITIONAL_SUBJECTS.filter(
                  (s) => !selectedAdditionalSubjects.includes(s),
                ).map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            )}
          </div>
          <p className={styles.helperTextTight}>
            Select from dropdown or choose "Other" to type a custom subject.
          </p>
        </div>
        <div className={styles.lgColSpan3}>
          <div className={styles.languageHeaderRow}>
            <label className={labelClass}>Classes Taught</label>
            {(teacherData.classesTaught || []).length < MAX_CLASSES_TAUGHT && (
              <Button
                type="button"
                variant="outlined"
                startIcon="plusIcon"
                onClick={() =>
                  setTeacherData((prev) => ({
                    ...prev,
                    classesTaught: [...(prev.classesTaught || []), { value: "", other: "" }],
                  }))
                }
              >
                Add Class
              </Button>
            )}
          </div>
          <div className={styles.classesTaughtRow}>
            {(teacherData.classesTaught || [{ value: "", other: "" }]).map((row, idx, rows) => {
              const updateRow = (patch) =>
                setTeacherData((prev) => ({
                  ...prev,
                  classesTaught: (prev.classesTaught || []).map((r, i) => (i === idx ? { ...r, ...patch } : r)),
                }));
              return (
                <div key={idx} className={styles.classEntry}>
                  <span className={styles.classIndexLabel}>({idx + 1})</span>
                  <div className={styles.classSelectWrap}>
                    <SelectOrOther
                      value={row.value}
                      onChange={(v) => updateRow({ value: v })}
                      otherValue={row.other}
                      onOtherChange={(v) => updateRow({ other: v })}
                      options={CLASSES_TAUGHT}
                    />
                  </div>
                  {rows.length > 1 && (
                    <button
                      type="button"
                      className={styles.languageRemoveBtn}
                      aria-label={`Remove class ${idx + 1}`}
                      title="Remove this class"
                      onClick={() =>
                        setTeacherData((prev) => ({
                          ...prev,
                          classesTaught: (prev.classesTaught || []).filter((_, i) => i !== idx),
                        }))
                      }
                    >
                      <X size={18} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <p className={styles.helperTextTight}>
            Add each class you teach, up to {MAX_CLASSES_TAUGHT}. Use "Add Class" for more, or × to remove one.
          </p>
        </div>
        <div className={styles.lgColSpan3}>
          <div className={styles.languageHeaderRow}>
            <label className={labelClass}>Languages</label>
            <Button
              type="button"
              variant="outlined"
              startIcon="plusIcon"
              onClick={() => {
                const last = dynamicLanguages[dynamicLanguages.length - 1];
                if (last && (!effectiveLanguage(last) || !last.status)) {
                  setProfileErrors((prev) => ({
                    ...prev,
                    languages: "Complete the language and proficiency above before adding another.",
                  }));
                  return;
                }
                clearProfileError("languages");
                setDynamicLanguages((prev) => [
                  ...prev,
                  { language: "", status: "", languageOther: "" },
                ]);
              }}
            >
              Add Language
            </Button>
          </div>
        </div>

        <div className={styles.lgColSpan3}>
          <div className={styles.languageRowsStack}>
            {dynamicLanguages.map((lang, idx) => (
              <div
                key={idx}
                className={styles.languageRow}
              >
                <div className={styles.otherFieldWrap}>
                  <SelectOrOther
                    value={lang.language}
                    onChange={(v) => {
                      clearProfileError("languages");
                      setDynamicLanguages((prev) =>
                        prev.map((l, i) =>
                          i === idx ? { ...l, language: v } : l,
                        ),
                      );
                    }}
                    otherValue={lang.languageOther || ""}
                    onOtherChange={(v) =>
                      setDynamicLanguages((prev) =>
                        prev.map((l, i) =>
                          i === idx ? { ...l, languageOther: v } : l,
                        ),
                      )
                    }
                    placeholder="Select language..."
                    options={languageOptions}
                  />
                </div>
                <Select
                  value={lang.status}
                  onChange={(v) => {
                    clearProfileError("languages");
                    setDynamicLanguages((prev) =>
                      prev.map((l, i) => (i === idx ? { ...l, status: v } : l)),
                    );
                  }}
                  placeholder="Select proficiency..."
                  options={languageStatuses}
                />
                {dynamicLanguages.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      clearProfileError("languages");
                      setDynamicLanguages((prev) =>
                        prev.filter((_, i) => i !== idx),
                      );
                    }}
                    className={styles.languageRemoveBtn}
                    aria-label="Remove language"
                    title="Remove this language"
                  >
                    <X size={18} />
                  </button>
                )}
              </div>
            ))}
          </div>
          {profileErrors.languages && (
            <p className={styles.errorTextSm} role="alert">
              {profileErrors.languages}
            </p>
          )}
        </div>
        <div className={styles.lgColSpan3}>
          <div className={styles.qualificationGrid}>
            <span className={styles.qualificationLabel}>
              Highest Qualification 1
            </span>
            <div>
              <SelectOrOther
                value={teacherData.highestQualificationOne}
                onChange={(v) => setField("highestQualificationOne", v)}
                otherValue={teacherData.highestQualificationOneOther}
                onOtherChange={(v) => setField("highestQualificationOneOther", v)}
                options={qualificationOptions.degrees}
              />
            </div>
            <span className={styles.qualificationLabel}>
              Highest Qualification 2
            </span>
            <div>
              <SelectOrOther
                value={teacherData.highestQualificationTwo}
                onChange={(v) => setField("highestQualificationTwo", v)}
                otherValue={teacherData.highestQualificationTwoOther}
                onOtherChange={(v) => setField("highestQualificationTwoOther", v)}
                options={qualificationOptions.degrees}
              />
            </div>
          </div>
        </div>
        <div className={styles.lgColSpan3}>
          <div className={styles.writeUpHeaderRow}>
            <label className={labelClass}>
              Brief Professional Write-up ({WRITE_UP_MIN_WORDS}–{WRITE_UP_MAX_WORDS} words)
            </label>
            <div className={styles.aiActionsRow}>
              {writeUpHistory.canUndo && !writeUpGenerating && (
                <UndoAiButton onClick={undoWriteUp} count={writeUpHistory.count} />
              )}
              <Button
                type="button"
                variant="filled"
                size="sm"
                startIcon={<Wand2 size={13} />}
                loading={writeUpGenerating}
                onClick={handleGenerateWriteUp}
              >
                {writeUpGenerating ? "Generating…" : "AI Generate Write-up"}
              </Button>
            </div>
          </div>
          <textarea
            name="briefWriteUp"
            value={teacherData.briefWriteUp}
            onChange={(e) => {
              clearProfileError("briefWriteUp");
              handleChange(e);
            }}
            maxLength={900}
            rows={4}
            aria-invalid={profileErrors.briefWriteUp ? true : undefined}
            className={`${inputClass} ${styles.inputTextarea}`}
            placeholder="Write a short professional summary about yourself — your teaching philosophy, key strengths, and what makes you stand out as an educator... or click 'AI Generate Write-up' and edit the result."
          />
          {(() => {
            const words = countWords(teacherData.briefWriteUp);
            const inRange = words >= WRITE_UP_MIN_WORDS && words <= WRITE_UP_MAX_WORDS;
            return (
              <p
                className={`${styles.wordCountText} ${
                  words === 0 ? "" : inRange ? styles.wordCountOk : styles.wordCountBad
                }`}
                aria-live="polite"
              >
                {words} words · minimum {WRITE_UP_MIN_WORDS}, maximum {WRITE_UP_MAX_WORDS}
                {words > 0 && words < WRITE_UP_MIN_WORDS && ` · ${WRITE_UP_MIN_WORDS - words} more needed`}
                {words > WRITE_UP_MAX_WORDS && ` · ${words - WRITE_UP_MAX_WORDS} too many`}
              </p>
            );
          })()}
          {profileErrors.briefWriteUp && (
            <p className={styles.errorTextSm} role="alert">
              {profileErrors.briefWriteUp}
            </p>
          )}
          <p className={styles.helperTextTight}>
            "AI Generate Write-up" drafts a summary from your profile; you can edit it freely before saving, or use "Undo AI text" to bring back what you had before.
          </p>
        </div>
      </div>
    </>
  );

  const renderContact = () => (
    <>
      <SectionHeader
        title="Contact Details"
        description="Update your primary communication methods and postal address."
      />
      <div className={styles.contactSectionStack}>
        <div>
          <div className={styles.contactSubHeaderRow}>
            <span className={styles.contactSubHeaderIcon}>
              <Phone size={19} />
            </span>
            <h3 className={styles.contactSubHeaderTitle}>Phone & Email</h3>
          </div>
          <div className={styles.contactFieldsGrid}>
            <Field label="Mobile Number" required error={profileErrors.mobile}>
              <PhoneNumberInput
                value={teacherData.mobile}
                error={Boolean(profileErrors.mobile)}
                aria-label="Mobile number"
                onChange={(digits) => {
                  clearProfileError("mobile");
                  setTeacherData((prev) => ({ ...prev, mobile: digits }));
                }}
              />
            </Field>
            <div>
              <Field label="WhatsApp Number" error={profileErrors.whatsapp}>
                <PhoneNumberInput
                  value={teacherData.whatsapp}
                  error={Boolean(profileErrors.whatsapp)}
                  aria-label="WhatsApp number"
                  onChange={(digits) => {
                    clearProfileError("whatsapp");
                    setTeacherData((prev) => ({ ...prev, whatsapp: digits }));
                  }}
                />
              </Field>
              <label className={styles.sameAsMobileLabel}>
                <input
                  type="checkbox"
                  name="sameAsMobile"
                  checked={teacherData.sameAsMobile}
                  onChange={handleChange}
                  className={styles.sameAsMobileCheckbox}
                />
                Same as Mobile Number
              </label>
            </div>
            <Field label="Primary Email *">
              <Input
                type="email"
                value={teacherData.primaryEmail}
                onChange={(value) =>
                  setTeacherData((prev) => ({
                    ...prev,
                    primaryEmail: value,
                  }))
                }
              />
            </Field>
            <Field label="Secondary Email">
              <Input
                type="email"
                value={teacherData.secondaryEmail}
                placeholder="Enter secondary email"
                onChange={(value) =>
                  setTeacherData((prev) => ({
                    ...prev,
                    secondaryEmail: value,
                  }))
                }
              />
            </Field>
          </div>
        </div>
        <div>
          <div className={styles.addressSubHeaderRow}>
            <div className={styles.addressSubHeaderLeft}>
              <span className={styles.contactSubHeaderIcon}>
                <MapPin size={19} />
              </span>
              <h3 className={styles.contactSubHeaderTitle}>
                Postal Address
              </h3>
            </div>
            <span className={styles.smartEntryBadge}>
              <Sparkles size={14} /> Smart Entry
            </span>
          </div>

          {/* Locality search — type an area name, pick from results, everything fills */}
          <div className={styles.localitySearchCard}>
            <Field label="Search Area / Locality">
              <div className={styles.relativeWrap}>
                <Input
                  value={areaQuery}
                  placeholder="Type an area name, e.g. Rajendra Nagar (min 3 letters)"
                  autoComplete="off"
                  onChange={(value) => {
                    setAreaQuery(value);
                    setAreaError("");
                  }}
                  onFocus={() =>
                    areaResults.length > 0 && setShowAreaDropdown(true)
                  }
                />
                {areaLoading && (
                  <span className={styles.searchingBadge}>
                    Searching…
                  </span>
                )}

                {showAreaDropdown && areaResults.length > 0 && (
                  <div className={styles.localityDropdown}>
                    {areaResults.map((po, i) => (
                      <button
                        key={`${po.Name}-${po.Pincode}-${i}`}
                        type="button"
                        onClick={() => handleSelectLocality(po)}
                        className={styles.localityOptionBtn}
                      >
                        <span>
                          <span className={styles.localityOptionName}>
                            {po.Name}
                          </span>
                          <span className={styles.localityOptionMeta}>
                            {po.District}, {po.State}
                          </span>
                        </span>
                        <span className={styles.localityOptionPincode}>
                          {po.Pincode}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {areaError ? (
                <p className={styles.errorTextSm}>{areaError}</p>
              ) : (
                <p className={styles.helperTextSm}>
                  Select a locality and the City, State &amp; PIN code fill in
                  automatically.
                </p>
              )}
            </Field>
          </div>

          <div className={styles.addressLightCard}>
            <div className={styles.addressFieldsGrid}>
              <Field label="PIN Code" required error={profileErrors.pinCode}>
                <div className={styles.relativeWrap}>
                  <Input
                    name="pinCode"
                    value={teacherData.pinCode}
                    inputMode="numeric"
                    onChange={(value) => {
                      setPincodeError("");
                      handleChange({
                        target: {
                          name: "pinCode",
                          value: value.replace(/\D/g, "").slice(0, 6),
                        },
                      });
                    }}
                    placeholder="Enter PIN"
                  />
                  {pincodeLoading && (
                    <span className={styles.fetchingBadge}>
                      Fetching…
                    </span>
                  )}
                </div>
                {profileErrors.pinCode ? null : pincodeError ? (
                  <p className={styles.errorTextSm}>{pincodeError}</p>
                ) : (
                  <p className={styles.helperTextXs}>
                    Auto-filled from locality search, or type a 6-digit PIN to
                    fill the rest.
                  </p>
                )}
              </Field>
              <Field label="City" required error={profileErrors.city}>
                <Input
                  name="city"
                  value={teacherData.city}
                  onChange={(value) =>
                    handleChange({
                      target: {
                        name: "city",
                        value,
                      },
                    })
                  }
                  placeholder="Type city"
                />
              </Field>
              <Field label="State" required error={profileErrors.state}>
                <Input
                  name="state"
                  value={teacherData.state}
                  // Filled from the PIN code; only typed when the PIN can't be looked up.
                  readOnly={
                    pinLookup?.status === "ok" &&
                    pinLookup.pin === String(teacherData.pinCode).trim()
                  }
                  onChange={(value) =>
                    handleChange({
                      target: {
                        name: "state",
                        value,
                      },
                    })
                  }
                  placeholder="Auto-filled"
                />
              </Field>
            </div>
          </div>

          <div className={styles.fullAddressWrap}>
            <Field
              label="Full Address for Correspondence"
              required
              error={profileErrors.address}
            >
              <textarea
                name="address"
                value={teacherData.address}
                onChange={handleChange}
                maxLength={300}
                className={`${inputClass} ${styles.inputTextareaMinH28}`}
                placeholder="e.g. Flat 12B, Sunrise Apartments, Sector 7, Rohini"
              />
              {!profileErrors.address && (
                <p className={styles.helperTextXs}>
                  Include house / flat number, building, street and locality.
                  City, State and PIN code are taken from the fields above.
                </p>
              )}
            </Field>
          </div>
        </div>
      </div>
    </>
  );

  const renderQualification = () => (
    <>
      <SectionHeader title="Academic Qualifications" />
      <div className={styles.sectionStack7}>
        {!showQualificationForm && (
          <Button
            type="button"
            variant="filled"
            startIcon="plusIcon"
            onClick={addQualification}
          >
            Add Qualification
          </Button>
        )}

        {showQualificationForm && (
          <div
            ref={qualificationFormRef}
            className={styles.formCard}
          >
            <div className={styles.formGrid3}>
              <div className={styles.lgColSpan3}>
                <Field
                  label="Qualification Type"
                  required
                  error={qualificationErrors.level}
                >
                  <div
                    className={styles.qualificationTypeToggle}
                    role="radiogroup"
                    aria-label="Qualification type"
                  >
                    {[
                      [QUALIFICATION_SCHOOL, "School Education (10th / 12th)"],
                      [QUALIFICATION_HIGHER, "Higher Education (Degree)"],
                    ].map(([level, text]) => (
                      <button
                        key={level}
                        type="button"
                        role="radio"
                        aria-checked={draftQualificationLevel === level}
                        className={`${styles.qualificationTypeBtn} ${
                          draftQualificationLevel === level
                            ? styles.qualificationTypeBtnActive
                            : ""
                        }`}
                        onClick={() => chooseQualificationLevel(level)}
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                </Field>
              </div>
              <div className={styles.lgColSpan3}>
                <div
                  className={`${styles.qualificationSubsection} ${
                    draftQualificationLevel === QUALIFICATION_HIGHER
                      ? styles.qualificationSubsectionDisabled
                      : ""
                  }`}
                  aria-disabled={draftQualificationLevel === QUALIFICATION_HIGHER}
                  inert={draftQualificationLevel === QUALIFICATION_HIGHER}
                >
                  <h4 className={styles.qualificationSubsectionTitle}>
                    School Education
                    {draftQualificationLevel === QUALIFICATION_HIGHER && (
                      <span className={styles.qualificationSubsectionNote}>
                        Not required for Higher Education
                      </span>
                    )}
                  </h4>
                  <div className={styles.formGrid3}>
                    <Field
                      label="Class"
                      required={draftQualificationLevel !== QUALIFICATION_HIGHER}
                      error={qualificationErrors.classLevel}
                    >
                      <Select
                        value={qualificationDraft.classLevel}
                        onChange={updateQualificationClass}
                        placeholder="Select Class"
                        options={qualificationOptions.class_levels}
                        disabled={draftQualificationLevel === QUALIFICATION_HIGHER}
                      />
                    </Field>
                    <Field
                      label="School Name"
                      required={draftQualificationLevel !== QUALIFICATION_HIGHER}
                      error={qualificationErrors.school}
                    >
                      <Input
                        value={qualificationDraft.school}
                        placeholder="Enter school name"
                        maxLength={120}
                        disabled={draftQualificationLevel === QUALIFICATION_HIGHER}
                        onChange={(value) =>
                          updateQualification("school", value)
                        }
                      />
                    </Field>
                  </div>
                </div>
              </div>
              <div className={styles.lgColSpan3}>
                <div
                  className={`${styles.qualificationSubsection} ${
                    draftQualificationLevel === QUALIFICATION_SCHOOL
                      ? styles.qualificationSubsectionDisabled
                      : ""
                  }`}
                  aria-disabled={draftQualificationLevel === QUALIFICATION_SCHOOL}
                  inert={draftQualificationLevel === QUALIFICATION_SCHOOL}
                >
                  <h4 className={styles.qualificationSubsectionTitle}>
                    Higher Education
                    {draftQualificationLevel === QUALIFICATION_SCHOOL && (
                      <span className={styles.qualificationSubsectionNote}>
                        Not required for School Education
                      </span>
                    )}
                  </h4>
                  <div className={styles.formGrid3}>
                    <SelectWithOther
                      label="Degree"
                      required={draftQualificationLevel !== QUALIFICATION_SCHOOL}
                      error={qualificationErrors.degree}
                      disabled={draftQualificationLevel === QUALIFICATION_SCHOOL}
                      value={qualificationDraft.degree}
                      onChange={updateQualificationDegree}
                      otherValue={qualificationDraft.degreeOther}
                      onOtherChange={(v) => updateQualification("degreeOther", v)}
                      placeholder="Select Degree"
                      options={qualificationOptions.degrees}
                    />
                    <SelectWithOther
                      label="Course Name"
                      required={draftQualificationLevel !== QUALIFICATION_SCHOOL}
                      error={qualificationErrors.course}
                      disabled={draftQualificationLevel === QUALIFICATION_SCHOOL}
                      value={qualificationDraft.course}
                      onChange={(v) => updateQualification("course", v)}
                      otherValue={qualificationDraft.courseOther}
                      onOtherChange={(v) => updateQualification("courseOther", v)}
                      placeholder="Select Course"
                      options={courseOptionsFor(qualificationDraft.degree)}
                    />
                    <SelectWithOther
                      label="University Name"
                      required={draftQualificationLevel !== QUALIFICATION_SCHOOL}
                      error={qualificationErrors.university}
                      disabled={draftQualificationLevel === QUALIFICATION_SCHOOL}
                      value={qualificationDraft.university}
                      onChange={(v) => updateQualification("university", v)}
                      otherValue={qualificationDraft.universityOther}
                      onOtherChange={(v) =>
                        updateQualification("universityOther", v)
                      }
                      placeholder="Select University"
                      options={qualificationOptions.universities}
                    />
                    <SelectWithOther
                      label="College Name"
                      disabled={draftQualificationLevel === QUALIFICATION_SCHOOL}
                      value={qualificationDraft.college}
                      onChange={(v) => updateQualification("college", v)}
                      otherValue={qualificationDraft.collegeOther}
                      onOtherChange={(v) => updateQualification("collegeOther", v)}
                      placeholder="Select College / Institution"
                      options={qualificationOptions.colleges}
                    />
                  </div>
                </div>
              </div>
              <Field label="Year Passed" required error={qualificationErrors.year}>
                <Input
                  value={qualificationDraft.year}
                  placeholder="e.g. 2023"
                  inputMode="numeric"
                  maxLength={4}
                  onChange={(value) =>
                    updateQualification("year", value.replace(/\D/g, "").slice(0, 4))
                  }
                />
              </Field>
              <SelectWithOther
                label="Medium of Instruction"
                value={qualificationDraft.medium}
                onChange={(v) => updateQualification("medium", v)}
                otherValue={qualificationDraft.mediumOther}
                onOtherChange={(v) => updateQualification("mediumOther", v)}
                placeholder="Select Medium"
                options={qualificationOptions.mediums}
              />
              <Field label="Mode of Study">
                <Select
                  value={qualificationDraft.mode}
                  onChange={(v) => updateQualification("mode", v)}
                  placeholder="Select Mode"
                  options={qualificationOptions.modes}
                />
              </Field>
              <Field label="Percentage %" error={qualificationErrors.percentage}>
                <PercentageInput
                  value={qualificationDraft.percentage}
                  aria-label="Percentage (0 to 100)"
                  onChange={(value) => updateQualification("percentage", value)}
                  placeholder="0 – 100, e.g. 76.25"
                />
              </Field>
            </div>
            <div className={styles.formActionsRow}>
              <Button
                variant="filled"
                startIcon="saveIcon"
                onClick={saveQualificationDraft}
              >
                Save
              </Button>
              <Button
                variant="filled"
                startIcon="plusIcon"
                onClick={saveAndAddQualification}
              >
                Add Another
              </Button>
            </div>
          </div>
        )}

        {renderQualificationTable(
          "School Education",
          QUALIFICATION_SCHOOL,
          ["Class", "School", "Year", "%", "Medium", "Mode", "Action"],
          (item) => [
            item.classLevel,
            item.school,
            item.year,
            item.percentage ? `${formatPercentage(item.percentage)}%` : "",
            effectiveValue(item.medium, item.mediumOther),
            item.mode,
          ],
        )}
        {renderQualificationTable(
          "Higher Education",
          QUALIFICATION_HIGHER,
          ["Degree", "Course", "University", "College", "Year", "%", "Medium", "Mode", "Action"],
          (item) => [
            effectiveValue(item.degree, item.degreeOther),
            effectiveValue(item.course, item.courseOther),
            effectiveValue(item.university, item.universityOther),
            effectiveValue(item.college, item.collegeOther),
            item.year,
            item.percentage ? `${formatPercentage(item.percentage)}%` : "",
            effectiveValue(item.medium, item.mediumOther),
            item.mode,
          ],
        )}
      </div>
    </>
  );

  /** Saved qualifications of one level; Edit / Delete use the index in savedQualifications. */
  const renderQualificationTable = (title, level, headings, cellsOf) => {
    const rows = savedQualifications
      .map((item, index) => ({ item, index }))
      .filter(({ item }) =>
        level === QUALIFICATION_SCHOOL
          ? qualificationLevel(item) === QUALIFICATION_SCHOOL
          : qualificationLevel(item) !== QUALIFICATION_SCHOOL,
      );
    return (
      <div className={styles.savedListCard}>
        <h3 className={styles.savedListTitle}>{title}</h3>
        {rows.length === 0 ? (
          <p className={styles.emptyListText}>
            Saved {title.toLowerCase()} entries will appear here.
          </p>
        ) : (
          <div className={styles.tableScrollWrap}>
            <table className={`${styles.dataTable} ${styles.responsiveTable}`}>
              <thead className={styles.tableHead}>
                <tr>
                  {headings.map((heading) => (
                    <th key={heading} className={styles.tableHeadCell}>
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className={styles.tableBody}>
                {rows.map(({ item, index }) => (
                  <tr key={`${level}-${index}`} className={styles.tableRowTop}>
                    {cellsOf(item).map((value, cell) => (
                      <td
                        key={headings[cell]}
                        data-label={headings[cell]}
                        className={cell === 0 ? styles.tableCellBold : styles.tableCell}
                      >
                        {value || "—"}
                      </td>
                    ))}
                    <td data-label="Action" className={`${styles.tableCell} ${styles.actionCell}`}>
                      <div className={styles.tableActionsRow}>
                        <Button
                          type="button"
                          variant="outlined"
                          onClick={() => editQualification(index)}
                          startIcon="editIcon"
                        >
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="outlined"
                          onClick={() => removeQualification(index)}
                          startIcon="deleteIcon"
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  };

  const renderExperience = () => (
    <>
      <SectionHeader title="Teaching Experience" />
      <div className={styles.sectionStack7}>
        {!showExperienceForm && (
          <Button
            variant="primary"
            onClick={addExperience}
            startIcon="plusIcon"
          >
            Add Experience
          </Button>
        )}

        {showExperienceForm && (
          <div
            ref={experienceFormRef}
            className={styles.formCard}
          >
            <div className={styles.formGrid3}>
              <div className={styles.lgColSpan2}>
                <Field label="Name of the School" required error={experienceErrors.school}>
                  <Input
                    value={experienceDraft.school}
                    maxLength={120}
                    onChange={(value) =>
                      updateExperience("school", value)
                    }
                    placeholder="e.g. Lincoln High School"
                  />
                </Field>
              </div>
              <Field
                label="Currently Working Here?"
                required
                error={experienceErrors.currentEmployer}
              >
                <Select
                  value={
                    experienceDraft.currentEmployer === true
                      ? "Yes"
                      : experienceDraft.currentEmployer === false
                        ? "No"
                        : ""
                  }
                  onChange={(v) => updateExperience("currentEmployer", v === "Yes")}
                  placeholder="Select Yes / No"
                  options={CURRENT_STATUS_OPTIONS}
                />
              </Field>
              <SelectWithOther
                label="Board"
                required
                error={experienceErrors.board}
                value={experienceDraft.board}
                onChange={(v) => updateExperience("board", v)}
                otherValue={experienceDraft.boardOther}
                onOtherChange={(v) => updateExperience("boardOther", v)}
                placeholder="Select Board"
                options={experienceOptions.boards}
              />
              <Field label="Start Date" required error={experienceErrors.startDate}>
                <input
                  type="date"
                  value={experienceDraft.startDate}
                  max={todayInput()}
                  onChange={(e) =>
                    updateExperience("startDate", e.target.value)
                  }
                  className={inputClass}
                />
              </Field>
              <Field
                label="End Date"
                required={experienceDraft.currentEmployer === false}
                error={experienceErrors.endDate}
              >
                <input
                  type="date"
                  value={experienceDraft.endDate}
                  min={experienceDraft.startDate || undefined}
                  max={todayInput()}
                  disabled={experienceDraft.currentEmployer === true}
                  title={
                    experienceDraft.currentEmployer === true
                      ? "Not needed while you still work here"
                      : undefined
                  }
                  onChange={(e) => updateExperience("endDate", e.target.value)}
                  className={inputClass}
                />
              </Field>
              <SelectWithOther
                label="Subject Taught (Main)"
                required
                error={experienceErrors.mainSubject}
                value={experienceDraft.mainSubject}
                onChange={(v) => updateExperience("mainSubject", v)}
                otherValue={experienceDraft.mainSubjectOther}
                onOtherChange={(v) => updateExperience("mainSubjectOther", v)}
                placeholder="Select Main Subject"
                options={experienceOptions.subjects}
              />
              <SelectWithOther
                label="Other Subjects"
                value={experienceDraft.otherSubjects}
                onChange={(v) => updateExperience("otherSubjects", v)}
                otherValue={experienceDraft.otherSubjectsOther}
                onOtherChange={(v) => updateExperience("otherSubjectsOther", v)}
                placeholder="Select Other Subject"
                options={experienceOptions.subjects}
              />
              <SelectWithOther
                label="Post Held / Job Title"
                required
                error={experienceErrors.post}
                value={experienceDraft.post}
                onChange={(v) => updateExperience("post", v)}
                otherValue={experienceDraft.postOther}
                onOtherChange={(v) => updateExperience("postOther", v)}
                placeholder="Select Post"
                options={experienceOptions.posts}
              />
              <Field label="Salary Drawn (CTC) per Year" error={experienceErrors.salary}>
                <input
                  type="number"
                  min="0"
                  value={experienceDraft.salary}
                  onChange={(e) => updateExperience("salary", e.target.value)}
                  className={inputClass}
                  placeholder="e.g. 600000"
                />
              </Field>

              <Field label="Monthly Take Home" error={experienceErrors.monthlyTakeHome}>
                <input
                  type="number"
                  min="0"
                  value={experienceDraft.monthlyTakeHome}
                  onChange={(e) =>
                    updateExperience("monthlyTakeHome", e.target.value)
                  }
                  className={inputClass}
                  placeholder="e.g. 50000"
                />
              </Field>
              <SelectWithOther
                label="Reason for Leaving"
                value={experienceDraft.reason}
                onChange={(v) => updateExperience("reason", v)}
                otherValue={experienceDraft.reasonOther}
                onOtherChange={(v) => updateExperience("reasonOther", v)}
                placeholder="Select Reason"
                options={experienceOptions.reasons}
              />
              <div className={styles.lgColSpan3}>
                <Field label="Any other details to be mentioned" error={experienceErrors.details}>
                  <textarea
                    value={experienceDraft.details}
                    onChange={(e) =>
                      updateExperience("details", e.target.value)
                    }
                    className={`${inputClass} ${styles.inputTextareaMinH28}`}
                    placeholder="Describe key achievements, responsibilities, or specific methodologies used."
                  />
                </Field>
              </div>
            </div>
            <div className={styles.formActionsRow}>
              <Button
                variant="primary"
                onClick={saveExperienceDraft}
                startIcon="saveIcon"
              >
                Save
              </Button>

              <Button
                variant="filled"
                onClick={saveAndAddExperience}
                startIcon="plusIcon"
              >
                Add Another
              </Button>
            </div>
          </div>
        )}

        <div className={styles.savedListCard}>
          <h3 className={styles.savedListTitle}>
            Saved Experience
          </h3>
          {savedExperiences.length === 0 ? (
            <p className={styles.emptyListText}>
              Saved experience entries will appear here.
            </p>
          ) : (
            <div className={styles.tableScrollWrap}>
              <table className={`${styles.dataTable} ${styles.experienceTable} ${styles.responsiveTable}`}>
                <colgroup>
                  <col className={styles.colSchool} />
                  <col className={styles.colBoard} />
                  <col className={styles.colPeriod} />
                  <col className={styles.colPost} />
                  <col className={styles.colSubject} />
                  <col className={styles.colSubject} />
                  <col className={styles.colSalary} />
                  <col className={styles.colReason} />
                  <col className={styles.colAction} />
                </colgroup>
                <thead className={styles.tableHead}>
                  <tr>
                    {[
                      "School",
                      "Board",
                      "Period",
                      "Post",
                      "Main Subject",
                      "Other Subjects",
                      "Salary (CTC / Month)",
                      "Reason for Leaving",
                      "Action",
                    ].map((heading) => (
                      <th key={heading} className={styles.tableHeadCell}>
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className={styles.tableBody}>
                  {savedExperiences.map((item, index) => {
                    const salary = [
                      formatRupees(item.salary),
                      formatRupees(item.monthlyTakeHome),
                    ];
                    return (
                      <tr key={`${item.school}-${index}`} className={styles.tableRowTop}>
                        <td data-label="School" className={styles.tableCellBold}>
                          {item.school || "—"}
                          {item.currentEmployer && (
                            <span className={styles.currentBadge}>Current</span>
                          )}
                        </td>
                        <td data-label="Board" className={styles.tableCell}>
                          {effectiveValue(item.board, item.boardOther) || "—"}
                        </td>
                        <td data-label="Period" className={`${styles.tableCell} ${styles.noWrap}`}>
                          {formatDisplayDate(item.startDate) || "—"}
                          {" – "}
                          {item.currentEmployer
                            ? "Present"
                            : formatDisplayDate(item.endDate) || "—"}
                        </td>
                        <td data-label="Post" className={styles.tableCell}>
                          {effectiveValue(item.post, item.postOther) || "—"}
                        </td>
                        <td data-label="Main Subject" className={styles.tableCell}>
                          {effectiveValue(item.mainSubject, item.mainSubjectOther) || "—"}
                        </td>
                        <td data-label="Other Subjects" className={styles.tableCell}>
                          {effectiveValue(item.otherSubjects, item.otherSubjectsOther) || "—"}
                        </td>
                        <td data-label="Salary (CTC / Month)" className={`${styles.tableCell} ${styles.noWrap}`}>
                          {salary[0] || salary[1] ? (
                            <>
                              {salary[0] || "—"}
                              <br />
                              <span className={styles.mutedText}>
                                {salary[1] ? `${salary[1]} / month` : "—"}
                              </span>
                            </>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td data-label="Reason for Leaving" className={styles.tableCell}>
                          {effectiveValue(item.reason, item.reasonOther) || "—"}
                        </td>
                        <td data-label="Action" className={`${styles.tableCell} ${styles.actionCell}`}>
                          <div className={styles.tableActionsRow}>
                            <Button
                              type="button"
                              variant="outlined"
                              onClick={() => editExperience(index)}
                              startIcon="editIcon"
                            >
                              Edit
                            </Button>
                            <Button
                              type="button"
                              variant="outlined"
                              onClick={() => removeExperience(index)}
                              startIcon="deleteIcon"
                            >
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );

  const renderAchievements = () => (
    <>
      <SectionHeader
        title="Achievements"
        description="Add achievements, recognitions, and professional development courses to strengthen your profile."
      />
      <div className={styles.achievementsStack}>
        <div className={styles.achievementCard}>
          <div className={styles.achievementCardHeader}>
            <span className={styles.contactSubHeaderIcon}>
              <Trophy size={20} />
            </span>
            <h3 className={styles.contactSubHeaderTitle}>
              Achievements & Recognitions
            </h3>
          </div>
          <div className={styles.formGrid4}>
            <Field label="Type">
              <Select
                value={resumeData.awardType}
                onChange={(v) =>
                  setResumeData((prev) => ({ ...prev, awardType: v }))
                }
                placeholder="Select category"
                options={AWARD_TYPES}
              />
            </Field>
            <Field label="Name of the Award">
              <Input
                value={resumeData.awardName}
                onChange={(value) =>
                  setResumeData((prev) => ({
                    ...prev,
                    awardName: value,
                  }))
                }
              />
            </Field>
            <Field label="Presented By">
              <Input
                value={resumeData.awardBy}
                onChange={(value) =>
                  setResumeData((prev) => ({
                    ...prev,
                    awardBy: value,
                  }))
                }
                placeholder="Organization / Institute"
              />
            </Field>
            <Field label="Year">
              <NumericInput
                maxLength={4}
                max={new Date().getFullYear()}
                aria-label="Year (4 digits)"
                value={resumeData.awardYear}
                onChange={(value) =>
                  setResumeData((prev) => ({
                    ...prev,
                    awardYear: value,
                  }))
                }
                placeholder="Year"
              />

            </Field>
            <Button
              variant="filled"
              onClick={addAward}
              startIcon={editingAwardIndex !== null ? "editIcon" : "plusIcon"}
            >
              {editingAwardIndex !== null ? "Update Award" : "Add Another Award"}
            </Button>
            {editingAwardIndex !== null && (
              <Button variant="outlined" onClick={cancelAwardEdit}>
                Cancel
              </Button>
            )}
          </div>

          <div className={styles.savedSubCard}>
            <h4 className={styles.savedSubCardTitle}>Saved Awards</h4>
            {savedAwards.length === 0 ? (
              <p className={styles.emptyListText}>
                Saved award entries will appear here.
              </p>
            ) : (
              <div className={styles.savedEntriesStack}>
                {savedAwards.map((award, index) => (
                  <div
                    key={`award-${index}`}
                    className={styles.savedEntryCard}
                  >
                    <p className={styles.savedEntryTitle}>
                      Award #{index + 1}
                      {editingAwardIndex === index && " · editing"}
                    </p>
                    <div className={styles.savedEntryGrid}>
                      <p>
                        <span className={styles.savedEntryFieldLabel}>Type:</span>{" "}
                        {award.type || EMPTY_TEXT}
                      </p>
                      <p>
                        <span className={styles.savedEntryFieldLabel}>Name:</span>{" "}
                        {award.name || EMPTY_TEXT}
                      </p>
                      <p>
                        <span className={styles.savedEntryFieldLabel}>
                          Presented By:
                        </span>{" "}
                        {award.by || EMPTY_TEXT}
                      </p>
                      <p>
                        <span className={styles.savedEntryFieldLabel}>Year:</span>{" "}
                        {award.year || EMPTY_TEXT}
                      </p>
                    </div>
                    <div className={styles.tableActionsRow}>
                      <Button variant="outlined" onClick={() => editAward(index)} startIcon="editIcon">
                        Edit
                      </Button>
                      <Button variant="outlined" onClick={() => void removeAward(index)} startIcon="deleteIcon">
                        Delete
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className={styles.achievementCard}>
          <div className={styles.achievementCardHeader}>
            <span className={styles.contactSubHeaderIcon}>
              <BookOpen size={20} />
            </span>
            <h3 className={styles.contactSubHeaderTitle}>
              Additional Courses & Trainings
            </h3>
          </div>
          <div className={styles.formGrid4}>
            <Field label="Type">
              <Select
                value={resumeData.courseType}
                onChange={(v) =>
                  setResumeData((prev) => ({ ...prev, courseType: v }))
                }
                placeholder="Select type"
                options={COURSE_TYPES}
              />
            </Field>
            <Field label="Name of the Course">
              <Input
                value={resumeData.courseName}
                onChange={(value) =>
                  setResumeData((prev) => ({
                    ...prev,
                    courseName: value,
                  }))
                }
                placeholder="e.g. Advanced Pedagogy"
              />
            </Field>
            <Field label="Conducted By">
              <Input
                value={resumeData.conductedBy}
                onChange={(value) =>
                  setResumeData((prev) => ({
                    ...prev,
                    conductedBy: value,
                  }))
                }
                placeholder="Organization / Institute"
              />
            </Field>
            <Field label="Year">
              <NumericInput
                maxLength={4}
                max={new Date().getFullYear()}
                aria-label="Year (4 digits)"
                value={resumeData.courseYear}
                onChange={(value) =>
                  setResumeData((prev) => ({
                    ...prev,
                    courseYear: value,
                  }))
                }
                placeholder="Year"
              />
            </Field>
            <Button
              variant="filled"
              onClick={addCourse}
              startIcon={editingCourseIndex !== null ? "editIcon" : "plusIcon"}
            >
              {editingCourseIndex !== null ? "Update Course" : "Add Another Course"}
            </Button>
            {editingCourseIndex !== null && (
              <Button variant="outlined" onClick={cancelCourseEdit}>
                Cancel
              </Button>
            )}
          </div>

          <div className={styles.savedSubCard}>
            <h4 className={styles.savedSubCardTitle}>Saved Courses</h4>
            {savedCourses.length === 0 ? (
              <p className={styles.emptyListText}>
                Saved course entries will appear here.
              </p>
            ) : (
              <div className={styles.savedEntriesStack}>
                {savedCourses.map((course, index) => (
                  <div
                    key={`course-${index}`}
                    className={styles.savedEntryCard}
                  >
                    <p className={styles.savedEntryTitle}>
                      Course #{index + 1}
                      {editingCourseIndex === index && " · editing"}
                    </p>
                    <div className={styles.savedEntryGrid}>
                      <p>
                        <span className={styles.savedEntryFieldLabel}>Type:</span>{" "}
                        {course.type || EMPTY_TEXT}
                      </p>
                      <p>
                        <span className={styles.savedEntryFieldLabel}>Name:</span>{" "}
                        {course.name || EMPTY_TEXT}
                      </p>
                      <p>
                        <span className={styles.savedEntryFieldLabel}>
                          Conducted By:
                        </span>{" "}
                        {course.by || EMPTY_TEXT}
                      </p>
                      <p>
                        <span className={styles.savedEntryFieldLabel}>Year:</span>{" "}
                        {course.year || EMPTY_TEXT}
                      </p>
                    </div>
                    <div className={styles.tableActionsRow}>
                      <Button variant="outlined" onClick={() => editCourse(index)} startIcon="editIcon">
                        Edit
                      </Button>
                      <Button variant="outlined" onClick={() => void removeCourse(index)} startIcon="deleteIcon">
                        Delete
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );

  const renderResume = () => (
    <>
      <SectionHeader
        title="Resume"
        description="Upload your CV in Word (.docx) or PDF format, use the CV Builder to create one, or generate an AI-powered cover letter."
      />
      <div className={styles.resumeSectionStack}>
        <div className={styles.resumeMainCard}>
          <div className={styles.resumeHeaderRow}>
            <div className={styles.resumeHeaderLeft}>
              <span className={styles.contactSubHeaderIcon}>
                <Upload size={20} />
              </span>
              <div>
                <h3 className={styles.contactSubHeaderTitle}>
                  {resumeMode === "upload"
                    ? "Add Resume"
                    : resumeMode === "create"
                      ? "Create Resume"
                      : "Cover Letter"}
                </h3>
                {resumeMode === "upload" && (
                  <p className={styles.resumeHeaderSubtext}>
                    Accepted formats: <strong>PDF</strong> or{" "}
                    <strong>Word (.docx)</strong> only.
                  </p>
                )}
              </div>
            </div>
            <div className={styles.resumeModeTabs}>
              <Button
                type="button"
                variant={resumeMode === "upload" ? "filled" : "text"}
                size="sm"
                onClick={() => setResumeMode("upload")}
                className={styles.resumeModeTab}
              >
                Add Resume
              </Button>
              <Button
                type="button"
                variant={resumeMode === "create" ? "filled" : "text"}
                size="sm"
                onClick={openCreateResume}
                className={styles.resumeModeTab}
              >
                Create Resume
              </Button>
              <Button
                type="button"
                variant={resumeMode === "coverletter" ? "filled" : "text"}
                size="sm"
                onClick={() => setResumeMode("coverletter")}
                className={styles.resumeModeTab}
              >
                Cover Letter
              </Button>
            </div>
          </div>
          {/* Upload mode: show CV Builder callout */}
          {resumeMode === "upload" && (
            <div className={styles.cvBuilderCallout}>
              <FileText size={20} className={styles.cvBuilderIcon} />
              <div>
                <p className={styles.cvBuilderTitle}>
                  Don't have a CV ready?
                </p>
                <p className={styles.cvBuilderText}>
                  Use the <strong>Create Resume</strong> tab to build a
                  formatted CV using our CV Builder — you can preview and
                  download it as a PDF.
                </p>
                <Button
                  type="button"
                  variant="filled"
                  size="sm"
                  endIcon="arrowForwardIcon"
                  onClick={openCreateResume}
                  className={styles.cvBuilderButton}
                >
                  Open CV Builder
                </Button>
              </div>
            </div>
          )}

          {/* Top row: always visible for upload/create */}
          {resumeMode !== "coverletter" && (
            <div className={styles.resumeTopRowGrid}>
              <Field label="Resume Title *">
                <Input
                  value={resumeDraft.title}
                  onChange={(value) =>
                    setResumeDraft((prev) => ({
                      ...prev,
                      title: value,
                    }))
                  }
                  placeholder="e.g. Senior Teacher Resume"
                />
              </Field>
              {resumeMode === "create" && (
                <Field label="Format">
                  <Select
                    value={resumeDraft.format}
                    onChange={(v) =>
                      setResumeDraft((prev) => ({ ...prev, format: v }))
                    }
                    options={CREATED_RESUME_FORMATS}
                  />
                </Field>
              )}
              {resumeMode === "upload" && (
                <Field label="Upload File">
                  <label className={styles.fileUploadLabel}>
                    <Upload size={22} />
                    <span>Choose PDF or Word (.docx)</span>
                    <span className={styles.fileUploadHint}>
                      Only PDF and .docx files are accepted
                    </span>
                    <input
                      type="file"
                      hidden
                      accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      onChange={handleResumeFile}
                    />
                  </label>
                  {resumeDraft.fileName && (
                    <p className={styles.fileSelectedText}>
                      Selected: {resumeDraft.fileName} ({resumeDraft.format})
                    </p>
                  )}
                </Field>
              )}
            </div>
          )}

          {/* Create mode: full structured resume form */}
          {resumeMode === "create" && (
            <div className={styles.createModeStack}>
              {/* Section 0: Resume Builder - templates, sections, style, live preview */}
              <div className={styles.createModeCard}>
                <h4 className={styles.createModeCardTitle}>
                  0. Choose a Template &amp; Style
                </h4>
                <ResumeBuilderStudio
                  style={draftStyle}
                  onStyleChange={setDraftStyle}
                  templates={resumeBuilder.allTemplates}
                  onSaveTemplate={resumeBuilder.saveCustomTemplate}
                  onDeleteTemplate={resumeBuilder.deleteCustomTemplate}
                  previewResume={livePreviewResume}
                />
              </div>

              {/* Section 1: Personal Info & Contact Details */}
              <div className={styles.createModeCard}>
                <h4 className={styles.createModeCardTitle}>
                  1. Personal &amp; Contact Information
                </h4>
                <div className={styles.createModeFieldsGrid}>
                  <Field label="First Name *">
                    <Input
                      value={teacherData.firstName}
                      onChange={(value) =>
                        setTeacherData((prev) => ({
                          ...prev,
                          firstName: value,
                        }))
                      }
                    />
                  </Field>

                  <Field label="Last Name *">
                    <Input
                      value={teacherData.lastName}
                      onChange={(value) =>
                        setTeacherData((prev) => ({
                          ...prev,
                          lastName: value,
                        }))
                      }
                    />
                  </Field>

                  <Field label="Email Address *">
                    <Input
                      type="email"
                      value={teacherData.primaryEmail}
                      onChange={(value) =>
                        setTeacherData((prev) => ({
                          ...prev,
                          primaryEmail: value,
                        }))
                      }
                    />
                  </Field>

                  <Field label="Mobile Number *">
                    <PhoneNumberInput
                      value={teacherData.mobile}
                      aria-label="Mobile number"
                      onChange={(digits) =>
                        setTeacherData((prev) => ({ ...prev, mobile: digits }))
                      }
                    />
                  </Field>

                  <Field label="Current Job Title">
                    <Input
                      value={teacherData.currentJob}
                      placeholder="e.g. Mathematics Teacher"
                      onChange={(value) =>
                        setTeacherData((prev) => ({
                          ...prev,
                          currentJob: value,
                        }))
                      }
                    />
                  </Field>

                  <Field label="Full Address">
                    <Input
                      value={teacherData.address}
                      onChange={(value) =>
                        setTeacherData((prev) => ({
                          ...prev,
                          address: value,
                        }))
                      }
                    />
                  </Field>
                </div>
                <Field label="Profile Professional Summary *">
                  <textarea
                    value={teacherData.briefWriteUp}
                    onChange={(e) =>
                      setTeacherData((prev) => ({
                        ...prev,
                        briefWriteUp: e.target.value,
                      }))
                    }
                    className={`${inputClass} ${styles.inputTextareaMinH24}`}
                    placeholder="Describe your teaching philosophy and core pedagogical experience..."
                  />
                </Field>
              </div>

              {/* Section 2: Academic Qualifications */}
              <div className={styles.createModeCard}>
                <div className={styles.createModeCardHeaderRow}>
                  <h4 className={styles.createModeCardTitleNoBorder}>
                    2. Academic Qualifications
                  </h4>
                  {!showQualificationForm && (
                    <Button
                      variant="filled"
                      onClick={addQualification}
                      className={styles.addInlineBtn}
                    >
                      Add Qualification
                    </Button>
                  )}
                </div>

                {showQualificationForm && (
                  <div
                    ref={qualificationFormRef}
                    className={styles.nestedFormCard}
                  >
                    <div className={styles.nestedFormGrid}>
                      <div className={styles.lgColSpan3}>
                        <div className={styles.qualificationSubsection}>
                          <h4 className={styles.qualificationSubsectionTitle}>
                            School Education
                          </h4>
                          <div className={styles.nestedFormGrid}>
                            <Field label="Class">
                              <Select
                                value={qualificationDraft.classLevel}
                                onChange={updateQualificationClass}
                                placeholder="Select Class"
                                options={qualificationOptions.class_levels}
                              />
                            </Field>
                            {draftQualificationLevel !== QUALIFICATION_HIGHER && (
                              <Field label="School Name">
                                <input
                                  value={qualificationDraft.school}
                                  onChange={(e) =>
                                    updateQualification("school", e.target.value)
                                  }
                                  className={inputClass}
                                  placeholder="Enter school name"
                                />
                              </Field>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className={styles.lgColSpan3}>
                        <div className={styles.qualificationSubsection}>
                          <h4 className={styles.qualificationSubsectionTitle}>
                            Higher Education
                          </h4>
                          <div className={styles.nestedFormGrid}>
                            <SelectWithOther
                              label="Degree"
                              value={qualificationDraft.degree}
                              onChange={updateQualificationDegree}
                              otherValue={qualificationDraft.degreeOther}
                              onOtherChange={(v) =>
                                updateQualification("degreeOther", v)
                              }
                              placeholder="Select Degree"
                              options={qualificationOptions.degrees}
                            />
                            <SelectWithOther
                              label="Course Name"
                              value={qualificationDraft.course}
                              onChange={(v) => updateQualification("course", v)}
                              otherValue={qualificationDraft.courseOther}
                              onOtherChange={(v) =>
                                updateQualification("courseOther", v)
                              }
                              placeholder="Select Course"
                              options={courseOptionsFor(qualificationDraft.degree)}
                            />
                            <SelectWithOther
                              label="University Name"
                              value={qualificationDraft.university}
                              onChange={(v) =>
                                updateQualification("university", v)
                              }
                              otherValue={qualificationDraft.universityOther}
                              onOtherChange={(v) =>
                                updateQualification("universityOther", v)
                              }
                              placeholder="Select University"
                              options={qualificationOptions.universities}
                            />
                            <SelectWithOther
                              label="College Name"
                              value={qualificationDraft.college}
                              onChange={(v) =>
                                updateQualification("college", v)
                              }
                              otherValue={qualificationDraft.collegeOther}
                              onOtherChange={(v) =>
                                updateQualification("collegeOther", v)
                              }
                              placeholder="Select College / Institution"
                              options={qualificationOptions.colleges}
                            />
                          </div>
                        </div>
                      </div>
                      <Field label="Year Passed">
                        <Input
                          value={qualificationDraft.year}
                          onChange={(value) =>
                            updateQualification("year", value)
                          }
                          placeholder="e.g. 2023"
                        />
                      </Field>
                      <SelectWithOther
                        label="Medium of Instruction"
                        value={qualificationDraft.medium}
                        onChange={(v) => updateQualification("medium", v)}
                        otherValue={qualificationDraft.mediumOther}
                        onOtherChange={(v) => updateQualification("mediumOther", v)}
                        placeholder="Select Medium"
                        options={qualificationOptions.mediums}
                      />
                      <Field label="Mode of Study">
                        <Select
                          value={qualificationDraft.mode}
                          onChange={(v) => updateQualification("mode", v)}
                          placeholder="Select Mode"
                          options={qualificationOptions.modes}
                        />
                      </Field>
                      <Field label="Percentage %">
                        <PercentageInput
                          value={qualificationDraft.percentage}
                          aria-label="Percentage (0 to 100)"
                          onChange={(value) => updateQualification("percentage", value)}
                          placeholder="0 – 100, e.g. 76.25"
                        />
                      </Field>
                    </div>
                    <div className={styles.nestedFormActionsRow}>
                      <Button
                        variant="filled"
                        onClick={saveQualificationDraft}
                        className={styles.smallSaveBtn}
                      >
                        Save
                      </Button>

                      <Button
                        variant="outlined"
                        onClick={() => setShowQualificationForm(false)}
                        className={styles.smallCancelBtn}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}

                {savedQualifications.length === 0 ? (
                  <p className={styles.emptyListTextItalic}>
                    No qualifications added yet. Use the button above to add
                    qualifications.
                  </p>
                ) : (
                  <div className={styles.compactSavedStack}>
                    {savedQualifications.map((q, idx) => (
                      <div
                        key={idx}
                        className={styles.compactSavedRow}
                      >
                        <div className={styles.compactSavedMinW0}>
                          <p className={styles.compactSavedTitle}>
                            {effectiveValue(q.degree, q.degreeOther) || q.classLevel}{" "}
                            {q.course
                              ? `(${effectiveValue(q.course, q.courseOther)})`
                              : ""}
                          </p>
                          <p className={styles.compactSavedSubtext}>
                            {effectiveValue(q.college, q.collegeOther) || q.school} ·
                            Passed in {q.year} · Marks:{" "}
                            {q.percentage ? `${formatPercentage(q.percentage)}%` : "—"}
                          </p>
                        </div>
                        <div className={styles.compactSavedActions}>
                          <Button
                            variant="filled"
                            onClick={() => editQualification(idx)}
                            className={styles.editLinkBtn}
                          >
                            Edit
                          </Button>

                          <Button
                            variant="filled"
                            onClick={() => removeQualification(idx)}
                            className={styles.deleteLinkBtn}
                          >
                            Delete
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Section 3: Employment History */}
              <div className={styles.createModeCard}>
                <div className={styles.createModeCardHeaderRow}>
                  <h4 className={styles.createModeCardTitleNoBorder}>
                    3. Employment History
                  </h4>
                  {!showExperienceForm && (
                    <Button
                      variant="filled"
                      onClick={addExperience}
                      className={styles.addInlineBtn}
                    >
                      Add Experience
                    </Button>
                  )}
                </div>

                {showExperienceForm && (
                  <div
                    ref={experienceFormRef}
                    className={styles.nestedFormCard}
                  >
                    <div className={styles.nestedFormGrid}>
                      <Field label="School Name">
                        <Input
                          value={experienceDraft.school}
                          placeholder="Enter school/employer name"
                          onChange={(value) =>
                            updateExperience("school", value)
                          }
                        />
                      </Field>

                      <Field label="Salary / Take Home (Monthly)">
                        <Input
                          value={experienceDraft.monthlyTakeHome}
                          placeholder="e.g. 35,000"
                          onChange={(value) =>
                            updateExperience("monthlyTakeHome", value)
                          }
                        />
                      </Field>
                      <div className={styles.checkboxInlineTopPad}>
                        <input
                          type="checkbox"
                          checked={experienceDraft.currentEmployer}
                          onChange={(e) =>
                            updateExperience(
                              "currentEmployer",
                              e.target.checked,
                            )
                          }
                          className={styles.sameAsMobileCheckbox}
                        />
                        <span className={styles.checkboxInlineLabelText}>
                          Current Employer
                        </span>
                      </div>
                      <SelectWithOther
                        label="Board"
                        value={experienceDraft.board}
                        onChange={(v) => updateExperience("board", v)}
                        otherValue={experienceDraft.boardOther}
                        onOtherChange={(v) => updateExperience("boardOther", v)}
                        placeholder="Select Board"
                        options={experienceOptions.boards}
                      />
                      <Field label="Start Date">
                        <input
                          type="date"
                          value={experienceDraft.startDate}
                          max={todayInput()}
                          onChange={(e) =>
                            updateExperience("startDate", e.target.value)
                          }
                          className={inputClass}
                        />
                      </Field>
                      {!experienceDraft.currentEmployer && (
                        <Field label="End Date">
                          <input
                            type="date"
                            value={experienceDraft.endDate}
                            min={experienceDraft.startDate || undefined}
                            max={todayInput()}
                            onChange={(e) =>
                              updateExperience("endDate", e.target.value)
                            }
                            className={inputClass}
                          />
                        </Field>
                      )}
                      <SelectWithOther
                        label="Main Subject Taught"
                        value={experienceDraft.mainSubject}
                        onChange={(v) => updateExperience("mainSubject", v)}
                        otherValue={experienceDraft.mainSubjectOther}
                        onOtherChange={(v) => updateExperience("mainSubjectOther", v)}
                        placeholder="Select Subject"
                        options={experienceOptions.subjects}
                      />
                      <Field label="Other Subjects Taught">
                        <Input
                          value={experienceDraft.otherSubjects}
                          placeholder="e.g. Science, Hindi"
                          onChange={(value) =>
                            updateExperience("otherSubjects", value)
                          }
                        />
                      </Field>
                      <SelectWithOther
                        label="Designation / Post"
                        value={experienceDraft.post}
                        onChange={(v) => updateExperience("post", v)}
                        otherValue={experienceDraft.postOther}
                        onOtherChange={(v) => updateExperience("postOther", v)}
                        placeholder="Select Designation"
                        options={experienceOptions.posts}
                      />
                      <SelectWithOther
                        label="Reason for Leaving"
                        value={experienceDraft.reason}
                        onChange={(v) => updateExperience("reason", v)}
                        otherValue={experienceDraft.reasonOther}
                        onOtherChange={(v) => updateExperience("reasonOther", v)}
                        placeholder="Select Reason"
                        options={experienceOptions.reasons}
                      />
                      <div className={styles.lgColSpan2}>
                        <Field label="Key Achievements / Work Details">
                          <textarea
                            value={experienceDraft.details}
                            onChange={(e) =>
                              updateExperience("details", e.target.value)
                            }
                            className={`${inputClass} ${styles.inputTextareaMinH20}`}
                            placeholder="Describe responsibilities and achievements..."
                          />
                        </Field>
                      </div>
                    </div>
                    <div className={styles.nestedFormActionsRow}>
                      <Button
                        variant="filled"
                        onClick={saveExperienceDraft}
                        className={styles.smallSaveBtn}
                      >
                        Save
                      </Button>

                      <Button
                        variant="outlined"
                        onClick={() => setShowExperienceForm(false)}
                        className={styles.smallCancelBtn}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}

                {savedExperiences.length === 0 ? (
                  <p className={styles.emptyListTextItalic}>
                    No experience added yet. Use the button above to add
                    experiences.
                  </p>
                ) : (
                  <div className={styles.compactSavedStack}>
                    {savedExperiences.map((exp, idx) => (
                      <div
                        key={idx}
                        className={styles.compactSavedRow}
                      >
                        <div className={styles.compactSavedMinW0}>
                          <p className={styles.compactSavedTitle}>
                            {exp.post} at {exp.school}
                          </p>
                          <p className={styles.compactSavedSubtext}>
                            {exp.startDate} to{" "}
                            {exp.currentEmployer ? "Present" : exp.endDate} ·
                            Subject: {exp.mainSubject} · Board: {exp.board}
                          </p>
                        </div>
                        <div className={styles.compactSavedActions}>
                          <Button
                            variant="filled"
                            onClick={() => editExperience(idx)}
                            className={styles.editLinkBtn}
                          >
                            Edit
                          </Button>

                          <Button
                            variant="filled"
                            onClick={() => removeExperience(idx)}
                            className={styles.deleteLinkBtn}
                          >
                            Delete
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Section 4: Achievements, Awards & Courses */}
              <div className={styles.createModeCardSpace5}>
                <h4 className={styles.createModeCardTitle}>
                  4. Achievements, Awards &amp; Courses
                </h4>

                <div>
                  <p className={styles.subBlockLabel}>
                    Awards &amp; Recognitions
                  </p>
                  <div className={styles.formGrid4ItemsEnd}>
                    <Field label="Type">
                      <Select
                        value={resumeData.awardType}
                        onChange={(v) =>
                          setResumeData((prev) => ({ ...prev, awardType: v }))
                        }
                        placeholder="Select category"
                        options={AWARD_TYPES}
                      />
                    </Field>
                    <Field label="Name of the Award">
                      <Input
                        value={resumeData.awardName}
                        placeholder="e.g. Best Educator Award"
                        onChange={(value) =>
                          setResumeData((prev) => ({
                            ...prev,
                            awardName: value,
                          }))
                        }
                      />
                    </Field>

                    <Field label="Presented By">
                      <Input
                        value={resumeData.awardBy}
                        placeholder="Organization / Institute"
                        onChange={(value) =>
                          setResumeData((prev) => ({
                            ...prev,
                            awardBy: value,
                          }))
                        }
                      />
                    </Field>

                    <Field label="Year">
                      <NumericInput
                        maxLength={4}
                        max={new Date().getFullYear()}
                        aria-label="Year (4 digits)"
                        value={resumeData.awardYear}
                        placeholder="Year"
                        onChange={(value) =>
                          setResumeData((prev) => ({
                            ...prev,
                            awardYear: value,
                          }))
                        }
                      />
                    </Field>
                     <Button
                    startIcon="plusIcon"
                    onClick={addAward}
                  >
                    Add Award to Resume
                  </Button>
                  </div>
                 
                  {savedAwards.length > 0 && (
                    <div className={styles.miniSavedStack}>
                      {savedAwards.map((award, index) => (
                        <div
                          key={index}
                          className={styles.miniSavedRow}
                        >
                          <span className={styles.miniSavedText}>
                            <strong>{award.name}</strong> by {award.by} (
                            {award.year})
                          </span>
                          <Button
                            variant="filled"
                            onClick={() =>
                              setSavedAwards((prev) =>
                                prev.filter((_, i) => i !== index)
                              )
                            }
                            className={styles.removeLinkBtn}
                          >
                            Remove
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className={styles.dividerTop}>
                  <p className={styles.subBlockLabel}>
                    Additional Courses &amp; Certifications
                  </p>
                  <div className={styles.formGrid4ItemsEnd}>
                    <Field label="Type">
                      <Select
                        value={resumeData.courseType}
                        onChange={(v) =>
                          setResumeData((prev) => ({ ...prev, courseType: v }))
                        }
                        placeholder="Select type"
                        options={COURSE_TYPES}
                      />
                    </Field>
                    <Field label="Name of the Course">
                      <Input
                        value={resumeData.courseName}
                        placeholder="e.g. Advanced Pedagogy"
                        onChange={(value) =>
                          setResumeData((prev) => ({
                            ...prev,
                            courseName: value,
                          }))
                        }
                      />
                    </Field>

                    <Field label="Conducted By">
                      <Input
                        value={resumeData.conductedBy}
                        placeholder="Organization / Institute"
                        onChange={(value) =>
                          setResumeData((prev) => ({
                            ...prev,
                            conductedBy: value,
                          }))
                        }
                      />
                    </Field>

                    <Field label="Year">
                      <NumericInput
                        maxLength={4}
                        max={new Date().getFullYear()}
                        aria-label="Year (4 digits)"
                        value={resumeData.courseYear}
                        placeholder="Year"
                        onChange={(value) =>
                          setResumeData((prev) => ({
                            ...prev,
                            courseYear: value,
                          }))
                        }
                      />
                    </Field>
                      <Button
                    variant="filled"
                    startIcon="plusIcon"
                    onClick={addCourse}
                  >
                    Add Course to Resume
                  </Button>
                  </div>
                
                  {savedCourses.length > 0 && (
                    <div className={styles.miniSavedStack}>
                      {savedCourses.map((course, index) => (
                        <div
                          key={index}
                          className={styles.miniSavedRow}
                        >
                          <span className={styles.miniSavedText}>
                            <strong>{course.name}</strong> conducted by{" "}
                            {course.by} ({course.year})
                          </span>
                          <Button
                            variant="filled"
                            onClick={() =>
                              setSavedCourses((prev) =>
                                prev.filter((_, i) => i !== index),
                              )
                            }
                            className={styles.removeLinkBtn}
                          >
                            Remove
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Section 5: Skills & Languages Information */}
              <div className={styles.createModeCard}>
                <h4 className={styles.createModeCardTitle}>
                  5. Skills &amp; Languages
                </h4>
                <div className={styles.skillsLanguagesGrid}>
                  <div>
                    <label className={labelClass}>
                      Subject Skills (Linked to Profile)
                    </label>
                    <div className={styles.subjectTagsWrap}>
                      {teacherData.mainSubject && (
                        <span className={styles.subjectTagSolid}>
                          {teacherData.mainSubject} (Main)
                        </span>
                      )}
                      {selectedAdditionalSubjects.map((subject) => (
                        <span
                          key={subject}
                          className={styles.subjectTagLight}
                        >
                          {subject}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>
                      Languages Spoken (Linked to Profile)
                    </label>
                    <div className={styles.subjectTagsWrap}>
                      {dynamicLanguages.map(
                        (lang, idx) =>
                          lang.language && (
                            <span
                              key={idx}
                              className={styles.languageTag}
                            >
                              {effectiveLanguage(lang)} ({lang.status})
                            </span>
                          ),
                      )}
                    </div>
                  </div>
                </div>
                <p className={styles.noteTextTiny}>
                  * Note: Skills and Languages are kept in sync with the **My
                  Profile** tab entries.
                </p>
              </div>
            </div>
          )}

          {/* Cover Letter mode */}
          {resumeMode === "coverletter" && (
            <div className={styles.coverLetterStack}>
              <p className={styles.coverLetterIntroText}>
                Select the job you are applying for and the CV you want to use.
                Our AI will generate a crisp, humanized cover letter tailored to
                the role.
              </p>
              <div className={styles.coverLetterFieldsGrid}>
                <Field label="Select Job Applying For">
                  <Select
                    value={coverLetterState.selectedJob}
                    onChange={(v) =>
                      setCoverLetterState((p) => ({
                        ...p,
                        selectedJob: v,
                        generated: "",
                      }))
                    }
                    placeholder="Select a job..."
                    options={SAMPLE_JOB_OPENINGS}
                  />
                </Field>
                <Field label="Select CV / Resume">
                  <Select
                    value={coverLetterState.selectedResume}
                    onChange={(v) =>
                      setCoverLetterState((p) => ({
                        ...p,
                        selectedResume: v,
                        generated: "",
                      }))
                    }
                    placeholder={
                      savedResumes.length === 0
                        ? "No resumes saved yet"
                        : "Select a resume..."
                    }
                    options={toOptions(
                      savedResumes.map((r) => r.title).filter(Boolean),
                    )}
                  />
                </Field>
              </div>
              <Button
                type="button"
                variant="filled"
                startIcon={<Wand2 size={17} />}
                loading={coverLetterState.loading}
                disabled={
                  !coverLetterState.selectedJob ||
                  !coverLetterState.selectedResume ||
                  coverLetterState.loading
                }
                onClick={() => {
                  if (coverLetterState.generated) {
                    coverLetterHistory.push({ before: coverLetterState.generated });
                  }
                  setCoverLetterState((p) => ({
                    ...p,
                    loading: true,
                    generated: "",
                  }));
                  setTimeout(() => {
                    const name =
                      `${teacherData.title} ${teacherData.firstName} ${teacherData.lastName}`.trim();
                    setCoverLetterState((p) => ({
                      ...p,
                      loading: false,
                      generated: `Dear Hiring Manager,\n\nI am writing to express my keen interest in the position of ${p.selectedJob}. With my background in ${teacherData.mainSubject || "teaching"} and ${savedExperiences.length > 0 ? `${savedExperiences.length} years of hands-on teaching experience` : "a strong passion for education"}, I am confident in my ability to contribute meaningfully to your institution.\n\nMy teaching philosophy centers on student-focused learning and I have consistently adapted curriculum to meet diverse learning needs. I am eager to bring this approach to your team.\n\nI would welcome the opportunity to discuss how my experience aligns with your requirements.\n\nWarm regards,\n${name}`,
                    }));
                  }, 1500);
                }}
                className={styles.coverLetterGenerateBtn}
              >
                {coverLetterState.loading
                  ? "Generating..."
                  : "Generate Cover Letter"}
              </Button>
              {coverLetterState.generated && (
                <div className={styles.coverLetterResultCard}>
                  <div className={styles.coverLetterResultHeader}>
                    <p className={styles.coverLetterResultTitle}>
                      AI Generated Cover Letter
                    </p>
                    <div className={styles.coverLetterActionsRow}>
                      {coverLetterHistory.canUndo && (
                        <UndoAiButton
                          label="Undo"
                          count={coverLetterHistory.count}
                          onClick={() => {
                            const entry = coverLetterHistory.undo();
                            if (entry) setCoverLetterState((p) => ({ ...p, generated: entry.before }));
                          }}
                        />
                      )}
                      <Button
                        type="button"
                        variant="filled"
                        size="sm"
                        onClick={async () => {
                          const coverLetterContent = validateText(
                            coverLetterState.generated,
                          );
                          if (!coverLetterContent.valid) {
                            alert(coverLetterContent.reason);
                            return;
                          }
                          const linkedResume = savedResumes.find(
                            (r) => r.title === coverLetterState.selectedResume,
                          );
                          const newCoverLetter = {
                            id: crypto.randomUUID(),
                            title: `Cover Letter - ${coverLetterState.selectedJob}`,
                            source: "ai_generated",
                            content: coverLetterState.generated,
                            resume_id: linkedResume?.id ?? null,
                            resumeTitle: coverLetterState.selectedResume,
                            jobTitle: coverLetterState.selectedJob,
                            createdAt: new Date().toISOString(),
                          };
                          const updated = [...savedCoverLetters, newCoverLetter];
                          setSavedCoverLetters(updated);

                          try {
                            await submitSections(["coverLetters"], {
                              coverLetters: updated.map(toBackendCoverLetter),
                            });
                            alert("Cover letter saved!");
                          } catch (error) {
                            console.error("Failed to save cover letter:", error);
                            alert(
                              "Cover letter was added, but saving it to the server failed. Please try again.",
                            );
                          }
                        }}
                        startIcon="saveIcon"
                      >
                        Save
                      </Button>
                      <Button
                        type="button"
                        variant="outlined"
                        size="sm"
                        onClick={() => {
                          navigator.clipboard.writeText(
                            coverLetterState.generated,
                          );
                          alert("Copied to clipboard!");
                        }}
                        startIcon="copyIcon"
                      >
                        Copy
                      </Button>
                    </div>
                  </div>
                  {/* Editable: the generated letter can be changed before saving. */}
                  <textarea
                    className={`${styles.coverLetterPre} ${styles.coverLetterEditor}`}
                    value={coverLetterState.generated}
                    onChange={(e) =>
                      setCoverLetterState((p) => ({ ...p, generated: e.target.value }))
                    }
                    rows={12}
                    aria-label="Generated cover letter"
                  />
                </div>
              )}

              {savedCoverLetters.length > 0 && (
                <div className={styles.savedLettersStack}>
                  <p className={styles.savedLettersHeading}>
                    Saved Cover Letters ({savedCoverLetters.length})
                  </p>
                  {savedCoverLetters.map((cl) => (
                    <div
                      key={cl.id}
                      className={styles.savedLetterCard}
                    >
                      <div className={styles.savedLetterRow}>
                        <div className={styles.savedLetterMinW0}>
                          <p className={styles.savedLetterTitle}>
                            {cl.title}
                          </p>
                          {cl.resumeTitle && (
                            <p className={styles.savedLetterMeta}>
                              CV: {cl.resumeTitle}
                            </p>
                          )}
                        </div>
                        <div className={styles.savedLetterActions}>
                          <Button
                            type="button"
                            variant="outlined"
                            size="sm"
                            onClick={() => {
                              navigator.clipboard.writeText(cl.content);
                              alert("Copied to clipboard!");
                            }}
                            className={styles.copyOutlineBtn}
                          >
                            Copy
                          </Button>
                          <Button
                            type="button"
                            variant="outlined"
                            size="sm"
                            onClick={async () => {
                              const updated = savedCoverLetters.filter(
                                (c) => c.id !== cl.id,
                              );
                              setSavedCoverLetters(updated);

                              try {
                                await submitSections(["coverLetters"], {
                                  coverLetters: updated.map(toBackendCoverLetter),
                                });
                              } catch (error) {
                                console.error(
                                  "Failed to delete cover letter on the server:",
                                  error,
                                );
                                alert(
                                  "Removed locally, but the server update failed. Please try again.",
                                );
                              }
                            }}
                            className={styles.deleteOutlineBtn}
                          >
                            Delete
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Notes: only visible for upload/create modes */}
          {resumeMode !== "coverletter" && (
            <div className={styles.fullAddressWrap}>
              <Field label="Resume Notes">
                <textarea
                  value={resumeDraft.notes}
                  onChange={(e) =>
                    setResumeDraft((prev) => ({
                      ...prev,
                      notes: e.target.value,
                    }))
                  }
                  className={`${inputClass} ${styles.inputTextareaMinH24}`}
                  placeholder="Short note about when to use this resume."
                />
              </Field>
            </div>
          )}

          {resumeMode !== "coverletter" && (
            <Button
              variant="filled"
              startIcon="plusIcon"
              onClick={addResume}
              loading={resumeUploading}
              disabled={resumeUploading}
            >
              {resumeUploading
                ? "Uploading..."
                : resumeMode === "create"
                  ? "Create Resume"
                  : "Add Resume"}
            </Button>
          )}
        </div>

        <div className={styles.savedListCard}>
          <h3 className={styles.savedListTitle}>All Resumes</h3>
          {savedResumes.length === 0 ? (
            <p className={styles.emptyListText}>
              Added or created resumes will appear here.
            </p>
          ) : (
            <div className={styles.compactSavedStack}>
              {savedResumes.map((resume, index) => (
                <div key={resume.id || `${resume.fileName}-${index}`}>
                  <div className={styles.compactSavedRow}>
                    <div className={styles.compactSavedMinW0}>
                      <p className={styles.compactSavedTitle}>
                        {resume.title}
                        <span className={styles.resumeFormatBadge}>
                          {resume.format}
                        </span>
                      </p>
                      <p className={styles.compactSavedSubtext}>
                        {resume.currentJobTitle || "Teaching Professional"}
                        {resume.notes ? ` · ${resume.notes}` : ""}
                      </p>
                    </div>
                    <div className={styles.compactSavedActions}>
                      {resume.source === "Created" && (
                        <Button
                          type="button"
                          variant="outlined"
                          size="sm"
                          onClick={() =>
                            setStylingResumeId((prev) => (prev === resume.id ? null : resume.id))
                          }
                          startIcon={stylingResumeId === resume.id ? "closeIcon" : "editIcon"}
                        >
                          {stylingResumeId === resume.id ? "Close" : "Customize"}
                        </Button>
                      )}
                      {(resume.source === "Created" || documentIdOf(resume.fileUrl)) && (
                        <Button
                          type="button"
                          variant="outlined"
                          size="sm"
                          onClick={() => downloadResume(resume)}
                          startIcon="downloadIcon"
                        >
                          Download
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="outlined"
                        size="sm"
                        onClick={() => handleDeleteResume(index)}
                        startIcon="deleteIcon"
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                  {resume.source === "Created" && stylingResumeId === resume.id && (
                    <div className={styles.createModeCard}>
                      <ResumeBuilderStudio
                        style={resumeBuilder.styleForResume(resume.id)}
                        onStyleChange={(next) => resumeBuilder.setStyleForResume(resume.id, next)}
                        templates={resumeBuilder.allTemplates}
                        onSaveTemplate={resumeBuilder.saveCustomTemplate}
                        onDeleteTemplate={resumeBuilder.deleteCustomTemplate}
                        previewResume={resume}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );

  const renderViewProfile = () => {
    const totalExpYears = savedExperiences.reduce((sum, exp) => {
      if (!exp.startDate) return sum;
      const end = exp.currentEmployer
        ? new Date()
        : exp.endDate
          ? new Date(exp.endDate)
          : new Date();
      const start = new Date(exp.startDate);
      return sum + Math.max(0, (end - start) / (1000 * 60 * 60 * 24 * 365));
    }, 0);
    const expDisplay =
      totalExpYears > 0 ? `${totalExpYears.toFixed(1)} years` : "";
    // Missing values: "Not provided" + a prompt that opens the section to fill it in.
    const missing = (section, label) => (
      <EmptyValue actionLabel={`Add in ${label}`} onAction={() => setActiveSection(section)} />
    );
    // Highest saved level (PhD over Master's over Bachelor's ... over Class 10),
    // not simply the first row of the table.
    const highest = highestQualification(savedQualifications);
    const highestDeg =
      (highest &&
        (effectiveValue(highest.degree, highest.degreeOther) || highest.classLevel)) ||
      effectiveValue(
        teacherData.highestQualificationOne,
        teacherData.highestQualificationOneOther,
      ) ||
      "";
    const university =
      (highest &&
        (effectiveValue(highest.university, highest.universityOther) || highest.school)) ||
      "";
    const mainSubjectDisplay = effectiveValue(
      teacherData.mainSubject,
      teacherData.mainSubjectOther,
    );
    const subjectTeacherLabel = mainSubjectDisplay
      ? `${mainSubjectDisplay} Teacher`
      : "Teaching Professional";

    return (
      <>
        <SectionHeader
          title="View Profile"
          description="This is how your profile appears to recruiters before you give consent to share full details."
        />

        <div className={styles.viewProfileCard}>
          <div className={styles.viewProfileBanner} />
          <div className={styles.viewProfileBody}>
            <div className={styles.viewProfileHeaderRow}>
              <PersonAvatar
                src={profileImage}
                name={[teacherData.firstName, teacherData.lastName].filter(Boolean).join(" ")}
                className={styles.viewProfileAvatar}
              />
              <div className={styles.viewProfileNameBlock}>
                {(() => {
                  // Full name: title, first, middle and last name.
                  const fullName = [teacherData.title, teacherData.firstName, teacherData.middleName, teacherData.lastName]
                    .map((part) => (part || "").trim())
                    .filter(Boolean)
                    .join(" ");
                  return (
                    <h2 className={styles.viewProfileName} title={fullName}>
                      {fullName}
                    </h2>
                  );
                })()}
                <p className={styles.viewProfileJobTitle}>
                  {subjectTeacherLabel}
                </p>
                <p className={styles.viewProfileLocation}>
                  {teacherData.city ? `${teacherData.city}` : missing("contact", "Contact Details")}
                </p>
              </div>
            </div>

            <div className={styles.viewProfileStatsGrid}>
              <div className={styles.viewProfileStatCard}>
                <p className={styles.viewProfileStatLabel}>
                  Age
                </p>
                <p className={styles.viewProfileStatValue}>
                  {teacherData.age || missing("basic", "My Profile")}
                </p>
              </div>
              <div className={styles.viewProfileStatCard}>
                <p className={styles.viewProfileStatLabel}>
                  Main Subject
                </p>
                <p className={styles.viewProfileStatValue}>
                  {mainSubjectDisplay || missing("basic", "My Profile")}
                </p>
              </div>
              <div className={styles.viewProfileStatCard}>
                <p className={styles.viewProfileStatLabel}>
                  Total Experience
                </p>
                <p className={styles.viewProfileStatValue}>
                  {expDisplay || missing("experience", "Experience")}
                </p>
              </div>
              <div className={styles.viewProfileStatCard}>
                <p className={styles.viewProfileStatLabel}>
                  Highest Qualification
                </p>
                <p className={styles.viewProfileStatValue}>
                  {highestDeg || missing("qualification", "Qualification")}
                </p>
              </div>
              <div className={styles.viewProfileStatCard}>
                <p className={styles.viewProfileStatLabel}>
                  University
                </p>
                <p className={styles.viewProfileStatValue}>
                  {university || missing("qualification", "Qualification")}
                </p>
              </div>
              <div className={styles.viewProfileStatCard}>
                <p className={styles.viewProfileStatLabel}>
                  Area / City
                </p>
                <p className={styles.viewProfileStatValue}>
                  {teacherData.city || missing("contact", "Contact Details")}
                </p>
              </div>
            </div>

            {teacherData.briefWriteUp && (
              <div className={styles.summaryBlockWrap}>
                <h4 className={styles.summaryBlockTitle}>
                  Professional Summary
                </h4>
                <p className={styles.summaryBlockText}>
                  {teacherData.briefWriteUp}
                </p>
              </div>
            )}

            {savedAwards.length > 0 && (
              <div className={styles.publicAwardsWrap}>
                <h4 className={styles.summaryBlockTitle}>
                  Public Awards
                </h4>
                <div className={styles.publicAwardsRow}>
                  {savedAwards.map((award, i) => (
                    <div
                      key={i}
                      className={styles.publicAwardCard}
                    >
                      <p className={styles.publicAwardName}>
                        {award.name || "Unnamed Award"}
                      </p>
                      <p className={styles.publicAwardMeta}>
                        {award.by} · {award.year}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className={styles.privacyNotice}>
          <p className={styles.privacyNoticeTitle}>Privacy Notice</p>
          <p className={styles.privacyNoticeText}>
            The above profile is what recruiters will see in the first instance
            — your full name, mobile number, and email are kept private.
            Once you apply for a job and give your consent, your complete CV and
            detailed profile will be shared with the recruiter.
          </p>
        </div>
      </>
    );
  };
  const sectionLocked =
    EDITABLE_SECTIONS.includes(activeSection) && editingSection !== activeSection;

  const renderActiveSection = () => {
    if (activeSection === "contact") return renderContact();
    if (activeSection === "qualification") return renderQualification();
    if (activeSection === "experience") return renderExperience();
    if (activeSection === "achievements") return renderAchievements();
    if (activeSection === "resume") return renderResume();
    if (activeSection === "viewProfile") return renderViewProfile();
    return renderBasicInfo();
  };

  return (
    <div className={styles.pageWrap}>
      <form onSubmit={handleSubmit} className={styles.formLayoutRow}>
        <aside className={styles.sidebar}>
          <div className={styles.sidebarProfileCard}>
            <div className={styles.sidebarProfileInner}>
              <div className={styles.sidebarAvatarWrap}>
                {profileImage ? (
                  <DocumentImage
                    src={profileImage}
                    alt="profile"
                    className={styles.sidebarAvatarImg}
                  />
                ) : (
                  <span
                    className={styles.sidebarAvatarImg}
                    aria-hidden="true"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: "var(--color-light)",
                      color: "var(--color-primary)",
                    }}
                  >
                    <UserRound size={36} />
                  </span>
                )}
                <span className={styles.sidebarAvatarBadge}>
                  <CheckCircle2 size={18} />
                </span>
              </div>
              <label className={styles.sidebarUploadLabel}>
                {profileImageValidating
                  ? "Checking Photo..."
                  : photoUploading
                    ? "Uploading Photo..."
                    : profileImage
                      ? "Change Photo"
                      : "Upload Photo"}
                <input
                  type="file"
                  hidden
                  accept="image/*"
                  disabled={profileImageValidating || photoUploading}
                  onChange={handleProfileImage}
                />
              </label>
              {(profileImageError || photoUploadError) && (
                <p className={styles.errorTextSm}>{profileImageError || photoUploadError}</p>
              )}
              <h1 className={styles.sidebarName}>
                {teacherData.title} {teacherData.firstName}{" "}
                {teacherData.lastName}
              </h1>
              <p className={styles.sidebarJobTitle}>
                {teacherData.currentJob}
              </p>
            </div>
          </div>

          <div className={styles.sidebarScoreCard}>
            <div className={styles.sidebarScoreHeaderRow}>
              <span>Profile Score</span>
              <span>{completion}%</span>
            </div>
            <div className={styles.sidebarScoreTrack}>
              <div
                className={styles.sidebarScoreFill}
                style={{ width: `${completion}%` }}
              />
            </div>
          </div>

          <nav className={styles.sidebarNav}>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`${styles.sidebarNavBtn} ${isActive ? styles.sidebarNavBtnActive : ""}`}
                >
                  <Icon size={18} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className={styles.sidebarFooter}>
            <Button
              type="button"
              variant="filled"
              startIcon="arrowBackIcon"
              onClick={() => navigate("/teacher/dashboard")}
            >
              Back to Dashboard
            </Button>
          </div>
        </aside>

        <main className={styles.mainContent}>
          <div className={styles.mainHeaderCard}>
            <div>
              <p className={styles.mainHeaderEyebrow}>
                Profile Workspace
              </p>
              <h1 className={styles.mainHeaderTitle}>
                Teacher Profile
              </h1>
              <p className={styles.mainHeaderSubtext}>
                Complete your profile sections so schools can evaluate you
                faster.
              </p>
            </div>
          </div>

          <div className={styles.mobileNavWrap}>
            <div className={styles.mobileNavBar}>
              <span className={styles.mobileNavLabel}>
                {navItems.find((item) => item.id === activeSection)?.label || "Menu"}
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen((o) => !o)}
                aria-label="Toggle navigation menu"
                aria-expanded={mobileNavOpen}
                className={styles.mobileNavToggleBtn}
              >
                {mobileNavOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>

            {mobileNavOpen && (
              <div className={styles.mobileNavDropdown}>
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveSection(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`${styles.mobileNavItemBtn} ${isActive ? styles.mobileNavItemBtnActive : ""}`}
                    >
                      <Icon size={17} />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className={styles.contentCard}>
            {EDITABLE_SECTIONS.includes(activeSection) && (
              <div className={styles.editBar}>
                {sectionLocked ? (
                  <>
                    <p className={styles.editBarText}>
                      View only. Click <strong>Edit Profile</strong> to make changes.
                    </p>
                    <Button
                      type="button"
                      variant="filled"
                      startIcon="editIcon"
                      onClick={startEdit}
                    >
                      Edit Profile
                    </Button>
                  </>
                ) : (
                  <p className={`${styles.editBarText} ${styles.editBarTextActive}`}>
                    Editing. Click <strong>Save Changes</strong> to keep your changes, or Cancel to discard them.
                  </p>
                )}
              </div>
            )}
            <div
              className={sectionLocked ? `${styles.lockedSection} view-mode` : undefined}
              inert={sectionLocked}
              aria-disabled={sectionLocked || undefined}
            >
              {renderActiveSection()}
            </div>
            {!["qualification", "experience", "viewProfile"].includes(
              activeSection,
            ) && !sectionLocked && (
                <div className={styles.formFooterActions}>
                  <Button
                    type="button"
                    variant="filled"
                    onClick={() =>
                      EDITABLE_SECTIONS.includes(activeSection) ? cancelEdit() : navigate(-1)
                    }
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="filled"
                    startIcon="saveIcon"
                    disabled={saving}
                  >
                    {saving ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              )}
          </div>
        </main>
      </form>
    </div>
  );
};

export default TeacherProfile;
