import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";

import CoachingInsights from "../components/progress/CoachingInsights";
import ExercisePerformanceSummary from "../components/progress/ExercisePerformanceSummary";
import ExerciseTrends from "../components/progress/ExerciseTrends";
import ProgressSummary from "../components/progress/ProgressSummary";
import TrainingConsistency from "../components/progress/TrainingConsistency";
import TrainingVolumeChart from "../components/progress/TrainingVolumeChart";
import WorkoutActivityChart from "../components/progress/WorkoutActivityChart";
import { useAuth } from "../hooks/useAuth";
import { ApiError } from "../services/api";
import { getExerciseLogs } from "../services/exerciseLogs";
import { getMyFitnessProfile } from "../services/fitnessProfiles";
import { getWorkoutSessions } from "../services/workoutSessions";
import {
  generateCoachingInsights,
  type CoachingInsight,
} from "../utils/coachingInsights";
import {
  calculateExercisePerformance,
  type ExercisePerformance,
} from "../utils/exercisePerformance";
import {
  calculateExerciseTrends,
  type ExerciseTrend,
} from "../utils/exerciseTrends";
import { calculateProgressStats, type ProgressStats } from "../utils/progressStats";
import { calculateWeeklyProgress, type WeeklyProgress } from "../utils/progressTrends";
import {
  calculateTrainingConsistency,
  type TrainingConsistencyStats,
} from "../utils/trainingConsistency";

type LoadState =
  | { status: "loading" }
  | {
      status: "success";
      stats: ProgressStats;
      weeklyProgress: WeeklyProgress[];
      exercisePerformance: ExercisePerformance[];
      exerciseTrends: ExerciseTrend[];
      trainingConsistency: TrainingConsistencyStats | null;
      coachingInsights: CoachingInsight[];
    }
  | { status: "error"; message: string };

export default function ProgressPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!token) return;

    let active = true;
    const authToken = token;

    async function loadProgress() {
      setState({ status: "loading" });

      try {
        const [sessions, profile] = await Promise.all([
          getWorkoutSessions(authToken),
          getMyFitnessProfile(authToken).catch(
            (error: unknown) => {
              // A missing profile is allowed.
              if (
                error instanceof ApiError &&
                error.status === 404
              ) {
                return null;
              }
              throw error;
            },
          ),
        ]);
        if (!active) return;

        const completedSessions = sessions.filter((session) => session.status === "completed");
        const sessionsWithLogs = await Promise.all(
          completedSessions.map(async (session) => ({
            session,
            logs: await getExerciseLogs(authToken, session.id),
          })),
        );

        if (active) {
          const stats = calculateProgressStats(sessionsWithLogs);

          const weeklyProgress = calculateWeeklyProgress(
            sessionsWithLogs,
          );

          const exercisePerformance = calculateExercisePerformance(
            sessionsWithLogs,
          );

          const exerciseTrends = calculateExerciseTrends(
            sessionsWithLogs,
          );

          const trainingConsistency = profile
            ? calculateTrainingConsistency(
                sessions,
                profile.days_per_week,
              )
            : null;

          const coachingInsights = generateCoachingInsights(
            exerciseTrends,
            trainingConsistency,
          );

          setState({
            status: "success",
            stats,
            weeklyProgress,
            exercisePerformance,
            exerciseTrends,
            trainingConsistency,
            coachingInsights,
          });
        }
      } catch (error: unknown) {
        if (!active) return;

        if (error instanceof ApiError && error.status === 401) {
          logout();
          navigate("/login", { replace: true });
          return;
        }

        setState({
          status: "error",
          message:
            error instanceof ApiError && error.message
              ? error.message
              : "Unable to load your progress. Please try again.",
        });
      }
    }

    void loadProgress();
    return () => {
      active = false;
    };
  }, [token, logout, navigate, attempt]);

  return (
    <main>
      <h1>Progress</h1>
      <Link to="/dashboard">Back to Dashboard</Link>

      {state.status === "loading" && <p role="status">Loading your progress...</p>}
      {state.status === "error" && (
        <>
          <p role="alert">{state.message}</p>
          <button type="button" onClick={() => setAttempt((previous) => previous + 1)}>
            Retry
          </button>
        </>
      )}
      {state.status === "success" && (
        <>
          <ProgressSummary stats={state.stats} />

          {state.trainingConsistency ? (
            <TrainingConsistency
              stats={state.trainingConsistency}
            />
          ) : (
            <section aria-label="Training goal setup">
              <h2>Weekly Training Goal</h2>
              <p>
                Set up your fitness profile to track
                your weekly workout goal.
              </p>
              <Link to="/profile">Set Up Fitness Profile</Link>
            </section>
          )}

          <CoachingInsights
            insights={state.coachingInsights}
          />

          <WorkoutActivityChart
            data={state.weeklyProgress}
          />

          <TrainingVolumeChart
            data={state.weeklyProgress}
          />

          <ExercisePerformanceSummary
            exercises={state.exercisePerformance}
          />

          <ExerciseTrends trends={state.exerciseTrends} />
        </>
      )}
    </main>
  );
}
