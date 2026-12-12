import { useState } from "react";
import type { ReactNode } from "react";

import { AuthContext } from "./AuthContext";

interface AuthProviderProps {
  children: ReactNode;
}

const TOKEN_STORAGE_KEY = "ai-fitness-coach-token";

function getStoredToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [token, updateToken] = useState<string | null>(
    getStoredToken,
  );

  function setToken(newToken: string) {
    try {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, newToken);
    } catch {
      // Storage may be unavailable in restricted browsers.
    }

    updateToken(newToken);
  }

  function logout() {
    try {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // Continue logging out even if storage is unavailable.
    }

    updateToken(null);
  }

  return (
    <AuthContext.Provider
      value={{
        token,
        isAuthenticated: token !== null,
        setToken,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
