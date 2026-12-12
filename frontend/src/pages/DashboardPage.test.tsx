import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import DashboardPage from "./DashboardPage";

vi.mock("../hooks/useAuth", () => ({
  useAuth: () => ({
    token: null,
    logout: vi.fn(),
  }),
}));

vi.mock("../services/workouts", () => ({
  generateWorkout: vi.fn(),
  getWorkoutPlans: vi.fn(),
}));

vi.mock("../services/fitnessProfiles", () => ({
  getMyFitnessProfile: vi.fn(),
}));

afterEach(cleanup);

describe("DashboardPage layout", () => {
  it("renders dashboard sections and navigation", () => {
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: "AI Fitness Coach" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Fitness Profile" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "AI Workout Generator" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Saved Workouts" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Dashboard navigation" })).toBeInTheDocument();
  });

  it("disables generation until a profile is ready", () => {
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole("button", { name: "Generate AI Workout" })).toBeDisabled();
  });
});
