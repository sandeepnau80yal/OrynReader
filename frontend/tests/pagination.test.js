import assert from "node:assert/strict";
import test from "node:test";
import { epubPosition, pdfPage, pdfPosition, turnPdf } from "../src/reader/pagination.js";
import { chaptersFor } from "../src/reader/chapters.js";

test("PDF resume accepts only page numbers within the document", () => {
  for (const value of [undefined, null, "epubcfi(/2)", "pdf:NaN", "pdf:1.5", "pdf:-3", "pdf:0"]) {
    assert.equal(pdfPage(value, 3), 1);
  }
  assert.equal(pdfPage("pdf:2", 3), 2);
  assert.equal(pdfPage("pdf:7", 3), 3);
  assert.deepEqual(pdfPosition(1, 1), {
    current: 1, total: 1, atStart: true, atEnd: true, percentage: 1,
  });
});

const sections = [{ index: 0 }, { index: 2 }, { index: 3 }];

test("two-page PDF turns align to pairs and stop on the last spread", () => {
  assert.equal(turnPdf(2, 6, true, 1), 3);
  assert.equal(turnPdf(5, 6, true, -1), 3);
  assert.equal(turnPdf(5, 6, true, 1), 5);
  assert.equal(pdfPosition(6, 6, true).current, 5);
  assert.equal(pdfPosition(5, 6, true).atEnd, true);
  assert.equal(pdfPosition(5, 5, true).end, undefined);
});

test("a wider EPUB page keeps the saved passage's progress even on page one", () => {
  const first = { ...location(0, 1, 3), atStart: true };
  const page = epubPosition(first, sections, 0.13, {
    anchor: "saved", counts: new Map([[2, 5], [3, 1]]),
  });
  assert.equal(page.current, 1);
  assert.equal(page.end, undefined);
  assert.equal(page.total, 9);
  assert.equal(page.percentage, 0.13);
});

test("EPUB offsets use the whole linear spine and never reset while counts are pending", () => {
  const second = location(2, 1, 3);
  const counts = new Map([[0, 5], [3, 1]]);
  const page = epubPosition(second, sections, null, { counts });
  assert.deepEqual([page.current, page.total], [6, 9]);
  const pending = epubPosition(second, sections, null, { counts: new Map() });
  assert.equal(pending.current, null);
  assert.equal(pending.total, null);
  assert.equal(epubPosition(location(3, 1, 1), sections, null, { fixed: true }).current, 3);
});
function location(index, page, total) {
  return { start: { index, displayed: { page, total } } };
}

test("EPUB fallback uses the whole linear spine and never completes at a section boundary", () => {
  const last = epubPosition(location(0, 4, 4), sections);
  assert.equal(last.percentage, 0.25);
  assert.equal(last.atEnd, false);
  const next = epubPosition(location(2, 1, 1), sections);
  assert.equal(next.percentage, 1 / 3);
  assert.equal(next.atStart, false);
  assert.equal(next.atEnd, false);
  assert.equal(epubPosition(location(2, 3, 8), sections, 0.65).percentage, 0.65);
  assert.equal(epubPosition(location(3, 2, 8), sections, 1).percentage, 0.99);
  assert.equal(epubPosition({ ...location(3, 8, 8), atEnd: true }, sections, 0.9).percentage, 1);
});

test("nested EPUB contents resolve encoded paths and preserve fragments", () => {
  const toc = chaptersFor([
    { href: "../chapter%201.xhtml", subitems: [{ href: "chapter%201.xhtml#heading" }] },
    { href: "missing.xhtml" },
  ], [{ href: "text/chapter 1.xhtml", index: 3 }]);
  assert.deepEqual(toc.map(item => [item.depth, item.href]), [
    [0, "text/chapter 1.xhtml"], [1, "text/chapter 1.xhtml#heading"], [0, null],
  ]);
});
