import { useAuth } from "../hooks/useAuth";

export default function DashboardPage() {
  const { logout } = useAuth();

  return (
    <main>
      <h1>AI Fitness Coach</h1>
      <h2>Dashboard</h2>
      <p>Welcome to your fitness dashboard!</p>
      <button type="button" onClick={logout}>
        Log Out
      </button>
    </main>
  );
}
