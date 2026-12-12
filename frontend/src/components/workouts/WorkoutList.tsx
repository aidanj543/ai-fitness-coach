import { useState } from "react";
import { Link } from "react-router";
import type { WorkoutPlanResponse } from "../../types/workout";
import WorkoutCard from "./WorkoutCard";

type SortOrder = "newest" | "oldest" | "title";
type WorkoutFilter = "all" | "ai" | "manual";

interface WorkoutListProps {
  workouts: WorkoutPlanResponse[];
}

export default function WorkoutList({ workouts }: WorkoutListProps) {
  const [sortBy, setSortBy] = useState<SortOrder>("newest");
  const [filterBy, setFilterBy] = useState<WorkoutFilter>("all");

  if (workouts.length === 0) {
    return <p>You don’t have any saved workouts yet.</p>;
  }

  const filteredWorkouts = workouts.filter((workout) => {
    if (filterBy === "ai") {
      return workout.is_ai_generated;
    }

    if (filterBy === "manual") {
      return !workout.is_ai_generated;
    }

    return true;
  });

  const sortedWorkouts = [...filteredWorkouts].sort((a, b) => {
    if (sortBy === "title") return a.workout_title.localeCompare(b.workout_title);

    if (sortBy === "oldest") {
      return Date.parse(a.created_at) - Date.parse(b.created_at);
    }

    return Date.parse(b.created_at) - Date.parse(a.created_at);
  });

  return (
    <div>
      <div className="saved-workout-controls">
        <label>
          Sort by
          <select value={sortBy} onChange={(event) => setSortBy(event.target.value as SortOrder)}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="title">Title</option>
          </select>
        </label>
        <label>
          Filter by
          <select value={filterBy} onChange={(event) => setFilterBy(event.target.value as WorkoutFilter)}>
            <option value="all">All workouts</option>
            <option value="ai">AI generated</option>
            <option value="manual">Manual</option>
          </select>
        </label>
      </div>

      {sortedWorkouts.length === 0 ? (
        <p role="status">No workouts match this filter.</p>
      ) : (
        <div className="saved-workout-grid">
          {sortedWorkouts.map((workout) => (
            <div className="saved-workout-item" key={workout.id}>
              <WorkoutCard workout={workout} />
              <Link to={`/workouts/${workout.id}`}>View Workout Details</Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
