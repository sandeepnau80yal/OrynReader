import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { getDocument, paintPage } from "../reader/pdf";
import { pdfPage, pdfPosition, turnPdf } from "../reader/pagination";

export function usePdfReader(fileUrl, initialLocation, onRelocated, double) {
  const container = useRef(null);
  const [pdf, setPdf] = useState(null);
  const [width, setWidth] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [target, setTarget] = useState(null);
  const [page, setPage] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    const loading = getDocument({ url: fileUrl });
    loading.promise.then(document => {
      if (!active) return;
      setPdf(document);
      setTarget(pdfPage(initialLocation, document.numPages));
    }).catch(() => {
      if (active) setError("Couldn’t open this PDF. Check the file or try again.");
    });
    return () => {
      active = false;
      loading.destroy();
    };
  }, [fileUrl, initialLocation]);

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const available = Math.floor(entry.contentRect.width);
      if (available > 0) setWidth(available);
    });
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!pdf || !width || !target) return;
    let active = true;
    const paints = [];

    async function render() {
      const position = pdfPosition(target, pdf.numPages, double);
      const numbers = position.end ? [position.current, position.end] : [position.current];
      const sources = await Promise.all(numbers.map(number => pdf.getPage(number)));
      if (!active) return;
      const gap = double ? 12 : 0;
      const pageWidth = double ? (width - gap) / 2 : width;
      for (const source of sources) {
        const fit = Math.min(1.4, pageWidth / source.getViewport({ scale: 1 }).width);
        paints.push(paintPage(source, fit * zoom, window.devicePixelRatio));
      }
      await Promise.all(paints.map(paint => paint.task.promise));
      if (!active) return;
      // Commit only a complete paint. Older tasks never touch the visible canvas.
      const wrap = container.current;
      if (!wrap) return;
      const sheet = document.createElement("div");
      sheet.className = "pdf-sheet";
      sheet.style.gap = `${gap}px`;
      sheet.dataset.pages = numbers.join("-");
      paints.forEach(({ canvas }, index) => {
        canvas.setAttribute("aria-label", `Page ${numbers[index]} of ${pdf.numPages}`);
        const paper = document.createElement("div");
        const folio = document.createElement("span");
        folio.className = "page-number";
        folio.setAttribute("aria-hidden", "true");
        folio.textContent = String(numbers[index]);
        paper.append(canvas, folio);
        sheet.appendChild(paper);
      });
      const changed = wrap.firstChild?.dataset.pages !== sheet.dataset.pages;
      wrap.replaceChildren(sheet);
      if (changed) {
        wrap.scrollTo(0, 0);
        setPage(position);
        onRelocated(`pdf:${target}`, position.percentage);
      }
      sources.forEach(source => source.cleanup());
    }

    render().catch(() => {
      if (active) setError("Couldn’t display this PDF page.");
    });

    return () => {
      active = false;
      paints.forEach(paint => paint.task.cancel());
    };
  }, [pdf, target, width, zoom, double, onRelocated]);

  return {
    container, page, error, zoom, setZoom,
    onPrev: () => setTarget(number => turnPdf(number, pdf.numPages, double, -1)),
    onNext: () => setTarget(number => turnPdf(number, pdf.numPages, double, 1)),
  };
}
