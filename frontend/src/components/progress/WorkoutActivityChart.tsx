import CompletionDate from "./CompletionDate";
import type { DailyProgress } from "../../utils/progressTrends";
import "./WorkoutActivityChart.css";

interface WorkoutActivityChartProps {
  data: DailyProgress[];
}

export default function WorkoutActivityChart({ data }: WorkoutActivityChartProps) {
  const maxWorkouts = data.reduce(
    (maximum, day) => Math.max(maximum, day.completedWorkouts),
    0,
  );

  return (
    <section aria-label="Workout Activity">
      <h2>Workout Activity</h2>
      {maxWorkouts === 0 ? (
        <p>Complete a workout to see your daily activity here.</p>
      ) : (
        <ul className="workout-activity-chart" aria-label="Completed workouts by day">
          {data.map(({ date, completedWorkouts }) => (
            <li className="workout-activity-day" key={date}>
              <span className="workout-activity-count">{completedWorkouts}</span>
              <div className="workout-activity-track" aria-hidden="true">
                <div
                  className="workout-activity-bar"
                  style={{ height: `${(completedWorkouts / maxWorkouts) * 100}%` }}
                />
              </div>
              <CompletionDate date={date} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
