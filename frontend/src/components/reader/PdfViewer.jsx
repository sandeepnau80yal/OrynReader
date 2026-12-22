import { useTheme } from "../../context/theme";
import { usePageKeys } from "../../hooks/usePageKeys";
import { usePdfReader } from "../../hooks/usePdfReader";
import ReaderFrame from "./ReaderFrame";

export default function PdfViewer({ fileUrl, initialProgress, onRelocated, onRetry, layout }) {
  const { pdfInverted, setPdfInverted } = useTheme();
  const { container, page, error, zoom, setZoom, onPrev, onNext } =
    usePdfReader(fileUrl, initialProgress?.location, onRelocated, layout.double);
  usePageKeys({ page, onPrev, onNext, disabled: Boolean(error) });

  const controls = (
    <>
      <button aria-pressed={pdfInverted} onClick={() => setPdfInverted(value => !value)}>
        Invert colors
      </button>
      <div className="control-group">
        <button onClick={() => setZoom(value => value - 0.25)} aria-label="Zoom out PDF" disabled={zoom <= 1}>
          −
        </button>
        <span className="control-value">{Math.round(zoom * 100)}%</span>
        <button onClick={() => setZoom(value => value + 0.25)} aria-label="Zoom in PDF" disabled={zoom >= 3}>
          +
        </button>
      </div>
    </>
  );

  return (
    <ReaderFrame
      controls={controls} layout={layout} loading={!page} error={error} onRetry={onRetry}
      page={page} onPrev={onPrev} onNext={onNext}
    >
      <div ref={container} className={`pdf-canvas-wrap${pdfInverted ? " pdf-inverted" : ""}`} />
    </ReaderFrame>
  );
}
