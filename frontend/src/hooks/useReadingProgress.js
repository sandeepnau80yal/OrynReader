import { useEffect, useState } from "react";
import { saveProgress } from "../api/progress";
import { createProgressWriter } from "../reader/progress";

export function useReadingProgress(token, bookId, saved, pending) {
  const [failed, setFailed] = useState(false);
  const [writer] = useState(() => createProgressWriter(
    bookId, saved,
    ({ location, percentage }) => saveProgress(token, bookId, location, percentage),
    setFailed,
  ));

  useEffect(() => {
    if (pending) writer.update(pending.location, pending.percentage);

    function onVisibilityChange() {
      if (document.hidden) writer.flush();
    }
    window.addEventListener("pagehide", writer.flush);
    window.addEventListener("online", writer.flush);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", writer.flush);
      window.removeEventListener("online", writer.flush);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      writer.flush();
    };
  }, [writer, pending]);

  return { onRelocated: writer.update, failed, retry: writer.flush };
}
