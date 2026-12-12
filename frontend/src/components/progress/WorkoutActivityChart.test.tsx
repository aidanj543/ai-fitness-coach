import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { WeeklyProgress } from "../../utils/progressTrends";
import WorkoutActivityChart from "./WorkoutActivityChart";

const weeklyData: WeeklyProgress[] = [
  { weekStart: "2026-11-30", completedWorkouts: 2, totalSets: 12, weightVolumeKg: 600 },
  { weekStart: "2026-12-07", completedWorkouts: 4, totalSets: 24, weightVolumeKg: 1200 },
];

const weekLabel = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

afterEach(cleanup);

describe("WorkoutActivityChart", () => {
  it("shows each week alongside its completed workout count", () => {
    render(<WorkoutActivityChart data={weeklyData} />);

    const weeks = screen.getAllByRole("listitem");
    expect(weeks).toHaveLength(2);
    for (const [index, week] of weeklyData.entries()) {
      const item = within(weeks[index]);
      expect(item.getByRole("time")).toHaveAttribute("datetime", week.weekStart);
      expect(item.getByRole("time")).toHaveTextContent(weekLabel.format(new Date(week.weekStart)));
      expect(item.getByText(String(week.completedWorkouts))).toBeVisible();
    }
  });

  it("shows a helpful message when there are no weeks", () => {
    render(<WorkoutActivityChart data={[]} />);

    expect(screen.getByText("Complete a workout to see your weekly activity here.")).toBeVisible();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
