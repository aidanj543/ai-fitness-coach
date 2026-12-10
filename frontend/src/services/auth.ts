import { apiRequest } from "./api";
import type {
  RegisterRequest,
  LoginRequest,
  UserResponse,
  TokenResponse,
} from "../types/auth";

export function registerUser(
  data: RegisterRequest,
): Promise<UserResponse> {
  return apiRequest<UserResponse>("/auth/register", {
    method: "POST",
    body: data,
  });
}

export function loginUser(
  data: LoginRequest,
): Promise<TokenResponse> {
  return apiRequest<TokenResponse>("/auth/login", {
    method: "POST",
    body: data,
  });
}
