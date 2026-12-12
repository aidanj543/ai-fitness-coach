import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import WorkoutCard from "../components/workouts/WorkoutCard";
import WorkoutList from "../components/workouts/WorkoutList";
import { useAuth } from "../hooks/useAuth";
import { ApiError } from "../services/api";
import { getMyFitnessProfile } from "../services/fitnessProfiles";
import { generateWorkout, getWorkoutPlans } from "../services/workouts";
import type { FitnessProfileResponse } from "../types/fitnessProfile";
import type {
  AIWorkoutGenerationResponse,
  WorkoutPlanResponse,
} from "../types/workout";
import { getWorkoutGenerationError } from "../utils/workoutGenerationError";

type ProfileState =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "ready"; profile: FitnessProfileResponse }
  | { status: "error"; message: string };

function formatProfileLabel(value: string) {
  const label = value.replaceAll("_", " ");
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export default function DashboardPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = useState<ProfileState>({ status: "loading" });
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [generationTakingLong, setGenerationTakingLong] = useState(false);
  const generationInProgress = useRef(false);
  const [generatedWorkout, setGeneratedWorkout] =
    useState<AIWorkoutGenerationResponse | null>(null);
  const [generationError, setGenerationError] = useState("");
  const [savedWorkouts, setSavedWorkouts] = useState<WorkoutPlanResponse[]>([]);
  const [loadingWorkouts, setLoadingWorkouts] = useState(true);
  const [workoutListError, setWorkoutListError] = useState("");
  const [workoutListRevision, setWorkoutListRevision] = useState(0);

  const redirectToLogin = useCallback(() => {
    logout();
    navigate("/login", { replace: true });
  }, [logout, navigate]);

  useEffect(() => {
    if (!token) return;

    const requestToken = token;
    let active = true;

    async function loadWorkouts() {
      setLoadingWorkouts(true);
      setWorkoutListError("");
      setSavedWorkouts([]);

      try {
        const workouts = await getWorkoutPlans(requestToken);
        if (active) setSavedWorkouts(workouts);
      } catch (error: unknown) {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) {
          redirectToLogin();
          return;
        }
        setWorkoutListError(
          error instanceof ApiError && error.message
            ? error.message
            : "Unable to load your saved workouts.",
        );
      } finally {
        if (active) setLoadingWorkouts(false);
      }
    }

    void loadWorkouts();
    return () => {
      active = false;
    };
  }, [token, workoutListRevision, redirectToLogin]);

  useEffect(() => {
    if (token === null) return;

    let active = true;
    getMyFitnessProfile(token).then(
      (profile) => {
        if (active) setState({ status: "ready", profile });
      },
      (error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) {
          redirectToLogin();
          return;
        }
        if (error instanceof ApiError && error.status === 404) {
          setState({ status: "missing" });
          return;
        }
        setState({
          status: "error",
          message: error instanceof ApiError ? error.message : "Unable to load your fitness profile.",
        });
      },
    );

    return () => {
      active = false;
    };
  }, [token, loadAttempt, redirectToLogin]);

  function retryLoad() {
    setState({ status: "loading" });
    setLoadAttempt((attempt) => attempt + 1);
  }

  async function handleGenerateWorkout() {
    if (!token || generationInProgress.current || state.status !== "ready") return;

    generationInProgress.current = true;
    setGenerating(true);
    setGenerationTakingLong(false);
    setGenerationError("");
    setGeneratedWorkout(null);

    const slowRequestTimer = window.setTimeout(() => {
      setGenerationTakingLong(true);
    }, 15_000);

    try {
      const workout = await generateWorkout(token);
      setGeneratedWorkout(workout);
      setWorkoutListRevision((revision) => revision + 1);
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 401) {
        redirectToLogin();
        return;
      }

      setGenerationError(getWorkoutGenerationError(error));
    } finally {
      window.clearTimeout(slowRequestTimer);
      generationInProgress.current = false;
      setGenerating(false);
      setGenerationTakingLong(false);
    }
  }

  return (
    <main>
      <h1>AI Fitness Coach</h1>
      <h2>Dashboard</h2>
      <p>Welcome to your fitness dashboard!</p>
      <nav aria-label="Dashboard navigation">
        <ul>
          <li><Link to="/workout-history">Workout History</Link></li>
          <li><Link to="/progress">Progress</Link></li>
        </ul>
      </nav>
      {state.status === "loading" && <p role="status">Loading your fitness profile…</p>}
      {state.status === "missing" && (
        <section aria-labelledby="profile-setup-heading">
          <h3 id="profile-setup-heading">Set up your fitness profile</h3>
          <p>
            Share your fitness goal, experience, schedule, and equipment so
            AI Fitness Coach can suggest workouts that fit you.
          </p>
          <Link to="/profile">Complete Profile</Link>
        </section>
      )}
      {state.status === "error" && (
        <>
          <p role="alert">{state.message}</p>
          <button type="button" onClick={retryLoad}>Retry</button>
        </>
      )}
      {state.status === "ready" && (
        <section aria-labelledby="fitness-profile-heading">
          <h3 id="fitness-profile-heading">Fitness Profile</h3>
          <dl>
            <dt>Fitness goal</dt>
            <dd>{formatProfileLabel(state.profile.fitness_goal)}</dd>
            <dt>Experience level</dt>
            <dd>{formatProfileLabel(state.profile.experience_level)}</dd>
            <dt>Days per week</dt>
            <dd>{state.profile.days_per_week}</dd>
            <dt>Session duration</dt>
            <dd>{state.profile.session_minutes} minutes</dd>
            <dt>Available equipment</dt>
            <dd>{state.profile.equipment_available.join(", ") || "None (bodyweight only)"}</dd>
          </dl>
          <Link to="/profile">Edit Profile</Link>
          <div>
            <button
              type="button"
              onClick={handleGenerateWorkout}
              disabled={generating}
              aria-busy={generating}
            >
              {generating ? "Generating your workout..." : "Generate AI Workout"}
            </button>
            {generating && (
              <div role="status" aria-live="polite">
                {generationTakingLong ? (
                  <>
                    <p>Still working on your workout...</p>
                    <p>
                      Your local AI model is taking longer than usual.
                      Generation is still in progress.
                    </p>
                  </>
                ) : (
                  <>
                    <p>Generating your personalized workout...</p>
                    <p>
                      We're considering your fitness profile and
                      recent workout history.
                    </p>
                  </>
                )}
              </div>
            )}
            {generationError && <p role="alert">{generationError}</p>}
            {generatedWorkout && (
              <section aria-label="Generated workout">
                <p role="status">
                  Your workout was generated and saved successfully!
                </p>

                <WorkoutCard
                  workout={generatedWorkout}
                  coaching={generatedWorkout.coaching}
                />
              </section>
            )}
          </div>
        </section>
      )}
      <section aria-labelledby="saved-workouts-heading">
        <h3 id="saved-workouts-heading">Saved Workouts</h3>
        {loadingWorkouts && <p role="status">Loading saved workouts…</p>}
        {!loadingWorkouts && workoutListError && (
          <>
            <p role="alert">{workoutListError}</p>
            <button
              type="button"
              onClick={() => setWorkoutListRevision((revision) => revision + 1)}
            >
              Retry loading saved workouts
            </button>
          </>
        )}
        <div hidden={loadingWorkouts || Boolean(workoutListError)}>
          <WorkoutList workouts={savedWorkouts} />
        </div>
      </section>
      <button type="button" onClick={logout}>
        Log Out
      </button>
    </main>
  );
}
