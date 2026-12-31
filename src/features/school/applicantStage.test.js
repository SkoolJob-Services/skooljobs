import { describe, expect, it } from "vitest";
import { APPLICANT_STATUS_OPTIONS } from "../../lib/statusOptions";
import { APPLICANT_STAGES, applicantStage } from "./applicantStage";

describe("applicantStage", () => {
  it("gives every status a stage that has a tab", () => {
    expect(APPLICANT_STATUS_OPTIONS.map(({ value }) => applicantStage(value, false))).toEqual([
      "Applied", "Viewed", "Shortlisted", "Offered", "Rejected",
    ]);
    for (const { value } of APPLICANT_STATUS_OPTIONS) expect(APPLICANT_STAGES).toContain(applicantStage(value, true));
  });

  it("shows a shortlisted applicant with an interview under Interview, not one already decided", () => {
    expect(applicantStage("Shortlisted", true)).toBe("Interview");
    expect(applicantStage("Selected", true)).toBe("Offered");
    expect(applicantStage("Rejected", true)).toBe("Rejected");
  });
});
