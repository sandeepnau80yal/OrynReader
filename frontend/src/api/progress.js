import request from "./client";

// Returns null if there's no saved progress yet for this book.
export const getProgress = (token, bookId, signal) =>
  request(`/books/${bookId}/progress`, { token, signal });

export const saveProgress = (token, bookId, location, percentage) =>
  request(`/books/${bookId}/progress`, {
    method: "PUT",
    keepalive: true,
    signal: AbortSignal.timeout(15000),
    token,
    body: { location, percentage },
  });
