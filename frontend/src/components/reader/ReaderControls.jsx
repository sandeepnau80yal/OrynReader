export default function ReaderControls({ fontSize, setFontSize, theme, setTheme, fixed, onOpen, ready }) {
  return (
    <>
      <button className="menu-btn" onClick={onOpen} aria-label="Open table of contents" disabled={!ready}>
        ☰ <span>Contents</span>
      </button>
      {!fixed && (
        <div className="control-group">
          <button onClick={() => setFontSize(size => size - 10)} disabled={!ready || fontSize <= 50}
            aria-label="Decrease font size">A−</button>
          <span className="control-value">{fontSize}%</span>
          <button onClick={() => setFontSize(size => size + 10)} disabled={!ready || fontSize >= 200}
            aria-label="Increase font size">A+</button>
        </div>
      )}
      <label className="control-group">
        <span>Page theme</span>
        <select aria-label="Page theme" value={theme} onChange={event => setTheme(event.target.value)}>
          <option value="dark">Dark</option>
          <option value="light">Light</option>
          <option value="sepia">Sepia</option>
        </select>
      </label>
    </>
  );
}
