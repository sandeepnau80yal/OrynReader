import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { openEpub } from "../reader/epub";
import { createEpubSession } from "../reader/epubSession";

export function useEpubReader(fileUrl, initialProgress, onRelocated, theme, fontSize, double) {
  const container = useRef(null);
  const [session, setSession] = useState(null);
  const [metadata, setMetadata] = useState({});
  const [chapters, setChapters] = useState([]);
  const [position, setPosition] = useState({});
  const [selection, setSelection] = useState(null);
  const [error, setError] = useState(null);
  const getAppearance = useEffectEvent(() => ({ theme, fontSize, double }));

  // Disconnect both the viewer and iframe observers before React removes the DOM.
  useLayoutEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let reader;
    function fail() {
      if (!signal.aborted) setError("Couldn’t display this EPUB. Check the file or try again.");
    }
    function dispose() {
      clearTimeout(timeout);
      controller.abort();
      reader?.destroy();
    }
    function onPageHide(event) {
      if (!event.persisted) dispose();
    }
    const timeout = setTimeout(() => {
      fail();
      dispose();
    }, 45000);

    async function load() {
      const response = await fetch(fileUrl, { signal });
      if (!response.ok) throw new Error("Book unavailable");
      const book = await openEpub(await response.arrayBuffer());
      if (signal.aborted) {
        book.destroy();
        return;
      }
      setMetadata(book.packaging.metadata);
      reader = createEpubSession(book, container.current, initialProgress, getAppearance(), {
        onSelection: setSelection,
        onContents: setChapters,
        onError: fail,
        onPage(page, active, cfi) {
          clearTimeout(timeout);
          setPosition({ page, active });
          onRelocated(cfi, page.percentage);
        },
      });
      setSession(reader);
    }
    load().catch(fail);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      dispose();
    };
  }, [fileUrl, initialProgress, onRelocated]);

  useLayoutEffect(() => {
    if (!error) session?.updateAppearance({ theme, fontSize, double });
  }, [fontSize, theme, double, session, error]);

  return {
    container, session, metadata, chapters, ...position, error, selection,
    clearSelection: () => setSelection(null),
  };
}
