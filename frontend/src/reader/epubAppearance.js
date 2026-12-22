const colors = {
  dark: { paper: "#181614", ink: "#f3ece0", link: "#efba5d" },
  light: { paper: "#fffefa", ink: "#221d15", link: "#885015" },
  sepia: { paper: "#f4ecd8", ink: "#3d3429", link: "#8e4520" },
};

export function styleContents(contents, { theme, fontSize }, fixedLayout) {
  const { document } = contents;
  const { paper, ink, link } = colors[theme];
  let style = document.getElementById("oryn-appearance");
  if (!style) {
    style = document.createElement("style");
    style.id = "oryn-appearance";
    document.head.appendChild(style);
  }
  style.textContent = `
    html, body { background: ${paper} !important; color: ${ink} !important; }
    a, a:visited { color: ${link} !important; }
    ${fixedLayout ? "" : `
      body {
        font: ${fontSize}%/1.65 Georgia, "Times New Roman", serif !important;
        overflow-wrap: anywhere;
      }
      p, li, blockquote, h1, h2, h3, h4, h5, h6 {
        color: inherit !important;
        background-color: transparent !important;
      }
      pre { white-space: pre-wrap; }
    `}
  `;
  // Recalculate the column count before navigating to a CFI or the previous section.
  contents.resizeCheck();
}

export function selectionFrom(contents) {
  const selection = contents.window.getSelection();
  const text = selection?.toString().trim();
  if (!text || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0).getBoundingClientRect();
  const frame = contents.window.frameElement.getBoundingClientRect();
  const above = frame.top + range.bottom > window.innerHeight / 2;
  return {
    text,
    anchor: {
      left: frame.left + range.left + range.width / 2,
      top: frame.top + (above ? range.top - 10 : range.bottom + 10),
      above,
    },
  };
}
