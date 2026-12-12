import { describe, expect, it, vi } from "vitest";

import { apiRequest } from "./api";
import { generateWorkout } from "./workouts";

vi.mock("./api", () => ({
  apiRequest: vi.fn(),
}));

describe("generateWorkout", () => {
  it("configures the longer AI timeout", async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({});

    await generateWorkout("test-token");

    expect(apiRequest).toHaveBeenCalledWith(
      "/ai-workouts/generate",
      {
        method: "POST",
        token: "test-token",
        timeoutMs: 180_000,
      },
    );
  });
});
