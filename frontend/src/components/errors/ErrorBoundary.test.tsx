import {
  cleanup,
  fireEvent,
  render,
  screen,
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

import ErrorBoundary from "./ErrorBoundary";

let shouldThrow = false;

function TestComponent() {
  if (shouldThrow) {
    throw new Error("Simulated rendering failure");
  }

  return <p>Application is working</p>;
}

describe("ErrorBoundary", () => {
  beforeEach(() => {
    shouldThrow = false;

    vi.spyOn(console, "error").mockImplementation(
      () => {},
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders children when no error occurs", () => {
    render(
      <MemoryRouter>
        <ErrorBoundary>
          <TestComponent />
        </ErrorBoundary>
      </MemoryRouter>,
    );

    expect(
      screen.getByText("Application is working"),
    ).toBeInTheDocument();
  });

  it("displays a fallback when rendering fails", () => {
    shouldThrow = true;

    render(
      <MemoryRouter>
        <ErrorBoundary>
          <TestComponent />
        </ErrorBoundary>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", {
        name: "Something went wrong",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: "Try Again",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("link", {
        name: "Back to Dashboard",
      }),
    ).toHaveAttribute("href", "/dashboard");

    expect(
      screen.queryByText("Simulated rendering failure"),
    ).not.toBeInTheDocument();
  });

  it("allows recovery after the error is resolved", () => {
    shouldThrow = true;

    render(
      <MemoryRouter>
        <ErrorBoundary>
          <TestComponent />
        </ErrorBoundary>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("alert"),
    ).toBeInTheDocument();

    shouldThrow = false;

    fireEvent.click(
      screen.getByRole("button", {
        name: "Try Again",
      }),
    );

    expect(
      screen.getByText("Application is working"),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("alert"),
    ).not.toBeInTheDocument();
  });
});
