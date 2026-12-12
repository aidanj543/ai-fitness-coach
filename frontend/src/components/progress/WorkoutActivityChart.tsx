import type { WeeklyProgress } from "../../utils/progressTrends";
import "./WorkoutActivityChart.css";

interface WorkoutActivityChartProps {
  data: WeeklyProgress[];
}

const weekFormatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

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
          {data.map(({ weekStart, completedWorkouts }) => (
            <li className="workout-activity-week" key={weekStart}>
              <span className="workout-activity-count">{completedWorkouts}</span>
              <div className="workout-activity-track" aria-hidden="true">
                <div
                  className="workout-activity-bar"
                  style={{ height: `${(completedWorkouts / maxWorkouts) * 100}%` }}
                />
              </div>
              <time dateTime={weekStart}>{weekFormatter.format(new Date(weekStart))}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
