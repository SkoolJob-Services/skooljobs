import { ImageIcon, Upload, Wand2, X } from "lucide-react";
import SectionCard from "./SectionCard";
import styles from "./styles/JobDescriptionSection.module.css";
import { Button } from "@cloudstrytech/ui-components";
import { useImageUpload } from "../../lib/useImageUpload";
import { useEffect } from "react";
import { UndoAiButton } from "../UndoAiButton";
import { editedSinceGenerated, useUndoHistory } from "../../lib/useUndoHistory";

// The fields "AI Generate JD" writes.
const JD_FIELDS = ["shortDescription", "description", "aiGeneratedImage"];
const jdSnapshot = (form) => Object.fromEntries(JD_FIELDS.map((k) => [k, form[k] || ""]));

const JobDescriptionSection = ({
  form,
  setField,
  onGenerateJD,
  generating,
}) => {
  const {
    error: logoError,
    validating: logoValidating,
    validateAndProcess: validateLogoImage,
  } = useImageUpload("logo");

  const handleLogoUpload = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const url = await validateLogoImage(file);
    if (url) setField("jobLogoImage", url);
  };

  // What "AI Generate JD" replaced, so "Undo AI text" can bring it back.
  const history = useUndoHistory();
  const hasText = Boolean(String(form.shortDescription || "").trim() || String(form.description || "").trim());

  const handleGenerate = () => {
    // Without a job title nothing is generated (the page says so): nothing to undo.
    if (!form.jobTitle) {
      onGenerateJD();
      return;
    }
    if (
      hasText &&
      !window.confirm("Replace the current job descriptions with newly generated ones? You can undo this afterwards.")
    ) {
      return;
    }
    if (hasText || form.aiGeneratedImage) history.push({ before: jdSnapshot(form) });
    onGenerateJD();
  };

  // Once the generated text arrives, remember it (to warn about later edits on undo).
  const { setGenerated, peek } = history;
  useEffect(() => {
    if (!generating && peek && peek.generated === undefined) setGenerated(jdSnapshot(form));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generating]);

  const handleUndo = () => {
    const entry = history.peek;
    if (!entry) return;
    if (
      editedSinceGenerated(jdSnapshot(form), entry.generated) &&
      !window.confirm("Undo the AI text? Changes you made after generating will be lost too.")
    ) {
      return;
    }
    history.undo();
    JD_FIELDS.forEach((key) => setField(key, entry.before[key]));
  };

  const displayImage = form.jobLogoImage || form.aiGeneratedImage;

  return (
    <SectionCard number={4} title="Job Description">
      <div className={styles.wrapper}>
        <div className={styles.headerRow}>
          <p className={styles.description}>
            Describe the role, responsibilities, and what you're looking for in an
            ideal candidate.
          </p>
          <div className={styles.aiActions}>
            {history.canUndo && !generating && (
              <UndoAiButton onClick={handleUndo} count={history.count} />
            )}
            <Button
              variant="filled"
              onClick={handleGenerate}
              disabled={generating}
              className={styles.generateButton}
              startIcon={<Wand2 size={13} />}
            >
              {generating ? "Generating…" : "AI Generate JD"}
            </Button>
          </div>
        </div>

        <div>
          <label className={styles.fieldLabel}>Short Job Description</label>
          <textarea
            value={form.shortDescription}
            onChange={(e) => setField("shortDescription", e.target.value)}
            rows={2}
            placeholder="A 1-2 line summary shown on job cards. Click 'AI Generate JD' to auto-generate."
            className={styles.textarea}
          />
        </div>

        <div>
          <label className={styles.fieldLabel}>Detailed Job Description</label>
          <textarea
            value={form.description}
            onChange={(e) => setField("description", e.target.value)}
            rows={7}
            placeholder="Describe the role, responsibilities, and expectations. Click 'AI Generate JD' to auto-generate based on your job details."
            className={styles.textarea}
          />
          <p className={styles.charCount}>
            {form.description.length} characters
          </p>
        </div>

        <div>
          <label className={styles.fieldLabel}>Job Banner Image</label>
          <p className={styles.description}>
            Auto-generated from your job details, or upload your own school
            logo/banner to use instead.
          </p>
          <div className={styles.imageRow}>
            <div className={styles.imagePreviewWrap}>
              {displayImage ? (
                <img
                  src={displayImage}
                  alt="Job banner"
                  className={styles.imagePreview}
                />
              ) : (
                <div className={styles.imagePlaceholder}>
                  <ImageIcon size={22} />
                </div>
              )}
            </div>
            <div className={styles.imageActionsCol}>
              <p className={styles.imageSourceLabel}>
                {form.jobLogoImage
                  ? "Using your uploaded logo"
                  : form.aiGeneratedImage
                    ? "Using AI-generated banner"
                    : "No image yet"}
              </p>
              <div className={styles.imageActions}>
                <label className={styles.imageUploadLabel}>
                  <Upload size={13} />
                  {logoValidating ? "Checking…" : "Upload Your Logo"}
                  <input
                    type="file"
                    hidden
                    accept="image/*"
                    disabled={logoValidating}
                    onChange={handleLogoUpload}
                  />
                </label>
                {form.jobLogoImage && (
                  <button
                    type="button"
                    className={styles.removeImageBtn}
                    onClick={() => setField("jobLogoImage", "")}
                  >
                    <X size={13} /> Remove
                  </button>
                )}
              </div>
              {logoError && <p className={styles.imageError}>{logoError}</p>}
            </div>
          </div>
        </div>
      </div>
    </SectionCard>
  );
};

export default JobDescriptionSection;
