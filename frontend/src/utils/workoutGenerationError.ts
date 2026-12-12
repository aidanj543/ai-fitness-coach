import { ApiError } from "../services/api";

export function getWorkoutGenerationError(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return "An unexpected error occurred. Please try again.";
  }

  switch (error.status) {
    case 401:
      return "Your session has expired. Please log in again.";

    case 404:
      return "Complete your fitness profile before generating a workout.";

    case 422:
      return (
        "We couldn't generate a workout that meets your " +
        "progression and equipment requirements. " +
        "Please try again."
      );

    case 408:
      return (
        "Workout generation timed out. The server may still " +
        "be processing your request. Check your saved workouts " +
        "before generating another one."
      );

    case 503:
      return (
        "The AI service is temporarily unavailable. " +
        "Check that Ollama is running and try again."
      );

    case 0:
      return (
        "Unable to connect to the backend server. " +
        "Check your connection and try again."
      );

    case 500:
      return (
        "The server encountered a problem while preparing " +
        "or saving your workout. Please try again."
      );

    default:
      return "Workout generation failed. Please try again.";
  }
}
