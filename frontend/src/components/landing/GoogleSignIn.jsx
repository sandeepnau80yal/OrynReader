import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/auth";

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export default function GoogleSignIn() {
  const { signIn, signingIn, error } = useAuth();
  const container = useRef(null);
  const [status, setStatus] = useState("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!clientId) return;
    const target = container.current;
    const script = document.createElement("script");
    const timeout = setTimeout(unavailable, 12000);
    let active = true;

    function unavailable() {
      clearTimeout(timeout);
      setStatus("failed");
    }

    function render() {
      if (!active) return;
      clearTimeout(timeout);
      try {
        const google = window.google.accounts.id;
        google.initialize({ client_id: clientId, callback: signIn });
        google.renderButton(target, {
          theme: "outline", size: "large", shape: "pill", text: "continue_with", width: 244,
        });
        setStatus("ready");
      } catch {
        unavailable();
      }
    }

    if (window.google?.accounts?.id) {
      queueMicrotask(render);
    } else {
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.onerror = unavailable;
      script.onload = render;
      document.body.append(script);
    }

    return () => {
      active = false;
      clearTimeout(timeout);
      script.onload = script.onerror = null;
      script.remove();
      target.replaceChildren();
    };
  }, [signIn, attempt]);

  if (!clientId) return <p role="alert">Google sign-in is not configured for this site.</p>;

  return (
    <div className="landing-sign-in">
      <div ref={container} hidden={signingIn} />
      {status === "loading" && <span role="status">Loading Google sign-in…</span>}
      {signingIn && <span role="status">Signing in…</span>}
      {status === "failed" ? (
        <>
          <p role="alert">Google sign-in could not load. Check your connection and try again.</p>
          <button onClick={() => { setStatus("loading"); setAttempt(value => value + 1); }}>
            Retry Google sign-in
          </button>
        </>
      ) : error && <p role="alert">{error}</p>}
    </div>
  );
}
