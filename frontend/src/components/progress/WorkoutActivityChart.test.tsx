import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { WeeklyProgress } from "../../utils/progressTrends";
import WorkoutActivityChart from "./WorkoutActivityChart";

const weeklyData: WeeklyProgress[] = [
  { weekStart: "2026-11-30", completedAt: ["2026-12-02T12:00:00Z"], completedWorkouts: 2, totalSets: 12, weightVolumeKg: 600 },
  { weekStart: "2026-12-07", completedAt: ["2026-12-12T12:00:00Z"], completedWorkouts: 4, totalSets: 24, weightVolumeKg: 1200 },
];

const weekLabel = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

afterEach(cleanup);

describe("WorkoutActivityChart", () => {
  it("shows each local completion day once within a weekly total", () => {
    const first = new Date(2026, 11, 10, 23, 30).toISOString();
    const last = new Date(2026, 11, 12, 8).toISOString();
    render(<WorkoutActivityChart data={[{
      ...weeklyData[1],
      completedAt: [first, last, new Date(2026, 11, 12, 15).toISOString()],
      completedWorkouts: 3,
    }]} />);

    expect(screen.getAllByRole("time").map((time) => time.textContent)).toEqual([
      weekLabel.format(new Date(first)),
      weekLabel.format(new Date(last)),
    ]);
  });

  it("shows each week alongside its completed workout count", () => {
    render(<WorkoutActivityChart data={weeklyData} />);

    const weeks = screen.getAllByRole("listitem");
    expect(weeks).toHaveLength(2);
    for (const [index, week] of weeklyData.entries()) {
      const item = within(weeks[index]);
      expect(item.getByRole("time")).toHaveAttribute("datetime", week.completedAt[0]);
      expect(item.getByRole("time")).toHaveTextContent(weekLabel.format(new Date(week.completedAt[0])));
      expect(item.getByText(String(week.completedWorkouts))).toBeVisible();
    }
  });

  it("shows a helpful message when there are no weeks", () => {
    render(<WorkoutActivityChart data={[]} />);

    expect(screen.getByText("Complete a workout to see your weekly activity here.")).toBeVisible();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
