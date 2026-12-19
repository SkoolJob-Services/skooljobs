// Resume Builder renderer. buildResumeHtmlDocument() is the single source of
// the resume's visual markup: ResumeBuilderStudio's live preview (an iframe
// srcDoc) and downloadResume()'s print/export window both call it with the
// same (resume, style) pair, so what the teacher previews is exactly what
// gets printed/exported - no separate render path to drift out of sync.
import { SECTION_CONTENT_META, fontStackFor, normalizeFieldVisibility, spacingFor } from "./resumeTemplates";

/**
 * Contact line parts, honouring the "contact_phone"/"contact_address"
 * toggles. Unlike the Employment History sub-fields (salary, reason for
 * leaving, ...), mobile/address stay as discrete fields on the saved resume
 * object, so this can hide them even for a resume created before the toggle
 * existed - no re-save needed.
 */
function visibleContactParts(resume, style) {
  const visibility = normalizeFieldVisibility(style?.fieldVisibility);
  return [
    resume.email,
    visibility["contact_phone"] ? resume.mobile : null,
    visibility["contact_address"] ? resume.address : null,
  ].filter(Boolean);
}

export const escapeResumeHtml = (str = "") =>
  String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

/**
 * Each saved resume field is either a single line/paragraph or several
 * entries joined with a delimiter (see addResume() in TeacherProfile.jsx) -
 * split them back out, in the style's section order, skipping hidden or
 * empty sections gracefully.
 */
export function buildResumeSections(resume, style) {
  if (!resume || !style) return [];
  return style.sections
    .filter((section) => section.visible)
    .map(({ key }) => {
      const meta = SECTION_CONTENT_META[key];
      if (!meta) return null;
      const raw = resume[key];
      if (!raw || !String(raw).trim()) return null;
      const items =
        meta.style === "paragraph"
          ? String(raw).trim().split("\n").map((p) => p.trim()).filter(Boolean)
          : String(raw).split(meta.split).map((item) => item.trim()).filter(Boolean);
      return items.length ? { key, label: meta.label, style: meta.style, items } : null;
    })
    .filter(Boolean);
}

/** Plain-text export (format "Text"): order/visibility aware, same as the HTML renderer. */
export function generateResumeText(resume, style) {
  const divider = "-".repeat(60);
  const name = (resume.fullName?.trim() || resume.title || "").toUpperCase();
  const contactLine = visibleContactParts(resume, style).join("  |  ");

  const lines = [name];
  if (resume.currentJobTitle) lines.push(resume.currentJobTitle);
  if (contactLine) lines.push(contactLine);
  lines.push(divider);

  buildResumeSections(resume, style).forEach(({ label, style: sectionStyle, items }) => {
    lines.push("", label.toUpperCase(), divider);
    if (sectionStyle === "inline") {
      lines.push(items.join(", "));
    } else if (sectionStyle === "paragraph") {
      lines.push(...items);
    } else {
      items.forEach((item) => lines.push(`• ${item}`));
    }
  });

  return lines.join("\n");
}

function headerHtml(resume, layout, name, contact) {
  const role = resume.currentJobTitle ? `<p class="role">${escapeResumeHtml(resume.currentJobTitle)}</p>` : "";
  const contactHtml = contact ? `<p class="contact">${contact}</p>` : "";
  if (layout === "modern") {
    return `<header class="banner"><h1>${name}</h1>${role}${contactHtml}</header>`;
  }
  return `<header><h1>${name}</h1>${role}${contactHtml}</header>`;
}

function layoutCss(layout) {
  if (layout === "modern") {
    return `
  header.banner { text-align: left; background: var(--accent); color: #fff; padding: calc(var(--pad-y) * 0.8) var(--pad-x); margin: calc(var(--pad-y) * -1) calc(var(--pad-x) * -1) var(--gap); border-bottom: none; }
  header.banner h1 { color: #fff; }
  header.banner .role { color: rgba(255,255,255,0.9); }
  header.banner .contact { color: rgba(255,255,255,0.85); }
  section h2 { border-bottom: none; border-left: 3px solid var(--accent); padding-left: 8px; }`;
  }
  if (layout === "compact") {
    return `
  header { text-align: left; border-bottom: 2px solid var(--accent); }
  header h1 { font-size: 20px; }
  section h2 { font-size: 11.5px; margin-bottom: 4px; }`;
  }
  // classic
  return `
  header { text-align: center; border-bottom: 3px solid var(--accent); }
  section h2 { border-bottom: 1px solid #e5e7eb; }`;
}

/** The full standalone HTML document: used for the live preview iframe and for print/export. */
export function buildResumeHtmlDocument(resume, style) {
  if (!resume || !style) return "<!DOCTYPE html><html><body></body></html>";
  const name = escapeResumeHtml(resume.fullName?.trim() || resume.title || "Resume");
  const contact = visibleContactParts(resume, style)
    .map(escapeResumeHtml)
    .join(" &nbsp;|&nbsp; ");

  const sectionsHtml = buildResumeSections(resume, style)
    .map(({ label, style: sectionStyle, items }) => {
      const body =
        sectionStyle === "inline"
          ? `<p class="inline">${items.map(escapeResumeHtml).join(", ")}</p>`
          : sectionStyle === "paragraph"
            ? items.map((p) => `<p>${escapeResumeHtml(p)}</p>`).join("")
            : `<ul>${items.map((item) => `<li>${escapeResumeHtml(item)}</li>`).join("")}</ul>`;
      return `<section><h2>${escapeResumeHtml(label)}</h2>${body}</section>`;
    })
    .join("");

  const spacing = spacingFor(style.spacing);
  const [padY, padX] = spacing.pad.split(" ");

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${name} - Resume</title>
<style>
  :root {
    --accent: ${style.accentColor};
    --font: ${fontStackFor(style.fontId)};
    --gap: ${spacing.gap};
    --pad-y: ${padY};
    --pad-x: ${padX};
    --line-height: ${spacing.lineHeight};
    --font-size: ${spacing.fontSize};
  }
  * { box-sizing: border-box; }
  body { font-family: var(--font); color: #1f2937; max-width: 780px; margin: 24px auto; padding: var(--pad-y) var(--pad-x); line-height: var(--line-height); }
  header { padding-bottom: 16px; margin-bottom: var(--gap); }
  header h1 { margin: 0 0 4px; font-size: 26px; letter-spacing: 0.5px; }
  header .role { color: var(--accent); font-weight: 600; margin: 0 0 8px; }
  header .contact { font-size: 13px; color: #4b5563; }
  section { margin-bottom: var(--gap); }
  section h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.6px; color: var(--accent); padding-bottom: 4px; margin-bottom: 8px; }
  p { margin: 0 0 6px; font-size: var(--font-size); }
  p.inline { margin: 0; }
  ul { margin: 0; padding-left: 18px; }
  li { font-size: var(--font-size); margin-bottom: 5px; }
  .watermark {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%) rotate(-35deg);
    font-size: 64px;
    font-weight: 800;
    letter-spacing: 6px;
    color: rgba(0, 0, 0, 0.05);
    white-space: nowrap;
    pointer-events: none;
    z-index: 0;
  }
  ${layoutCss(style.layout)}
  @media print { body { margin: 0; } }
</style>
</head>
<body>
  <div class="watermark">SKOOLJOBS</div>
  ${headerHtml(resume, style.layout, name, contact)}
  ${sectionsHtml}
</body>
</html>`;
}
