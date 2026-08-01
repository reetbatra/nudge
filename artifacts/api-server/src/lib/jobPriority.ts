import type { jobsTable } from "@workspace/db/schema";

type JobRow = typeof jobsTable.$inferSelect;

// Finishing a job already in progress beats starting a new one — reduces WIP
// and gives ADHD-driven scatter somewhere to land. Friend-sent jobs break
// ties next, then oldest first.
export function prioritizeJobs(jobs: JobRow[]): JobRow[] {
  return [...jobs].sort((a, b) => {
    const aProgress = a.referralDone || a.resumeDone ? 1 : 0;
    const bProgress = b.referralDone || b.resumeDone ? 1 : 0;
    if (aProgress !== bProgress) return bProgress - aProgress;
    const aFriend = a.sentBy ? 1 : 0;
    const bFriend = b.sentBy ? 1 : 0;
    if (aFriend !== bFriend) return bFriend - aFriend;
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });
}
