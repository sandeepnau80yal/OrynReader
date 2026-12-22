function normalize(href) {
  try {
    return decodeURIComponent(href).replace(/\\/g, "/").replace(/^(\.\.?\/)+/, "");
  } catch {
    return href;
  }
}

export function chaptersFor(items, sections, depth = 0) {
  return items.flatMap(({ href = "", label, subitems }) => {
    const [path, fragment] = (href || "").split("#");
    const target = normalize(path);
    const section = sections.find(item => normalize(item.href) === target)
      ?? sections.find(item => normalize(item.href).endsWith(`/${target}`));
    return [
      {
        label: label?.trim(), depth, index: section?.index, fragment,
        href: section ? section.href + (fragment ? `#${fragment}` : "") : null,
      },
      ...chaptersFor(subitems || [], sections, depth + 1),
    ];
  });
}

export function currentChapter(chapters, index, contents, viewer) {
  const matches = chapters.filter(chapter => chapter.index === index);
  // Several TOC entries may point at headings inside the same spine item.
  const frame = contents?.window.frameElement;
  if (matches.length > 1 && frame) {
    const right = viewer.getBoundingClientRect().right;
    const offset = frame.getBoundingClientRect().left;
    const visible = matches.findLast(chapter => {
      if (!chapter.fragment) return true;
      const heading = contents.document.getElementById(normalize(chapter.fragment));
      return heading && offset + heading.getBoundingClientRect().left < right;
    });
    if (visible) return visible.href;
  }
  return matches[0]?.href ?? null;
}
