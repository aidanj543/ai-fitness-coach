import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { DailyProgress } from "../../utils/progressTrends";
import TrainingVolumeChart from "./TrainingVolumeChart";

const dailyData: DailyProgress[] = [
  { date: "2026-12-11", completedWorkouts: 2, totalSets: 12, weightVolumeKg: 600 },
  { date: "2026-12-12", completedWorkouts: 4, totalSets: 24, weightVolumeKg: 1200 },
];

afterEach(cleanup);

describe("TrainingVolumeChart", () => {
  it("shows formatted weight volume for each day", () => {
    render(<TrainingVolumeChart data={dailyData} />);

    const days = screen.getAllByRole("listitem");
    expect(days).toHaveLength(2);
    expect(within(days[0]).getByRole("time")).toHaveAttribute("datetime", "2026-12-11");
    expect(within(days[0]).getByText("600 kg")).toBeVisible();
    expect(within(days[1]).getByRole("time")).toHaveAttribute("datetime", "2026-12-12");
    expect(within(days[1]).getByText(`${(1200).toLocaleString()} kg`)).toBeVisible();
  });

  it("shows a helpful message when there are no days", () => {
    render(<TrainingVolumeChart data={[]} />);

    expect(screen.getByText("Complete a workout to see your daily training volume here.")).toBeVisible();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
