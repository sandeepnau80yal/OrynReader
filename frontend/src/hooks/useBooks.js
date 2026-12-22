import { useState, useEffect } from "react";
import { getBooks, deleteBook } from "../api/books";
import { useAuth } from "../context/auth";
import { uploadBookFile } from "../library/upload";
import { pendingProgress, waitForProgress } from "../reader/progress";

export function useBooks() {
  const { token } = useAuth();
  const [books, setBooks] = useState([]);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        await waitForProgress();
        const library = await getBooks(token, signal);
        if (signal.aborted) return;
        setBooks(library.map(book => {
          const draft = pendingProgress(book.id);
          if (!draft) return book;
          return { ...book, progressPercentage: Math.round(draft.percentage * 100), pending: true };
        }));
      } catch (err) {
        if (!signal.aborted) setError(err.message);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [token, attempt]);

  function refresh() {
    setError(null);
    setLoading(true);
    setAttempt(value => value + 1);
  }

  async function uploadBook(file) {
    setUploading(true);
    setError(null);
    try {
      const saved = await uploadBookFile(token, file, books);
      setBooks(previous => [...previous, saved]);
      return saved;
    } finally {
      setUploading(false);
    }
  }

  async function removeBook(bookId) {
    setError(null);
    try {
      await deleteBook(token, bookId);
      setBooks(previous => previous.filter(book => book.id !== bookId));
    } catch (err) {
      setError(err.message);
    }
  }

  return { books, loading, uploading, error, uploadBook, removeBook, refresh };
}
