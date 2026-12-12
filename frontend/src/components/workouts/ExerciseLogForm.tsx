import { useRef, useState, type FormEvent } from "react";

import { useAuth } from "../../hooks/useAuth";
import { ApiError } from "../../services/api";
import { createExerciseLog } from "../../services/exerciseLogs";
import type { ExerciseLogResponse } from "../../types/exerciseLog";

interface ExerciseLogFormProps {
  sessionId: string;
  exerciseName: string;
  exerciseOrder: number;
  existingLogs: ExerciseLogResponse[];
  onSaved: (log: ExerciseLogResponse) => void;
  onUnauthorized: () => void;
}

export default function ExerciseLogForm({
  sessionId,
  exerciseName,
  exerciseOrder,
  existingLogs,
  onSaved,
  onUnauthorized,
}: ExerciseLogFormProps) {
  const { token } = useAuth();

  const [reps, setReps] = useState("");
  const [weight, setWeight] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const savingRef = useRef(false);

  const nextSetNumber =
    Math.max(0, ...existingLogs.map((log) => log.set_number)) + 1;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!token || savingRef.current) return;

    const repsCompleted = Number(reps);
    if (
      reps.trim() === "" ||
      !Number.isInteger(repsCompleted) ||
      repsCompleted < 0 ||
      repsCompleted > 32_767
    ) {
      setError("Enter a whole number of reps from 0 to 32,767.");
      return;
    }

    const weightKg = weight.trim();
    if (
      weightKg !== "" &&
      (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(weightKg) ||
        Number(weightKg) > 9_999.99)
    ) {
      setError(
        "Enter a weight from 0 to 9,999.99 kg with up to two decimal places, or leave it blank.",
      );
      return;
    }

    if (nextSetNumber > 32_767) {
      setError("This exercise has reached the maximum set number.");
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      const log = await createExerciseLog(token, sessionId, {
        exercise_name: exerciseName,
        exercise_order: exerciseOrder,
        set_number: nextSetNumber,
        reps_completed: repsCompleted,
        weight_kg: weightKg === "" ? null : weightKg,
      });
      onSaved(log);
      setReps("");
      setWeight("");
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
      } else if (err instanceof ApiError && err.status === 409) {
        setError(
          "This set may already be recorded or the workout may have ended. Refresh the session before trying again.",
        );
      } else {
        setError(
          err instanceof ApiError && err.message
            ? err.message
            : "Unable to save this set. Please try again.",
        );
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <h4>Record Set {nextSetNumber}</h4>

      <label htmlFor={`reps-${exerciseOrder}`}>
        Completed reps
      </label>
      <input
        id={`reps-${exerciseOrder}`}
        type="number"
        min={0}
        max={32767}
        step={1}
        value={reps}
        onChange={(event) => setReps(event.target.value)}
        disabled={saving}
        required
      />

      <label htmlFor={`weight-${exerciseOrder}`}>
        Weight (kg)
      </label>
      <input
        id={`weight-${exerciseOrder}`}
        type="number"
        min={0}
        max={9999.99}
        step="0.01"
        value={weight}
        onChange={(event) => setWeight(event.target.value)}
        disabled={saving}
        placeholder="Optional — bodyweight"
      />

      {error && <p role="alert">{error}</p>}

      <button type="submit" disabled={saving}>
        {saving ? "Saving Set..." : "Save Set"}
      </button>
    </form>
  );
}
