import { useState } from "react";
import { Link } from "react-router";

import type {
  WorkoutSessionResponse,
  WorkoutSessionStatus,
} from "../../types/workoutSession";

interface WorkoutHistoryListProps {
  sessions: WorkoutSessionResponse[];
}

type SessionFilter = "all" | WorkoutSessionStatus;

const statusLabels: Record<WorkoutSessionStatus, string> = {
  in_progress: "In progress",
  completed: "Completed",
  abandoned: "Abandoned",
};

function formatDuration(
  startedAt: string,
  endedAt: string | null,
): string {
  if (!endedAt) {
    return "In progress";
  }

  const durationMs =
    new Date(endedAt).getTime() -
    new Date(startedAt).getTime();

  const minutes = Math.max(
    0,
    Math.floor(durationMs / 60000),
  );

  return `${minutes} min`;
}

export default function WorkoutHistoryList({
  sessions,
}: WorkoutHistoryListProps) {
  const [filter, setFilter] =
    useState<SessionFilter>("all");

  const visibleSessions = sessions
    .filter((session) => filter === "all" || session.status === filter)
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));

  return (
    <section>
      <div className="history-toolbar">
        <h2>Your Workout Sessions</h2>
        <div className="history-filter">
          <label htmlFor="workout-history-status">Filter by status</label>
          <select
            id="workout-history-status"
            value={filter}
            onChange={(event) => setFilter(event.target.value as SessionFilter)}
          >
            <option value="all">All sessions</option>
            {Object.entries(statusLabels).map(([status, label]) => (
              <option key={status} value={status}>{label}</option>
            ))}
          </select>
        </div>
      </div>

      {visibleSessions.length === 0 ? (
        <p className="history-message">
          {sessions.length === 0
            ? "You haven’t started any workout sessions yet."
            : "No workout sessions match this status."}
        </p>
      ) : (
        <ul className="history-list">
          {visibleSessions.map((session) => (
            <li key={session.id}>
              <Link to={`/sessions/${session.id}`}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="16" rx="3" />
                  <path d="M7 2v6m10-6v6M3 11h18" />
                </svg>
                <time dateTime={session.started_at}>
                  {new Date(session.started_at).toLocaleString()}
                </time>
              </Link>
              <p className="history-message">{statusLabels[session.status]}</p>
              {session.ended_at && (
                <p className="history-message">Duration {formatDuration(session.started_at, session.ended_at)}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
