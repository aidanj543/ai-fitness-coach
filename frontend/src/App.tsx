import WelcomePage from "./pages/WelcomePage";
import { Navigate, Route, Routes } from "react-router";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import DashboardPage from "./pages/DashboardPage";
import FitnessProfilePage from "./pages/FitnessProfilePage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import WorkoutDetailPage from "./pages/WorkoutDetailPage";
import { useAuth } from "./hooks/useAuth";
import WorkoutSessionPage from "./pages/WorkoutSessionPage";
import WorkoutHistoryPage from "./pages/WorkoutHistoryPage";
import ProgressPage from "./pages/ProgressPage";

function App() {
  const { isAuthenticated } = useAuth();
  const homePath = isAuthenticated ? "/dashboard" : "/";

  return (
    <Routes>
      <Route
        path="/login"
        element={
          isAuthenticated ? <Navigate to="/dashboard" replace /> : <LoginPage />
        }
      />
      <Route
        path="/register"
        element={
          isAuthenticated ? <Navigate to="/dashboard" replace /> : <RegisterPage />
        }
      />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <FitnessProfilePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/workouts/:planId"
        element={
          <ProtectedRoute>
            <WorkoutDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/sessions/:sessionId"
        element={
          <ProtectedRoute>
            <WorkoutSessionPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/workout-history"
        element={
          <ProtectedRoute>
            <WorkoutHistoryPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/progress"
        element={
          <ProtectedRoute>
            <ProgressPage />
          </ProtectedRoute>
        }
      />
      <Route path="/" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <WelcomePage />} />
      <Route path="*" element={<Navigate to={homePath} replace />} />
    </Routes>
  );
}

export default App;
