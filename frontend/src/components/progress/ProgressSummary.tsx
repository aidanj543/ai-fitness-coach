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
        Your Fitness Progress
      </h2>

      <dl>
        <div>
          <dt>Completed workouts</dt>
          <dd>{stats.completedWorkouts.toLocaleString()}</dd>
        </div>
        <div>
          <dt>Total training time</dt>
          <dd>{stats.totalTrainingMinutes.toLocaleString()} min</dd>
        </div>
        <div>
          <dt>Total recorded sets</dt>
          <dd>{stats.totalSetsLogged.toLocaleString()}</dd>
        </div>
        <div>
          <dt>Total weight volume</dt>
          <dd>{stats.totalWeightVolumeKg.toLocaleString()} kg</dd>
        </div>
      </dl>
    </section>
  );
}
