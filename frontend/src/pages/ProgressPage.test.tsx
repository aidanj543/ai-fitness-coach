import {
  cleanup,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { useAuth } from "../hooks/useAuth";
import { getWorkoutSessions } from "../services/workoutSessions";
import { getMyFitnessProfile } from "../services/fitnessProfiles";
import ProgressPage from "./ProgressPage";

vi.mock("../hooks/useAuth", () => ({
  useAuth: vi.fn(() => ({
    token: null as string | null,
    logout: vi.fn(),
  })),
}));

vi.mock("../services/workoutSessions", () => ({
  getWorkoutSessions: vi.fn(),
}));

vi.mock("../services/exerciseLogs", () => ({
  getExerciseLogs: vi.fn(),
}));

vi.mock("../services/fitnessProfiles", () => ({
  getMyFitnessProfile: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(useAuth).mockReset();

  vi.mocked(useAuth).mockReturnValue({
    token: null,
    isAuthenticated: false,
    setToken: vi.fn(),
    logout: vi.fn(),
  });
});

afterEach(() => {
  cleanup();
});

describe("ProgressPage layout", () => {
  it("renders the progress dashboard heading", () => {
    render(
      <MemoryRouter>
        <ProgressPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", {
        name: "Fitness Progress",
      }),
    ).toBeInTheDocument();
  });

  it("provides a link back to the dashboard", () => {
    render(
      <MemoryRouter>
        <ProgressPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("link", {
        name: "Back to Dashboard",
      }),
    ).toHaveAttribute("href", "/dashboard");
  });

  it("shows loading feedback initially", () => {
    render(
      <MemoryRouter>
        <ProgressPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("status"),
    ).toHaveTextContent("Loading your progress");
  });
  it("renders all progress navigation links after loading", async () => {
    vi.mocked(getWorkoutSessions).mockResolvedValueOnce([]);

    vi.mocked(getMyFitnessProfile).mockResolvedValueOnce({
      id: "profile-1",
      user_id: "user-1",
      fitness_goal: "general_fitness",
      experience_level: "beginner",
      days_per_week: 3,
      session_minutes: 30,
      equipment_available: [],
      updated_at: "2026-12-01T00:00:00Z",
    });

    vi.mocked(useAuth).mockReturnValue({
      token: "test-token",
      isAuthenticated: true,
      setToken: vi.fn(),
      logout: vi.fn(),
    });

    render(
      <MemoryRouter>
        <ProgressPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("navigation", {
          name: "Progress sections",
        }),
      ).toBeInTheDocument();
    });

    expect(
      screen.getByRole("link", { name: "Overview" }),
    ).toHaveAttribute("href", "#progress-overview");

    expect(
      screen.getByRole("link", { name: "Activity" }),
    ).toHaveAttribute("href", "#progress-activity");

    expect(
      screen.getByRole("link", { name: "Coaching Insights" }),
    ).toHaveAttribute("href", "#progress-insights");

    expect(
      screen.getByRole("link", { name: "Weekly Goals" }),
    ).toHaveAttribute("href", "#progress-consistency");

    expect(
      screen.getByRole("link", { name: "Exercise Records" }),
    ).toHaveAttribute("href", "#progress-exercises");
  });
});
