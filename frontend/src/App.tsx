
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import { useAuth } from "./hooks/useAuth";

function App() {
  const { isAuthenticated, logout } = useAuth();

  return (
    <main>
      <h1>AI Fitness Coach</h1>

      {isAuthenticated ? (
        <section>
          <h2>You're logged in!</h2>

          <p>
            Your authentication state is active.
          </p>

          <button
            type="button"
            onClick={logout}
          >
            Log Out
          </button>
        </section>
      ) : (
        <>
          <LoginPage />
          <RegisterPage />
        </>
      )}
    </main>
  );
}

export default App;
