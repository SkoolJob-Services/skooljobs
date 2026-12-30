import { useMemo, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { Eye, Save, Send } from "lucide-react";
import RoleBasicInfo from "../../components/postjob/RoleBasicInfo";
import LanguageRequirements from "../../components/postjob/LanguageRequirements";
import QualificationsSection from "../../components/postjob/QualificationsSection";
import JobDescriptionSection from "../../components/postjob/JobDescriptionSection";
import SkillsSection from "../../components/postjob/SkillsSection";
import SalaryBenefits from "../../components/postjob/SalaryBenefits";
import HiringPreferences from "../../components/postjob/HiringPreferences";
import JobPreview from "../../components/postjob/JobPreview";
import { Button } from "@cloudstrytech/ui-components";
import { validateFields } from "../../lib/textValidation";
import { generateJobBannerDataUrl } from "../../lib/generateJobImage";
import { createJob } from "../../services/jobService";
import { buildJobApiPayload } from "../../lib/jobPayload";
import { getMySchoolProfile } from "../../services/schoolProfileService";
import styles from "./styles/SchoolPostJob.module.css";
import { showError, showSuccess, showWarning } from "../../features/notifications/messages";


const blankForm = {
  // Section 1 — Role & Basic Info
  roleCategory: "",
  jobTitle: "",
  employmentType: "Full Time",
  location: "",
  joiningTimeline: "",

  // Section 2 — Language Requirements
  languageType: "Indian",
  languages: [
    { name: "English", proficiency: "Fluent" },
    { name: "Hindi", proficiency: "Conversational" },
    { name: "Gujarati", proficiency: "Basic" },
  ], // [{ name, proficiency }]

  // Section 3 — Qualifications & Experience
  minQualification: "",
  additionalQualification: "",
  certifications: [],
  experience: "",
  studentLevels: [],
  preferredSchoolTypes: [],

  // Section 4 — Job Description
  shortDescription: "",
  description: "",
  aiGeneratedImage: "",
  jobLogoImage: "",

  // Section 5 — Skills
  requiredSkills: [],
  technicalSkills: [],

  // Section 6 — Salary & Benefits
  compensationStructure: "Monthly",
  monthlyBenefits: [],
  annualBenefits: [],
  // Full Time
  minAnnualCTC: "",
  maxAnnualCTC: "",
  inHandPercentage: "75",
  minMonthlySalary: "",
  maxMonthlySalary: "",
  // Part Time
  minHourlyRate: "",
  maxHourlyRate: "",
  hoursPerWeek: "",
  // Contract
  contractDuration: "",
  contractPaymentType: "Monthly Payment (₹)",
  contractMonthlyPayment: "",
  contractTotalValue: "",
  // Hybrid
  wfhDays: "",
  officeDays: "",
  // Remote
  workTimezone: "",
  remoteLocation: "",
  // Internship
  internshipDuration: "",
  minStipend: "",
  maxStipend: "",

  // Section 7 — Hiring Preferences
  genderPreference: "Any",
  interviewMode: "",
  publishOption: "Publish Immediately",
  publishDate: "",
  publishTime: "",
};

const SchoolPostJob = () => {
  const navigate = useNavigate();
  const { refreshJobs } = useOutletContext();

  const storedUser = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("currentUser") || "{}");
    } catch {
      return {};
    }
  }, []);

  const [form, setForm] = useState(blankForm);
  const [generating, setGenerating] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [isPosting, setIsPosting] = useState(false);

  const setField = (key, value) => setForm((p) => ({ ...p, [key]: value }));

  const checkContent = () => {
    const { valid, errors } = validateFields({
      jobTitle: form.jobTitle,
      customJobTitle: form.customJobTitle,
      customSubject: form.customSubject,
      location: form.location,
      shortDescription: form.shortDescription,
      description: form.description,
    });
    if (!valid) {
      showWarning(Object.values(errors)[0]);
      return false;
    }
    return true;
  };

  const handleGenerateJD = () => {
    if (!form.jobTitle) {
      showWarning("Enter a Job Title first.");
      return;
    }
    setGenerating(true);
    setTimeout(() => {
      const subject = form.subject || "the assigned subject";
      const exp = form.experience || "relevant experience";
      const bannerImage = generateJobBannerDataUrl({
        title: form.jobTitle,
        subject: form.subject,
        employmentType: form.employmentType,
      });
      setForm((p) => ({
        ...p,
        shortDescription: `We're hiring a ${form.jobTitle} to teach ${subject}. ${exp} preferred. Join a school that values academic excellence and supports its teachers.`,
        description:
          `We are seeking a dedicated and passionate ${form.jobTitle} to join our team. The ideal candidate will have ${exp} in teaching ${subject} and a strong commitment to academic excellence.\n\nKey Responsibilities:\n• Plan, prepare and deliver engaging instructional activities\n• Develop curriculum aligned with board standards\n• Assess and evaluate student progress through tests and assignments\n• Maintain a positive and disciplined classroom environment\n• Communicate regularly with parents/guardians regarding student performance\n• Participate in school meetings and professional development programs`,
        aiGeneratedImage: bannerImage,
      }));
      setGenerating(false);
    }, 1500);
  };

  // The caller's own school, from the server (never localStorage). A School Member has
  // no /school-profiles/me (404): the job service then uses the school they belong to.
  // Resolves to { ok, schoolProfileId }.
  const loadOwnSchoolId = async () => {
    try {
      const { data } = await getMySchoolProfile();
      return { ok: true, schoolProfileId: data?.schoolProfileId };
    } catch (error) {
      if (error?.response?.status === 404) return { ok: true, schoolProfileId: undefined };
      console.error("Failed to load school profile:", error);
      showError("Couldn't load your school. Please try again.");
      return { ok: false };
    }
  };

  // POST /jobs (CREATE). publishOption "DRAFT" stores a draft on the job service (status
  // DRAFT, kept with the school); anything else goes to SkoolJobs for approval
  // (PENDING_APPROVAL). Drafts used to be kept only in this browser with a made-up id, so
  // "Send for approval" later failed with JOB_002 "Job … not found" and the draft never
  // reached the dashboard.
  const saveToJobService = async (publishOption) => {
    const school = await loadOwnSchoolId();
    if (!school.ok) return false;
    const payload = buildJobApiPayload(
      { ...form, ...(publishOption ? { publishOption } : {}) },
      { schoolProfileId: school.schoolProfileId, postedByUserId: storedUser.id },
    );
    setIsPosting(true);
    try {
      await createJob(payload);
      setForm(blankForm);
      // The job is stored a moment after the 202; read the list again (twice, to be safe).
      setTimeout(() => refreshJobs?.(), 1500);
      setTimeout(() => refreshJobs?.(), 4000);
      return true;
    } catch (error) {
      console.error("Job API error:", error);
      // ErrorResponse { code, message } from the job service, when present.
      const serverMessage = error?.response?.data?.message;
      showError(serverMessage ? `Failed to save the job: ${serverMessage}` : "Failed to save the job to SkoolJobs. Please try again.");
      return false;
    } finally {
      setIsPosting(false);
    }
  };

  const handleSaveDraft = async () => {
    if (isPosting) return;
    if (!form.jobTitle) {
      showWarning("Enter a Job Title before saving as draft.");
      return;
    }
    if (!checkContent()) return;
    if (await saveToJobService("DRAFT")) {
      showSuccess("Job saved as draft. Open it from Manage Jobs to send it for approval.");
      navigate("/school/manage-jobs");
    }
  };

  const handlePublish = async () => {
    if (isPosting) return;
    if (!form.jobTitle || !form.location || !form.employmentType) {
      showWarning("Job Title, Location and Employment Type are required to publish.");
      return;
    }
    const scheduled = form.publishOption === "Publish Later";
    if (scheduled && (!form.publishDate || !form.publishTime)) {
      showWarning("Please select a date and time to schedule the job.");
      return;
    }
    if (!checkContent()) return;
    if (await saveToJobService()) {
      showSuccess("Job sent to SkoolJobs for approval. Once approved, you can publish it from Manage Jobs.");
      navigate("/school/manage-jobs");
    }
  };

  return (
    <div className={styles.page}>
      {/* Page header */}
      <div className={styles.headerCard}>
        <h2 className={styles.headerTitle}>Post a New Job</h2>
        <p className={styles.headerSubtitle}>
          Create a detailed job post to attract the right candidates.
        </p>
      </div>

      {/* 7 sections */}
      <RoleBasicInfo form={form} setField={setField} />
      <LanguageRequirements form={form} setField={setField} />
      <QualificationsSection form={form} setField={setField} />
      <JobDescriptionSection
        form={form}
        setField={setField}
        onGenerateJD={handleGenerateJD}
        generating={generating}
      />
      <SkillsSection form={form} setField={setField} />
      <SalaryBenefits form={form} setField={setField} />
      <HiringPreferences form={form} setField={setField} />

      {/* Footer */}
      <div className={styles.footer}>
        <Button
          variant="text"
          type="button"
          onClick={() => navigate("/school/manage-jobs")}
        >
          Cancel
        </Button>

        <div className={styles.footerActions}>
          <Button
            variant="outlined"
            type="button"
            onClick={() => setShowPreview(true)}
          >
            <Eye size={15} /> Preview
          </Button>

          <Button
            variant="outlined"
            type="button"
            onClick={handleSaveDraft}
            disabled={isPosting}
          >
            <Save size={15} /> Save as Draft
          </Button>

          <Button
            type="button"
            onClick={handlePublish}
            disabled={isPosting}
          >
            <Send size={15} />
            {isPosting
              ? "Submitting..."
              : form.publishOption === "Publish Later"
                ? "Schedule Job"
                : "Send for Approval"}
          </Button>
        </div>
      </div>

      {showPreview && <JobPreview form={form} onClose={() => setShowPreview(false)} />}
    </div>
  );
};

export default SchoolPostJob;
