
import {
  calculateProgressStats,
  type SessionWithLogs,
} from "./progressStats";

export interface WeeklyProgress {
  weekStart: string;
  completedAt: string[];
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

export function calculateWeeklyProgress(
  sessions: SessionWithLogs[],
): WeeklyProgress[] {
  const sessionsByWeek = new Map<string, SessionWithLogs[]>();

  for (const entry of sessions) {
    // Only completed workouts belong in progress trends.
    if (
      entry.session.status !== "completed" ||
      entry.session.ended_at === null
    ) {
      continue;
    }

    // Group by completion date, not start date.
    const weekStart = getUtcWeekStart(
      entry.session.ended_at,
    );

    const week = sessionsByWeek.get(weekStart);

    if (week) {
      week.push(entry);
    } else {
      sessionsByWeek.set(weekStart, [entry]);
    }
  }

  return [...sessionsByWeek.entries()]
    .sort(([firstWeek], [secondWeek]) =>
      firstWeek.localeCompare(secondWeek),
    )
    .map(([weekStart, week]) => {
      const stats = calculateProgressStats(week);

      return {
        weekStart,
        completedAt: week
          .map(({ session }) => session.ended_at)
          .filter((timestamp): timestamp is string => timestamp !== null)
          .sort((a, b) => Date.parse(a) - Date.parse(b)),
        completedWorkouts: stats.completedWorkouts,
        totalSets: stats.totalSetsLogged,
        weightVolumeKg: stats.totalWeightVolumeKg,
      };
    });
}
