import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "../../context/AuthContext";
import ProtectedRoute from "./ProtectedRoute";

function renderDashboard(token: string | null, children: ReactNode = <h1>Dashboard</h1>) {
  render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <AuthContext.Provider
        value={{ token, isAuthenticated: token !== null, setToken: vi.fn(), logout: vi.fn() }}
      >
        <Routes>
          <Route path="/login" element={<h1>Log In</h1>} />
          <Route path="/dashboard" element={<ProtectedRoute>{children}</ProtectedRoute>} />
        </Routes>
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

afterEach(cleanup);

describe("ProtectedRoute", () => {
  it("redirects unauthenticated visitors to /login", async () => {
    renderDashboard(null);

    expect(await screen.findByRole("heading", { name: "Log In" })).toBeInTheDocument();
  });

  it("allows authenticated visitors to access /dashboard", () => {
    renderDashboard("test-token");

    expect(screen.getByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
  });

  it("never renders protected content for unauthenticated visitors", async () => {
    const ProtectedContent = vi.fn(() => <h1>Dashboard</h1>);
    renderDashboard(null, <ProtectedContent />);

    await screen.findByRole("heading", { name: "Log In" });
    expect(ProtectedContent).not.toHaveBeenCalled();
  });
});
