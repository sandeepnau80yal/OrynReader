import { styleContents } from "./epubAppearance";

// Use the same sandbox, layout, assets and type settings as the visible view.
// A private Section keeps locations.generate() from unloading our document.
async function measureSection(section, rendition, appearance, signal) {
  const copy = new section.constructor({ ...section, linear: "yes" }, section.hooks);
  const view = rendition.manager.createView(copy);
  // A chapter with vertical writing can change the view's pagination axis.
  // Its measurements must never mutate the live layout.
  view.setLayout(Object.create(view.layout));
  const host = view.element;
  host.inert = true;
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = "position:fixed;inset:0 auto auto 0;visibility:hidden;pointer-events:none;overflow:hidden";
  document.body.append(host);
  let timeout;
  try {
    const loaded = view.display(rendition.manager.request);
    const limit = new Promise((_, reject) => {
      timeout = setTimeout(() => reject(new Error("Section measurement timed out")), 10000);
    });
    await Promise.race([loaded, limit]);
    if (signal.aborted) return;
    await rendition.adjustImages(view.contents);
    styleContents(view.contents, appearance, false);
    await Promise.race([view.document.fonts?.ready, limit]);
    const vertical = view.settings.axis === "vertical";
    const extent = vertical ? view.contents.textHeight() : view.contents.textWidth();
    const size = vertical ? view.layout.height : view.layout.pageWidth;
    return Math.max(1, Math.ceil(extent / size));
  } finally {
    clearTimeout(timeout);
    view.destroy();
    host.remove();
    copy.unload();
  }
}

export function createPageIndex(sections, rendition, notify) {
  // Reuse counts when the reader returns to a previous page width or text size.
  const cache = new Map();
  let active;
  let cursor = 0;
  let currentIndex;
  let frame;
  let running;
  let disposed = false;

  function skipKnown() {
    while (cursor < sections.length && active.counts.has(sections[cursor].index)) cursor++;
  }

  function schedule() {
    if (disposed || running || frame) return;
    skipKnown();
    if (cursor === sections.length) return;
    frame = requestAnimationFrame(async () => {
      frame = null;
      const section = sections[cursor++];
      const { counts, appearance, controller } = active;
      if (!counts.has(section.index)) {
        running = measureSection(section, rendition, appearance, controller.signal);
        // A broken spine item must not prevent later chapters from being read.
        const count = await running.catch(() => 1);
        running = null;
        if (!controller.signal.aborted && !counts.has(section.index)) {
          counts.set(section.index, count);
          skipKnown();
          // Avoid re-rendering the reader for every preceding chapter on resume.
          const offsetReady = section.index < currentIndex && sections[cursor]?.index > currentIndex;
          if (offsetReady || cursor === sections.length) notify();
        }
      }
      schedule();
    });
  }

  return {
    forLayout(appearance, index, visibleCount) {
      const { width, height } = rendition.manager.layout;
      const key = [width, height, appearance.fontSize].join(":");
      if (active?.key !== key) {
        active?.controller.abort();
        const counts = cache.get(key) ?? new Map();
        cache.delete(key);
        cache.set(key, counts);
        if (cache.size > 4) cache.delete(cache.keys().next().value);
        active = { key, counts, appearance, controller: new AbortController() };
        cursor = 0;
      }
      currentIndex = index;
      active.counts.set(index, visibleCount);
      schedule();
      return active.counts;
    },
    destroy() {
      disposed = true;
      active?.controller.abort();
      cancelAnimationFrame(frame);
      return running?.catch(() => {});
    },
  };
}
