import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";

import type { WorkoutSessionResponse } from "../../types/workoutSession";
import WorkoutHistoryList from "./WorkoutHistoryList";

const sessions: WorkoutSessionResponse[] = [
  {
    id: "completed-session",
    user_id: "user-1",
    workout_plan_id: "plan-1",
    started_at: "2025-01-01T12:00:00Z",
    ended_at: "2025-01-01T12:42:30Z",
    status: "completed",
  },
  {
    id: "active-session",
    user_id: "user-1",
    workout_plan_id: "plan-1",
    started_at: "2025-01-03T09:00:00Z",
    ended_at: null,
    status: "in_progress",
  },
  {
    id: "abandoned-session",
    user_id: "user-1",
    workout_plan_id: null,
    started_at: "2025-01-02T15:00:00Z",
    ended_at: "2025-01-02T15:07:00Z",
    status: "abandoned",
  },
];

function renderHistory(history = sessions) {
  render(
    <MemoryRouter>
      <WorkoutHistoryList sessions={history} />
    </MemoryRouter>,
  );
}

afterEach(cleanup);

describe("WorkoutHistoryList", () => {
  it("displays all sessions by default", () => {
    renderHistory();

    expect(screen.getByRole("combobox", { name: "Filter by status" })).toHaveValue("all");
    expect(screen.getAllByRole("listitem")).toHaveLength(sessions.length);
    expect(within(screen.getByRole("list")).getByText("Completed")).toBeInTheDocument();
    expect(within(screen.getByRole("list")).getByText("Abandoned")).toBeInTheDocument();
    expect(within(screen.getByRole("list")).getByText("In progress")).toBeInTheDocument();
  });

  it("sorts sessions from newest to oldest", () => {
    renderHistory();

    const dates = screen.getAllByRole("link").map((link) =>
      within(link).getByRole("time").getAttribute("datetime"),
    );
    expect(dates).toEqual([
      "2025-01-03T09:00:00Z",
      "2025-01-02T15:00:00Z",
      "2025-01-01T12:00:00Z",
    ]);
  });

  it.each([
    ["completed", "Completed", "completed-session"],
    ["abandoned", "Abandoned", "abandoned-session"],
    ["in_progress", "In progress", "active-session"],
  ])("filters to %s sessions", async (status, label, id) => {
    renderHistory();

    await userEvent.setup().selectOptions(
      screen.getByRole("combobox", { name: "Filter by status" }),
      status,
    );

    const item = screen.getByRole("listitem");
    expect(within(item).getByText(label)).toBeInTheDocument();
    expect(within(item).getByRole("link")).toHaveAttribute("href", `/sessions/${id}`);
  });

  it("displays the elapsed duration in whole minutes for ended sessions", () => {
    renderHistory();

    const rows = screen.getAllByRole("listitem");
    expect(within(rows[0]).queryByText(/duration/i)).not.toBeInTheDocument();
    expect(within(rows[1]).getByText("Duration 7 min")).toBeInTheDocument();
    expect(within(rows[2]).getByText("Duration 42 min")).toBeInTheDocument();
  });

  it("links each session to its detail page", () => {
    renderHistory();

    for (const session of sessions) {
      const dateLabel = new Date(session.started_at).toLocaleString();
      expect(screen.getByRole("link", { name: dateLabel })).toHaveAttribute(
        "href",
        `/sessions/${session.id}`,
      );
    }
  });

  it("explains when no sessions match the selected filter", async () => {
    renderHistory([sessions[0]]);

    await userEvent.setup().selectOptions(
      screen.getByRole("combobox", { name: "Filter by status" }),
      "abandoned",
    );

    expect(screen.getByText("No workout sessions match this status.")).toBeInTheDocument();
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
  });
});
