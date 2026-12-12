
import {
  calculateProgressStats,
  type SessionWithLogs,
} from "./progressStats";

export interface DailyProgress {
  date: string;
  completedWorkouts: number;
  totalSets: number;
  weightVolumeKg: number;
}

export function getUtcWeekStart(timestamp: string): string {
  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid workout timestamp");
  }

  const daysSinceMonday = (date.getUTCDay() + 6) % 7;

  date.setUTCDate(date.getUTCDate() - daysSinceMonday);
  date.setUTCHours(0, 0, 0, 0);

  return date.toISOString().slice(0, 10);
}

export function calculateDailyProgress(
  sessions: SessionWithLogs[],
): DailyProgress[] {
  const sessionsByDay = new Map<string, SessionWithLogs[]>();

  for (const entry of sessions) {
    const { status, ended_at } = entry.session;
    if (status !== "completed" || !ended_at) continue;

    const completed = new Date(ended_at);
    if (!Number.isFinite(completed.getTime())) continue;

    // Use the viewer's calendar day, including across local midnight.
    const year = completed.getFullYear();
    const month = String(completed.getMonth() + 1).padStart(2, "0");
    const day = String(completed.getDate()).padStart(2, "0");
    const date = `${year}-${month}-${day}`;

    const group = sessionsByDay.get(date);
    if (group) group.push(entry);
    else sessionsByDay.set(date, [entry]);
  }

  return [...sessionsByDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, entries]) => {
      const stats = calculateProgressStats(entries);
      return {
        date,
        completedWorkouts: stats.completedWorkouts,
        totalSets: stats.totalSetsLogged,
        weightVolumeKg: stats.totalWeightVolumeKg,
      };
    });
}
