
import { Link, useParams } from "react-router";

export default function WorkoutSessionPage() {
  const { sessionId } = useParams<{
    sessionId: string;
  }>();

  return (
    <main>
      <h1>Workout Session</h1>

      <p>Session ID: {sessionId}</p>

      <p>
        Your workout has started. Exercise tracking
        will appear here.
      </p>

      <Link to="/dashboard">
        Back to Dashboard
      </Link>
    </main>
  );
}
