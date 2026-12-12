import CompletionDates from "./CompletionDates";
import type { WeeklyProgress } from "../../utils/progressTrends";
import "./WorkoutActivityChart.css";

interface WorkoutActivityChartProps {
  data: WeeklyProgress[];
}

export default function WorkoutActivityChart({ data }: WorkoutActivityChartProps) {
  const maxWorkouts = data.reduce(
    (maximum, week) => Math.max(maximum, week.completedWorkouts),
    0,
  );

  return (
    <section aria-label="Workout Activity">
      <h2>Workout Activity</h2>
      {maxWorkouts === 0 ? (
        <p>Complete a workout to see your weekly activity here.</p>
      ) : (
        <ul className="workout-activity-chart" aria-label="Completed workouts by week">
          {data.map(({ weekStart, completedAt, completedWorkouts }) => (
            <li className="workout-activity-week" key={weekStart}>
              <span className="workout-activity-count">{completedWorkouts}</span>
              <div className="workout-activity-track" aria-hidden="true">
                <div
                  className="workout-activity-bar"
                  style={{ height: `${(completedWorkouts / maxWorkouts) * 100}%` }}
                />
              </div>
              <CompletionDates timestamps={completedAt} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
