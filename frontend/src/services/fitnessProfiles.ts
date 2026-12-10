import { apiRequest } from "./api";
import type {
  FitnessProfileCreate,
  FitnessProfileResponse,
  FitnessProfileUpdate,
} from "../types/fitnessProfile";

export function getMyFitnessProfile(
  token: string,
): Promise<FitnessProfileResponse> {
  return apiRequest<FitnessProfileResponse>("/fitness-profiles/me", { token });
}

export function createFitnessProfile(
  token: string,
  data: FitnessProfileCreate,
): Promise<FitnessProfileResponse> {
  return apiRequest<FitnessProfileResponse>("/fitness-profiles", {
    method: "POST",
    token,
    body: data,
  });
}

export function updateFitnessProfile(
  token: string,
  data: FitnessProfileUpdate,
): Promise<FitnessProfileResponse> {
  return apiRequest<FitnessProfileResponse>("/fitness-profiles/me", {
    method: "PATCH",
    token,
    body: data,
  });
}
