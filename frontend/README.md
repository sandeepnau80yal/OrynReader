# Oryn Reader frontend

Run commands in `frontend` with Node.js 22.13 or later in the 22.x line, or Node.js 24+.

- `npm ci` installs the locked dependencies.
- `npm run dev` starts Vite. Set `VITE_GOOGLE_CLIENT_ID` and, if needed, `VITE_API_URL` in a local environment file. The API defaults to `http://localhost:4000`.
- `npm run lint` and `npm run build` check the source and produce a production build.
- `npm test` checks pagination, chapter resolution and progress ordering.
- `npm run test:browser` runs Playwright with installed Google Chrome. It starts a separate Vite server on loopback port 42839, generates sample books and intercepts API, file storage and dictionary requests. No account is required.

## Reader behavior

`pages/Reader.jsx` loads the book URL and saved progress together. Each book and retry creates a new session. A missing progress record starts at the beginning. A failed request offers a retry before mounting either viewer.

`components/reader/ReaderFrame.jsx` keeps the controls and navigation in place while pages render. The two viewers share keyboard handling and report a position only after displaying content.

Both readers default to a single page. The two-page toggle requires a desktop-style pointer with hover, a viewport at least 960 CSS pixels wide, and no phone or tablet indicators. The desktop preference persists under `oryn-page-layout`. Narrowing the window temporarily returns to one page without changing the preference. Browser device signals are approximate on convertible computers.

- EPUBs use a canonical fragment identifier (CFI) for the reading position. The page count applies to the current section and changes with the viewport and font. The book percentage uses generated locations when available. During indexing, the reader retains the saved percentage or estimates it from the reading order and the page within the section.
- PDFs use `pdf:<page>` with one-based page numbers. In two-page mode the reader shows pages 1–2, 3–4 and so on. Both pages finish rendering before the spread appears, and an odd last page stands alone.

`reader/progress.js` groups rapid turns and serializes writes per book. The reader flushes on exit or tab hiding. A pending position stays in session storage until saved, so a failed write can be retried in the same tab. The library and reader wait for in-flight saves before requesting progress.

`library/upload.js` extracts metadata, uploads book and cover files, then creates the library record. It loads the same format-specific modules used by the viewers on demand.

## Dictionary audio

The definition and the pronunciation files are separate requests. Listen tries distinct recordings from the dictionary entries and uses an English browser voice if the recordings are absent or fail. A local voice is preferred. Closing the definition or selecting a different word cancels playback. If recordings and speech synthesis are both unavailable, the popup shows a retry message.

## Landing page feasibility

A public landing page fits the existing frontend. The `/` route already renders `src/pages/Landing.jsx` for visitors and redirects signed-in readers to `/library`. The Google sign-in component is provided by `AuthProvider`. The current Vercel rewrite serves the app at the public route. A first version needs no database, storage or authentication changes.

Recommended first version

1. Lead with a short explanation of reading uploaded EPUBs and PDFs, an example reader view and the existing Google sign-in button. Keep sign-in errors visible.
2. Show how readers can resume a book, change the page layout and look up a word. Use original sample text and a static preview so the public page can load without book requests or reader engines.
3. Give the landing page its own responsive stylesheet, a descriptive page title, description and share preview. Check keyboard access, small screens, blocked sign-in scripts and the signed-in redirect before launch.

An interactive guest reader would be a separate feature. It would need a bundled sample and guest progress handling to keep personal books and authenticated requests out of the demo.
