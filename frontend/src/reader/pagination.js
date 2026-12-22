export function pdfPage(location, total) {
  const match = /^pdf:(\d+)$/.exec(location);
  const page = match ? Number(match[1]) : 1;
  return Math.max(1, Math.min(total, page));
}

export function pdfPosition(target, total, double = false) {
  const current = double && target % 2 === 0 ? target - 1 : target;
  const last = double ? Math.min(current + 1, total) : current;
  return {
    current, total, ...(last > current && { end: last }),
    atStart: current === 1, atEnd: last === total, percentage: last / total,
  };
}

export function turnPdf(target, total, double, direction) {
  const { current } = pdfPosition(target, total, double);
  const next = current + direction * (double ? 2 : 1);
  return next < 1 || next > total ? target : next;
}

// epub.js counts reflowable pages within a spine item, never across the book.
export function epubPosition(location, sections, generated, { fixed, columns, anchor } = {}) {
  const { start, atStart = false, atEnd = false } = location;
  const index = sections.filter(section => section.index < start.index).length;
  const padded = Math.max(1, start.displayed.total || 1);
  const sectionPages = columns > 0 && columns === padded - 1 ? columns : padded;
  const total = fixed ? sections.length : sectionPages;
  const current = fixed ? index + 1 : Math.min(total, Math.max(1, start.displayed.page || 1));
  const last = fixed
    ? sections.findIndex(section => section.index === location.end?.index) + 1
    : Math.min(total, location.end?.displayed?.page || current);
  const estimate = (index + (fixed ? 0 : (current - 1) / total)) / Math.max(1, sections.length);
  const fraction = Number.isFinite(generated) && generated > 0 ? generated : estimate;
  const firstPosition = atStart && (!anchor || anchor === start.cfi);
  const percentage = atEnd ? 1 : firstPosition ? 0 : Math.min(0.99, fraction);
  return { section: !fixed, current, total, ...(last > current && { end: last }), atStart, atEnd, percentage };
}
