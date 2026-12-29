import { useMemo, useRef, useState } from "react";
import { Combobox } from "@cloudstrytech/ui-components";
import { makeRoomForList } from "../../lib/dropdownRoom";
import { matchesQuery, rankOptions, withSavedValue } from "../../lib/selectOptions";

const filterFn = (option, query) => matchesQuery(option.label, query);

/**
 * The app's dropdown: click to see the whole list, or type to narrow it from the first character.
 * Same props as the library's Select (value, onChange, options, placeholder, disabled, className).
 * The list always opens under the field and shows 5 to 8 rows, the rest by scrolling:
 * "Dropdown lists" in index.css and lib/dropdownRoom.js.
 */
export default function SearchSelect({
  value,
  onChange,
  options,
  placeholder = "Select...",
  noResultsText = "No match",
  className = "",
  ...rest
}) {
  // Only used to put the best matches first; the Combobox keeps the typed text itself.
  const [query, setQuery] = useState("");
  const items = useMemo(() => withSavedValue(options, value), [options, value]);
  const ranked = useMemo(() => rankOptions(items, query), [items, query]);
  const selected = items.find((o) => o.value === value);
  const resetQuery = () => setQuery("");

  const containerRef = useRef(null);
  // After a click or key the list may just have opened: check once it is drawn, and again when a
  // phone's keyboard has come up.
  const makeRoom = (event) => {
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const mouse = event.type === "click" && !touch ? { x: event.clientX, y: event.clientY } : null;
    requestAnimationFrame(() => makeRoomForList(containerRef.current, mouse));
    if (touch) setTimeout(() => makeRoomForList(containerRef.current), 400);
  };

  return (
    <div
      ref={containerRef}
      className={`search-select ${className}`}
      onClick={makeRoom}
      onKeyUp={makeRoom}
      onBlur={resetQuery}
      onKeyDownCapture={(e) => e.key === "Escape" && resetQuery()}
    >
      <Combobox
        {...rest}
        options={ranked}
        value={value ?? ""}
        onChange={(next) => {
          resetQuery();
          onChange?.(next);
        }}
        filterFn={filterFn}
        onSearchChange={setQuery}
        // While the list is open the field is empty for typing: keep showing the current choice.
        placeholder={selected?.label || placeholder}
        noResultsText={noResultsText}
      />
    </div>
  );
}
