import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import FitnessProfileForm from "../components/fitness/FitnessProfileForm";
import { useAuth } from "../hooks/useAuth";
import { ApiError } from "../services/api";
import {
  createFitnessProfile,
  getMyFitnessProfile,
  updateFitnessProfile,
} from "../services/fitnessProfiles";
import type {
  FitnessProfileCreate,
  FitnessProfileResponse,
} from "../types/fitnessProfile";
import "./FitnessProfilePage.css";

type ProfileState =
  | { status: "loading" }
  | { status: "ready"; profile: FitnessProfileResponse | null }
  | { status: "error"; message: string };

export default function FitnessProfilePage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = useState<ProfileState>({ status: "loading" });
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const saveInProgress = useRef(false);
  const [saveError, setSaveError] = useState("");
  const [success, setSuccess] = useState("");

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
          logout();
          navigate("/login", { replace: true });
          return;
        }
        if (error instanceof ApiError && error.status === 404) {
          setState({ status: "ready", profile: null });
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
  }, [token, loadAttempt, logout, navigate]);

  function retryLoad() {
    setState({ status: "loading" });
    setLoadAttempt((attempt) => attempt + 1);
  }

  async function saveProfile(data: FitnessProfileCreate) {
    if (token === null || state.status !== "ready" || saveInProgress.current) return;

    saveInProgress.current = true;
    setIsSaving(true);
    setSaveError("");
    setSuccess("");
    try {
      const profile = state.profile
        ? await updateFitnessProfile(token, data)
        : await createFitnessProfile(token, data);
      setState({ status: "ready", profile });
      if (!state.profile) {
        navigate("/dashboard");
        return;
      }
      setSuccess("Your fitness profile was saved.");
    } catch (error) {
      setSaveError(error instanceof ApiError ? error.message : "Unable to save your fitness profile.");
    } finally {
      saveInProgress.current = false;
      setIsSaving(false);
    }
  }

  return (
    <main className="fitness-profile">
      <header>
        <div>
          <h1>Fitness Profile</h1>
          <p>Choose your goals, training schedule, and equipment.</p>
        </div>
        <Link to="/dashboard">Back to Dashboard</Link>
      </header>
      {state.status === "loading" && <p role="status">Loading your fitness profile…</p>}
      {state.status === "error" && (
        <>
          <p role="alert">{state.message}</p>
          <button type="button" onClick={retryLoad}>Retry</button>
        </>
      )}
      {state.status === "ready" && (
        <FitnessProfileForm
          key={state.profile?.id}
          initialProfile={state.profile ?? undefined}
          onSubmit={saveProfile}
          isSaving={isSaving}
        />
      )}
      {saveError && <p role="alert">{saveError}</p>}
      {success && <p role="status">{success}</p>}
    </main>
  );
}
