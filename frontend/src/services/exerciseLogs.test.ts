import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiRequest } from "./api";
import { createExerciseLog, getExerciseLogs } from "./exerciseLogs";

vi.mock("./api", () => ({
  apiRequest: vi.fn(),
}));

const mockApiRequest = vi.mocked(apiRequest);
const weightedSet = {
  exercise_name: "Squat",
  exercise_order: 1,
  set_number: 1,
  reps_completed: 8,
  weight_kg: "75.25",
};

beforeEach(() => {
  mockApiRequest.mockReset();
});

describe("Exercise Log API", () => {
  it("posts completed reps and decimal weight for a weighted set", async () => {
    const saved = { id: "log-1", workout_session_id: "session-123", ...weightedSet };
    mockApiRequest.mockResolvedValueOnce(saved);

    await expect(createExerciseLog("test-token", "session-123", weightedSet))
      .resolves.toEqual(saved);

    expect(mockApiRequest).toHaveBeenCalledExactlyOnceWith(
      "/workout-sessions/session-123/exercise-logs",
      {
        method: "POST",
        token: "test-token",
        body: { ...weightedSet, reps_completed: 8, weight_kg: "75.25" },
      },
    );
  });

  it("posts null weight for a bodyweight set", async () => {
    const bodyweightSet = { ...weightedSet, exercise_name: "Push-up", weight_kg: null };
    mockApiRequest.mockResolvedValueOnce({
      id: "log-2",
      workout_session_id: "session-123",
      ...bodyweightSet,
    });

    await createExerciseLog("test-token", "session-123", bodyweightSet);

    expect(mockApiRequest).toHaveBeenCalledExactlyOnceWith(
      "/workout-sessions/session-123/exercise-logs",
      {
        method: "POST",
        token: "test-token",
        body: { ...bodyweightSet, weight_kg: null },
      },
    );
  });

  it("retrieves the recorded sets for the requested session", async () => {
    const logs = [{ id: "log-1", workout_session_id: "session-123", ...weightedSet }];
    mockApiRequest.mockResolvedValueOnce(logs);

    await expect(getExerciseLogs("test-token", "session-123")).resolves.toEqual(logs);

    expect(mockApiRequest).toHaveBeenCalledExactlyOnceWith(
      "/workout-sessions/session-123/exercise-logs",
      { token: "test-token" },
    );
  });

  it("encodes special characters in session IDs for both requests", async () => {
    const sessionId = "session/123 ?#";
    const url = "/workout-sessions/session%2F123%20%3F%23/exercise-logs";
    mockApiRequest
      .mockResolvedValueOnce({ id: "log-1", workout_session_id: sessionId, ...weightedSet })
      .mockResolvedValueOnce([]);

    await createExerciseLog("test-token", sessionId, weightedSet);
    await getExerciseLogs("test-token", sessionId);

    expect(mockApiRequest).toHaveBeenCalledTimes(2);
    expect(mockApiRequest).toHaveBeenNthCalledWith(1, url, {
      method: "POST",
      token: "test-token",
      body: weightedSet,
    });
    expect(mockApiRequest).toHaveBeenNthCalledWith(2, url, { token: "test-token" });
  });
});
