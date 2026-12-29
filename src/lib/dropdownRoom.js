/**
 * Dropdown lists always open under their field. The page stays where it is when the whole list fits
 * on the screen; only when it doesn't, the page moves up by what is missing.
 */
const GAP = 4; // between field and list (the library's offset)
const MARGIN = 8; // left free under the list when the page has to move
const TOP = 80; // the field stays below the page's fixed header

/** How far to scroll so the list fits under the field, without pushing the field off the top. */
export function scrollNeeded({ fieldTop, fieldBottom, listHeight, viewportHeight }) {
  const missing = fieldBottom + GAP + listHeight - viewportHeight;
  if (missing <= 0) return 0;
  return Math.max(0, Math.min(missing + MARGIN, fieldTop - TOP));
}

function scrollParents(node) {
  const found = [];
  for (let el = node.parentElement; el && el !== document.body; el = el.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight) found.push(el);
  }
  return found;
}

/**
 * After the page moved, the list can lie under a mouse that didn't move: without this the row there
 * would be highlighted and scrolled to. `at` = where the mouse was clicked.
 */
function ignoreMouseUntilItMoves(list, at) {
  list.style.pointerEvents = "none";
  const onMove = (event) => {
    if (event.clientX === at.x && event.clientY === at.y) return;
    list.style.pointerEvents = "";
    window.removeEventListener("pointermove", onMove, true);
  };
  window.addEventListener("pointermove", onMove, true);
}

/**
 * Makes room for the open list of the combobox inside `container`; does nothing while it is closed.
 * `mouse` ({ x, y }): where it was clicked, when opened with a mouse.
 */
export function makeRoomForList(container, mouse, tries = 10) {
  // The Material field renames role and aria-expanded to data-*; aria-controls stays. The list it
  // names is only in the page while it is open.
  const field = container?.querySelector("[aria-controls]");
  const list = field && document.getElementById(field.getAttribute("aria-controls"));
  if (!list) return;
  // Not under its field yet (hidden until then, see index.css): look again in the next frame.
  if (!list.offsetHeight) {
    if (tries > 0) requestAnimationFrame(() => makeRoomForList(container, mouse, tries - 1));
    return;
  }
  const missing = () => {
    const { top, bottom } = field.getBoundingClientRect();
    const view = window.visualViewport; // without the on-screen keyboard
    return scrollNeeded({
      fieldTop: top,
      fieldBottom: bottom,
      listHeight: list.offsetHeight,
      viewportHeight: view ? view.offsetTop + view.height : window.innerHeight,
    });
  };
  if (mouse && missing() > 0) ignoreMouseUntilItMoves(list, mouse);
  for (const scroller of [...scrollParents(field), window]) {
    const by = missing();
    if (by <= 0) return;
    scroller.scrollBy({ top: by, behavior: "instant" });
  }
}
