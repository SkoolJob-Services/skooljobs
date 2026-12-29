// Publish choice of Post a New Job. Stays in code: each choice has its own behaviour (Publish Later
// asks for a date and time) and icon. The lists people pick from come from system-configuration
// (src/features/lists).
import { Zap, CalendarClock } from "lucide-react";

export const PUBLISH_OPTIONS = [
  { val: "Publish Immediately", icon: Zap, sub: "Job goes live right away" },
  {
    val: "Publish Later",
    icon: CalendarClock,
    sub: "Schedule for a future date & time",
  },
];
