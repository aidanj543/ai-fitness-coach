
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import ExerciseLogForm from "../components/workouts/ExerciseLogForm";
import { useAuth } from "../hooks/useAuth";
import { ApiError } from "../services/api";
import { finishWorkoutSession, getWorkoutSession } from "../services/workoutSessions";
import { getExerciseLogs } from "../services/exerciseLogs";
import { getWorkoutPlan } from "../services/workouts";

import type { WorkoutSessionFinish, WorkoutSessionResponse } from "../types/workoutSession";
import type { ExerciseLogResponse } from "../types/exerciseLog";
import type { WorkoutPlanResponse } from "../types/workout";

import "./WorkoutSessionPage.css";

interface SessionData {
  session: WorkoutSessionResponse;
  plan: WorkoutPlanResponse | null;
  logs: ExerciseLogResponse[];
}

type LoadState =
  | { status: "loading" }
  | { status: "success"; data: SessionData }
  | { status: "error"; message: string };

function formatDate(date: string): string {
  return new Date(date).toLocaleString();
}

function formatStatus(status: string): string {
  return status.replaceAll("_", " ");
}

function formatWeight(weight: string | null): string {
  return weight === null ? "Bodyweight" : `${weight} kg`;
}

function RecordedSets({
  logs,
}: {
  logs: ExerciseLogResponse[];
}) {
  const sortedLogs = [...logs].sort(
    (a, b) => a.set_number - b.set_number,
  );

  if (sortedLogs.length === 0) {
    return <p>No sets recorded yet.</p>;
  }

  return (
    <table>
      <thead>
        <tr>
          <th scope="col">Set</th>
          <th scope="col">Reps</th>
          <th scope="col">Weight</th>
        </tr>
      </thead>

      <tbody>
        {sortedLogs.map((log) => (
          <tr key={log.id}>
            <td>{log.set_number}</td>
            <td>{log.reps_completed}</td>
            <td>{formatWeight(log.weight_kg)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function PlannedWorkout({
  session,
  plan,
  logs,
  onSaved,
  onUnauthorized,
}: {
  session: WorkoutSessionResponse;
  plan: WorkoutPlanResponse;
  logs: ExerciseLogResponse[];
  onSaved: (log: ExerciseLogResponse) => void;
  onUnauthorized: () => void;
}) {
  const exercises = [...plan.planned_exercises].sort(
    (a, b) => a.exercise_order - b.exercise_order,
  );

  return (
    <section aria-labelledby="planned-exercises-heading">
      <h2 id="planned-exercises-heading">
        Planned Exercises
      </h2>

      {exercises.length === 0 && (
        <p>No exercises are included in this plan.</p>
      )}

      {exercises.map((exercise) => {
        const exerciseLogs = logs.filter(
          (log) =>
            log.exercise_order === exercise.exercise_order,
        );

        return (
          <article key={exercise.id}>
            <h3>
              {exercise.exercise_order}.{" "}
              {exercise.exercise_name}
            </h3>

            <p>
              Target: {exercise.number_of_sets} sets ×{" "}
              {exercise.number_of_reps} reps
            </p>

            <p>
              Recorded sets: {exerciseLogs.length}
            </p>

            <RecordedSets logs={exerciseLogs} />
            {session.status === "in_progress" && (
              <ExerciseLogForm
                key={session.id}
                sessionId={session.id}
                exerciseName={exercise.exercise_name}
                exerciseOrder={exercise.exercise_order}
                existingLogs={exerciseLogs}
                onSaved={onSaved}
                onUnauthorized={onUnauthorized}
              />
            )}
          </article>
        );
      })}

      {logs.some(
        (log) =>
          !exercises.some(
            (exercise) =>
              exercise.exercise_order === log.exercise_order,
          ),
      ) && (
        <section aria-labelledby="other-logs-heading">
          <h3 id="other-logs-heading">
            Other Recorded Exercises
          </h3>

          <UnplannedExercises
            logs={logs.filter(
              (log) =>
                !exercises.some(
                  (exercise) =>
                    exercise.exercise_order === log.exercise_order,
                ),
            )}
          />
        </section>
      )}
    </section>
  );
}

function UnplannedExercises({
  logs,
}: {
  logs: ExerciseLogResponse[];
}) {
  const groupedExercises = new Map<
    number,
    ExerciseLogResponse[]
  >();

  for (const log of logs) {
    const existing = groupedExercises.get(log.exercise_order);

    if (existing) {
      existing.push(log);
    } else {
      groupedExercises.set(log.exercise_order, [log]);
    }
  }

  const sortedGroups = [...groupedExercises.entries()].sort(
    ([orderA], [orderB]) => orderA - orderB,
  );

  if (sortedGroups.length === 0) {
    return <p>No exercise sets have been recorded yet.</p>;
  }

  return (
    <div>
      {sortedGroups.map(([exerciseOrder, exerciseLogs]) => (
        <article key={exerciseOrder}>
          <h3>
            {exerciseOrder}.{" "}
            {exerciseLogs[0].exercise_name}
          </h3>

          <p>
            Recorded sets: {exerciseLogs.length}
          </p>

          <RecordedSets logs={exerciseLogs} />
        </article>
      ))}
    </div>
  );
}

export default function WorkoutSessionPage() {
  const { sessionId } = useParams<{
    sessionId: string;
  }>();

  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [loadState, setLoadState] = useState<LoadState>({
    status: "loading",
  });

  const [loadAttempt, setLoadAttempt] = useState(0);
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState("");
  const [confirmAction, setConfirmAction] =
    useState<WorkoutSessionFinish["status"] | null>(null);
  const finishingRef = useRef(false);

  useEffect(() => {
    if (!token || !sessionId) {
      return;
    }

    let active = true;

    async function loadSession() {
      if (!token || !sessionId) {
        return;
      }

      setLoadState({ status: "loading" });

      try {
        // Load the workout session first.
        const workoutSession = await getWorkoutSession(
          token,
          sessionId,
        );

        if (!active) return;

        // Retrieve previously recorded exercise sets.
        const exerciseLogs = await getExerciseLogs(
          token,
          sessionId,
        );

        if (!active) return;

        // A session may or may not have a linked plan.
        let workoutPlan: WorkoutPlanResponse | null = null;

        if (workoutSession.workout_plan_id) {
          try {
            workoutPlan = await getWorkoutPlan(
              token,
              workoutSession.workout_plan_id,
            );
          } catch (error: unknown) {
            // The session may outlive its original plan.
            if (
              !(error instanceof ApiError) ||
              error.status !== 404
            ) {
              throw error;
            }
          }
        }

        if (!active) return;

        setLoadState({
          status: "success",
          data: {
            session: workoutSession,
            plan: workoutPlan,
            logs: exerciseLogs,
          },
        });
      } catch (error: unknown) {
        if (!active) return;

        if (
          error instanceof ApiError &&
          error.status === 401
        ) {
          logout();
          navigate("/login", { replace: true });
          return;
        }

        if (
          error instanceof ApiError &&
          error.status === 404
        ) {
          setLoadState({
            status: "error",
            message: "Workout session not found.",
          });
          return;
        }

        setLoadState({
          status: "error",
          message:
            error instanceof ApiError
              ? error.message
              : "Unable to load workout session. Please try again.",
        });
      }
    }

    void loadSession();

    return () => {
      active = false;
    };
  }, [token, sessionId, loadAttempt, logout, navigate]);

  function retryLoad() {
    setLoadAttempt((attempt) => attempt + 1);
  }

  function handleLogSaved(log: ExerciseLogResponse) {
    setLoadState((current) => {
      if (
        current.status !== "success" ||
        current.data.session.id !== log.workout_session_id
      ) {
        return current;
      }

      return {
        status: "success",
        data: { ...current.data, logs: [...current.data.logs, log] },
      };
    });
  }

  function handleUnauthorized() {
    logout();
    navigate("/login", { replace: true });
  }

  async function handleFinishWorkout(
    finishStatus: WorkoutSessionFinish["status"],
  ) {
    if (
      !token ||
      !sessionId ||
      finishingRef.current ||
      loadState.status !== "success" ||
      loadState.data.session.status !== "in_progress"
    ) {
      return;
    }

    finishingRef.current = true;
    setFinishing(true);
    setFinishError("");

    try {
      const updatedSession = await finishWorkoutSession(token, sessionId, {
        status: finishStatus,
      });

      setLoadState((previous) => {
        if (
          previous.status !== "success" ||
          previous.data.session.id !== updatedSession.id
        ) {
          return previous;
        }

        return {
          status: "success",
          data: { ...previous.data, session: updatedSession },
        };
      });
      setConfirmAction(null);
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 401) {
        handleUnauthorized();
        return;
      }

      if (error instanceof ApiError && error.status === 409) {
        setFinishError("This workout has already ended. Reload the session.");
        return;
      }

      setFinishError(
        error instanceof ApiError
          ? error.message
          : "Unable to finish this workout. Please try again.",
      );
    } finally {
      finishingRef.current = false;
      setFinishing(false);
    }
  }

  if (!sessionId) {
    return (
      <main className="workout-session">
        <h1>Workout Session</h1>
        <p role="alert">Invalid workout session.</p>
        <Link to="/dashboard">Back to Dashboard</Link>
      </main>
    );
  }

  if (loadState.status === "loading") {
    return (
      <main className="workout-session">
        <h1>Workout Session</h1>
        <p role="status">Loading workout session...</p>
        <Link to="/dashboard">Back to Dashboard</Link>
      </main>
    );
  }

  if (loadState.status === "error") {
    return (
      <main className="workout-session">
        <h1>Workout Session</h1>

        <p role="alert">{loadState.message}</p>

        <button type="button" onClick={retryLoad}>
          Retry
        </button>

        <Link to="/dashboard">Back to Dashboard</Link>
      </main>
    );
  }

  const { session, plan, logs } = loadState.data;

  return (
    <main className="workout-session">
      <header>
        <h1>Workout Session</h1>
        <Link to="/dashboard">Back to Dashboard</Link>
      </header>

      <section className="session-details" aria-labelledby="session-details-heading">
        <h2 id="session-details-heading">
          Session Details
        </h2>

        {plan && <h3>{plan.workout_title}</h3>}

        <dl>
          <div>
            <dt>Status</dt>
            <dd data-status={session.status}>{formatStatus(session.status)}</dd>
          </div>

          <div>
            <dt>Started</dt>
            <dd>{formatDate(session.started_at)}</dd>
          </div>

          {session.ended_at && (
            <div>
              <dt>Finished</dt>
              <dd>{formatDate(session.ended_at)}</dd>
            </div>
          )}

          <div>
            <dt>Recorded Sets</dt>
            <dd>{logs.length}</dd>
          </div>
        </dl>
      </section>

      {plan ? (
        <PlannedWorkout
          session={session}
          plan={plan}
          logs={logs}
          onSaved={handleLogSaved}
          onUnauthorized={handleUnauthorized}
        />
      ) : (
        <section aria-labelledby="unplanned-heading">
          <h2 id="unplanned-heading">
            Recorded Exercises
          </h2>

          <p>
            This session is not linked to an available
            workout plan.
          </p>

          <UnplannedExercises logs={logs} />
        </section>
      )}

      {session.status === "in_progress" && (
        <section className="session-finish" aria-labelledby="finish-workout-heading">
          <h2 id="finish-workout-heading">Finish Your Workout</h2>

          {confirmAction === null ? (
            <div>
              <button
                type="button"
                disabled={finishing}
                onClick={() => setConfirmAction("completed")}
              >
                Complete Workout
              </button>

              <button
                type="button"
                disabled={finishing}
                className="session-abandon"
                onClick={() => setConfirmAction("abandoned")}
              >
                Abandon Workout
              </button>
            </div>
          ) : (
            <div>
              <p>
                {confirmAction === "completed"
                  ? "Are you sure you want to complete this workout?"
                  : "Are you sure you want to abandon this workout?"}
              </p>

              <button
                type="button"
                disabled={finishing}
                className={confirmAction === "abandoned" ? "session-abandon" : undefined}
                onClick={() => void handleFinishWorkout(confirmAction)}
              >
                {finishing ? "Finishing Workout..." : "Confirm"}
              </button>

              <button
                type="button"
                disabled={finishing}
                className="session-cancel"
                onClick={() => setConfirmAction(null)}
              >
                Cancel
              </button>
            </div>
          )}

          {finishError && <p role="alert">{finishError}</p>}
        </section>
      )}

      {session.status === "completed" && (
        <p role="status">
          This workout has been completed.
        </p>
      )}

      {session.status === "abandoned" && (
        <p role="status">
          This workout was abandoned.
        </p>
      )}
    </main>
  );
}
