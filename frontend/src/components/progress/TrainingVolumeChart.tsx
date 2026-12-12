import type { WeeklyProgress } from "../../utils/progressTrends";
import "./WorkoutActivityChart.css";

interface TrainingVolumeChartProps {
  data: WeeklyProgress[];
}

const weekFormatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const volumeFormatter = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 2,
});

export default function TrainingVolumeChart({ data }: TrainingVolumeChartProps) {
  const maxVolume = data.reduce(
    (maximum, week) => Math.max(maximum, week.weightVolumeKg),
    0,
  );

  return (
    <section aria-label="Training Volume">
      <h2>Training Volume</h2>
      <p>Weekly weight volume tracks workload. Higher volume alone says little about changes in fitness.</p>
      {data.length === 0 ? (
        <p>Complete a workout to see your weekly training volume here.</p>
      ) : (
        <ul className="workout-activity-chart" aria-label="Weight volume by week">
          {data.map(({ weekStart, weightVolumeKg }) => {
            const height = maxVolume === 0 ? 0 : (weightVolumeKg / maxVolume) * 100;
            return (
              <li className="workout-activity-week" key={weekStart}>
                <span className="workout-activity-count">
                  {volumeFormatter.format(weightVolumeKg)} kg
                </span>
                <div className="workout-activity-track" aria-hidden="true">
                  <div className="workout-activity-bar" style={{ height: `${height}%` }} />
                </div>
                <time dateTime={weekStart}>{weekFormatter.format(new Date(weekStart))}</time>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
