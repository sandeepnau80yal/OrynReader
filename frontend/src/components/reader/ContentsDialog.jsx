import { useEffect, useRef } from "react";

export default function ContentsDialog({ metadata, chapters, active, goTo, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" });
    return () => dialog.close();
  }, []);

  return (
    <dialog
      className="sidebar"
      aria-label="Table of contents"
      ref={ref}
      onCancel={onClose}
      onClick={event => {
        if (event.clientX > ref.current.getBoundingClientRect().right) onClose();
      }}
    >
      <div className="sidebar-header">
        <button aria-label="Close table of contents" onClick={onClose}>×</button>
        <h2>{metadata.title || "Untitled book"}</h2>
        {metadata.creator && <p>{metadata.creator}</p>}
        <p>{[metadata.publisher, metadata.language].filter(Boolean).join(" · ")}</p>
      </div>
      <h3>Contents</h3>
      <ol className="chapter-list">
        {!chapters.length && <li>No contents available</li>}
        {chapters.map(({ label, href, depth }, index) => (
          <li key={index}>
            <button
              disabled={!href}
              aria-current={href && href === active ? "location" : undefined}
              style={{ paddingInlineStart: `${0.6 + depth * 0.75}rem` }}
              onClick={() => {
                goTo(href);
                onClose();
              }}
            >
              {label || `Section ${index + 1}`}
            </button>
          </li>
        ))}
      </ol>
    </dialog>
  );
}
