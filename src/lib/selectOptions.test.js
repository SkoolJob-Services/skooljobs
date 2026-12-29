import { describe, expect, it } from "vitest";
import { matchesQuery, rankOptions, toOptions, withSavedValue } from "./selectOptions";

describe("toOptions", () => {
  it("maps plain strings to { label, value } pairs", () => {
    expect(toOptions(["CBSE", "ICSE"])).toEqual([
      { label: "CBSE", value: "CBSE" },
      { label: "ICSE", value: "ICSE" },
    ]);
  });

  it("uses the code of a list of values item as the value", () => {
    expect(toOptions([{ code: "IB", label: "IB (International Baccalaureate)" }])[0]).toMatchObject({
      value: "IB",
      label: "IB (International Baccalaureate)",
    });
  });

  it("passes through items that are already option objects", () => {
    const option = { label: "State Board", value: "STATE" };
    expect(toOptions([option])).toEqual([option]);
  });

  it("returns an empty list for a missing list", () => {
    expect(toOptions(undefined)).toEqual([]);
    expect(toOptions(null)).toEqual([]);
  });
});

describe("matchesQuery", () => {
  it("matches the start of any word from the first character", () => {
    const subjects = ["Mathematics", "Science", "Social Science", "Computer", "Physics"];
    expect(subjects.filter((s) => matchesQuery(s, "s"))).toEqual(["Science", "Social Science"]);
    expect(subjects.filter((s) => matchesQuery(s, "SC"))).toEqual(["Science", "Social Science"]);
  });

  it("starts a word after punctuation and takes several words", () => {
    expect(matchesQuery("IB (International Baccalaureate)", "int")).toBe(true);
    expect(matchesQuery("Social Science", "social s")).toBe(true);
    expect(matchesQuery("B.Ed", "ed")).toBe(true);
    expect(matchesQuery("Mathematics", "them")).toBe(false);
  });

  it("treats special characters as plain text and shows all without a query", () => {
    expect(matchesQuery("2000+", "2000+")).toBe(true);
    expect(matchesQuery("Hindi", "(")).toBe(false);
    expect(matchesQuery("Hindi", " ")).toBe(true);
  });
});

describe("rankOptions and withSavedValue", () => {
  it("puts labels that start with the typed text first", () => {
    const options = toOptions(["Computer Science", "Science", "Social Science"]);
    expect(rankOptions(options, "sc").map((o) => o.label)).toEqual(["Science", "Computer Science", "Social Science"]);
    expect(rankOptions(options, "")).toBe(options);
  });

  it("keeps a saved value that is no longer in the list, and drops repeated ones", () => {
    expect(withSavedValue(toOptions(["A", "B", "A"]), "Old").map((o) => o.value)).toEqual(["Old", "A", "B"]);
    expect(withSavedValue(toOptions(["A"]), "")).toHaveLength(1);
  });
});
