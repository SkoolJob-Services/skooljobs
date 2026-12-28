// School profile completion 0–100, from the SAVED school profile (school-profile
// service shape, as SchoolLayout and the School Profile page load it). One shared
// calculation, so every screen shows the same score.

const has = (v) => v !== undefined && v !== null && String(v).trim() !== "";

const CHECKS = [
  (p) => p.schoolName,
  (p) => p.contact?.email,
  (p) => p.contact?.phone,
  (p) => p.contact?.website,
  (p) => p.description,
  (p) => p.level,
  (p) => p.board,
  (p) => p.medium,
  (p) => p.establishedYear,
  (p) => p.address?.city,
  (p) => p.address?.pinCode,
  (p) => p.totalStudents,
  (p) => p.schoolTimings,
];

export function schoolProfileCompletion(profile) {
  if (!profile) return 0;
  const score = Number(profile.profileScore);
  if (Number.isFinite(score) && score > 0) return Math.min(100, Math.round(score));
  const done = CHECKS.filter((check) => has(check(profile))).length;
  return Math.round((done / CHECKS.length) * 100);
}
