import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { calculateDailyProgress, type DailyProgress } from "../../utils/progressTrends";
import TrainingVolumeChart from "./TrainingVolumeChart";
import WorkoutActivityChart from "./WorkoutActivityChart";

const dailyData: DailyProgress[] = [
  { date: "2026-12-11", completedWorkouts: 2, totalSets: 12, weightVolumeKg: 600 },
  { date: "2026-12-12", completedWorkouts: 4, totalSets: 24, weightVolumeKg: 1200 },
];

const dayLabel = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

afterEach(cleanup);

describe("WorkoutActivityChart", () => {
  it("shows each day alongside its completed workout count", () => {
    render(<WorkoutActivityChart data={dailyData} />);

    const days = screen.getAllByRole("listitem");
    expect(days).toHaveLength(2);
    for (const [index, day] of dailyData.entries()) {
      const item = within(days[index]);
      expect(item.getByRole("time")).toHaveAttribute("datetime", day.date);
      expect(item.getByRole("time")).toHaveTextContent(dayLabel.format(new Date(day.date)));
      expect(item.getByText(String(day.completedWorkouts))).toBeVisible();
    }
  });

  it("shows a helpful message when there are no days", () => {
    render(<WorkoutActivityChart data={[]} />);

    expect(screen.getByText("Complete a workout to see your daily activity here.")).toBeVisible();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});

describe("Daily workout bars", () => {
  function workout(day: number, hour: number) {
    const id = String(hour);
    return {
      session: {
        id, user_id: "user", workout_plan_id: null, status: "completed" as const,
        started_at: new Date(2026, 11, day, hour, 0).toISOString(),
        ended_at: new Date(2026, 11, day, hour, 30).toISOString(),
      },
      logs: [{
        id, workout_session_id: id, exercise_name: "Squat", exercise_order: 1,
        set_number: 1, reps_completed: 5, weight_kg: "10.00",
      }],
    };
  }

  it.each([
    { Chart: WorkoutActivityChart, first: "1", second: "2" },
    { Chart: TrainingVolumeChart, first: "50 kg", second: "100 kg" },
  ])("adds the second workout to the same bar for $second", ({ Chart, first, second }) => {
    const sessions = [workout(11, 8), workout(12, 9)];
    const { rerender } = render(<Chart data={calculateDailyProgress(sessions)} />);
    expect(screen.getAllByText(first)).toHaveLength(2);

    rerender(<Chart data={calculateDailyProgress([...sessions, workout(12, 18)])} />);
    const bars = screen.getAllByRole("listitem");
    expect(bars).toHaveLength(2);
    expect(within(bars[0]).getByText(first)).toBeVisible();
    expect(within(bars[1]).getByText(second)).toBeVisible();
    expect(bars[0].querySelector(".workout-activity-bar")).toHaveStyle({ height: "50%" });
    expect(bars[1].querySelector(".workout-activity-bar")).toHaveStyle({ height: "100%" });
  });
});
