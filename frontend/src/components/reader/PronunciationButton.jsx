import { useEffect, useRef, useState } from "react";
import { pronounce } from "../../reader/pronunciation";

export default function PronunciationButton({ word, urls }) {
  const active = useRef(null);
  const [status, setStatus] = useState("idle");
  const busy = ["loading", "playing", "speaking"].includes(status);

  useEffect(() => () => active.current?.abort(), []);

  async function togglePlayback() {
    if (busy) {
      active.current?.abort();
      setStatus("idle");
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    try {
      await pronounce(word, urls, controller.signal, setStatus);
      if (!controller.signal.aborted) setStatus("idle");
    } catch {
      if (!controller.signal.aborted) setStatus("failed");
    }
  }

  return (
    <div className="pronunciation">
      <button onClick={togglePlayback} aria-label={busy ? "Stop pronunciation" : `Pronounce ${word}`}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
          {busy ? <rect x="6" y="6" width="12" height="12" fill="currentColor" /> :
            <path d="M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14" />}
        </svg>
        {busy ? "Stop" : "Listen"}
      </button>
      <span role="status">
        {status === "loading" && "Loading…"}
        {status === "speaking" && "Device voice"}
        {status === "failed" && "Pronunciation unavailable. Try again."}
      </span>
    </div>
  );
}
