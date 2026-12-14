import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it } from "vitest";
import App from "../App";
import { AuthContext } from "../context/AuthContext";

afterEach(cleanup);

it("lets guests explore a sample week and choose an account action", async () => {
  const user = userEvent.setup();
  render(
    <AuthContext.Provider value={{ token: null, isAuthenticated: false, setToken: () => {}, logout: () => {} }}>
      <MemoryRouter>
        <App />
      </MemoryRouter>
    </AuthContext.Provider>
  );
  expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/register");
  for (const link of screen.getAllByRole("link", { name: "Log in" })) {
    expect(link).toHaveAttribute("href", "/login");
  }
  expect(screen.getByText(/Upper body/)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Wed" }));
  expect(screen.getByText(/Lower body/)).toBeInTheDocument();
  expect(screen.getByText(/swapped barbell squats/)).toBeInTheDocument();
});

it.each([
  ["Log in", "Welcome Back"],
  ["Register", "Create Your Account"],
])("opens the %s page from the welcome navigation", async (name, heading) => {
  const user = userEvent.setup();
  render(
    <AuthContext.Provider value={{ token: null, isAuthenticated: false, setToken: () => {}, logout: () => {} }}>
      <MemoryRouter>
        <App />
      </MemoryRouter>
    </AuthContext.Provider>
  );
  await user.click(within(screen.getByRole("navigation")).getByRole("link", { name }));
  expect(screen.getByRole("heading", { name: heading })).toBeInTheDocument();
});
