import ePub from "epubjs";

// Open the binary explicitly. Signed URLs don't always have a file extension.
export async function openEpub(buffer) {
  const book = ePub({ replacements: "blobUrl" });
  try {
    await book.open(buffer, "binary");
    await book.opened;
    if (!book.spine.first()) throw new Error("Empty book");
    return book;
  } catch {
    book.destroy();
    throw new Error("Couldn’t open this EPUB. Check the file or try again.");
  }
}

export function resumeTarget(book, location) {
  if (typeof location !== "string" || !location.startsWith("epubcfi(")) return;
  try {
    if (book.spine.get(location)) return location;
  } catch {
    // An invalid saved CFI must not leave the rendition waiting for a section.
  }
}
