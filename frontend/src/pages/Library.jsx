import Header from "../components/layout/Header";
import BookCard from "../components/library/BookCard";
import UploadButton from "../components/library/UploadButton";
import { useBooks } from "../hooks/useBooks";
import { usePreference } from "../hooks/usePreference";
import "../styles/library.css";

export default function Library() {
  const { books, loading, uploading, error, uploadBook, removeBook, refresh } = useBooks();
  const [view, setView] = usePreference("oryn-library-view", "grid", value => value === "list" ? "list" : "grid");
  const nextView = view === "grid" ? "list" : "grid";

  return (
    <>
      <Header showLogout />
      <main className="library">
        <div className="library-toolbar">
          <h1>Your library</h1>
          <button className="view-toggle" onClick={() => setView(nextView)} aria-label={`Switch to ${nextView} view`}>
            <span aria-hidden="true">{nextView === "list" ? "☷" : "▦"}</span>
            {nextView === "list" ? " List view" : " Grid view"}
          </button>
          <UploadButton onUpload={uploadBook} uploading={uploading} disabled={loading || Boolean(error)} />
        </div>
        {loading && <p className="library-loading" role="status">Loading your library…</p>}
        {error && <p className="library-error" role="alert">{error} <button onClick={refresh}>Retry</button></p>}
        {!loading && !error && !books.length && (
          <p className="library-empty">Your library is empty. Add a book to start reading.</p>
        )}
        <section aria-label="Books" className={`book-list book-list--${view}`}>
          {books.map(book => <BookCard key={book.id} book={book} onDelete={removeBook} />)}
        </section>
      </main>
    </>
  );
}
