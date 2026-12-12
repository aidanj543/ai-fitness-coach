import { describe, expect, it } from "vitest";

import { ApiError } from "../services/api";
import { getWorkoutGenerationError } from "./workoutGenerationError";

describe("getWorkoutGenerationError", () => {
  it("explains a validation failure", () => {
    const error = new ApiError(422, "Excessive rep progression");

    expect(getWorkoutGenerationError(error)).toContain(
      "progression and equipment requirements",
    );
  });

  it("explains an unavailable AI service", () => {
    const error = new ApiError(503, "AI generation unavailable");

    expect(getWorkoutGenerationError(error)).toContain("Ollama");
  });

  it("explains a failed backend connection", () => {
    const error = new ApiError(0, "Network error");

    expect(getWorkoutGenerationError(error)).toContain("backend server");
  });

  it("explains server errors", () => {
    const error = new ApiError(500, "Internal Server Error");

    expect(getWorkoutGenerationError(error)).toContain("server encountered a problem");
  });

  it("warns that a timed-out workout may still be saved", () => {
    const message = getWorkoutGenerationError(
      new ApiError(408, "Request timed out"),
    );

    expect(message).toContain("timed out");
    expect(message).toContain("saved workouts");
  });

  it("handles unexpected errors safely", () => {
    expect(getWorkoutGenerationError(new Error("Unexpected failure"))).toContain(
      "unexpected error",
    );
  });

  it("does not expose raw backend details", () => {
    const error = new ApiError(422, "Insufficient completed repetitions for Bird Dog");

    const message = getWorkoutGenerationError(error);

    expect(message).not.toContain("Bird Dog");
    expect(message).not.toContain("Insufficient completed repetitions");
  });
});
