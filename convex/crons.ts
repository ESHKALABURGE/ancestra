import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();
// Every minute, so a player's day ends on time even when nobody has the app open (D-78).
crons.interval("end finished days", { minutes: 1 }, internal.reset.endFinishedDays, {});
export default crons;
