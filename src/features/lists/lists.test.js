import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import application from "../../mocks/lists/application.json";
import job from "../../mocks/lists/job.json";
import school from "../../mocks/lists/school.json";
import teacher from "../../mocks/lists/teacher.json";
import { createLists } from "./lists";

const MODULES = { application, job, school, teacher };

describe("createLists", () => {
  const lists = createLists({
    lists: {
      level: [{ code: "Class 10", label: "Secondary (10th)" }],
      course: [
        { code: "B.Ed", label: "B.Ed", parent: "Bachelor's Degree" },
        { code: "M.Ed", label: "M.Ed", parent: "Master's Degree" },
      ],
    },
  });

  it("gives the options of a list, or only the ones under a parent, as a stable array", () => {
    expect(lists.options("course")).toHaveLength(2);
    expect(lists.options("course", "Master's Degree").map((o) => o.value)).toEqual(["M.Ed"]);
    expect(lists.options("course")).toBe(lists.options("course"));
    expect(lists.options("unknown")).toEqual([]);
  });

  it("turns codes into labels and back, keeping values it doesn't know", () => {
    expect(lists.labelOf("level", "Class 10")).toBe("Secondary (10th)");
    expect(lists.labelOf("level", "Class 8")).toBe("Class 8");
    expect(lists.codeOf("level", "Secondary (10th)")).toBe("Class 10");
    expect(lists.codeOf("level", "Class 10")).toBe("Class 10");
  });
});

describe("the lists the screens ask for", () => {
  const files = (dir) =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? files(path) : /\.jsx$/.test(name) ? [path] : [];
    });
  const names = new Set(Object.values(MODULES).flatMap((m) => Object.keys(m.lists)));

  it("all exist in the configuration rows", () => {
    const asked = files("src").flatMap((path) =>
      [...readFileSync(path, "utf8").matchAll(/ists\s*\.(?:options|find|labelOf|codeOf)\("(\w+)"/g)].map((m) => m[1]),
    );
    expect(asked.length).toBeGreaterThan(50);
    expect(asked.filter((name) => !names.has(name))).toEqual([]);
  });

  it("have a code and label on every item, no repeated codes, and parents that exist", () => {
    for (const { lists } of Object.values(MODULES)) {
      for (const items of Object.values(lists)) {
        expect(items.every((i) => i.code && i.label)).toBe(true);
        expect(new Set(items.map((i) => `${i.parent}|${i.code}`)).size).toBe(items.length);
      }
    }
    const codes = (list) => list.map((i) => i.code);
    const under = (list, parents) => list.filter((i) => !parents.includes(i.parent));
    expect(under(job.lists.jobTitle, codes(job.lists.roleCategory))).toEqual([]);
    expect(under(job.lists.jobSubject, codes(job.lists.jobTitle))).toEqual([]);
    expect(under(job.lists.language, codes(job.lists.languageType))).toEqual([]);
    expect(
      under(teacher.lists.course, [...codes(teacher.lists.degree), ...codes(teacher.lists.qualificationClassLevel)]),
    ).toEqual([]);
  });
});
