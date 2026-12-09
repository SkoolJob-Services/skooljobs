import { describe, expect, it } from "vitest";
import { sanitizeSchoolTimings, validateSchoolTimings } from "./schoolTimings";

describe("school timings", () => {
  it("accepts time ranges with or without days", () => {
    for (const ok of [
      "",
      "8:00 AM – 2:30 PM, Mon–Sat",
      "8 AM to 2 PM",
      "08:00-14:30 Mon to Fri, Sat 8 AM to 12 PM",
      "7.45 am - 1.30 pm (Monday to Saturday)",
      "Mon-Fri 9:00 AM - 3:00 PM, Sunday closed",
    ]) {
      expect(validateSchoolTimings(ok)).toBe("");
    }
  });

  it("refuses emails, links and other text", () => {
    expect(validateSchoolTimings("principal@school.in")).toMatch(/only the school timings/);
    expect(validateSchoolTimings("www.school.in")).toMatch(/only the school timings/);
    expect(validateSchoolTimings("Call the office")).toMatch(/only the school timings/);
    expect(validateSchoolTimings("Mon to Sat")).toMatch(/opening and closing time/);
  });

  it("refuses impossible times", () => {
    expect(validateSchoolTimings("8:75 AM - 2 PM")).toMatch(/Check the times/);
    expect(validateSchoolTimings("13 PM - 2 PM")).toMatch(/Check the times/);
    expect(validateSchoolTimings("25:00 - 14:00")).toMatch(/Check the times/);
  });

  it("drops characters a timing never has", () => {
    expect(sanitizeSchoolTimings("8 AM - 2 PM @ #school!")).toBe("8 AM - 2 PM  school");
  });
});
