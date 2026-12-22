import NavigationControls from "./NavigationControls";

export default function ReaderFrame({ controls, layout, loading, error, onRetry, page, onPrev, onNext, children }) {
  return (
    <main className="reader-wrapper">
      <div className="reader-controls">
        {controls}
        {layout.available && (
          <button className="layout-toggle" onClick={layout.toggle} disabled={loading || Boolean(error)}
            aria-label={layout.double ? "Switch to single page" : "Switch to two pages"}>
            <svg width="20" height="18" viewBox="0 0 20 18" fill="none" stroke="currentColor" aria-hidden="true">
              {layout.double ? <rect x="4" y="1" width="12" height="16" rx="1.5" /> : (
                <><rect x="1" y="2" width="8" height="14" rx="1" /><rect x="11" y="2" width="8" height="14" rx="1" /></>
              )}
            </svg>
            {layout.double ? "Single page" : "Two pages"}
          </button>
        )}
      </div>
      <div className="reader-content" aria-busy={loading && !error}>
        {children}
        {error ? (
          <div className="reader-overlay" role="alert">
            <p>{error}</p>
            <button onClick={onRetry}>Retry</button>
          </div>
        ) : loading && (
          <div className="reader-overlay" role="status">
            <div className="loading-spinner" />
            Loading content…
          </div>
        )}
      </div>
      <NavigationControls page={page} onPrev={onPrev} onNext={onNext} disabled={Boolean(error || loading)} />
    </main>
  );
}
