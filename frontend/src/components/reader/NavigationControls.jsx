export default function NavigationControls({ page, onPrev, onNext, disabled }) {
  return (
    <nav className="navigation-controls" aria-label="Page navigation">
      <button className="nav-btn" onClick={onPrev} disabled={disabled || !page || page.atStart}>
        ← Previous
      </button>
      <span className="page-position" aria-live="polite" aria-atomic="true">
        {page && (
          <>
            <span>
              {page.section && (page.end ? "Section pages " : "Section page ")}
              {page.current}{page.end && `–${page.end}`} / {page.total}
            </span>
            <span className="page-percentage">{Math.round(page.percentage * 100)}% read</span>
          </>
        )}
      </span>
      <button className="nav-btn" onClick={onNext} disabled={disabled || !page || page.atEnd}>
        Next →
      </button>
    </nav>
  );
}
