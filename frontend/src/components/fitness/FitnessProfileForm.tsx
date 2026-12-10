import { useState, type FormEvent } from "react";
import type {
  ExperienceLevel,
  FitnessGoal,
  FitnessProfileCreate,
} from "../../types/fitnessProfile";

interface FitnessProfileFormProps {
  initialProfile?: FitnessProfileCreate;
  onSubmit: (profile: FitnessProfileCreate) => Promise<void> | void;
  isSaving?: boolean;
}

export default function FitnessProfileForm({
  initialProfile,
  onSubmit,
  isSaving = false,
}: FitnessProfileFormProps) {
  const [goal, setGoal] = useState<FitnessGoal>(
    initialProfile?.fitness_goal ?? "general_fitness",
  );
  const [experience, setExperience] = useState<ExperienceLevel>(
    initialProfile?.experience_level ?? "beginner",
  );
  const [days, setDays] = useState(String(initialProfile?.days_per_week ?? ""));
  const [minutes, setMinutes] = useState(String(initialProfile?.session_minutes ?? ""));
  const [equipment, setEquipment] = useState(
    initialProfile?.equipment_available.join("\n") ?? "",
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;

    void onSubmit({
      fitness_goal: goal,
      experience_level: experience,
      days_per_week: Number(days),
      session_minutes: Number(minutes),
      equipment_available: equipment.split("\n").map((item) => item.trim()).filter(Boolean),
    });
  }

  return (
    <form onSubmit={handleSubmit}>
      <fieldset disabled={isSaving}>
        <legend>Training preferences</legend>
        <div>
          <label htmlFor="fitness-goal">Fitness goal</label>
          <select
            id="fitness-goal"
            value={goal}
            onChange={(event) => setGoal(event.target.value as FitnessGoal)}
          >
            <option value="general_fitness">General fitness</option>
            <option value="build_muscle">Build muscle</option>
            <option value="lose_fat">Lose fat</option>
            <option value="improve_endurance">Improve endurance</option>
          </select>
        </div>
        <div>
          <label htmlFor="experience-level">Experience level</label>
          <select
            id="experience-level"
            value={experience}
            onChange={(event) => setExperience(event.target.value as ExperienceLevel)}
          >
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>
        <div>
          <label htmlFor="training-days">Days per week</label>
          <input
            id="training-days"
            type="number"
            min={1}
            max={7}
            value={days}
            onChange={(event) => setDays(event.target.value)}
            required
          />
        </div>
        <div>
          <label htmlFor="session-minutes">Minutes per session</label>
          <input
            id="session-minutes"
            type="number"
            min={1}
            max={300}
            value={minutes}
            onChange={(event) => setMinutes(event.target.value)}
            required
          />
        </div>
        <div>
          <label htmlFor="available-equipment">Available equipment (optional)</label>
          <textarea
            id="available-equipment"
            aria-describedby="equipment-help"
            value={equipment}
            onChange={(event) => setEquipment(event.target.value)}
          />
          <p id="equipment-help">Enter one item per line.</p>
        </div>
        <button type="submit">{isSaving ? "Saving…" : "Save Profile"}</button>
      </fieldset>
    </form>
  );
}
