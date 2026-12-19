import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import {
  FIELD_TOGGLES,
  FONT_OPTIONS,
  SECTION_LABELS,
  SPACING_OPTIONS,
  moveSection,
  setFieldVisible,
  toggleSection,
} from "./resumeTemplates";
import { buildResumeHtmlDocument } from "./resumeDocument";
import styles from "./ResumeBuilderStudio.module.css";

/**
 * Template gallery + section toggle/reorder + accent/font/spacing controls,
 * with a live preview rendered by the exact same function that print/export
 * uses (buildResumeHtmlDocument). Used both while creating a resume
 * (previewResume = the in-progress content) and to restyle an already-saved
 * one (previewResume = that resume's stored content).
 */
const FIELD_TOGGLE_GROUPS = Array.from(new Set(FIELD_TOGGLES.map((f) => f.group))).map((group) => ({
  group,
  toggles: FIELD_TOGGLES.filter((f) => f.group === group),
}));

const ResumeBuilderStudio = ({ style, onStyleChange, templates, onSaveTemplate, onDeleteTemplate, previewResume }) => {
  const [expanded, setExpanded] = useState(false);

  const previewHtml = useMemo(() => buildResumeHtmlDocument(previewResume, style), [previewResume, style]);

  const applyTemplate = (template) => {
    onStyleChange({
      templateId: template.id,
      layout: template.layout,
      accentColor: template.accentColor,
      fontId: template.fontId,
      spacing: template.spacing,
      // Keep whatever visibility the teacher already chose for a section that
      // exists in both the old and new template; default a new one to visible.
      sections: template.sections.map((key) => {
        const existing = style.sections.find((s) => s.key === key);
        return { key, visible: existing ? existing.visible : true };
      }),
    });
  };

  const handleSaveTemplate = () => {
    const name = window.prompt("Name this template:", "My Template");
    if (!name) return;
    onSaveTemplate(name, style);
  };

  return (
    <div className={styles.studio}>
      <div className={styles.galleryRow}>
        {templates.map((template) => (
          <div
            key={template.id}
            role="button"
            tabIndex={0}
            className={`${styles.templateCard} ${style.templateId === template.id ? styles.templateCardActive : ""}`}
            onClick={() => applyTemplate(template)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") applyTemplate(template);
            }}
          >
            <span className={styles.templateSwatch} style={{ backgroundColor: template.accentColor }} />
            <span className={styles.templateName}>{template.name}</span>
            {template.custom && (
              <span
                role="button"
                tabIndex={0}
                className={styles.templateDelete}
                aria-label={`Delete ${template.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteTemplate(template.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.stopPropagation();
                    onDeleteTemplate(template.id);
                  }
                }}
              >
                <Trash2 size={14} />
              </span>
            )}
          </div>
        ))}
      </div>

      <button type="button" className={styles.customizeToggle} onClick={() => setExpanded((prev) => !prev)}>
        {expanded ? "Hide customization" : "Customize sections & style"}
      </button>

      {expanded && (
        <div className={styles.customizeGrid}>
          <div className={styles.sectionListCol}>
            <p className={styles.colLabel}>Sections</p>
            <ul className={styles.sectionList}>
              {style.sections.map((section, index) => (
                <li key={section.key} className={styles.sectionRow}>
                  <label className={styles.sectionCheckboxLabel}>
                    <input
                      type="checkbox"
                      checked={section.visible}
                      onChange={() => onStyleChange(toggleSection(style, index))}
                    />
                    {SECTION_LABELS[section.key] || section.key}
                  </label>
                  <div className={styles.sectionMoveBtns}>
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => onStyleChange(moveSection(style, index, -1))}
                      aria-label={`Move ${SECTION_LABELS[section.key] || section.key} up`}
                    >
                      <ChevronUp size={16} />
                    </button>
                    <button
                      type="button"
                      disabled={index === style.sections.length - 1}
                      onClick={() => onStyleChange(moveSection(style, index, 1))}
                      aria-label={`Move ${SECTION_LABELS[section.key] || section.key} down`}
                    >
                      <ChevronDown size={16} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className={styles.styleControlsCol}>
            <p className={styles.colLabel}>Style</p>
            <label className={styles.controlRow}>
              <span>Accent color</span>
              <input
                type="color"
                value={style.accentColor}
                onChange={(e) => onStyleChange({ ...style, accentColor: e.target.value })}
              />
            </label>
            <label className={styles.controlRow}>
              <span>Font</span>
              <select value={style.fontId} onChange={(e) => onStyleChange({ ...style, fontId: e.target.value })}>
                {FONT_OPTIONS.map((font) => (
                  <option key={font.id} value={font.id}>
                    {font.label}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.controlRow}>
              <span>Spacing</span>
              <select value={style.spacing} onChange={(e) => onStyleChange({ ...style, spacing: e.target.value })}>
                {SPACING_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className={styles.saveTemplateBtn} onClick={handleSaveTemplate}>
              Save as Template
            </button>
          </div>

          <div className={styles.fieldVisibilityCol}>
            <p className={styles.colLabel}>Profile Details</p>
            {FIELD_TOGGLE_GROUPS.map(({ group, toggles }) => (
              <div key={group} className={styles.fieldVisibilityGroup}>
                <p className={styles.fieldVisibilityGroupTitle}>{group}</p>
                {toggles.map((toggle) => (
                  <label key={toggle.key} className={styles.sectionCheckboxLabel}>
                    <input
                      type="checkbox"
                      checked={style.fieldVisibility?.[toggle.key] ?? toggle.default}
                      onChange={(e) => onStyleChange(setFieldVisible(style, toggle.key, e.target.checked))}
                    />
                    {toggle.label}
                  </label>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className={styles.previewCol}>
        <p className={styles.colLabel}>Live Preview</p>
        <iframe title="Resume preview" srcDoc={previewHtml} className={styles.previewFrame} />
      </div>
    </div>
  );
};

export default ResumeBuilderStudio;
