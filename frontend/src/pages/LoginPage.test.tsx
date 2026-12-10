import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "../context/AuthProvider";
import { useAuth } from "../hooks/useAuth";
import { ApiError } from "../services/api";
import { loginUser } from "../services/auth";
import type { TokenResponse } from "../types/auth";
import LoginPage from "./LoginPage";

vi.mock("../services/auth", () => ({
  loginUser: vi.fn(),
}));

const mockLoginUser = vi.mocked(loginUser);
const credentials = { email: "athlete@example.com", password: "test-password" };
const tokenResponse = { access_token: "test-token", token_type: "bearer" };

function DashboardAuthState() {
  const { isAuthenticated, token } = useAuth();
  return <p>{isAuthenticated ? `Signed in with ${token}` : "Signed out"}</p>;
}

function renderLogin() {
  render(
    <MemoryRouter initialEntries={["/login"]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/dashboard" element={<DashboardAuthState />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

async function submitLogin() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Email"), credentials.email);
  await user.type(screen.getByLabelText("Password"), credentials.password);
  await user.click(screen.getByRole("button", { name: "Log In" }));
}

afterEach(() => {
  cleanup();
  mockLoginUser.mockReset();
});

describe("LoginPage", () => {
  it("renders the email and password fields", () => {
    renderLogin();

    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
  });

  it("shows the invalid credentials error", async () => {
    mockLoginUser.mockRejectedValueOnce(new ApiError(401, "Invalid email or password"));
    renderLogin();

    await submitLogin();

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
  });

  it("stores the token and authenticates the user on successful login", async () => {
    mockLoginUser.mockResolvedValueOnce(tokenResponse);
    renderLogin();

    await submitLogin();

    expect(mockLoginUser).toHaveBeenCalledWith(credentials);
    expect(await screen.findByText("Signed in with test-token")).toBeInTheDocument();
  });

  it("disables the submit button while login is pending", async () => {
    let finishLogin: (response: TokenResponse) => void = () => {};
    mockLoginUser.mockReturnValueOnce(
      new Promise<TokenResponse>((resolve) => {
        finishLogin = resolve;
      }),
    );
    renderLogin();

    await submitLogin();

    expect(screen.getByRole("button", { name: "Logging in..." })).toBeDisabled();
    finishLogin(tokenResponse);
    expect(await screen.findByText("Signed in with test-token")).toBeInTheDocument();
  });
});
