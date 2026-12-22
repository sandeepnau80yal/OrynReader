import { useState } from "react";
import { themes, useTheme } from "../../context/theme";
import { useEpubReader } from "../../hooks/useEpubReader";
import { usePageKeys } from "../../hooks/usePageKeys";
import { usePreference } from "../../hooks/usePreference";
import DictionaryPopup from "./DictionaryPopup";
import ReaderControls from "./ReaderControls";
import ReaderFrame from "./ReaderFrame";
import ContentsDialog from "./ContentsDialog";

export default function EpubViewer({ fileUrl, initialProgress, onRelocated, onRetry, layout }) {
  const { theme: siteTheme } = useTheme();
  const [theme, setTheme] = usePreference("oryn-reader-theme", siteTheme, value => themes.find(t => t === value));
  const [fontSize, setFontSize] = usePreference("oryn-font-size", 100,
    value => Number(value) >= 50 && Number(value) <= 200 ? Math.round(Number(value) / 10) * 10 : null);
  const [open, setOpen] = useState(false);

  const { container, session, metadata, chapters, page, active, selection, clearSelection, error } =
    useEpubReader(fileUrl, initialProgress, onRelocated, theme, fontSize, layout.double);
  const { onPrev, onNext, rendition, fixed } = session ?? {};
  usePageKeys({ page, onPrev, onNext, rendition, disabled: open || Boolean(error), onEscape: clearSelection });

  const controls = (
    <ReaderControls
      theme={theme} setTheme={setTheme} fontSize={fontSize} setFontSize={setFontSize}
      ready={Boolean(page)} fixed={fixed} onOpen={() => { clearSelection(); setOpen(true); }}
    />
  );

  return (
    <ReaderFrame
      controls={controls} layout={layout} loading={!page} error={error} onRetry={onRetry}
      page={page} onPrev={onPrev} onNext={onNext}
    >
      <div ref={container} id="viewer" data-theme={theme} data-spread={layout.double} />
      {open && (
        <ContentsDialog
          metadata={metadata} chapters={chapters} active={active}
          goTo={session.goTo} onClose={() => setOpen(false)}
        />
      )}
      {selection && <DictionaryPopup selection={selection} onClose={clearSelection} />}
    </ReaderFrame>
  );
}
