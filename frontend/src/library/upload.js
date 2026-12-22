import { createBook, getUploadUrl } from "../api/books";

async function epubDetails(file) {
  const { openEpub } = await import("../reader/epub");
  const book = await openEpub(await file.arrayBuffer());
  try {
    const { title, creator } = book.packaging.metadata;
    const url = await book.coverUrl();
    const cover = url ? await fetch(url).then(response => response.blob()) : null;
    if (url) URL.revokeObjectURL(url);
    return { title, author: creator, cover };
  } finally {
    book.destroy();
  }
}

async function pdfDetails(file) {
  const { getDocument, paintPage } = await import("../reader/pdf");
  const task = getDocument({ data: await file.arrayBuffer() });
  try {
    const pdf = await task.promise;
    const page = await pdf.getPage(1);
    const paint = paintPage(page, 320 / page.getViewport({ scale: 1 }).width);
    await paint.task.promise;
    const cover = await new Promise(resolve => paint.canvas.toBlob(resolve, "image/jpeg", 0.82));
    return { cover };
  } finally {
    await task.destroy();
  }
}

function normalizeTitle(title) {
  return title.trim().toLowerCase().replace(/\.(epub|pdf)$/i, "").replace(/\s+/g, " ");
}

async function uploadFile(token, name, blob, type) {
  const { uploadUrl, key } = await getUploadUrl(token, name, type);
  const response = await fetch(uploadUrl, { method: "PUT", body: blob, headers: { "Content-Type": type } });
  if (!response.ok) throw new Error("The upload failed. Please try again.");
  return key;
}

export async function uploadBookFile(token, file, books) {
  const format = file.name.match(/\.(epub|pdf)$/i)?.[1].toLowerCase();
  if (!format) throw new Error("Please choose an EPUB or PDF file.");

  const details = format === "epub" ? await epubDetails(file) : await pdfDetails(file);
  const title = details.title?.trim() || file.name.replace(/\.(epub|pdf)$/i, "");
  if (books.some(book => book.format === format && normalizeTitle(book.title) === normalizeTitle(title))) {
    throw new Error("This book is already in your library.");
  }

  const contentType = format === "epub" ? "application/epub+zip" : "application/pdf";
  const s3Key = await uploadFile(token, file.name, file, contentType);
  const { cover } = details;
  const coverS3Key = cover
    ? await uploadFile(token, `${file.name}.cover.jpg`, cover, cover.type || "image/jpeg")
    : null;
  const saved = await createBook(token, {
    title, author: details.author || "Unknown author", format, s3Key, coverS3Key,
  });
  return { ...saved, cover };
}
