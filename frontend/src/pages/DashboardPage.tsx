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
import "./DashboardPage.css";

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

  const savedWorkoutCount = savedWorkouts.length;
  const aiWorkoutCount = savedWorkouts.filter((workout) => workout.is_ai_generated).length;

  return (
    <main className="dashboard">
      <header className="dashboard-header">
        <div>
          <h1>AI Fitness Coach</h1>
          <p>Your personalized training dashboard</p>
        </div>

        <button type="button" onClick={logout}>
          Log Out
        </button>
      </header>

      <nav
        className="dashboard-navigation"
        aria-label="Dashboard navigation"
      >
        <Link to="/workout-history">Workout History</Link>
        <Link to="/progress">Progress</Link>
        <a href="#saved-workouts-heading">Saved Workouts</a>
      </nav>

      <section
        className="dashboard-overview"
        aria-label="Workout overview"
      >
        <div className="dashboard-stat">
          <span className="dashboard-stat-label">
            Saved Workouts
          </span>
          <strong>
            {loadingWorkouts ? "—" : savedWorkoutCount}
          </strong>
        </div>

        <div className="dashboard-stat">
          <span className="dashboard-stat-label">
            AI-Generated Plans
          </span>
          <strong>
            {loadingWorkouts ? "—" : aiWorkoutCount}
          </strong>
        </div>
      </section>

      <div className="dashboard-grid">
        <section
          className="dashboard-panel"
          aria-labelledby="fitness-profile-heading"
        >
          <h2 id="fitness-profile-heading">
            Fitness Profile
          </h2>

          {state.status === "loading" && (
            <p role="status">
              Loading your fitness profile…
            </p>
          )}

          {state.status === "missing" && (
            <>
              <p>
                Set up your fitness profile to receive
                personalized workout recommendations.
              </p>

              <Link to="/profile">
                Complete Profile
              </Link>
            </>
          )}

          {state.status === "error" && (
            <>
              <p role="alert">{state.message}</p>

              <button type="button" onClick={retryLoad}>
                Retry
              </button>
            </>
          )}

          {state.status === "ready" && (
            <>
              <dl className="dashboard-profile-details">
                <div>
                  <dt>Fitness Goal</dt>
                  <dd>
                    {formatProfileLabel(
                      state.profile.fitness_goal
                    )}
                  </dd>
                </div>

                <div>
                  <dt>Experience</dt>
                  <dd>
                    {formatProfileLabel(
                      state.profile.experience_level
                    )}
                  </dd>
                </div>

                <div>
                  <dt>Days Per Week</dt>
                  <dd>{state.profile.days_per_week}</dd>
                </div>

                <div>
                  <dt>Session Duration</dt>
                  <dd>
                    {state.profile.session_minutes} minutes
                  </dd>
                </div>

                <div>
                  <dt>Equipment</dt>
                  <dd>
                    {state.profile.equipment_available.join(
                      ", "
                    ) || "Bodyweight only"}
                  </dd>
                </div>
              </dl>

              <Link to="/profile">
                Edit Profile
              </Link>
            </>
          )}
        </section>

        <section
          className="dashboard-panel"
          aria-labelledby="workout-generator-heading"
        >
          <h2 id="workout-generator-heading">
            AI Workout Generator
          </h2>

          <p>
            Create a personalized workout using your
            fitness profile and recent workout history.
          </p>

          <button
            type="button"
            className="dashboard-primary-button"
            onClick={handleGenerateWorkout}
            disabled={generating || state.status !== "ready"}
            aria-busy={generating}
          >
            {generating
              ? "Generating your workout..."
              : "Generate AI Workout"}
          </button>

          {state.status === "missing" && (
            <p>
              Complete your fitness profile to enable
              AI workout generation.
            </p>
          )}

          {generating && (
            <div role="status" aria-live="polite">
              {generationTakingLong ? (
                <p>
                  Still working on your workout.
                  Your local AI model is taking longer
                  than usual.
                </p>
              ) : (
                <p>
                  Generating a workout based on your
                  goals and recent training history...
                </p>
              )}
            </div>
          )}

          {generationError && (
            <p role="alert">{generationError}</p>
          )}
        </section>
      </div>

      {generatedWorkout && (
        <section
          className="dashboard-panel"
          aria-label="Generated workout"
        >
          <h2>Newly Generated Workout</h2>

          <p role="status">
            Your workout was generated and saved
            successfully!
          </p>

          <WorkoutCard
            workout={generatedWorkout}
            coaching={generatedWorkout.coaching}
          />

          <Link to={`/workouts/${generatedWorkout.id}`}>
            View Workout Details
          </Link>
        </section>
      )}

      <section
        className="dashboard-panel dashboard-saved"
        aria-labelledby="saved-workouts-heading"
      >
        <div className="dashboard-section-header">
          <h2 id="saved-workouts-heading">
            Saved Workouts
          </h2>
        </div>

        {loadingWorkouts && (
          <p role="status">
            Loading saved workouts…
          </p>
        )}

        {!loadingWorkouts && workoutListError && (
          <>
            <p role="alert">{workoutListError}</p>

            <button
              type="button"
              onClick={() =>
                setWorkoutListRevision(
                  (revision) => revision + 1
                )
              }
            >
              Retry Loading Workouts
            </button>
          </>
        )}

        {!loadingWorkouts && !workoutListError && (
          <WorkoutList workouts={savedWorkouts} />
        )}
      </section>
    </main>
  );
}
