import SearchSelect from "../../../components/ui/SearchSelect";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Eye, Trash2, X } from "lucide-react";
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
  // Full-size preview in a window over the page (Esc, × or a click outside closes it).
  const [previewOpen, setPreviewOpen] = useState(false);
  const closeBtnRef = useRef(null);
  const openerRef = useRef(null);

  useEffect(() => {
    if (!previewOpen) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") setPreviewOpen(false);
    };
    document.addEventListener("keydown", onKey);
    // No page scroll behind the window: only the resume scrolls.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtnRef.current?.focus();
    const opener = openerRef.current;
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      opener?.focus();
    };
  }, [previewOpen]);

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
            <div className={styles.controlRow}>
              <span>Font</span>
              <SearchSelect
                className={styles.controlSelect}
                aria-label="Font"
                value={style.fontId}
                onChange={(fontId) => onStyleChange({ ...style, fontId })}
                options={FONT_OPTIONS.map((option) => ({ value: option.id, label: option.label }))}
              />
            </div>
            <div className={styles.controlRow}>
              <span>Spacing</span>
              <SearchSelect
                className={styles.controlSelect}
                aria-label="Spacing"
                value={style.spacing}
                onChange={(spacing) => onStyleChange({ ...style, spacing })}
                options={SPACING_OPTIONS.map((option) => ({ value: option.id, label: option.label }))}
              />
            </div>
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

      {/* A small, non-scrolling thumbnail of the first page (updates as you change
          the template or style); the full resume opens in a preview window. */}
      <div className={styles.previewCol}>
        <p className={styles.colLabel}>Live Preview</p>
        <div className={styles.previewRow}>
          <button
            type="button"
            ref={openerRef}
            className={styles.thumbButton}
            onClick={() => setPreviewOpen(true)}
            aria-label="Open the full resume preview"
            title="Open the full preview"
          >
            <span className={styles.thumbViewport}>
              <iframe
                title="Resume thumbnail"
                srcDoc={previewHtml}
                className={styles.thumbFrame}
                scrolling="no"
                tabIndex={-1}
                aria-hidden="true"
              />
            </span>
            <span className={styles.thumbOverlay}>
              <Eye size={18} aria-hidden="true" /> Preview
            </span>
          </button>
          <div className={styles.previewHelp}>
            <p>The thumbnail shows the first page and updates as you change the template and style.</p>
            <button type="button" className={styles.previewOpenBtn} onClick={() => setPreviewOpen(true)}>
              <Eye size={16} aria-hidden="true" /> Preview full resume
            </button>
            <p className={styles.previewHint}>Press Esc to close the preview.</p>
          </div>
        </div>
      </div>

      {previewOpen && (
        <div
          className={styles.modalBackdrop}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPreviewOpen(false);
          }}
        >
          <div className={styles.modal} role="dialog" aria-modal="true" aria-label="Resume preview">
            <div className={styles.modalHeader}>
              <div className={styles.modalTemplates} role="group" aria-label="Template">
                {templates.map((template) => (
                  <button
                    key={template.id}
                    type="button"
                    className={`${styles.modalTemplateBtn} ${
                      style.templateId === template.id ? styles.modalTemplateBtnActive : ""
                    }`}
                    onClick={() => applyTemplate(template)}
                  >
                    <span className={styles.modalTemplateDot} style={{ background: template.accentColor }} />
                    {template.name}
                  </button>
                ))}
              </div>
              <button
                type="button"
                ref={closeBtnRef}
                className={styles.modalClose}
                onClick={() => setPreviewOpen(false)}
                aria-label="Close preview (Esc)"
                title="Close (Esc)"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <iframe
              title="Resume preview"
              srcDoc={previewHtml}
              className={styles.modalFrame}
              // Esc also works after clicking into the resume (key presses inside the
              // preview don't reach the page by themselves).
              onLoad={(event) => {
                try {
                  event.currentTarget.contentWindow?.addEventListener("keydown", (e) => {
                    if (e.key === "Escape") setPreviewOpen(false);
                  });
                } catch {
                  /* not reachable: the × button and the page's Esc still work */
                }
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default ResumeBuilderStudio;
