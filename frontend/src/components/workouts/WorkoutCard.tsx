import type { WorkoutPlanResponse } from "../../types/workout";

import "./WorkoutCard.css";

interface WorkoutCardProps {
  workout: WorkoutPlanResponse;
}

export default function WorkoutCard({ workout }: WorkoutCardProps) {
  const exercises = [...workout.planned_exercises].sort(
    (a, b) => a.exercise_order - b.exercise_order,
  );

  return (
    <article className="workout-card">
      <header className="workout-card-header">
        <h2>{workout.workout_title}</h2>
        {workout.is_ai_generated && (
          <span className="workout-badge">AI Generated</span>
        )}
      </header>

      <p>{exercises.length} {exercises.length === 1 ? "exercise" : "exercises"}</p>

      <ol className="exercise-list">
        {exercises.map((exercise) => (
          <li key={exercise.id} className="exercise-item">
            <div>
              <h3>{exercise.exercise_name}</h3>
              <p>
                {exercise.number_of_sets} sets ×{" "}
                {exercise.number_of_reps} reps
              </p>
            </div>
          </li>
        ))}
      </ol>
    </article>
  );
}
