import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { AuthProvider } from "./AuthProvider";
import { useAuth } from "../hooks/useAuth";

const STORAGE_KEY = "ai-fitness-coach-token";

function TestAuth() {
  const { token, isAuthenticated, setToken, logout } = useAuth();

  return (
    <div>
      <p>{isAuthenticated ? "Authenticated" : "Logged out"}</p>
      <p>{token ?? "No token"}</p>
      <button onClick={() => setToken("test-token")}>
        Log In
      </button>
      <button onClick={logout}>Log Out</button>
    </div>
  );
}

describe("AuthProvider persistence", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    cleanup();
    sessionStorage.clear();
  });

  it("stores the token after login", () => {
    render(
      <AuthProvider>
        <TestAuth />
      </AuthProvider>,
    );

    fireEvent.click(screen.getByText("Log In"));

    expect(sessionStorage.getItem(STORAGE_KEY)).toBe("test-token");
    expect(screen.getByText("Authenticated")).toBeInTheDocument();
  });

  it("restores authentication after remounting", () => {
    sessionStorage.setItem(STORAGE_KEY, "saved-token");

    render(
      <AuthProvider>
        <TestAuth />
      </AuthProvider>,
    );

    expect(screen.getByText("Authenticated")).toBeInTheDocument();
    expect(screen.getByText("saved-token")).toBeInTheDocument();
  });

  it("removes the token after logout", () => {
    sessionStorage.setItem(STORAGE_KEY, "saved-token");

    render(
      <AuthProvider>
        <TestAuth />
      </AuthProvider>,
    );

    fireEvent.click(screen.getByText("Log Out"));

    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.getByText("Logged out")).toBeInTheDocument();
  });
});
