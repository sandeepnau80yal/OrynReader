import { useEffect, useState, useCallback } from "react";
import { AuthContext } from "./auth";
import { verifyGoogleToken } from "../api/auth";

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [error, setError] = useState(null);

  const handleCredentialResponse = useCallback(async (response) => {
    try {
      const { user: apiUser, token: apiToken } = await verifyGoogleToken(response.credential);
      setUser(apiUser);
      setError(null);
      setToken(apiToken);
      localStorage.setItem("token", apiToken);
    } catch (err) {
      setError(err.message || "Sign-in failed. Please try again.");
    }
  }, []);

  useEffect(() => {
    if (token) return;
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onerror = () => setError("Google sign-in could not load. Check your connection and reload.");
    script.onload = () => {
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleCredentialResponse,
      });
      setScriptLoaded(true);
    };
    document.body.appendChild(script);
    return () => document.body.removeChild(script);
  }, [handleCredentialResponse, token]);

  // Call this with a ref to a div, e.g. renderSignInButton(buttonRef.current)
  const renderSignInButton = useCallback(
    (el) => {
      if (scriptLoaded && el) {
        window.google.accounts.id.renderButton(el, { theme: "outline", size: "large" });
      }
    },
    [scriptLoaded]
  );

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    localStorage.removeItem("token");
    setScriptLoaded(false);
    window.google?.accounts.id.disableAutoSelect();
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
    <AuthContext.Provider value={{ user, token, scriptLoaded, renderSignInButton, logout, error }}>
      {children}
    </AuthContext.Provider>
  );
}
