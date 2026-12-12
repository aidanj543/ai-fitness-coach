import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { WeeklyProgress } from "../../utils/progressTrends";
import TrainingVolumeChart from "./TrainingVolumeChart";

const weeklyData: WeeklyProgress[] = [
  { weekStart: "2026-11-30", completedWorkouts: 2, totalSets: 12, weightVolumeKg: 600 },
  { weekStart: "2026-12-07", completedWorkouts: 4, totalSets: 24, weightVolumeKg: 1200 },
];

afterEach(cleanup);

describe("TrainingVolumeChart", () => {
  it("shows formatted weight volume for each week", () => {
    render(<TrainingVolumeChart data={weeklyData} />);

    const weeks = screen.getAllByRole("listitem");
    expect(weeks).toHaveLength(2);
    expect(within(weeks[0]).getByRole("time")).toHaveAttribute("datetime", "2026-11-30");
    expect(within(weeks[0]).getByText("600 kg")).toBeVisible();
    expect(within(weeks[1]).getByRole("time")).toHaveAttribute("datetime", "2026-12-07");
    expect(within(weeks[1]).getByText(`${(1200).toLocaleString()} kg`)).toBeVisible();
  });

  it("shows a helpful message when there are no weeks", () => {
    render(<TrainingVolumeChart data={[]} />);

    expect(screen.getByText("Complete a workout to see your weekly training volume here.")).toBeVisible();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
