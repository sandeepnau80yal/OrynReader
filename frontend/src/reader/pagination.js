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

export function sectionPageCount(start) {
  return Math.max(1, start.displayed.total || 1);
}

// Keep unknown offsets blank on a direct jump until the preceding chapters
// have been measured. Never present the chapter's first page as book page 1.
export function epubPosition(location, sections, generated, { fixed, anchor, counts } = {}) {
  const { start, atStart = false, atEnd = false } = location;
  const index = sections.filter(section => section.index < start.index).length;
  const length = fixed ? 1 : sectionPageCount(start);
  const local = Math.min(length, Math.max(1, start.displayed.page || 1));
  let offset = 0;
  let total = 0;
  for (const section of sections) {
    const count = fixed ? 1 : section.index === start.index ? length : counts?.get(section.index);
    if (count == null) {
      total = null;
      if (section.index < start.index) offset = null;
      break;
    }
    if (section.index < start.index) offset += count;
    total += count;
  }
  const current = offset == null ? null : offset + local;
  const estimate = (index + (local - 1) / length) / Math.max(1, sections.length);
  const fraction = Number.isFinite(generated) && generated > 0 ? generated : estimate;
  const firstPosition = atStart && (!anchor || anchor === start.cfi);
  const percentage = atEnd ? 1 : firstPosition ? 0 : Math.min(0.99, fraction);
  return { current, total, atStart, atEnd, percentage };
}
