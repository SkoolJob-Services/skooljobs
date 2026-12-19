// Resume Builder: template registry and the section/style model shared by the
// Studio UI (ResumeBuilderStudio.jsx), the renderer (resumeDocument.js) and
// the persistence hook (useResumeBuilderStorage.js).
//
// A "style" is the thing the teacher edits in the Studio and that gets saved
// (locally only - see useResumeBuilderStorage) alongside a resume:
//   {
//     templateId: string,
//     layout: "classic" | "modern" | "compact",
//     accentColor: "#2563eb",
//     fontId: "system-sans",
//     spacing: "compact" | "comfortable" | "spacious",
//     sections: [{ key: "summary", visible: true }, ...],  // order = display order
//     fieldVisibility: { "experience_salary": false, ... }  // see FIELD_TOGGLES
//   }
// None of this is sent to the backend: the Teacher contract's Resume schema
// has no style/template fields, so toBackendResume() in TeacherProfile.jsx is
// unaffected.
//
// fieldVisibility is a second, finer-grained layer under `sections`: it hides
// individual details *within* a section instead of the whole section.
//   - Employment History sub-fields (salary, reason for leaving, board,
//     subjects taught) are applied in TeacherProfile.jsx's
//     buildResumeContentFromProfile() - BEFORE the experience text is
//     composed and saved on the resume, since the backend's Resume.experience
//     is a single free-form string with no per-entry structure to hide a
//     field from after the fact.
//   - Contact sub-fields (phone, address) are applied in resumeDocument.js's
//     buildResumeHtmlDocument()/generateResumeText() at render time, because
//     resume.mobile/resume.address stay as discrete fields on the saved
//     resume - so these can be toggled even for a resume saved earlier.

// Content-shape metadata per resume field: how addResume() serializes it
// (style/split) and the label shown in the Studio and on the document.
export const SECTION_CONTENT_META = {
  summary: { label: "Profile Summary", style: "paragraph" },
  skills: { label: "Skills", style: "inline", split: "," },
  education: { label: "Education", style: "list", split: "\n" },
  experience: { label: "Experience", style: "list", split: "\n\n" },
  certifications: { label: "Certifications", style: "list", split: "\n" },
  languages: { label: "Languages", style: "inline", split: "," },
  achievements: { label: "Achievements", style: "list", split: "\n" },
};

export const DEFAULT_SECTION_ORDER = [
  "summary",
  "skills",
  "education",
  "experience",
  "certifications",
  "languages",
  "achievements",
];

export const SECTION_LABELS = Object.fromEntries(
  Object.entries(SECTION_CONTENT_META).map(([key, meta]) => [key, meta.label]),
);

// Font stacks kept to fonts a browser (or a popup print window, often with no
// network access) already has installed - no external font loading to manage.
export const FONT_OPTIONS = [
  { id: "system-sans", label: "Clean Sans (Segoe UI)", stack: "'Segoe UI', Arial, sans-serif" },
  { id: "modern-sans", label: "Modern Sans (Trebuchet)", stack: "'Trebuchet MS', 'Segoe UI', sans-serif" },
  { id: "classic-serif", label: "Classic Serif (Georgia)", stack: "Georgia, 'Times New Roman', serif" },
  { id: "compact-sans", label: "Compact Sans (Verdana)", stack: "Verdana, Arial, sans-serif" },
];

export const SPACING_OPTIONS = [
  { id: "compact", label: "Compact", gap: "12px", pad: "22px 26px", lineHeight: "1.35", fontSize: "12.5px" },
  { id: "comfortable", label: "Comfortable", gap: "18px", pad: "32px 36px", lineHeight: "1.5", fontSize: "13.5px" },
  { id: "spacious", label: "Spacious", gap: "26px", pad: "44px 48px", lineHeight: "1.65", fontSize: "14.5px" },
];

// Field-level visibility toggles, grouped for the Studio's "Profile Details"
// panel. `default` is the value a brand-new style/template starts with:
// salary and reason for leaving default to hidden (sensitive), everything
// else defaults to shown (today's existing behaviour, unchanged).
// Keys are underscore-, not dot-, separated: MongoDB/Spring Data rejects a
// literal dot in a map key (it's reserved as a field-path separator), and
// fieldVisibility is persisted on the backend as a plain Map<String, Boolean>.
export const FIELD_TOGGLES = [
  {
    key: "experience_salary",
    group: "Employment History",
    label: "Include Salary / Take Home in Resume",
    default: false,
  },
  {
    key: "experience_reasonForLeaving",
    group: "Employment History",
    label: "Include Reason for Leaving",
    default: false,
  },
  {
    key: "experience_board",
    group: "Employment History",
    label: "Show Board",
    default: true,
  },
  {
    key: "experience_subjectsTaught",
    group: "Employment History",
    label: "Show Subjects Taught",
    default: true,
  },
  {
    key: "contact_phone",
    group: "Contact Details",
    label: "Show Phone Number",
    default: true,
  },
  {
    key: "contact_address",
    group: "Contact Details",
    label: "Show Address",
    default: true,
  },
];

export const DEFAULT_FIELD_VISIBILITY = Object.fromEntries(FIELD_TOGGLES.map((f) => [f.key, f.default]));

/** Fills in any toggle missing from a saved/older style with its default - safe to call on anything. */
export function normalizeFieldVisibility(fieldVisibility) {
  return { ...DEFAULT_FIELD_VISIBILITY, ...(fieldVisibility || {}) };
}

export function fontStackFor(fontId) {
  return (FONT_OPTIONS.find((f) => f.id === fontId) || FONT_OPTIONS[0]).stack;
}

export function spacingFor(spacingId) {
  return SPACING_OPTIONS.find((s) => s.id === spacingId) || SPACING_OPTIONS[1];
}

export const BUILTIN_TEMPLATES = [
  {
    id: "classic-academic",
    name: "Classic Academic",
    description: "Traditional centered header - formal and clean for CBSE/ICSE school applications.",
    layout: "classic",
    accentColor: "#2563eb",
    fontId: "system-sans",
    spacing: "comfortable",
    sections: DEFAULT_SECTION_ORDER,
  },
  {
    id: "modern-educator",
    name: "Modern Educator",
    description: "Bold accent banner with a left-aligned header for a contemporary look.",
    layout: "modern",
    accentColor: "#0f766e",
    fontId: "modern-sans",
    spacing: "comfortable",
    sections: DEFAULT_SECTION_ORDER,
  },
  {
    id: "compact",
    name: "Compact",
    description: "Tight spacing and condensed sections to fit everything on one page.",
    layout: "compact",
    accentColor: "#334155",
    fontId: "compact-sans",
    spacing: "compact",
    sections: DEFAULT_SECTION_ORDER,
  },
];

/** A fresh, editable style object from a template (builtin or custom). */
export function defaultStyleFor(template) {
  return {
    templateId: template.id,
    layout: template.layout,
    accentColor: template.accentColor,
    fontId: template.fontId,
    spacing: template.spacing,
    sections: template.sections.map((key) => ({ key, visible: true })),
    fieldVisibility: normalizeFieldVisibility(template.fieldVisibility),
  };
}

export function cloneStyle(style) {
  return {
    ...style,
    sections: style.sections.map((section) => ({ ...section })),
    fieldVisibility: normalizeFieldVisibility(style.fieldVisibility),
  };
}

export function toggleSection(style, index) {
  const next = cloneStyle(style);
  next.sections[index] = { ...next.sections[index], visible: !next.sections[index].visible };
  return next;
}

export function setFieldVisible(style, key, visible) {
  const next = cloneStyle(style);
  next.fieldVisibility = { ...next.fieldVisibility, [key]: visible };
  return next;
}

export function moveSection(style, index, direction) {
  const target = index + direction;
  if (target < 0 || target >= style.sections.length) return style;
  const next = cloneStyle(style);
  const [moved] = next.sections.splice(index, 1);
  next.sections.splice(target, 0, moved);
  return next;
}
