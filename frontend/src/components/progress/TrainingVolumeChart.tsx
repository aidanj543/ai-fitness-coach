import CompletionDate from "./CompletionDate";
import type { DailyProgress } from "../../utils/progressTrends";
import "./WorkoutActivityChart.css";

interface TrainingVolumeChartProps {
  data: DailyProgress[];
}

const volumeFormatter = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 2,
});

export default function TrainingVolumeChart({ data }: TrainingVolumeChartProps) {
  const maxVolume = data.reduce(
    (maximum, day) => Math.max(maximum, day.weightVolumeKg),
    0,
  );

  return (
    <section aria-label="Training Volume">
      <h2>Training Volume</h2>
      <p>Daily weight volume tracks workload. Higher volume alone says little about changes in fitness.</p>
      {data.length === 0 ? (
        <p>Complete a workout to see your daily training volume here.</p>
      ) : (
        <ul className="workout-activity-chart" aria-label="Weight volume by day">
          {data.map(({ date, weightVolumeKg }) => {
            const height = maxVolume === 0 ? 0 : (weightVolumeKg / maxVolume) * 100;
            return (
              <li className="workout-activity-day" key={date}>
                <span className="workout-activity-count">
                  {volumeFormatter.format(weightVolumeKg)} kg
                </span>
                <div className="workout-activity-track" aria-hidden="true">
                  <div className="workout-activity-bar" style={{ height: `${height}%` }} />
                </div>
                <CompletionDate date={date} />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
