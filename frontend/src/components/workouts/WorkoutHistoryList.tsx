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
      <h2>Your Workout Sessions</h2>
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

      {visibleSessions.length === 0 ? (
        <p>
          {sessions.length === 0
            ? "You haven’t started any workout sessions yet."
            : "No workout sessions match this status."}
        </p>
      ) : (
        <ul>
          {visibleSessions.map((session) => (
            <li key={session.id}>
              <Link to={`/sessions/${session.id}`}>
                <time dateTime={session.started_at}>
                  {new Date(session.started_at).toLocaleString()}
                </time>
              </Link>
              <p>{statusLabels[session.status]}</p>
              {session.ended_at && (
                <p>Duration {formatDuration(session.started_at, session.ended_at)}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
