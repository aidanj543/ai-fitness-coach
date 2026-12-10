import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { ApiError } from "../services/api";
import { getMyFitnessProfile } from "../services/fitnessProfiles";
import type { FitnessProfileResponse } from "../types/fitnessProfile";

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
  const [state, setState] = useState<ProfileState>({ status: "loading" });
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    if (token === null) return;

    let active = true;
    getMyFitnessProfile(token).then(
      (profile) => {
        if (active) setState({ status: "ready", profile });
      },
      (error: unknown) => {
        if (!active) return;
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
  }, [token, loadAttempt]);

  function retryLoad() {
    setState({ status: "loading" });
    setLoadAttempt((attempt) => attempt + 1);
  }

  return (
    <main>
      <h1>AI Fitness Coach</h1>
      <h2>Dashboard</h2>
      <p>Welcome to your fitness dashboard!</p>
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
        </section>
      )}
      <button type="button" onClick={logout}>
        Log Out
      </button>
    </main>
  );
}
