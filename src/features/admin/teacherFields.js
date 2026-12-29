/** Teacher JSON keys are mixed (snake_case with @JsonProperty, camelCase without): read both. */
export const pick = (obj, ...keys) => {
  for (const key of keys) {
    const value = obj?.[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return undefined;
};
export const idOf = (t) => pick(t, "teacherId", "teacher_id");
export const fullName = (t) =>
  [t.title, t.first_name, t.middle_name, t.last_name].filter(Boolean).join(" ") || "—";
export const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";

/** The teacher's login id: applications carry it as teacher_user_id. */
export const userIdOf = (t) => pick(t, "teacher_user_id", "teacherUserId") || idOf(t);
