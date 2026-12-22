import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.mjs?url";

GlobalWorkerOptions.workerSrc = worker;

export { getDocument };

export function paintPage(page, scale, density = 1) {
  const viewport = page.getViewport({ scale });
  // Bound the backing store on high-DPI displays and at high zoom.
  const ratio = Math.min(density, 2.5, Math.sqrt(16_000_000 / (viewport.width * viewport.height)));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(viewport.width * ratio));
  canvas.height = Math.max(1, Math.floor(viewport.height * ratio));
  canvas.style.width = `${viewport.width}px`;
  canvas.style.height = `${viewport.height}px`;
  const task = page.render({
    canvasContext: canvas.getContext("2d"),
    viewport,
    transform: [ratio, 0, 0, ratio, 0, 0],
  });
  return { canvas, task };
}
