import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();
// Every minute, so a player's day ends on time even when nobody has the app open (D-78).
crons.interval("end finished days", { minutes: 1 }, internal.reset.endFinishedDays, {});
// Every hour, so a photo is gone within an hour of its last day (convex/photos.ts).
crons.interval("delete old photos", { hours: 1 }, internal.photos.deleteOld, {});
export default crons;
