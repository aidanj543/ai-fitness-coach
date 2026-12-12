import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  useLocation,
} from "react-router";

import "./index.css";

import App from "./App";
import ErrorBoundary from "./components/errors/ErrorBoundary";
import { AuthProvider } from "./context/AuthProvider";

function AppWithErrorBoundary() {
  const location = useLocation();

  return (
    <ErrorBoundary key={location.pathname}>
      <App />
    </ErrorBoundary>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <AppWithErrorBoundary />
      </BrowserRouter>
    </AuthProvider>
  </StrictMode>,
);
