import { createRequire } from "node:module";
import { Buffer } from "node:buffer";

const JSZip = createRequire(import.meta.url)("jszip");

export async function sampleEpub({ interlude = false } = {}) {
  const zip = new JSZip();
  zip.file("mimetype", "application/epub+zip");
  zip.file("META-INF/container.xml", `<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
    <rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`);
  zip.file("book.opf", `<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id">
    <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
      <dc:identifier id="id">test</dc:identifier><dc:title>The Northern Shore</dc:title>
      <dc:creator>Oryn</dc:creator><dc:language>en</dc:language>
    </metadata>
    <manifest>
      <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
      <item id="one" href="one.xhtml" media-type="application/xhtml+xml"/>
      ${interlude ? '<item id="interlude" href="interlude.xhtml" media-type="application/xhtml+xml"/>' : ""}
      <item id="two" href="two.xhtml" media-type="application/xhtml+xml"/>
    </manifest>
    <spine><itemref idref="one"/>${interlude ? '<itemref idref="interlude"/>' : ""}<itemref idref="two"/></spine></package>`);
  const xhtml = body => `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
    <head><title>The Northern Shore</title></head><body>${body}</body></html>`;
  zip.file("nav.xhtml", xhtml(`<nav epub:type="toc"><ol>
    <li><a href="one.xhtml">At sea</a></li>
    ${interlude ? '<li><a href="interlude.xhtml">Interlude</a></li>' : ""}
    <li><a href="two.xhtml#land">Landfall</a></li>
  </ol></nav>`));
  const paragraphs = Array.from({ length: 55 }, (_, i) =>
    `<p>Day ${i + 1}. The light was fading as the boat crossed the bay. A faraway bell sounded through the mist and the captain looked out to sea.</p>`);
  zip.file("one.xhtml", xhtml(`<h1>At sea</h1>${paragraphs.join("")}`));
  if (interlude) zip.file("interlude.xhtml", xhtml("<h1>Interlude</h1><p>A quiet night at anchor.</p>"));
  zip.file("two.xhtml", xhtml('<h1 id="land">Landfall</h1><p>We made it home.</p>'));
  return zip.generateAsync({ type: "nodebuffer" });
}

export function samplePdf() {
  // A different blue rectangle on each page makes stale and blank paints detectable.
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 3 /Kids [3 0 R 5 0 R 7 0 R] >>",
  ];
  for (let i = 1; i <= 3; i++) {
    const stream = `0 0 1 rg 0 0 ${i * 200} 800 re f\n`;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources <<>> /Contents ${2 + 2 * i} 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
    );
  }
  let pdf = "%PDF-1.4\n";
  let xref = "xref\n0 9\n0000000000 65535 f \n";
  objects.forEach((object, i) => {
    xref += String(pdf.length).padStart(10, "0") + " 00000 n \n";
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`;
  });
  return Buffer.from(`${pdf}${xref}trailer\n<< /Size 9 /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF\n`);
}
