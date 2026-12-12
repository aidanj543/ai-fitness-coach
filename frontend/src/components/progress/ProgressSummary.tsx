import type { ProgressStats } from "../../utils/progressStats";

interface ProgressSummaryProps {
  stats: ProgressStats;
}

export default function ProgressSummary({
  stats,
}: ProgressSummaryProps) {
  return (
    <section aria-labelledby="progress-heading">
      <h2 id="progress-heading">
        All-time overview
      </h2>

      <dl>
        <div>
          <dt>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 12l4 4L19 6 M21 12a9 9 0 1 1-9-9" />
            </svg>
            Completed workouts
          </dt>
          <dd>{stats.completedWorkouts.toLocaleString()}</dd>
        </div>
        <div>
          <dt>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l3 2" />
            </svg>
            Total training time
          </dt>
          <dd>{stats.totalTrainingMinutes.toLocaleString()} min</dd>
        </div>
        <div>
          <dt>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 6h2m4 0h10M4 12h2m4 0h10M4 18h2m4 0h10" />
            </svg>
            Total recorded sets
          </dt>
          <dd>{stats.totalSetsLogged.toLocaleString()}</dd>
        </div>
        <div>
          <dt>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M2 10v4m3-7v10m3-12v14m0-7h8m0-7v14m3-12v10m3-7v4" />
            </svg>
            Total weight volume
          </dt>
          <dd>{stats.totalWeightVolumeKg.toLocaleString()} kg</dd>
        </div>
      </dl>
    </section>
  );
}
