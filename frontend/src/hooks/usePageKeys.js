import { useEffect, useEffectEvent } from "react";

export function usePageKeys({ page, onPrev, onNext, onEscape, rendition, disabled }) {
  const handleKey = useEffectEvent(event => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (event.key === "Escape") {
      onEscape?.();
      return;
    }
    if (disabled || !page || event.target?.isContentEditable ||
        event.target?.closest?.("select, input, textarea, audio, video, [role=slider]")) return;

    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      if (event.key === "ArrowLeft" && !page.atStart) onPrev();
      if (event.key === "ArrowRight" && !page.atEnd) onNext();
    }
  });

  useEffect(() => {
    const listener = event => handleKey(event);
    window.addEventListener("keydown", listener);
    rendition?.on("keydown", listener);
    return () => {
      window.removeEventListener("keydown", listener);
      rendition?.off("keydown", listener);
    };
  }, [rendition]);
}
