import { beforeEach, describe, expect, it } from "vitest";
import { dismissMessage, getMessages, showError, showPushed, showSuccess } from "./messages";

const SAVE = "UPDATE_TEACHER_PROFILE";
const shown = () => getMessages().map((m) => `${m.msgType} ${m.message}`);

describe("messages", () => {
  beforeEach(() => getMessages().forEach((m) => dismissMessage(m.id)));

  it("stacks different messages and shows the same one once", () => {
    showError("Enter a Job Title first.");
    const first = getMessages()[0].id;
    showPushed({ message: "Saved", msgType: "SUCCESS" });
    showError("Enter a Job Title first.");
    expect(shown()).toEqual(["SUCCESS Saved", "ERROR Enter a Job Title first."]);
    expect(getMessages()[1].id).not.toBe(first);
  });

  it("shows one message for a save the service confirms too, whichever comes first", () => {
    const pushed = { message: "Your teacher profile is updated successfully.", msgType: "SUCCESS", function: SAVE };
    showPushed(pushed);
    showSuccess("Profile saved successfully", { confirmedBy: SAVE });
    showPushed(pushed);
    expect(shown()).toEqual(["SUCCESS Profile saved successfully"]);
  });

  it("shows nothing for an empty text and INFO without a type", () => {
    showError(undefined);
    showPushed({ message: "Hello" });
    expect(shown()).toEqual(["INFO Hello"]);
  });
});
