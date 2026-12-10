import { useState, type FormEvent } from "react";
import type {
  ExperienceLevel,
  FitnessGoal,
  FitnessProfileCreate,
} from "../../types/fitnessProfile";

const goals = {
  general_fitness: "General fitness",
  build_muscle: "Build muscle",
  lose_fat: "Lose fat",
  improve_endurance: "Improve endurance",
} satisfies Record<FitnessGoal, string>;

const experienceLevels = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
} satisfies Record<ExperienceLevel, string>;

const equipmentOptions = ["dumbbells", "bench", "barbell", "squat rack"];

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
  const [goal, setGoal] = useState<string>(initialProfile?.fitness_goal ?? "");
  const [experience, setExperience] = useState<string>(
    initialProfile?.experience_level ?? "",
  );
  const [days, setDays] = useState(String(initialProfile?.days_per_week ?? ""));
  const [minutes, setMinutes] = useState(String(initialProfile?.session_minutes ?? ""));
  const [equipment, setEquipment] = useState<string[]>(
    initialProfile?.equipment_available ?? [],
  );
  const [validationError, setValidationError] = useState("");
  const availableEquipment = [
    ...new Set([...equipmentOptions, ...(initialProfile?.equipment_available ?? [])]),
  ];

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;

    const daysPerWeek = Number(days);
    const sessionMinutes = Number(minutes);
    if (!Object.hasOwn(goals, goal)) {
      setValidationError("Choose a fitness goal.");
      return;
    }
    if (!Object.hasOwn(experienceLevels, experience)) {
      setValidationError("Choose an experience level.");
      return;
    }
    if (!Number.isInteger(daysPerWeek) || daysPerWeek < 1 || daysPerWeek > 7) {
      setValidationError("Enter a whole number from 1 to 7 for days per week.");
      return;
    }
    if (!Number.isInteger(sessionMinutes) || sessionMinutes < 1 || sessionMinutes > 300) {
      setValidationError("Enter a whole number from 1 to 300 for minutes per session.");
      return;
    }

    setValidationError("");
    void onSubmit({
      fitness_goal: goal as FitnessGoal,
      experience_level: experience as ExperienceLevel,
      days_per_week: daysPerWeek,
      session_minutes: sessionMinutes,
      equipment_available: equipment,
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
            onChange={(event) => setGoal(event.target.value)}
            required
          >
            <option value="">Select a goal</option>
            {Object.entries(goals).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="experience-level">Experience level</label>
          <select
            id="experience-level"
            value={experience}
            onChange={(event) => setExperience(event.target.value)}
            required
          >
            <option value="">Select an experience level</option>
            {Object.entries(experienceLevels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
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
        <fieldset aria-describedby="equipment-help">
          <legend>Available equipment</legend>
          <p id="equipment-help">Leave all options unchecked for bodyweight-only training.</p>
          {availableEquipment.map((item) => (
            <label key={item}>
              <input
                type="checkbox"
                checked={equipment.includes(item)}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setEquipment((selected) =>
                    checked ? [...selected, item] : selected.filter((value) => value !== item),
                  );
                }}
              />
              {item}
            </label>
          ))}
        </fieldset>
        {validationError && <p role="alert">{validationError}</p>}
        <button type="submit">{isSaving ? "Saving…" : "Save Profile"}</button>
      </fieldset>
    </form>
  );
}
