import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

/** Hourly Ozon Express status follow-up (same idea as LART SYSTEM cron). */
crons.interval(
  "ozon status poll",
  { hours: 1 },
  internal.ozon.pollActiveStatuses,
  {},
);

export default crons;
