import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

function BookCover({ book }) {
  const [failed, setFailed] = useState(false);
  const image = useRef(null);
  useEffect(() => {
    if (!book.cover || failed) return;
    const url = URL.createObjectURL(book.cover);
    image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [book.cover, failed]);

  return (
    <div className="book-cover" aria-hidden="true">
      {!failed && (book.coverUrl || book.cover) ? (
        <img ref={image} src={book.coverUrl || undefined} alt="" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <div className="book-cover__placeholder">{book.title?.[0]?.toUpperCase() || "?"}</div>
      )}
    </div>
  );
}

function BookActions({ book, onDelete }) {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const trigger = useRef(null);
  const actions = useRef(null);

  useEffect(() => {
    if (!open) return;
    function dismiss(event) {
      if (!actions.current.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  async function remove() {
    setOpen(false);
    if (!window.confirm(`Delete "${book.title}" from your library?`)) return;
    setDeleting(true);
    await onDelete(book.id);
    setDeleting(false);
  }

  return (
    <div
      className="book-actions" ref={actions}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={event => {
        if (event.key === "Escape") {
          setOpen(false);
          trigger.current.focus();
        }
      }}
    >
      <button
        className="three-dots" ref={trigger} disabled={deleting}
        aria-label={`Actions for ${book.title}`} aria-expanded={open}
        onClick={() => setOpen(value => !value)}
      >⋮</button>
      {open && (
        <div className="book-menu">
          <button onClick={remove}>Delete {book.format.toUpperCase()}</button>
        </div>
      )}
    </div>
  );
}

export default function BookCard({ book, onDelete }) {
  const percentage = Math.min(100, Math.max(0, book.progressPercentage || 0));
  return (
    <article className="book-card">
      <BookCover book={book} />
      <div className="book-meta">
        <h2><Link className="book-title-link" to={`/reader/${book.id}`}>{book.title}</Link></h2>
        <p>{book.author} · {book.format.toUpperCase()}</p>
        <div className="book-progress">
          <div className="book-progress__track" aria-hidden="true">
            <span style={{ width: `${percentage}%` }} />
          </div>
          <span className="book-progress__value">{percentage}% read{book.pending && " · Not synced"}</span>
        </div>
      </div>
      <BookActions book={book} onDelete={onDelete} />
    </article>
  );
}
