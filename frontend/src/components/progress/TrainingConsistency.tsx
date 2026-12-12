import type { TrainingConsistencyStats } from "../../utils/trainingConsistency";
import "./TrainingConsistency.css";

interface Props {
  stats: TrainingConsistencyStats;
}

const weekFormatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

export default function TrainingConsistency({ stats }: Props) {
  return (
    <section
      className="training-consistency"
      aria-labelledby="training-consistency-heading"
    >
      <h2 id="training-consistency-heading">
        Training Consistency
      </h2>

      <p>
        Track your completed workouts against
        your weekly training goal.
      </p>

      <div className="consistency-overview">
        <div>
          <span className="consistency-label">
            This week's workouts
          </span>
          <strong>
            {stats.currentWeekWorkouts} / {stats.weeklyGoal}
          </strong>
        </div>

        <div>
          <span className="consistency-label">
            Consecutive goal-met weeks
          </span>
          <strong>{stats.streakWeeks}</strong>
        </div>
      </div>

      <div
        className="consistency-progress"
        role="progressbar"
        aria-label="Weekly workout goal progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={stats.completionPercentage}
      >
        <div
          className="consistency-progress-fill"
          style={{
            width: `${stats.completionPercentage}%`,
          }}
        />
      </div>

      <p role="status">
        {stats.currentGoalMet
          ? "You reached your weekly workout goal!"
          : `${stats.remainingWorkouts} more ${
              stats.remainingWorkouts === 1
                ? "workout"
                : "workouts"
            } to reach your weekly goal.`}
      </p>

      <h3>Recent Weeks</h3>

      <div className="consistency-weeks">
        {stats.weeks.map((week) => (
          <article
            className="consistency-week"
            data-met={week.goalMet}
            key={week.weekStart}
          >
            <time dateTime={week.weekStart}>
              Week of{" "}
              {weekFormatter.format(
                new Date(`${week.weekStart}T00:00:00Z`),
              )}
            </time>

            <strong>
              {week.completedWorkouts} / {stats.weeklyGoal}
            </strong>

            <span>
              {week.goalMet
                ? "Goal reached"
                : "Below goal"}
            </span>
          </article>
        ))}
      </div>
    </section>
  );
}
