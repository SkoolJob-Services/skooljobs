import { describe, expect, it } from "vitest";
import { scrollNeeded } from "./dropdownRoom";

describe("room for a dropdown list under its field", () => {
  const at = (fieldTop) => ({ fieldTop, fieldBottom: fieldTop + 44, listHeight: 220, viewportHeight: 800 });

  it("doesn't move the page when the list fits", () => {
    expect(scrollNeeded(at(300))).toBe(0);
    expect(scrollNeeded(at(800 - 220 - 4 - 44))).toBe(0); // just fits
  });
  it("moves it by exactly what is missing", () => {
    expect(scrollNeeded(at(700))).toBe(700 + 44 + 4 + 220 + 8 - 800);
  });
  it("never pushes the field off the top of a small screen", () => {
    expect(scrollNeeded({ ...at(120), viewportHeight: 200 })).toBe(40);
  });
});
