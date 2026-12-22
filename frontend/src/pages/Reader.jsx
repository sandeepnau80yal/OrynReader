import { lazy, Suspense, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useAuth } from "../context/auth";
import { useReadingProgress } from "../hooks/useReadingProgress";
import { usePageLayout } from "../hooks/usePageLayout";
import { getReadUrl } from "../api/books";
import { getProgress } from "../api/progress";
import { pendingProgress, waitForProgress } from "../reader/progress";
import Header from "../components/layout/Header";
import "../styles/reader.css";

const EpubViewer = lazy(() => import("../components/reader/EpubViewer"));
const PdfViewer = lazy(() => import("../components/reader/PdfViewer"));

export default function Reader() {
  const { bookId } = useParams();
  const { token } = useAuth();
  const [attempt, setAttempt] = useState(0);
  return (
    <ReaderSession
      key={`${bookId}-${attempt}`}
      token={token}
      bookId={bookId}
      onRetry={() => setAttempt(value => value + 1)}
    />
  );
}

function ReaderSession({ token, bookId, onRetry }) {
  const [session, setSession] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      const [book, saved] = await Promise.all([
        getReadUrl(token, bookId, signal),
        waitForProgress(bookId).then(() => getProgress(token, bookId, signal)),
      ]);
      if (!book?.url || !["epub", "pdf"].includes(book.format)) {
        throw new Error("This book has no supported reading format.");
      }
      if (!signal.aborted) setSession({ book, saved, pending: pendingProgress(bookId) });
    }
    load().catch(err => {
      if (!signal.aborted) setError(err.message);
    });
    return () => controller.abort();
  }, [token, bookId]);

  const loading = <p className="reader-loading" role="status">Opening your book…</p>;
  return (
    <div className="reader-page">
      <Header showHome title={session?.book.title} />
      {error ? (
        <p role="alert" className="reader-error">{error} <button onClick={onRetry}>Retry</button></p>
      ) : session ? (
        <Suspense fallback={loading}>
          <ReadingView {...session} token={token} bookId={bookId} onRetry={onRetry} />
        </Suspense>
      ) : loading}
    </div>
  );
}

function ReadingView({ book, saved, pending, token, bookId, onRetry }) {
  const { onRelocated, failed, retry } = useReadingProgress(token, bookId, saved, pending);
  const layout = usePageLayout();
  const Viewer = book.format === "epub" ? EpubViewer : PdfViewer;

  return (
    <>
      <Viewer
        layout={layout}
        fileUrl={book.url}
        initialProgress={pending ?? saved}
        onRelocated={onRelocated}
        onRetry={onRetry}
      />
      {failed && (
        <div role="alert" className="save-error">
          Progress hasn’t synced. <button onClick={retry}>Retry save</button>
        </div>
      )}
    </>
  );
}
