import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";

import WorkoutHistoryList from "../components/workouts/WorkoutHistoryList";
import { useAuth } from "../hooks/useAuth";
import { ApiError } from "../services/api";
import { getWorkoutSessions } from "../services/workoutSessions";
import type { WorkoutSessionResponse } from "../types/workoutSession";

import "./WorkoutHistoryPage.css";

export default function WorkoutHistoryPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [sessions, setSessions] =
    useState<WorkoutSessionResponse[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    if (!token) return;

    let active = true;

    async function loadHistory() {
      if (!token) return;

      setLoading(true);
      setError("");

      try {
        const history = await getWorkoutSessions(token);
        if (active) setSessions(history);
      } catch (err: unknown) {
        if (!active) return;

        if (err instanceof ApiError && err.status === 401) {
          logout();
          navigate("/login", { replace: true });
          return;
        }

        setError(
          err instanceof ApiError && err.message
            ? err.message
            : "Unable to load workout history. Please try again.",
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadHistory();

    return () => {
      active = false;
    };
  }, [token, logout, navigate, loadAttempt]);

  return (
    <main className="workout-history">
      <header className="history-header">
        <div>
          <h1>Workout History</h1>
          <p>Select a session to review your workout.</p>
        </div>
        <Link to="/dashboard">Back to Dashboard</Link>
      </header>

      {loading ? (
        <p className="history-message" role="status">Loading workout history...</p>
      ) : error ? (
        <div className="history-message">
          <p role="alert">{error}</p>
          <button type="button" onClick={() => setLoadAttempt((attempt) => attempt + 1)}>
            Retry
          </button>
        </div>
      ) : (
        <WorkoutHistoryList sessions={sessions} />
      )}
    </main>
  );
}
