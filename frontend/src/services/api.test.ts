import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiRequest } from "./api";

describe("ApiError", () => {
  it("stores the HTTP status and error message", () => {
    const error = new ApiError(
      401,
      "Invalid credentials",
    );

    expect(error.status).toBe(401);
    expect(error.message).toBe("Invalid credentials");
    expect(error.name).toBe("ApiError");
  });
});

describe("apiRequest", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns parsed JSON from a successful GET", async () => {
    const health = { status: "ok", service: "fitness-coach" };
    fetchMock.mockResolvedValueOnce(Response.json(health));

    await expect(apiRequest("/health")).resolves.toEqual(health);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/health$/),
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("serializes a POST body as JSON", async () => {
    const body = { workout_title: "Strength Training" };
    fetchMock.mockResolvedValueOnce(Response.json(body, { status: 201 }));

    await apiRequest("/workout-plans", { method: "POST", body });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/workout-plans$/),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(body),
        headers: expect.objectContaining({ "Content-Type": "application/json" }),
      }),
    );
  });

  it("includes the bearer token on authenticated requests", async () => {
    fetchMock.mockResolvedValueOnce(Response.json([]));

    await apiRequest("/workout-plans", { token: "test-token" });

    const headers = new Headers(fetchMock.mock.calls[0]?.[1]?.headers);
    expect(headers.get("Authorization")).toBe("Bearer test-token");
  });

  it("omits the authorization header when no token is supplied", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ status: "ok" }));

    await apiRequest("/health");

    const headers = new Headers(fetchMock.mock.calls[0]?.[1]?.headers);
    expect(headers.has("Authorization")).toBe(false);
  });

  it.each([401, 503])("throws an ApiError with status %i", async (status) => {
    fetchMock.mockResolvedValueOnce(Response.json({}, { status }));

    const request = apiRequest("/workout-plans");
    await expect(request).rejects.toBeInstanceOf(ApiError);
    await expect(request).rejects.toMatchObject({ status });
  });

  it("combines Pydantic validation messages for HTTP 422", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({
        detail: [
          { loc: ["body", "workout_title"], msg: "Field required", type: "missing" },
          { loc: ["body", "planned_exercises"], msg: "Input should be a valid list", type: "list_type" },
        ],
      }, { status: 422 }),
    );

    const request = apiRequest("/workout-plans");
    await expect(request).rejects.toBeInstanceOf(ApiError);
    await expect(request).rejects.toMatchObject({
      status: 422,
      message: "Field required; Input should be a valid list",
    });
  });

  it("throws an ApiError with status 0 when fetch rejects", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    const request = apiRequest("/health");
    await expect(request).rejects.toBeInstanceOf(ApiError);
    await expect(request).rejects.toMatchObject({ status: 0 });
  });

  it("sends an AbortSignal with requests", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ status: "ok" }),
    );

    await apiRequest("/health");

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/health$/),
      expect.objectContaining({
        signal: expect.any(AbortSignal),
      }),
    );
  });

  it("rejects invalid timeout settings", async () => {
    await expect(
      apiRequest("/health", { timeoutMs: 0 }),
    ).rejects.toThrow(
      "timeoutMs must be a positive number",
    );

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports a timed-out request", async () => {
    vi.useFakeTimers();

    try {
      fetchMock.mockImplementationOnce(
        (_input, init) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener(
              "abort",
              () => {
                reject(
                  new DOMException(
                    "Aborted",
                    "AbortError",
                  ),
                );
              },
              { once: true },
            );
          }),
      );

      const request = apiRequest("/health", {
        timeoutMs: 100,
      });

      const assertion = expect(request).rejects.toMatchObject({
        status: 408,
      });

      await vi.advanceTimersByTimeAsync(100);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });

  it("cleans up timers after success", async () => {
    vi.useFakeTimers();

    try {
      fetchMock.mockResolvedValueOnce(
        Response.json({ status: "ok" }),
      );

      await apiRequest("/health", {
        timeoutMs: 100,
      });

      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("returns undefined for an HTTP 204 response", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

    await expect(
      apiRequest("/workout-plans/test-plan", { method: "DELETE" }),
    ).resolves.toBeUndefined();
  });
});
