import type {
  WorkoutCoachingExplanation,
  WorkoutPlanResponse,
} from "../../types/workout";

import "./WorkoutCard.css";

interface WorkoutCardProps {
  workout: WorkoutPlanResponse;
  coaching?: WorkoutCoachingExplanation;
}

export default function WorkoutCard({ workout, coaching }: WorkoutCardProps) {
  const activeCoaching = coaching ?? workout.coaching_explanation;
  const exercises = [...workout.planned_exercises].sort(
    (a, b) => a.exercise_order - b.exercise_order,
  );

  function getExplanation(exerciseOrder: number, exerciseName: string) {
    return activeCoaching?.exercises.find(
      (item) =>
        item.exercise_order === exerciseOrder &&
        item.exercise_name === exerciseName,
    );
  }

  return (
    <article className="workout-card">
      <header className="workout-card-header">
        <h2>{workout.workout_title}</h2>
        {workout.is_ai_generated && (
          <span className="workout-badge">AI Generated</span>
        )}
      </header>

      <p>{exercises.length} {exercises.length === 1 ? "exercise" : "exercises"}</p>

      {activeCoaching && (
        <section className="workout-coaching" aria-label="AI coaching summary">
          <h3>Your AI Coach</h3>
          <p>{activeCoaching.summary}</p>
        </section>
      )}

      <ol className="exercise-list">
        {exercises.map((exercise) => {
          const explanation = getExplanation(exercise.exercise_order, exercise.exercise_name);

          return (
            <li key={exercise.id} className="exercise-item">
              <div>
                <h3>{exercise.exercise_name}</h3>
                <p>
                  {exercise.number_of_sets} sets ×{" "}
                  {exercise.number_of_reps} reps
                </p>
                {explanation && (
                  <div className="exercise-coaching">
                    <h4>Why this exercise?</h4>
                    <p>{explanation.explanation}</p>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </article>
  );
}
