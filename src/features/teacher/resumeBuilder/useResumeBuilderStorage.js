// Resume Builder persistence: custom templates and the per-resume style choice. Templates are
// real Teacher.resume_templates[] entries and a style is a real field on its own resumes[]
// entry (Resume.style) - no more pointer rows riding along in resumes[] (see git history for
// the old resumePointers.js convention this replaced). `teacherId`/`resumeTemplates`/
// `syncResumeTemplates`/`savedResumes`/`persistResumeStyle` come from TeacherProfile.jsx, which
// owns the real resumes[]/resume_templates[] arrays this hook derives from; that owner already
// updates its own state optimistically before the network call resolves (see syncResumeTemplates/
// persistResumeStyle there), so this hook needs no local mirror of its own for the instant,
// pre-save feedback - only an in-memory layer for a style edit still being debounced out.
import { useCallback, useMemo, useRef, useState } from "react";
import { BUILTIN_TEMPLATES, cloneStyle, defaultStyleFor, normalizeFieldVisibility } from "./resumeTemplates";
import { DOCUMENT_TYPES, uploadDocumentRef } from "../../../services/documentService";

/**
 * Best-effort JSON archive of a saved template in document-management, returns
 * "document:<id>" or null if the upload fails (a template still saves fine without it -
 * this is only an informational backup copy, never read back for display).
 */
async function uploadTemplateArchive(teacherId, payload, fileName) {
  try {
    return await uploadDocumentRef({
      ownerId: String(teacherId),
      documentType: DOCUMENT_TYPES.TEACHER_RESUME_TEMPLATE,
      file: new Blob([JSON.stringify(payload)], { type: "application/json" }),
      fileName,
    });
  } catch (error) {
    console.error("Couldn't archive this template to your account; saving without a backup copy.", error);
    return null;
  }
}

/** Maps a backend ResumeTemplate (snake_case) to the Studio's local template shape. */
function fromBackendTemplate(template) {
  return {
    id: template.template_id,
    name: template.name,
    description: template.description || "Your saved template.",
    custom: true,
    layout: template.layout,
    accentColor: template.accent_color,
    fontId: template.font_id,
    spacing: template.spacing,
    sections: template.sections || [],
    fieldVisibility: normalizeFieldVisibility(template.field_visibility),
    fileUrl: template.file_url || null,
  };
}

/**
 * @param {string|null} [teacherId] - owner for any document-management upload; backend sync
 *   is skipped entirely (local-only, today's behaviour) when this is absent.
 * @param {Array} [resumeTemplates] - the caller's current resume_templates[] from the backend
 *   (snake_case ResumeTemplate shape), the source of truth for customTemplates.
 * @param {(updater: (prev: Array) => Array) => Promise<void>} [syncResumeTemplates] - applies
 *   `updater` to the caller's resume_templates[] state and submits the result to the backend.
 * @param {Array} [savedResumes] - the caller's current resumes (local shape, each optionally
 *   carrying its own `style`), the source of truth for a resume's style once persisted.
 * @param {(resumeId: string, style: object) => Promise<void>} [persistResumeStyle] - persists a
 *   resume's style onto its own resumes[] entry on the backend.
 */
export function useResumeBuilderStorage({
  teacherId,
  resumeTemplates,
  syncResumeTemplates,
  savedResumes,
  persistResumeStyle,
} = {}) {
  const customTemplates = useMemo(
    () => (resumeTemplates || []).map(fromBackendTemplate),
    [resumeTemplates],
  );

  const saveCustomTemplate = useCallback(
    (name, style) => {
      const trimmed = (name || "").trim();
      if (!trimmed) return null;
      const backendTemplate = {
        template_id: crypto.randomUUID(),
        name: trimmed,
        description: "Your saved template.",
        layout: style.layout,
        accent_color: style.accentColor,
        font_id: style.fontId,
        spacing: style.spacing,
        sections: style.sections.map((s) => s.key),
        field_visibility: normalizeFieldVisibility(style.fieldVisibility),
      };

      if (teacherId && syncResumeTemplates) {
        (async () => {
          const fileUrl = await uploadTemplateArchive(teacherId, backendTemplate, `${trimmed}.json`);
          try {
            await syncResumeTemplates((prev) => [...prev, { ...backendTemplate, file_url: fileUrl }]);
          } catch (error) {
            console.error("Couldn't sync this template to your account; it's saved on this device only.", error);
          }
        })();
      }

      return fromBackendTemplate(backendTemplate);
    },
    [teacherId, syncResumeTemplates],
  );

  const deleteCustomTemplate = useCallback(
    (id) => {
      if (teacherId && syncResumeTemplates) {
        syncResumeTemplates((prev) => prev.filter((t) => t.template_id !== id)).catch((error) => {
          console.error("Couldn't remove this template from your account; it's removed on this device only.", error);
        });
      }
    },
    [teacherId, syncResumeTemplates],
  );

  // In-memory only, and only for a style edit that hasn't reached the backend (and therefore
  // savedResumes) yet - once persistResumeStyle's debounce commits, savedResumes carries the
  // new style forward and this override is no longer needed (but left in place; it still
  // matches, so it's harmless).
  const [styleOverrides, setStyleOverrides] = useState({});
  const pendingStyleSync = useRef({});

  const setStyleForResume = useCallback(
    (resumeId, style) => {
      if (!resumeId) return;
      const styleSnapshot = cloneStyle(style);
      setStyleOverrides((prev) => ({ ...prev, [resumeId]: styleSnapshot }));

      if (!persistResumeStyle) return;
      clearTimeout(pendingStyleSync.current[resumeId]);
      pendingStyleSync.current[resumeId] = setTimeout(async () => {
        try {
          await persistResumeStyle(resumeId, styleSnapshot);
        } catch (error) {
          console.error("Couldn't sync this resume's style to your account; it's saved on this device only.", error);
        }
      }, 1500);
    },
    [persistResumeStyle],
  );

  // Not memoized on identity alone: callers read this on demand (e.g. inside downloadResume),
  // so a plain function is simpler than a hook rule here.
  const styleForResume = useCallback(
    (resumeId, fallbackTemplateId) => {
      const override = resumeId && styleOverrides[resumeId];
      if (override) return cloneStyle(override);
      // cloneStyle fills in fieldVisibility for a style saved before that field existed, so an
      // older saved resume doesn't crash on a missing toggle.
      const saved = resumeId && (savedResumes || []).find((r) => r.id === resumeId)?.style;
      if (saved) return cloneStyle(saved);
      const fallback = BUILTIN_TEMPLATES.find((t) => t.id === fallbackTemplateId) || BUILTIN_TEMPLATES[0];
      return defaultStyleFor(fallback);
    },
    [styleOverrides, savedResumes],
  );

  return {
    allTemplates: [...BUILTIN_TEMPLATES, ...customTemplates],
    customTemplates,
    saveCustomTemplate,
    deleteCustomTemplate,
    styleForResume,
    setStyleForResume,
  };
}
