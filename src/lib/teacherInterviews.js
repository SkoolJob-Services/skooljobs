// The teacher's interviews (InterviewSummary list from the application service,
// loaded by TeacherLayout as `myInterviews`) → display cards. Shared by the
// Interviews page and the Upcoming Interview card on the dashboard.

/** InterviewSummary → card fields, with the job's title and school. */
export const toInterviewCard = (summary, jobsById) => {
  const iv = summary.interview || {};
  const job = jobsById.get(String(summary.job_id)) || {};
  return {
    id: iv.interview_id || `${summary.application_id}-${iv.scheduled_date}-${iv.scheduled_time}`,
    role: job.role || "Interview",
    school: job.school || "",
    date: iv.scheduled_date || "",
    time: iv.scheduled_time || "",
    mode: iv.mode === "In-Person" ? "In-Person" : iv.mode === "Telephonic" ? "Telephonic" : "Online",
    platform: iv.online_platform || "",
    link: iv.meeting_link || "",
    location: [iv.location, iv.room].filter(Boolean).join(", "),
    round: iv.round || "",
    duration: iv.duration || "",
    interviewer: iv.interviewer || "",
    notes: iv.notes_for_candidate || "",
    status: iv.status || "Scheduled",
  };
};

/** All interview cards, soonest first. */
export const buildInterviewCards = (myInterviews = [], jobs = []) => {
  const jobsById = new Map(jobs.map((j) => [String(j.id), j]));
  return myInterviews
    .filter((summary) => summary.interview)
    .map((summary) => toInterviewCard(summary, jobsById))
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
};

export const isUpcomingInterview = (iv) => iv.status !== "Completed" && iv.status !== "Cancelled";
