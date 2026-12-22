import { chaptersFor, currentChapter } from "./chapters";
import { resumeTarget } from "./epub";
import { selectionFrom, styleContents } from "./epubAppearance";
import { epubPosition } from "./pagination";

// Own all epub.js callbacks and measurements for exactly one open book.
export function createEpubSession(book, viewer, initial, appearance, events) {
  const sections = book.spine.spineItems;
  const linear = sections.filter(section => section.linear);
  const fixed = book.packaging.metadata.layout === "pre-paginated" || book.displayOptions?.fixedLayout === "true";
  const rendition = book.renderTo(viewer, {
    width: viewer.clientWidth, height: viewer.clientHeight,
    spread: appearance.double ? "auto" : "none", minSpreadWidth: 1, flow: "paginated",
  });

  let disposed = false;
  let location;
  let anchor = resumeTarget(book, initial?.location);
  let reflowing = false;
  let chapters = [];
  let indexed = false;
  let resizeFrame;

  function report() {
    if (disposed || !location || !anchor) return;
    const fraction = indexed ? book.locations.percentageFromCfi(anchor) : null;
    const contents = rendition.getContents()[0];
    // EPUB.js pads the last spread of an odd-length chapter with a blank column.
    const columns = !fixed && appearance.double && contents
      ? Math.ceil(contents.textWidth() / (viewer.clientWidth / 2))
      : null;
    const page = epubPosition(location, linear, fraction, { fixed, columns, anchor });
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
    const layoutChanged = next.double !== appearance.double;
    appearance = next;
    if (layoutChanged && location) resize();
    rendition.getContents().forEach(contents => styleContents(contents, appearance, fixed));
    if (reflow && anchor) {
      reflowing = true;
      rendition.display(anchor).catch(events.onError);
    }
  }

  function resize() {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      const { clientWidth, clientHeight } = viewer;
      if (disposed || !location || !clientWidth || !clientHeight) return;
      const spread = appearance.double ? "auto" : "none";
      const layoutChanged = rendition.settings.spread !== spread;
      const sizeChanged = clientWidth !== rendition.settings.width || clientHeight !== rendition.settings.height;
      if (!layoutChanged && !sizeChanged) return;
      reflowing = true;
      if (layoutChanged) rendition.spread(spread, 1);
      if (sizeChanged) rendition.resize(clientWidth, clientHeight, anchor);
      else rendition.display(anchor).catch(events.onError);
    });
  }

  const observer = new ResizeObserver(resize);
  rendition.hooks.content.register(contents => styleContents(contents, appearance, fixed));
  rendition.on("selected", (_, contents) => {
    if (!disposed) events.onSelection(selectionFrom(contents));
  });
  rendition.on("displayerror", events.onError);
  rendition.on("relocated", next => {
    if (disposed || !next?.start?.cfi) return;
    // Retain the exact reading anchor across reflow, even when a larger page
    // now starts several paragraphs earlier. Navigation sets a new anchor.
    const changedSection = location && location.start.index !== next.start.index;
    const changedPage = location && location.start.displayed.page !== next.start.displayed.page;
    if (!anchor || changedSection || (changedPage && !reflowing)) {
      anchor = next.start.cfi;
    }
    reflowing = false;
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
    rendition.spread(appearance.double ? "auto" : "none", 1);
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
    reflowing = false;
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
      // epub.js 0.3 shares Section objects between the viewer and location
      // generator. Stop queued work, but let an in-flight load use its hooks
      // before book.destroy() clears them.
      book.locations.q.clear();
      if (rendition.manager?.rendered) {
        rendition.q.clear();
        rendition.clear();
      }
      Promise.all([attached, indexing]).then(() => book.destroy());
    },
  };
}
