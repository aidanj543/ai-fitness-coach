import { useState } from "react";
import type { ExerciseTrend } from "../../utils/exerciseTrends";
import "./ExerciseTrends.css";

interface Props {
  trends: ExerciseTrend[];
}

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

function formatChange(
  change: number | null,
  unit: string,
): string {
  if (change === null) return "Not enough data";
  if (change === 0) return "No change";

  const sign = change > 0 ? "+" : "";
  return `${sign}${change} ${unit} vs previous session`;
}

export default function ExerciseTrends({ trends }: Props) {
  const [selectedName, setSelectedName] = useState("");

  const selected =
    trends.find(
      (trend) => trend.exerciseName === selectedName,
    ) ?? trends[0];

  return (
    <section
      className="exercise-trends"
      aria-labelledby="exercise-trends-heading"
    >
      <h2 id="exercise-trends-heading">
        Personal Records & Trends
      </h2>

      <p>
        Compare your recorded exercise performance
        across completed workout sessions.
      </p>

      {trends.length === 0 ? (
        <p>
          Complete workouts and log exercise sets
          to see your personal records.
        </p>
      ) : (
        <>
          <label htmlFor="exercise-trend-select">
            Select exercise
          </label>

          <select
            id="exercise-trend-select"
            value={selected.exerciseName}
            onChange={(event) =>
              setSelectedName(event.target.value)
            }
          >
            {trends.map((trend) => (
              <option
                key={trend.exerciseName}
                value={trend.exerciseName}
              >
                {trend.exerciseName}
              </option>
            ))}
          </select>

          <div className="exercise-trend-stats">
            <article>
              <h3>Best Set Reps</h3>
              <strong>{selected.personalBestReps}</strong>
              <p>Highest repetitions in one set</p>
            </article>

            <article>
              <h3>Highest Weight</h3>
              <strong>
                {selected.personalBestWeightKg === null
                  ? "Not recorded"
                  : `${selected.personalBestWeightKg} kg`}
              </strong>
              <p>Highest recorded external load</p>
            </article>
          </div>

          <div className="exercise-trend-changes">
            <p>
              <strong>Repetition change:</strong>{" "}
              {formatChange(
                selected.latestRepsChange,
                "reps",
              )}
            </p>

            <p>
              <strong>Weight change:</strong>{" "}
              {formatChange(
                selected.latestWeightChangeKg,
                "kg",
              )}
            </p>
          </div>

          <h3>Session History</h3>

          <div className="exercise-trend-table-wrap">
            <table className="exercise-trend-table">
              <thead>
                <tr>
                  <th scope="col">Completed</th>
                  <th scope="col">Sets</th>
                  <th scope="col">Total reps</th>
                  <th scope="col">Best set</th>
                  <th scope="col">Max weight</th>
                </tr>
              </thead>
              <tbody>
                {selected.sessions.map((session) => (
                  <tr key={session.sessionId}>
                    <td>
                      {dateFormatter.format(
                        new Date(session.completedAt),
                      )}
                    </td>
                    <td>{session.totalSets}</td>
                    <td>{session.totalReps}</td>
                    <td>{session.bestSetReps}</td>
                    <td>
                      {session.maxWeightKg === null
                        ? "—"
                        : `${session.maxWeightKg} kg`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
