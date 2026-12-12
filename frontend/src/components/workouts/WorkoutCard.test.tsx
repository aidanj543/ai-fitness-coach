import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type {
  WorkoutCoachingExplanation,
  WorkoutPlanResponse,
} from "../../types/workout";
import WorkoutCard from "./WorkoutCard";

const workout: WorkoutPlanResponse = {
  id: "plan-1",
  user_id: "user-1",
  workout_title: "Full Body Strength",
  is_ai_generated: true,
  coaching_explanation: null,
  created_at: "2026-12-12T18:30:00Z",
  planned_exercises: [
    {
      id: "exercise-1",
      workout_plan_id: "plan-1",
      exercise_name: "Bodyweight Squat",
      number_of_sets: 3,
      number_of_reps: 12,
      exercise_order: 1,
    },
    {
      id: "exercise-2",
      workout_plan_id: "plan-1",
      exercise_name: "Push-Up",
      number_of_sets: 3,
      number_of_reps: 10,
      exercise_order: 2,
    },
  ],
};

const coaching: WorkoutCoachingExplanation = {
  summary: "Based on your recent workout history.",
  exercises: [
    {
      exercise_name: "Bodyweight Squat",
      exercise_order: 1,
      explanation: "This recommendation maintains your recorded performance.",
    },
    {
      exercise_name: "Push-Up",
      exercise_order: 2,
      explanation: "This exercise supports your fitness goal.",
    },
  ],
};

afterEach(cleanup);

describe("WorkoutCard coaching", () => {
  it("displays the coaching summary", () => {
    render(<WorkoutCard workout={workout} coaching={coaching} />);

    const summary = within(screen.getByRole("region", { name: "AI coaching summary" }));
    expect(summary.getByRole("heading", { name: "Your AI Coach" })).toBeInTheDocument();
    expect(summary.getByText("Based on your recent workout history.")).toBeInTheDocument();
  });

  it("displays explanations for each exercise", () => {
    render(<WorkoutCard workout={workout} coaching={coaching} />);

    expect(screen.getByText("This recommendation maintains your recorded performance."))
      .toBeInTheDocument();
    expect(screen.getByText("This exercise supports your fitness goal."))
      .toBeInTheDocument();
    expect(screen.getAllByRole("heading", { name: "Why this exercise?" })).toHaveLength(2);
  });

  it("supports workouts without coaching", () => {
    render(<WorkoutCard workout={workout} />);

    expect(screen.getByRole("heading", { name: "Full Body Strength" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Your AI Coach" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Why this exercise?" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Bodyweight Squat" })).toBeInTheDocument();
  });

  it("displays coaching saved with a workout", () => {
    const savedWorkout: WorkoutPlanResponse = {
      ...workout,
      coaching_explanation: coaching,
    };

    render(<WorkoutCard workout={savedWorkout} />);

    expect(screen.getByText("Based on your recent workout history.")).toBeInTheDocument();
    expect(screen.getByText("This recommendation maintains your recorded performance."))
      .toBeInTheDocument();
  });

  it("does not display coaching when none was saved", () => {
    const manualWorkout: WorkoutPlanResponse = {
      ...workout,
      is_ai_generated: false,
      coaching_explanation: null,
    };

    render(<WorkoutCard workout={manualWorkout} />);

    expect(screen.queryByRole("heading", { name: "Your AI Coach" })).not.toBeInTheDocument();
  });

  it("uses saved coaching unless an explicit coaching prop is provided", () => {
    const savedWorkout = { ...workout, coaching_explanation: coaching };
    const { rerender } = render(<WorkoutCard workout={savedWorkout} />);

    expect(screen.getByText(coaching.summary)).toBeInTheDocument();
    expect(screen.getByText(coaching.exercises[0].explanation)).toBeInTheDocument();

    const explicit = { summary: "Fresh coaching summary.", exercises: [] };
    rerender(<WorkoutCard workout={savedWorkout} coaching={explicit} />);

    expect(screen.getByText(explicit.summary)).toBeInTheDocument();
    expect(screen.queryByText(coaching.summary)).not.toBeInTheDocument();
    expect(screen.queryByText(coaching.exercises[0].explanation)).not.toBeInTheDocument();
  });

  it("renders exercise explanations independently of order", () => {
    const reversed = { ...coaching, exercises: [...coaching.exercises].reverse() };
    render(<WorkoutCard workout={workout} coaching={reversed} />);

    const [squat, pushUp] = screen.getAllByRole("listitem").map((item) => within(item));
    expect(squat.getByRole("heading", { name: "Bodyweight Squat" })).toBeInTheDocument();
    expect(squat.getByText("This recommendation maintains your recorded performance."))
      .toBeInTheDocument();
    expect(pushUp.getByRole("heading", { name: "Push-Up" })).toBeInTheDocument();
    expect(pushUp.getByText("This exercise supports your fitness goal."))
      .toBeInTheDocument();
  });
});
