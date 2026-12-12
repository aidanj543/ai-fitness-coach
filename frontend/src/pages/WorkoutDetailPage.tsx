import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import WorkoutCard from "../components/workouts/WorkoutCard";
import { useAuth } from "../hooks/useAuth";
import { ApiError } from "../services/api";
import { startWorkoutSession } from "../services/workoutSessions";
import { getWorkoutPlan } from "../services/workouts";
import type { WorkoutPlanResponse } from "../types/workout";
import "./WorkoutDetailPage.css";

type WorkoutResult = {
  token: string;
  planId: string;
} & ({ workout: WorkoutPlanResponse } | { error: string });

export default function WorkoutDetailPage() {
  const { planId } = useParams<{ planId: string }>();
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [result, setResult] = useState<WorkoutResult | null>(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState("");
  const startingRef = useRef(false);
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

  async function handleStartWorkout() {
    if (!token || !planId || startingRef.current) {
      return;
    }

    startingRef.current = true;
    setStarting(true);
    setStartError("");

    try {
      const session = await startWorkoutSession(token, {
        workout_plan_id: planId,
      });

      navigate(`/sessions/${session.id}`);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        logout();
        navigate("/login", { replace: true });
        return;
      }

      setStartError(
        err instanceof ApiError
          ? err.message
          : "Unable to start workout. Please try again.",
      );
    } finally {
      startingRef.current = false;
      setStarting(false);
    }
  }

  return (
    <main className="workout-detail">
      <header className="workout-detail-header">
        <h1>Workout Details</h1>
        <Link to="/dashboard">Back to Dashboard</Link>
      </header>
      {!planId ? (
        <p role="alert">Workout not found.</p>
      ) : !currentResult ? (
        <p role="status">Loading workout…</p>
      ) : "error" in currentResult ? (
        <p role="alert">{currentResult.error}</p>
      ) : (
        <>
          <WorkoutCard workout={currentResult.workout} />
          <button
            className="workout-detail-start"
            type="button"
            onClick={handleStartWorkout}
            disabled={starting}
            aria-busy={starting}
          >
            {starting ? "Starting Workout..." : "Start Workout"}
          </button>
          {startError && <p role="alert">{startError}</p>}
        </>
      )}
    </main>
  );
}
