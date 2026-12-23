# Oryn Reader frontend

Run commands in `frontend` with Node.js 22.13 or later in the 22.x line, or Node.js 24+.

- `npm ci` installs the locked dependencies.
- `npm run dev` starts Vite. Set `VITE_GOOGLE_CLIENT_ID` and, if needed, `VITE_API_URL` in a local environment file. The API defaults to `http://localhost:4000`.
- `npm run lint` and `npm run build` check the source and produce a production build.
- `npm test` checks pagination, chapter resolution and progress ordering.
- `npm run test:browser` runs Playwright with installed Google Chrome. It starts a separate Vite server on loopback port 42839, generates sample books and intercepts API, file storage and dictionary requests. No account is required.

## Homepage and sign-in

The root route serves `src/pages/Landing.jsx` in development and production. The previous `/landing` URL redirects to `/`. Signed-in readers go directly to `/library`. Signing out returns to the homepage. The homepage shares the site theme and uses local Fraunces and Work Sans fonts.

The Google Identity Services button passes the credential to the existing `/auth/google` endpoint. The frontend's `VITE_GOOGLE_CLIENT_ID` must match the backend's `GOOGLE_CLIENT_ID`. Register the live frontend origin on the Google web client. For local development on port 5173, [Google's setup guide](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid) recommends adding `http://localhost` and `http://localhost:5173` as authorized JavaScript origins. Restart Vite after environment changes and rebuild before deploying.

## Reader behavior

`pages/Reader.jsx` loads the book URL and saved progress together. Each book and retry creates a new session. A missing progress record starts at the beginning. A failed request offers a retry before mounting either viewer.

`components/reader/ReaderFrame.jsx` keeps the controls and navigation in place while pages render. The two viewers share keyboard handling and report a position only after displaying content.

Both readers start in Single page. The layout button shows the active view. Full page is available on desktops with a fine pointer, hover support and a viewport at least 960 CSS pixels wide. Phones and tablets keep Single page. The desktop preference persists under `oryn-page-layout`, with the old `double` value automatically converted to `full`. Narrowing the window temporarily returns to Single page without changing the preference. Device detection is approximate on convertible computers.

Each displayed page has a number in the lower right margin. The navigation bar shows whole-book progress. Hover over the percentage for the numeric range and book total.

- EPUBs show one page at a time. Single page centers the text in a column up to 854 CSS pixels wide. Full page uses the whole reader width for longer lines. Page numbers run continuously across linear chapters and may change as text reflows. The reader uses an EPUB canonical fragment identifier (CFI) to keep the same passage in view.
- For reflowable EPUBs, a background view measures chapters at the current dimensions and font size. Results are cached for the four most recent layouts. Text is readable while earlier chapters are counted. If a chapter fails to load or takes more than ten seconds to measure, it counts as one page until the reader opens it successfully. The book percentage uses generated locations when available. During indexing, the reader retains the saved percentage or estimates it from the reading order and the page within the section.
- PDFs use `pdf:<page>` with one-based page numbers. Full page shows two fixed PDF pages side by side, starting with pages 1–2. Both pages finish rendering before the spread appears, and an odd last page stands alone.

`reader/progress.js` groups rapid turns and serializes writes per book. The reader flushes on exit or tab hiding. A pending position stays in session storage until saved, so a failed write can be retried in the same tab. The library and reader wait for in-flight saves before requesting progress.

`library/upload.js` extracts metadata, uploads book and cover files, then creates the library record. It loads the same format-specific modules used by the viewers on demand.

## Dictionary audio

The definition and the pronunciation files are separate requests. Listen tries distinct recordings from the dictionary entries and uses an English browser voice if the recordings are absent or fail. A local voice is preferred. Closing the definition or selecting a different word cancels playback. If recordings and speech synthesis are both unavailable, the popup shows a retry message.
