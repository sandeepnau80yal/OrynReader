import { useEffect, useState, useCallback } from "react";
import { AuthContext } from "./auth";
import { verifyGoogleToken } from "../api/auth";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState(null);

  const signIn = useCallback(async ({ credential }) => {
    setSigningIn(true);
    setError(null);
    try {
      const session = await verifyGoogleToken(credential);
      if (!session?.token) throw new Error("Sign-in failed. Please try again.");
      localStorage.setItem("token", session.token);
      setUser(session.user);
      setToken(session.token);
    } catch (err) {
      setError(err instanceof TypeError
        ? "Could not reach Oryn. Check your connection and try again."
        : err.message || "Sign-in failed. Please try again.");
    } finally {
      setSigningIn(false);
    }
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    localStorage.removeItem("token");
    window.google?.accounts?.id?.disableAutoSelect?.();
  }, []);

  useEffect(() => {
    function expire() {
      logout();
      setError("Your session expired. Sign in again to continue.");
    }
    window.addEventListener("oryn:session-expired", expire);
    return () => window.removeEventListener("oryn:session-expired", expire);
  }, [logout]);

  return (
    <AuthContext.Provider value={{ user, token, signIn, signingIn, logout, error }}>
      {children}
    </AuthContext.Provider>
  );
}
