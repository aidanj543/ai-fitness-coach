import type { ExercisePerformance } from "../../utils/exercisePerformance";
import "./ExercisePerformanceSummary.css";

interface Props {
  exercises: ExercisePerformance[];
}

export default function ExercisePerformanceSummary({
  exercises,
}: Props) {
  return (
    <section aria-labelledby="exercise-performance-heading">
      <h2 id="exercise-performance-heading">
        Exercise Performance
      </h2>

      <p>
        Review your recorded repetitions, sets,
        and weights across completed workouts.
      </p>

      {exercises.length === 0 ? (
        <p>
          Complete a workout and record some sets
          to see your exercise performance.
        </p>
      ) : (
        <div className="exercise-performance-grid">
          {exercises.map((exercise) => (
            <article
              className="exercise-performance-card"
              key={exercise.exerciseName}
            >
              <h3>{exercise.exerciseName}</h3>

              <dl>
                <div>
                  <dt>Sessions</dt>
                  <dd>{exercise.sessionsPerformed}</dd>
                </div>

                <div>
                  <dt>Total sets</dt>
                  <dd>{exercise.totalSets}</dd>
                </div>

                <div>
                  <dt>Total reps</dt>
                  <dd>{exercise.totalReps}</dd>
                </div>

                <div>
                  <dt>Best set reps</dt>
                  <dd>{exercise.bestSetReps}</dd>
                </div>

                <div>
                  <dt>Max weight logged</dt>
                  <dd>
                    {exercise.maxWeightKg === null
                      ? "Not recorded"
                      : `${exercise.maxWeightKg} kg`}
                  </dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
