import { describe, expect, it } from "vitest";
import {
  byLatestYear,
  cityMatchesPin,
  formatDisplayDate,
  highestQualification,
  pinLookupFrom,
  rankedQualifications,
  validateAchievement,
  validateAddress,
  validateDob,
  validateExperience,
  validateLanguages,
  validateLocation,
  validateMobile,
  validateName,
  validatePassingYear,
  validatePercentage,
  validateQualification,
} from "./teacherProfileValidation";

const TODAY = new Date(2026, 11, 8);

describe("names", () => {
  it("limits names to 30 characters", () => {
    expect(validateName("A".repeat(30), "First name")).toBe("");
    expect(validateName("A".repeat(31), "First name")).toMatch(/at most 30/);
  });
  it("requires first name and refuses digits", () => {
    expect(validateName("", "First name", { required: true })).toMatch(/required/);
    expect(validateName("Ravi2", "First name")).toMatch(/only letters/);
    expect(validateName("D'Souza-Rao", "Last name")).toBe("");
  });
});

describe("date of birth", () => {
  it("accepts empty or a real date at least 18 years ago", () => {
    expect(validateDob("", "", "", TODAY)).toBe("");
    expect(validateDob("15", "08", "1990", TODAY)).toBe("");
  });
  it("refuses impossible days and months", () => {
    expect(validateDob("32", "01", "1990", TODAY)).toMatch(/Day/);
    expect(validateDob("10", "13", "1990", TODAY)).toMatch(/Month/);
    expect(validateDob("31", "04", "1990", TODAY)).toMatch(/April 1990 has only 30 days/);
    expect(validateDob("29", "02", "1990", TODAY)).toMatch(/28 days/);
    expect(validateDob("29", "02", "1992", TODAY)).toBe("");
  });
  it("refuses partial, future and under-18 dates", () => {
    expect(validateDob("10", "", "1990", TODAY)).toMatch(/full date/);
    expect(validateDob("01", "01", "2012", TODAY)).toMatch(/18/);
  });
});

describe("languages", () => {
  it("needs a proficiency and no duplicates", () => {
    expect(validateLanguages([{ language: "", status: "" }])).toBe("");
    expect(validateLanguages([{ language: "Hindi", status: "" }])).toMatch(/proficiency/);
    expect(
      validateLanguages([
        { language: "Hindi", status: "Native Speaker" },
        { language: "hindi", status: "Basic Knowledge" },
      ]),
    ).toMatch(/more than once/);
  });
});

describe("qualifications", () => {
  it("percentage is 0-100", () => {
    expect(validatePercentage("9999")).toMatch(/between 0 and 100/);
    expect(validatePercentage("100")).toBe("");
    expect(validatePercentage("76.25")).toBe("");
    expect(validatePercentage("76.255")).toMatch(/like/);
  });
  it("passing year has 4 digits and is not in the future", () => {
    expect(validatePassingYear("22", { today: TODAY })).toMatch(/4 digits/);
    expect(validatePassingYear("2030", { today: TODAY })).toMatch(/between/);
    expect(validatePassingYear("2018", { today: TODAY })).toBe("");
    expect(validatePassingYear("1990", { birthYear: "1995", today: TODAY })).toMatch(/after/);
  });
  it("checks only the chosen section", () => {
    expect(validateQualification({ level: "school", classLevel: "Secondary (10th)", school: "DPS", year: "2010" }, { today: TODAY })).toEqual({});
    const higher = validateQualification({ level: "higher", year: "2015", percentage: "9999" }, { today: TODAY });
    expect(Object.keys(higher).sort()).toEqual(["course", "degree", "percentage", "university"]);
    expect(validateQualification({}, { today: TODAY })).toHaveProperty("level");
  });
  it("refuses a class or degree that is already saved", () => {
    const saved = [
      { classLevel: "Secondary (10th)", school: "DPS", year: "2005" },
      { degree: "Master's Degree", course: "M.Sc", university: "DU", year: "2012" },
      { degree: "Other", degreeOther: "B.Ed", course: "B.Ed", university: "DU", year: "2013" },
    ];
    const school = { level: "school", classLevel: "Secondary (10th)", school: "KV", year: "2006" };
    expect(validateQualification(school, { today: TODAY, existing: saved }).classLevel).toMatch(/already added/);
    expect(validateQualification({ ...school, classLevel: "Senior Secondary (12th)" }, { today: TODAY, existing: saved })).toEqual({});
    const higher = { level: "higher", degree: "Master's Degree", course: "MBA", university: "IIM", year: "2015" };
    expect(validateQualification(higher, { today: TODAY, existing: saved }).degree).toMatch(/Master's Degree is already added/);
    expect(validateQualification({ ...higher, degree: "Other", degreeOther: "b.ed" }, { today: TODAY, existing: saved }).degree).toMatch(/already added/);
    expect(validateQualification({ ...higher, degree: "PhD / Doctorate" }, { today: TODAY, existing: saved })).toEqual({});
  });

  it("lists the latest year first, the higher level first within a year, and no year last", () => {
    const list = [
      { degree: "Master's Degree", year: "2026" },
      { degree: "Diploma" },
      { degree: "Bachelor's Degree", year: "2024" },
      { degree: "PhD / Doctorate", year: 2025 },
      { degree: "Post Doctorate", year: "2026" },
    ];
    expect([...list].sort(byLatestYear).map((q) => q.degree)).toEqual([
      "Post Doctorate",
      "Master's Degree",
      "PhD / Doctorate",
      "Bachelor's Degree",
      "Diploma",
    ]);
  });

  it("finds the highest qualification", () => {
    const list = [
      { degree: "Bachelor's Degree", year: "2010" },
      { degree: "PhD / Doctorate", year: "2018" },
      { classLevel: "Senior Secondary (12th)", year: "2007" },
      { degree: "Master's Degree", year: "2012" },
    ];
    expect(highestQualification(list).degree).toBe("PhD / Doctorate");
    expect(highestQualification([{ classLevel: "Secondary (10th)" }, { classLevel: "Senior Secondary (12th)" }]).classLevel).toBe(
      "Senior Secondary (12th)",
    );
    expect(highestQualification([])).toBeNull();
    expect(rankedQualifications(list).map((q) => q.degree || q.classLevel)).toEqual([
      "PhD / Doctorate",
      "Master's Degree",
      "Bachelor's Degree",
      "Senior Secondary (12th)",
    ]);
  });
});

describe("experience", () => {
  const full = {
    school: "DPS",
    board: "CBSE",
    currentEmployer: false,
    startDate: "2020-01-01",
    endDate: "2022-01-01",
    post: "PGT",
    mainSubject: "Maths",
  };
  it("requires the mandatory fields", () => {
    expect(validateExperience(full, "2026-12-08")).toEqual({});
    const errors = validateExperience({ currentEmployer: null }, "2026-12-08");
    expect(Object.keys(errors).sort()).toEqual(["board", "currentEmployer", "mainSubject", "post", "school", "startDate"]);
  });
  it("needs an end date only when not working there", () => {
    expect(validateExperience({ ...full, endDate: "" }, "2026-12-08")).toHaveProperty("endDate");
    expect(validateExperience({ ...full, currentEmployer: true, endDate: "" }, "2026-12-08")).toEqual({});
    expect(validateExperience({ ...full, endDate: "2019-01-01" }, "2026-12-08").endDate).toMatch(/before/);
  });
  it("formats dates", () => {
    expect(formatDisplayDate("2021-03-15")).toBe("15 Mar 2021");
  });
});

describe("awards and courses", () => {
  const full = { type: "Award", name: "Best Teacher", by: "DPS", year: "2020" };
  const options = { today: new Date("2026-06-01"), birthYear: "1990", nameLabel: "Name of the award", byLabel: "Presented by" };

  it("needs all four fields", () => {
    expect(validateAchievement(full, options)).toEqual({});
    expect(validateAchievement({ type: "", name: "  ", by: "", year: "" }, options)).toEqual({
      type: "Select the type.",
      name: "Name of the award is required.",
      by: "Presented by is required.",
      year: "Year is required.",
    });
    expect(Object.keys(validateAchievement({ type: "Award" }, options))).toEqual(["name", "by", "year"]);
  });

  it("checks the year", () => {
    expect(validateAchievement({ ...full, year: "zxc" }, options).year).toMatch(/4-digit/);
    expect(validateAchievement({ ...full, year: "2027" }, options).year).toMatch(/between/);
    expect(validateAchievement({ ...full, year: "1980" }, options).year).toMatch(/birth/);
  });
});

describe("contact", () => {
  it("WhatsApp is optional but must be 10 digits", () => {
    expect(validateMobile("", "WhatsApp number")).toBe("");
    expect(validateMobile("987654", "WhatsApp number")).toMatch(/10 digits/);
    expect(validateMobile("+91 98765 43210", "WhatsApp number")).toBe("");
    expect(validateMobile("1234567890", "WhatsApp number")).toMatch(/start with/);
  });

  const lookup = pinLookupFrom("152116", [
    { Name: "Abohar H.O", District: "Fazilka", Block: "Abohar", Division: "Ferozepur", Region: "Chandigarh", State: "Punjab" },
  ]);
  it("checks city and state against the PIN", () => {
    expect(validateLocation({ pinCode: "152116", city: "Dhanbad", state: "Punjab" }, lookup).city).toMatch(/not in PIN code 152116/);
    expect(validateLocation({ pinCode: "152116", city: "Fazilka", state: "Jharkhand" }, lookup).state).toMatch(/is in Punjab/);
    expect(validateLocation({ pinCode: "152116", city: "Abohar", state: "Punjab" }, lookup)).toEqual({});
    expect(cityMatchesPin("abohar", lookup)).toBe(true);
  });
  it("refuses unknown and malformed PINs", () => {
    expect(validateLocation({ pinCode: "012345", city: "X", state: "Y" }, null).pinCode).toMatch(/6 digits/);
    expect(validateLocation({ pinCode: "999999", city: "X", state: "Y" }, pinLookupFrom("999999", [])).pinCode).toMatch(/does not exist/);
  });
  it("asks for a complete address", () => {
    expect(validateAddress("rohini")).toMatch(/complete address/);
    expect(validateAddress("Rohini Sector 7 Delhi")).toBe("");
    expect(validateAddress("Flat B, Green Park Road, Rohini")).toMatch(/house/);
  });
});
