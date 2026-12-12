
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { apiRequest } from "./api";
import {
  startWorkoutSession,
  getWorkoutSession,
  getWorkoutSessions,
  finishWorkoutSession,
} from "./workoutSessions";

vi.mock("./api", () => ({
  apiRequest: vi.fn(),
}));

const mockApiRequest = vi.mocked(apiRequest);

beforeEach(() => {
  mockApiRequest.mockReset();
});

describe("Workout Session API", () => {
  it("starts a session using a workout plan", async () => {
    mockApiRequest.mockResolvedValueOnce({
      id: "session-123",
      status: "in_progress",
    });

    await startWorkoutSession("test-token", {
      workout_plan_id: "plan-123",
    });

    expect(mockApiRequest).toHaveBeenCalledWith(
      "/workout-sessions",
      {
        method: "POST",
        token: "test-token",
        body: {
          workout_plan_id: "plan-123",
        },
      },
    );
  });

  it("retrieves a session by ID", async () => {
    mockApiRequest.mockResolvedValueOnce({
      id: "session-123",
    });

    await getWorkoutSession(
      "test-token",
      "session-123",
    );

    expect(mockApiRequest).toHaveBeenCalledWith(
      "/workout-sessions/session-123",
      { token: "test-token" },
    );
  });

  it("finishes a session with PATCH", async () => {
    mockApiRequest.mockResolvedValueOnce({
      id: "session-123",
      status: "completed",
    });

    await finishWorkoutSession(
      "test-token",
      "session-123",
      { status: "completed" },
    );

    expect(mockApiRequest).toHaveBeenCalledWith(
      "/workout-sessions/session-123/finish",
      {
        method: "PATCH",
        token: "test-token",
        body: { status: "completed" },
      },
    );
  });

  it("retrieves the current user's sessions", async () => {
    mockApiRequest.mockResolvedValueOnce([]);

    await getWorkoutSessions("test-token");

    expect(mockApiRequest).toHaveBeenCalledWith(
      "/workout-sessions",
      { token: "test-token" },
    );
  });
});
