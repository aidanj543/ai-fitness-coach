import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import type { WorkoutPlanResponse } from "../../types/workout";
import WorkoutList from "./WorkoutList";

const workouts: WorkoutPlanResponse[] = [
  {
    id: "plan-strength",
    user_id: "test-user",
    workout_title: "Strength Circuit",
    is_ai_generated: true,
    coaching_explanation: null,
    created_at: "2026-01-02T09:00:00Z",
    planned_exercises: [],
  },
  {
    id: "plan-endurance",
    user_id: "test-user",
    workout_title: "Endurance Session",
    is_ai_generated: false,
    coaching_explanation: null,
    created_at: "2026-01-01T09:00:00Z",
    planned_exercises: [],
  },
  {
    id: "plan-balance",
    user_id: "test-user",
    workout_title: "Balance Routine",
    is_ai_generated: true,
    coaching_explanation: null,
    created_at: "2026-01-03T09:00:00Z",
    planned_exercises: [],
  },
];

function renderWorkoutList() {
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <WorkoutList workouts={workouts} />
    </MemoryRouter>,
  );
  return user;
}

function displayedTitles() {
  return screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
}

afterEach(cleanup);

describe("WorkoutList", () => {
  it("displays all workouts by default", () => {
    renderWorkoutList();

    expect(displayedTitles()).toEqual([
      "Balance Routine",
      "Strength Circuit",
      "Endurance Session",
    ]);
  });

  it.each([
    { sort: "newest", titles: ["Balance Routine", "Strength Circuit", "Endurance Session"] },
    { sort: "oldest", titles: ["Endurance Session", "Strength Circuit", "Balance Routine"] },
    { sort: "title", titles: ["Balance Routine", "Endurance Session", "Strength Circuit"] },
  ])("sorts displayed workouts by $sort", async ({ sort, titles }) => {
    const user = renderWorkoutList();
    const sortControl = screen.getByRole("combobox", { name: "Sort by" });
    if (sort === "newest") await user.selectOptions(sortControl, "oldest");

    await user.selectOptions(sortControl, sort);

    expect(displayedTitles()).toEqual(titles);
  });

  it("filters to AI-generated workouts", async () => {
    const user = renderWorkoutList();

    await user.selectOptions(screen.getByRole("combobox", { name: "Filter by" }), "ai");

    expect(displayedTitles()).toEqual(["Balance Routine", "Strength Circuit"]);
  });

  it("filters to manual workouts", async () => {
    const user = renderWorkoutList();

    await user.selectOptions(screen.getByRole("combobox", { name: "Filter by" }), "manual");

    expect(displayedTitles()).toEqual(["Endurance Session"]);
  });

  it("uses the correct plan IDs in the workout detail links", () => {
    renderWorkoutList();

    const links = screen.getAllByRole("link", { name: "View Workout Details" });
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/workouts/plan-balance",
      "/workouts/plan-strength",
      "/workouts/plan-endurance",
    ]);
  });
});
