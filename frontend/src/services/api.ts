export interface HealthResponse {
  status: string;
  service: string;
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  token?: string;
  timeoutMs?: number;
}

export class ApiError extends Error {
  public status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ??
  "http://127.0.0.1:8000";

export const DEFAULT_API_TIMEOUT_MS = 30_000;

function getErrorMessage(
  data: unknown,
  fallback: string,
): string {
  if (
    typeof data !== "object" ||
    data === null ||
    !("detail" in data)
  ) {
    return fallback;
  }

  const { detail } = data;

  if (typeof detail === "string") {
    return detail;
  }

  if (Array.isArray(detail)) {
    return detail
      .map((item: unknown) => {
        if (
          typeof item === "object" &&
          item !== null &&
          "msg" in item &&
          typeof item.msg === "string"
        ) {
          return item.msg;
        }

        return "Invalid input";
      })
      .join("; ");
  }

  return fallback;
}

export async function apiRequest<T>(
  endpoint: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const {
    method = "GET",
    body,
    token,
    timeoutMs = DEFAULT_API_TIMEOUT_MS,
  } = options;

  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new Error("timeoutMs must be a positive number");
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const controller = new AbortController();
  let timedOut = false;

  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch(
      `${API_BASE_URL}${endpoint}`,
      {
        method,
        headers,
        signal: controller.signal,
        body:
          body !== undefined
            ? JSON.stringify(body)
            : undefined,
      },
    );

    if (response.status === 204 && response.ok) {
      return undefined as T;
    }

    if (!response.ok) {
      let message = `Request failed (${response.status})`;

      try {
        const data: unknown = await response.json();
        message = getErrorMessage(data, message);
      } catch (error) {
        // A timeout during error-body parsing must
        // still be treated as a timeout.
        if (timedOut) throw error;
      }

      throw new ApiError(response.status, message);
    }

    return (await response.json()) as T;
  } catch (error: unknown) {
    if (timedOut) {
      // Application-level timeout classification.
      throw new ApiError(
        408,
        "The request took too long. Please try again.",
      );
    }

    if (error instanceof ApiError) {
      throw error;
    }

    // Preserve unexpected failures from response parsing.
    if (error instanceof SyntaxError) {
      throw new ApiError(
        0,
        "The server returned an invalid response.",
      );
    }

    throw new ApiError(
      0,
      "Unable to connect to the server. Check your connection.",
    );
  } finally {
    clearTimeout(timeout);
  }
}

export function getBackendHealth(): Promise<HealthResponse> {
  return apiRequest<HealthResponse>("/health");
}
