import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import WorkoutCard from "../components/workouts/WorkoutCard";
import { useAuth } from "../hooks/useAuth";
import { ApiError } from "../services/api";
import { getWorkoutPlan } from "../services/workouts";
import type { WorkoutPlanResponse } from "../types/workout";

type WorkoutResult = {
  token: string;
  planId: string;
} & ({ workout: WorkoutPlanResponse } | { error: string });

export default function WorkoutDetailPage() {
  const { planId } = useParams<{ planId: string }>();
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [result, setResult] = useState<WorkoutResult | null>(null);
  const currentResult =
    result?.token === token && result.planId === planId ? result : null;

  useEffect(() => {
    if (!token || !planId) return;

    let active = true;
    getWorkoutPlan(token, planId)
      .then((workout) => {
        if (active) setResult({ token, planId, workout });
      })
      .catch((err: unknown) => {
        if (!active) return;

        if (err instanceof ApiError && err.status === 401) {
          logout();
          navigate("/login", { replace: true });
          return;
        }
        if (err instanceof ApiError && err.status === 404) {
          setResult({ token, planId, error: "Workout not found." });
          return;
        }

        setResult({
          token,
          planId,
          error:
            err instanceof ApiError && err.message
              ? err.message
              : "Unable to load this workout. Please try again.",
        });
      });

    return () => {
      active = false;
    };
  }, [token, planId, logout, navigate]);

  return (
    <main>
      <h1>Workout Details</h1>
      <Link to="/dashboard">Back to Dashboard</Link>
      {!planId ? (
        <p role="alert">Workout not found.</p>
      ) : !currentResult ? (
        <p role="status">Loading workout…</p>
      ) : "error" in currentResult ? (
        <p role="alert">{currentResult.error}</p>
      ) : (
        <WorkoutCard workout={currentResult.workout} />
      )}
    </main>
  );
}
