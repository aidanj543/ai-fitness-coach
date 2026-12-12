import { expect, it } from "vitest";

import { calculateProgressStats, type SessionWithLogs } from "./progressStats";

function completedSession(id: string, endedAt = "2025-01-01T12:10:00Z") {
  return {
    id,
    user_id: "user-1",
    workout_plan_id: null,
    started_at: "2025-01-01T12:00:00Z",
    ended_at: endedAt,
    status: "completed",
  } satisfies SessionWithLogs["session"];
}

function exerciseLog(setNumber: number, reps: number, weight: string | null) {
  return {
    id: `log-${setNumber}`,
    workout_session_id: "session-1",
    exercise_name: "Squat",
    exercise_order: 1,
    set_number: setNumber,
    reps_completed: reps,
    weight_kg: weight,
  } satisfies SessionWithLogs["logs"][number];
}

it("returns zero totals for an empty workout history", () => {
  expect(calculateProgressStats([])).toEqual({
    completedWorkouts: 0,
    totalTrainingMinutes: 0,
    totalSetsLogged: 0,
    totalWeightVolumeKg: 0,
  });
});

it("counts one completed workout", () => {
  const stats = calculateProgressStats([
    { session: completedSession("session-1"), logs: [exerciseLog(1, 8, "50.00")] },
  ]);

  expect(stats.completedWorkouts).toBe(1);
});

it("counts multiple completed workouts", () => {
  const stats = calculateProgressStats([
    { session: completedSession("session-1"), logs: [] },
    { session: completedSession("session-2"), logs: [] },
    { session: completedSession("session-3"), logs: [] },
  ]);

  expect(stats.completedWorkouts).toBe(3);
});

it.each(["in_progress", "abandoned"] as const)(
  "excludes %s sessions and their logs from all totals",
  (status) => {
    const stats = calculateProgressStats([
      {
        session: {
          ...completedSession("session-1"),
          status,
          ended_at: status === "in_progress" ? null : "2025-01-01T12:10:00Z",
        },
        logs: [exerciseLog(1, 8, "50.00")],
      },
      { session: completedSession("session-2"), logs: [] },
    ]);

    expect(stats).toEqual({
      completedWorkouts: 1,
      totalTrainingMinutes: 10,
      totalSetsLogged: 0,
      totalWeightVolumeKg: 0,
    });
  },
);

it("counts the workout and duration of a completed session without logs", () => {
  expect(calculateProgressStats([{ session: completedSession("session-1"), logs: [] }]))
    .toEqual({
      completedWorkouts: 1,
      totalTrainingMinutes: 10,
      totalSetsLogged: 0,
      totalWeightVolumeKg: 0,
    });
});

it("sums reps times weight across multiple weighted sets", () => {
  const stats = calculateProgressStats([
    {
      session: completedSession("session-1"),
      logs: [exerciseLog(1, 8, "50.00"), exerciseLog(2, 5, "60.00")],
    },
  ]);

  expect(stats.totalSetsLogged).toBe(2);
  expect(stats.totalWeightVolumeKg).toBe(700);
});

it("counts bodyweight sets without adding weight volume", () => {
  const stats = calculateProgressStats([
    {
      session: completedSession("session-1"),
      logs: [exerciseLog(1, 10, null), exerciseLog(2, 12, null)],
    },
  ]);

  expect(stats.totalSetsLogged).toBe(2);
  expect(stats.totalWeightVolumeKg).toBe(0);
});

it("adds session durations before rounding down to whole minutes", () => {
  const stats = calculateProgressStats([
    { session: completedSession("session-1", "2025-01-01T12:04:35Z"), logs: [] },
    { session: completedSession("session-2", "2025-01-01T12:02:40Z"), logs: [] },
  ]);

  expect(stats.totalTrainingMinutes).toBe(7);
});

it("calculates volume exactly for decimal weights", () => {
  const stats = calculateProgressStats([
    {
      session: completedSession("session-1"),
      logs: [exerciseLog(1, 3, "0.10"), exerciseLog(2, 2, "12.37")],
    },
  ]);

  expect(stats.totalWeightVolumeKg).toBe(25.04);
});
