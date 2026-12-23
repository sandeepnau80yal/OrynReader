import { test, expect } from "@playwright/test";
import { sampleEpub, samplePdf } from "./books.js";

async function setup(page, initial = {}, delay = 0) {
  const progress = { ...initial };
  const saves = [];
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", msg => { if (msg.text().startsWith("ResizeObserver")) errors.push(msg.text()); });
  await page.addInitScript(() => {
    window.addEventListener("error", event => {
      if (event.message.startsWith("ResizeObserver")) console.error(event.message, location.pathname);
    });
  });
  await page.addInitScript(() => localStorage.setItem("token", "test"));
  const books = [
    { id: "one", title: "The Northern Shore", author: "Oryn", format: "epub" },
    { id: "two", title: "Color charts", author: "Oryn", format: "pdf" },
  ];
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.hostname !== "127.0.0.1") return route.abort();
    if (url.pathname === "/api/books") return route.fulfill({ json: books.map(book => ({
      ...book, progressPercentage: Math.round((progress[book.id]?.percentage || 0) * 100),
    })) });
    const book = books.find(item => url.pathname.startsWith(`/api/books/${item.id}/`));
    if (!book) return route.continue();
    const path = `/api/books/${book.id}`;
    if (url.pathname.endsWith("/read-url")) {
      return route.fulfill({ json: { ...book, url: `${path}/file.${book.format}?signed=1` } });
    }
    if (url.pathname.endsWith("/progress")) {
      const save = route.request().method() === "PUT";
      const payload = save ? route.request().postDataJSON() : progress[book.id];
      if (save) saves.push({ ...payload, id: book.id });
      await new Promise(resolve => setTimeout(resolve, delay));
      if (save) progress[book.id] = payload;
      return route.fulfill({ json: payload ?? null });
    }
    return book.format === "pdf"
      ? route.fulfill({ body: samplePdf(), contentType: "application/pdf" })
      : route.fulfill({ body: await sampleEpub(), contentType: "application/epub+zip" });
  });
  return { saves, errors, progress };
}

test("PDF waits for resume, paints the right page, and saves before returning to the library", async ({ page }) => {
  const { saves, errors } = await setup(page, { two: { location: "pdf:2", percentage: 2 / 3 } }, 400);
  await page.goto("/reader/two");
  const nav = page.locator(".navigation-controls");
  await expect(nav).toContainText("2 / 3");
  const canvas = page.locator("canvas");
  await expect(page.locator(".pdf-sheet .page-number")).toHaveText("2");
  await expect(page.locator(".pdf-sheet .page-number")).toBeInViewport({ ratio: 1 });
  const pixel = () => canvas.evaluate(c => [...c.getContext("2d").getImageData(c.width * 0.8, 5, 1, 1).data]);
  await expect.poll(pixel).toEqual([255, 255, 255, 255]);
  await page.getByRole("button", { name: "Zoom in PDF" }).click();
  await page.keyboard.press("ArrowRight");
  await expect(nav).toContainText("3 / 3");
  await expect.poll(pixel).toEqual([0, 0, 255, 255]);
  await expect(nav.getByRole("button", { name: /Next/ })).toBeDisabled();
  await page.getByRole("link", { name: /library/i }).first().click();
  await expect(page.getByText("100% read")).toBeVisible();
  expect(saves.map(s => s.location)).toEqual(["pdf:3"]);
  expect(errors).toEqual([]);
});

test("EPUB handles iframe keys, reflow, section boundaries and whole-book progress", async ({ page }) => {
  const { saves, errors } = await setup(page);
  await page.goto("/reader/one");
  const nav = page.locator(".navigation-controls");
  const previous = nav.getByRole("button", { name: /Previous/ });
  const next = nav.getByRole("button", { name: /Next/ });
  await expect(nav).toContainText(/1 \/ (?:[2-9]|[1-9]\d+)/);
  await expect(previous).toBeDisabled();
  await expect(page.locator(".page-number")).toHaveText("1");
  await expect(page.locator(".page-range")).toHaveCSS("clip-path", "inset(50%)");
  const frame = page.frameLocator("#viewer iframe");
  await frame.locator("body").press("ArrowRight");
  await expect(nav).toContainText(/2 \/ /);
  await page.getByRole("button", { name: "Increase font size" }).click();
  await page.setViewportSize({ width: 390, height: 720 });
  await expect.poll(() => page.locator("#viewer .epub-container").evaluate(el => el.clientWidth)).toBeLessThanOrEqual(390);
  await expect(nav).toBeInViewport({ ratio: 1 });
  const paper = await page.locator(".epub-paper").boundingBox();
  const number = await page.locator(".page-number").boundingBox();
  expect(number.y).toBeGreaterThan(paper.y + paper.height - 40);
  await expect(page.locator(".page-number")).toHaveCSS("text-align", "right");
  await page.getByRole("button", { name: "Open table of contents" }).click();
  await page.getByRole("button", { name: "Landfall" }).click();
  await expect(frame.getByText("Landfall")).toBeVisible();
  await expect(next).toBeDisabled();
  await expect(nav).toContainText("100%");
  await previous.click();
  await expect(frame.getByText("At sea")).toBeAttached();
  await expect(next).toBeEnabled();
  const displayed = await nav.locator(".page-percentage").innerText();
  await page.getByRole("link", { name: "Library", exact: true }).click();
  await expect(page.getByText("Color charts")).toBeVisible();
  expect(saves.at(-1).location).toContain("/6/2!");
  expect(saves.at(-1).percentage).toBeLessThan(1);
  expect(saves.at(-1).percentage).toBeGreaterThan(0);
  await expect(page.getByText(displayed, { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("restores the same EPUB page and keeps it after a theme change", async ({ page }) => {
  const { progress, errors } = await setup(page);
  await page.goto("/reader/one");
  const nav = page.locator(".page-position");
  await page.getByRole("button", { name: /Next/ }).click();
  await expect(nav).toContainText("2 /");
  await expect.poll(() => progress.one?.percentage).toBeGreaterThan(0);
  const saved = progress.one.location;
  await page.reload();
  await expect(nav).toContainText("2 /");
  await page.getByLabel("Page theme").selectOption("sepia");
  await expect(page.frameLocator("#viewer iframe").locator("body")).toHaveCSS("background-color", "rgb(244, 236, 216)");
  await page.getByRole("link", { name: "Library", exact: true }).click();
  await expect(page.getByText("Color charts")).toBeVisible();
  expect(progress.one.location).toBe(saved);
  expect(errors).toEqual([]);
});

test("failed resume never writes page one and retry opens the saved PDF", async ({ page }) => {
  const { saves } = await setup(page, { two: { location: "pdf:2", percentage: 2 / 3 } });
  await page.route("**/api/books/two/progress", route =>
    route.fulfill({ status: 503, json: { message: "Progress unavailable" } }), { times: 1 });
  await page.goto("/reader/two");
  await expect(page.getByRole("alert")).toContainText("Progress unavailable");
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.locator(".page-position")).toContainText("2 / 3");
  expect(saves).toEqual([]);
});

test("mobile library supports keyboard actions and upload retry", async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/library");
  await page.getByRole("button", { name: /Switch to list/ }).click();
  const actions = page.getByRole("button", { name: /Actions for Color charts/ });
  await actions.press("Enter");
  await expect(page.getByText("Delete PDF")).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
  await expect(actions).toHaveAttribute("aria-expanded", "false");
  await page.reload();
  await expect(page.getByRole("button", { name: /Switch to grid/ })).toBeVisible();
  await page.route("**/api/books/upload-url", route =>
    route.fulfill({ json: { key: "test", uploadUrl: "/storage" } }));
  await page.route("**/storage", route => route.fulfill({ status: 403 }), { times: 1 });
  const file = { name: "sample.pdf", mimeType: "application/pdf", buffer: samplePdf() };
  const input = page.locator("input[type=file]");
  await input.setInputFiles(file);
  await expect(page.getByRole("alert")).toContainText("upload failed");
  await page.route("**/storage", route => route.fulfill({ status: 200 }));
  await page.route("**/api/books", route =>
    route.fulfill({ json: { ...route.request().postDataJSON(), id: "three" } }));
  await input.setInputFiles(file);
  await expect(page.getByRole("link", { name: "sample" })).toBeVisible();
  await expect(page.locator(".book-cover img")).toHaveJSProperty("complete", true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("rapid turns save only the final visible EPUB position and restore it", async ({ page }) => {
  const { progress, errors } = await setup(page);
  await page.goto("/reader/one");
  const nav = page.locator(".page-position");
  await expect(nav).toContainText("1 /");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(nav).toContainText("4 /");
  await page.getByRole("link", { name: "Library", exact: true }).click();
  // Rapid reopen/close can interrupt background indexing of a later chapter.
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.getByRole("link", { name: "The Northern Shore" }).click();
    expect(progress.one.location).toMatch(/^epubcfi/);
    await expect(nav).toContainText("4 /");
    await page.getByRole("link", { name: "Library", exact: true }).click();
  }
  await expect(page.getByText("Color charts")).toBeVisible();
  expect(errors).toEqual([]);
});

test("failed save is visible and retried with the latest page", async ({ page }) => {
  const { progress, errors } = await setup(page);
  await page.goto("/reader/two");
  await expect(page.locator(".page-position")).toContainText("1 / 3");
  await page.route("**/api/books/two/progress", route =>
    route.fulfill({ status: 503, json: { message: "Busy" } }), { times: 1 });
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("alert")).toContainText("hasn’t synced");
  await page.getByRole("button", { name: "Retry save" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(progress.two.location).toBe("pdf:2");
  expect(errors).toEqual([]);
});

test("invalid book files show a retry action instead of a blank reader", async ({ page }) => {
  const { saves, errors } = await setup(page);
  await page.route("**/file.*", route => route.fulfill({ body: "invalid book" }));
  for (const id of ["one", "two"]) {
    await page.goto(`/reader/${id}`);
    await expect(page.getByRole("alert")).toContainText("Retry");
    await expect(page.getByRole("button", { name: /Next/ })).toBeDisabled();
  }
  expect(saves).toEqual([]);
  expect(errors).toEqual([]);
});

test("mobile selection stays on screen and Escape dismisses the definition", async ({ page }) => {
  const { errors } = await setup(page);
  await page.setViewportSize({ width: 320, height: 620 });
  await page.route("https://api.dictionaryapi.dev/**", route => route.fulfill({ json: [{
    meanings: [{ partOfSpeech: "noun", definitions: [{ definition: "A period of twenty-four hours." }] }],
  }] }));
  await page.goto("/reader/one");
  const frame = page.frameLocator("#viewer iframe");
  await frame.locator("p").first().dblclick({ position: { x: 10, y: 10 } });
  const popup = page.getByRole("dialog", { name: "Word definition" });
  await expect(popup).toContainText("A period of twenty-four hours.");
  await expect(popup).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
  await expect(popup).toHaveCount(0);
  await expect(page.locator(".navigation-controls")).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  expect(errors).toEqual([]);
});

test("resizing and changing font size keep the same saved passage", async ({ page }) => {
  const { progress, errors } = await setup(page);
  await page.goto("/reader/one");
  const nav = page.locator(".page-position");
  await page.getByRole("button", { name: /Next/ }).click();
  await expect(nav).toContainText("2 /");
  await expect.poll(() => progress.one?.percentage).toBeGreaterThan(0);
  const saved = progress.one.location;
  const range = nav.locator(".page-range");
  await expect(range).toHaveText(/^2 \/ \d+$/);
  const pageCount = async () => Number((await range.textContent()).split("/")[1]);
  const desktopPages = await pageCount();
  const first = page.frameLocator("#viewer iframe").getByText(/^Day 6\./);
  await expect(first).toBeInViewport();
  await page.getByRole("button", { name: "Increase font size" }).click();
  await page.setViewportSize({ width: 390, height: 720 });
  await expect.poll(pageCount).toBeGreaterThan(desktopPages);
  await expect.poll(() => page.locator("#viewer .epub-container").evaluate(el => el.clientWidth)).toBe(390);
  await expect(page.frameLocator("#viewer iframe").locator("body")).toHaveCSS("font-size", "17.6px");
  await expect(first).toBeInViewport();
  await page.getByRole("link", { name: "Library", exact: true }).click();
  await expect(page.getByText("Color charts")).toBeVisible();
  expect(progress.one.location).toEqual(saved);
  expect(errors).toEqual([]);
});

test("desktop PDF spreads pair pages, keep the resume page and handle an odd last page", async ({ page }) => {
  const { errors } = await setup(page, { two: { location: "pdf:2", percentage: 2 / 3 } });
  await page.goto("/reader/two");
  const nav = page.locator(".page-position");
  await expect(nav).toContainText("2 / 3");
  await page.getByRole("button", { name: "Single page", exact: true }).click();
  await expect(nav).toContainText("1–2 / 3");
  await expect(page.locator(".pdf-sheet .page-number")).toHaveText(["1", "2"]);
  await expect(page.locator(".pdf-sheet .page-number").last()).toBeInViewport({ ratio: 1 });
  const pages = page.locator("canvas");
  await expect(pages).toHaveCount(2);
  const left = await pages.first().boundingBox();
  const right = await pages.last().boundingBox();
  expect(right.x).toBeGreaterThan(left.x + left.width);
  expect(right.y).toEqual(left.y);
  await page.getByRole("button", { name: "Full page", exact: true }).click();
  await expect(nav).toContainText("2 / 3");
  await page.getByRole("button", { name: "Single page", exact: true }).click();
  await expect(pages).toHaveCount(2);
  await page.keyboard.press("ArrowRight");
  await expect(nav).toContainText("3 / 3");
  await expect(pages).toHaveCount(1);
  await expect(page.locator(".pdf-sheet .page-number")).toHaveText("3");
  await expect(page.locator(".layout-toggle")).toHaveText("Full page");
  await expect(page.getByRole("button", { name: /Next/ })).toBeDisabled();
  await page.keyboard.press("ArrowLeft");
  await expect(nav).toContainText("1–2 / 3");
  await expect(page.locator(".pdf-sheet .page-number")).toHaveText(["1", "2"]);
  await page.reload();
  await expect(pages).toHaveCount(2);
  expect(errors).toEqual([]);
});

test("Full page uses one landscape EPUB column and turns one page at a time", async ({ page }) => {
  const { errors } = await setup(page);
  await page.goto("/reader/one");
  const nav = page.locator(".page-position");
  const range = nav.locator(".page-range");
  const column = page.frameLocator("#viewer iframe").locator("p").first();
  const lineCount = () => column.evaluate(p => {
    const text = p.ownerDocument.createRange();
    text.selectNodeContents(p);
    return text.getClientRects().length;
  });
  await expect(range).toHaveText(/^1 \/ \d+$/);
  const singleTotal = Number((await range.textContent()).split("/")[1]);
  await expect.poll(lineCount).toBeGreaterThan(1);
  await page.getByRole("button", { name: "Single page", exact: true }).click();
  await expect(page.locator(".layout-toggle")).toHaveText("Full page");
  await expect.poll(lineCount).toBe(1);
  await expect(page.locator("#viewer")).toHaveCSS("width", "1280px");
  await expect(page.locator(".page-folios .page-number")).toHaveText(["1"]);
  await expect.poll(async () => Number((await range.textContent()).split("/")[1])).toBeLessThan(singleTotal);
  await page.keyboard.press("ArrowRight");
  await expect(range).toHaveText(/^2 \/ \d+$/);
  const total = Number((await range.textContent()).split("/")[1]);
  await page.getByRole("button", { name: "Full page", exact: true }).click();
  await expect(nav).toContainText(/^[2-9] \//);
  await expect(range).toHaveText(new RegExp(` / ${singleTotal}$`));
  await page.getByRole("button", { name: "Single page", exact: true }).click();
  await expect(range).toHaveText(`2 / ${total}`);
  await page.setViewportSize({ width: 800, height: 740 });
  await expect(page.locator(".layout-toggle")).toHaveCount(0);
  await expect(page.locator(".page-folios .page-number")).toHaveCount(1);
  await expect(page.locator("#viewer .epub-container")).toHaveCSS("width", "800px");
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(page.locator(".layout-toggle")).toHaveText("Full page");
  await expect(range).toHaveText(`2 / ${total}`);
  await page.getByRole("button", { name: "Open table of contents" }).click();
  await page.getByRole("button", { name: "Landfall" }).click();
  await expect(nav).toContainText(`${total} / ${total}`);
  await expect(page.locator(".page-folios .page-number")).toHaveText(String(total));
  await expect(nav).toContainText("100% read");
  await expect(page.getByRole("button", { name: /Next/ })).toBeDisabled();
  expect(errors).toEqual([]);
});

test("EPUB numbering continues at a chapter boundary, on resume, and after reflow", async ({ page }) => {
  const { progress, errors } = await setup(page);
  await page.goto("/reader/one");
  const range = page.locator(".page-range");
  const number = page.locator(".page-number");
  const next = page.getByRole("button", { name: /Next/ });
  await expect(range).toHaveText(/^1 \/ \d+$/);
  const total = Number((await range.textContent()).split("/")[1]);
  expect(total).toBeGreaterThan(3);
  for (let n = 2; n <= total; n++) {
    await next.click();
    await expect(number).toHaveText(String(n));
    await expect(range).toHaveText(`${n} / ${total}`);
  }
  await expect(next).toBeDisabled();
  await expect.poll(() => progress.one?.percentage).toBe(1);
  const saved = progress.one.location;
  await page.reload();
  await expect(range).toHaveText(`${total} / ${total}`);
  // A single step can still fit the same number of lines.
  const increase = page.getByRole("button", { name: "Increase font size" });
  await increase.click();
  await increase.click();
  await expect(page.locator(".control-value")).toHaveText("120%");
  await expect.poll(async () => Number(await number.textContent())).toBeGreaterThan(total);
  const singleTotal = Number(await number.textContent());
  await expect(page.frameLocator("#viewer iframe").getByText("Landfall")).toBeVisible();
  await page.getByRole("button", { name: "Single page", exact: true }).click();
  await expect.poll(async () => Number(await number.textContent())).toBeLessThan(singleTotal);
  await expect(range).toHaveText(/^(\d+) \/ \1$/);
  await page.getByRole("button", { name: "Full page", exact: true }).click();
  await expect(range).toHaveText(`${singleTotal} / ${singleTotal}`);
  await page.getByRole("link", { name: "Library", exact: true }).click();
  await expect(page.getByText("Color charts")).toBeVisible();
  expect(progress.one.location).toBe(saved);
  expect(errors).toEqual([]);
});

test("legacy double preference opens Full page with continuous numbering across three chapters", async ({ page }) => {
  const { errors } = await setup(page);
  const book = await sampleEpub({ interlude: true });
  await page.route("**/file.epub?*", route => route.fulfill({ body: book, contentType: "application/epub+zip" }));
  await page.addInitScript(() => {
    // Chapter iframes share storage with the app. Seed the old preference only once.
    if (window === window.top && !localStorage.getItem("oryn-page-layout")) {
      localStorage.setItem("oryn-page-layout", "double");
    }
  });
  await page.goto("/reader/one");
  const range = page.locator(".page-range");
  await expect(range).toHaveText(/^1 \/ \d+$/);
  await expect(page.locator(".layout-toggle")).toHaveText("Full page");
  expect(await page.evaluate(() => localStorage.getItem("oryn-page-layout"))).toBe("full");
  const total = Number((await range.textContent()).split("/")[1]);
  await page.getByRole("button", { name: "Open table of contents" }).click();
  await page.getByRole("button", { name: "Interlude" }).click();
  await expect(page.frameLocator("#viewer iframe").getByText("Interlude")).toBeInViewport();
  await expect(page.locator(".page-number")).toHaveText([String(total - 1)]);
  await page.getByRole("button", { name: /Next/ }).click();
  await expect(page.locator(".page-number")).toHaveText([String(total)]);
  await page.getByRole("button", { name: /Previous/ }).click();
  await expect(range).toHaveText(`${total - 1} / ${total}`);
  await page.getByRole("button", { name: /Previous/ }).click();
  await expect(page.locator(".page-number").last()).toHaveText(String(total - 2));
  expect(errors).toEqual([]);
});

test("a saved passage survives Full page, reload, and return to Single page", async ({ page }) => {
  const { progress, errors } = await setup(page);
  await page.goto("/reader/one");
  const number = page.locator(".page-number");
  for (const n of [2, 3, 4]) {
    await page.getByRole("button", { name: /Next/ }).click();
    await expect(number).toHaveText(String(n));
  }
  const passage = await page.locator("#viewer iframe").evaluate(frame => {
    const left = frame.getBoundingClientRect().left;
    const viewport = frame.closest("#viewer").getBoundingClientRect();
    const first = [...frame.contentDocument.querySelectorAll("p")].find(p => {
      const x = left + p.getBoundingClientRect().left;
      return x >= viewport.left && x < viewport.right;
    });
    return first.textContent;
  });
  const visiblePassage = page.frameLocator("#viewer iframe").getByText(passage, { exact: true });
  await expect(visiblePassage).toBeInViewport();
  await expect.poll(() => progress.one?.percentage).toBeGreaterThan(0);
  const saved = progress.one.location;
  await page.getByRole("button", { name: "Single page", exact: true }).click();
  await expect(number).toHaveText(/^[1-3]$/);
  const fullPage = await number.textContent();
  await expect(visiblePassage).toBeInViewport();
  await page.reload();
  await expect(page.locator(".layout-toggle")).toHaveText("Full page");
  await expect(number).toHaveText(fullPage);
  await expect(visiblePassage).toBeInViewport();
  await page.getByRole("button", { name: "Full page", exact: true }).click();
  await expect(number).toHaveText("4");
  await expect(visiblePassage).toBeInViewport();
  await page.getByRole("link", { name: "Library", exact: true }).click();
  await expect(page.getByText("Color charts")).toBeVisible();
  expect(progress.one.location).toBe(saved);
  expect(errors).toEqual([]);
});

test.describe("touch tablet", () => {
  test.use({ hasTouch: true, viewport: { width: 1366, height: 1024 } });
  test("hides the control and ignores the desktop preference in both readers", async ({ page }) => {
    await setup(page);
    await page.addInitScript(() => {
      if (window === window.top) localStorage.setItem("oryn-page-layout", "full");
    });
    await page.goto("/reader/two");
    await expect(page.locator("canvas")).toHaveCount(1);
    await expect(page.locator(".layout-toggle")).toHaveCount(0);
    await page.goto("/reader/one");
    await expect(page.locator(".page-position")).toContainText("1 /");
    await expect(page.locator(".layout-toggle")).toHaveCount(0);
    await expect(page.locator("#viewer")).toHaveCSS("width", "854px");
  });
});

test("Listen tries alternate recordings and falls back to the English voice", async ({ page }) => {
  const { errors } = await setup(page);
  const requests = [];
  await page.route("https://api.dictionaryapi.dev/api/**", route => route.fulfill({ json: [
    { meanings: [{ partOfSpeech: "noun" }], phonetics: [{ audio: "//api.dictionaryapi.dev/first.mp3" }] },
    { phonetics: [{ audio: "" }, { audio: "/other.mp3" }] },
  ] }));
  await page.route("https://api.dictionaryapi.dev/*.mp3", route => {
    requests.push(new URL(route.request().url()).pathname);
    return route.fulfill({ status: 404, contentType: "text/html", body: "Not found" });
  });
  await page.addInitScript(() => {
    speechSynthesis.speak = utterance => {
      window.testVoice = { text: utterance.text, lang: utterance.lang };
      utterance.onend();
    };
  });
  await page.goto("/reader/one");
  await page.frameLocator("#viewer iframe").locator("p").first().dblclick({ position: { x: 10, y: 10 } });
  const listen = page.getByRole("button", { name: "Pronounce Day" });
  await listen.click();
  await expect.poll(() => page.evaluate(() => window.testVoice)).toEqual({
    text: "Day", lang: expect.stringMatching(/^en/),
  });
  expect(requests).toEqual(["/first.mp3", "/other.mp3"]);
  await expect(listen).toBeVisible();
  expect(errors).toEqual([]);
});

test("closing a definition stops playback even if no recording was provided", async ({ page }) => {
  await setup(page);
  await page.route("https://api.dictionaryapi.dev/api/**", route =>
    route.fulfill({ json: [{ meanings: [{ partOfSpeech: "noun" }] }] }));
  await page.addInitScript(() => {
    speechSynthesis.speak = () => { window.testPlaying = true; };
    speechSynthesis.cancel = () => { window.testPlaying = false; };
  });
  await page.goto("/reader/one");
  await page.frameLocator("#viewer iframe").locator("p").first().dblclick({ position: { x: 10, y: 10 } });
  await page.getByRole("button", { name: "Pronounce Day" }).click();
  await expect(page.getByRole("button", { name: "Stop pronunciation" })).toBeVisible();
  expect(await page.evaluate(() => window.testPlaying)).toBe(true);
  await page.keyboard.press("Escape");
  await expect.poll(() => page.evaluate(() => window.testPlaying)).toBe(false);
});

test("the public landing page can render sign-in without requesting library data", async ({ page }) => {
  const api = [];
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.hostname === "accounts.google.com") {
      return route.fulfill({ contentType: "application/javascript", body: `
        window.google = { accounts: { id: {
          initialize() {},
          renderButton(node) { node.textContent = "Sign in with Google"; }
        } } };` });
    }
    if (url.pathname.startsWith("/api/")) api.push(url.pathname);
    return url.hostname === "127.0.0.1" ? route.continue() : route.abort();
  });
  await page.goto("/");
  await expect(page.getByText("Sign in with Google")).toBeVisible();
  expect(api).toEqual([]);
});
