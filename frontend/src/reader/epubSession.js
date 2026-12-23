import { chaptersFor, currentChapter } from "./chapters";
import { resumeTarget } from "./epub";
import { selectionFrom, styleContents } from "./epubAppearance";
import { epubPosition, sectionPageCount } from "./pagination";
import { createPageIndex } from "./epubPageIndex";

// Own all epub.js callbacks and measurements for exactly one open book.
export function createEpubSession(book, viewer, initial, appearance, events) {
  const sections = book.spine.spineItems;
  const linear = sections.filter(section => section.linear);
  const fixed = book.packaging.metadata.layout === "pre-paginated" || book.displayOptions?.fixedLayout === "true";
  const rendition = book.renderTo(viewer, {
    width: viewer.clientWidth, height: viewer.clientHeight,
    spread: "none", flow: "paginated",
  });

  let disposed = false;
  let location;
  let anchor = resumeTarget(book, initial?.location);
  let preserveAnchor = Boolean(anchor);
  let chapters = [];
  let indexed = false;
  let resizeFrame;
  const pageIndex = fixed ? null : createPageIndex(linear, rendition, report);

  function report() {
    if (disposed || !location || !anchor) return;
    const fraction = indexed ? book.locations.percentageFromCfi(anchor) : null;
    const contents = rendition.getContents()[0];
    if (!contents || contents.sectionIndex !== location.start.index) return;
    const counts = pageIndex?.forLayout(
      appearance, location.start.index, sectionPageCount(location.start)
    );
    const page = epubPosition(location, linear, fraction, { fixed, anchor, counts });
    // A long book can take many seconds to index. Don't replace its saved
    // percentage with a provisional estimate just because it was reopened.
    if (!indexed && anchor === initial?.location && Number.isFinite(initial.percentage) && !page.atEnd) {
      page.percentage = initial.percentage;
    }
    const active = currentChapter(chapters, location.start.index, contents, viewer);
    events.onPage(page, active, anchor);
  }

  function updateAppearance(next) {
    const reflow = !fixed && appearance.fontSize !== next.fontSize;
    appearance = next;
    if (reflow) preserveAnchor = true;
    rendition.getContents().forEach(contents => styleContents(contents, appearance, fixed));
    if (reflow && anchor) {
      rendition.display(anchor).catch(events.onError);
    }
  }

  function resize() {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      const { clientWidth, clientHeight } = viewer;
      if (disposed || !location || !clientWidth || !clientHeight) return;
      if (clientWidth === rendition.settings.width && clientHeight === rendition.settings.height) return;
      // The Full page toggle and a window resize both change the paper width.
      // Resize the single column around the saved text location in either case.
      preserveAnchor = true;
      rendition.resize(clientWidth, clientHeight, anchor);
    });
  }

  const observer = new ResizeObserver(resize);
  rendition.hooks.content.register(contents => {
    styleContents(contents, appearance, fixed);
    contents.on("linkClicked", () => { preserveAnchor = false; });
  });
  rendition.on("selected", (_, contents) => {
    if (!disposed) events.onSelection(selectionFrom(contents));
  });
  rendition.on("displayerror", events.onError);
  rendition.on("relocated", next => {
    if (disposed || !next?.start?.cfi) return;
    // A reflow can emit several relocations. Keep the exact CFI until the reader navigates.
    const changedSection = location && location.start.index !== next.start.index;
    const changedPage = location && location.start.displayed.page !== next.start.displayed.page;
    if (!anchor || (!preserveAnchor && (changedSection || changedPage))) {
      anchor = next.start.cfi;
    }
    if (!location) observer.observe(viewer);
    location = next;
    events.onSelection(null);
    report();
  });

  book.loaded.navigation.then(navigation => {
    if (disposed) return;
    chapters = chaptersFor(navigation?.toc ?? [], sections);
    events.onContents(chapters);
    report();
  });

  const attached = new Promise(resolve => rendition.on("attached", resolve));
  attached.then(() => {
    if (disposed) return;
    // Book metadata can override the initial setting when epub.js starts.
    rendition.spread("none");
    rendition.display(anchor).catch(events.onError);
  });
  // Generate only after opening the spine. Image-only books keep the estimate.
  const indexing = book.locations.generate(1000).then(locations => {
    if (disposed) return;
    indexed = locations.length > 1;
    report();
  }).catch(() => { /* Section-based estimates remain available. */ });

  function navigate(action) {
    if (disposed || !location) return;
    preserveAnchor = false;
    action().catch(events.onError);
  }

  return {
    rendition, fixed, updateAppearance,
    onNext: () => navigate(() => rendition.next()),
    onPrev: () => navigate(() => rendition.prev()),
    goTo: href => navigate(() => rendition.display(href)),
    destroy() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(resizeFrame);
      observer.disconnect();
      const measuring = pageIndex?.destroy();
      // epub.js 0.3 shares Section objects between the viewer and location
      // generator. Stop queued work, but let an in-flight load use its hooks
      // before book.destroy() clears them.
      book.locations.q.clear();
      if (rendition.manager?.rendered) {
        rendition.q.clear();
        rendition.clear();
      }
      Promise.all([attached, indexing, measuring]).then(() => book.destroy());
    },
  };
}
