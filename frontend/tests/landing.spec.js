import { test, expect } from "@playwright/test";

const googleClient = `
  let callback;
  window.google = { accounts: { id: {
    initialize(options) { callback = options.callback; },
    renderButton(target, options) {
      const button = document.createElement("button");
      button.textContent = "Continue with Google";
      button.style.width = options.width + "px";
      button.onclick = () => callback({ credential: "google-credential" });
      target.append(button);
    }
  } } };
`;

async function setup(page) {
  const calls = [];
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.hostname === "accounts.google.com") {
      return route.fulfill({ contentType: "application/javascript", body: googleClient });
    }
    if (url.hostname !== "127.0.0.1") return route.abort();
    if (url.pathname.startsWith("/api/")) {
      calls.push(url.pathname);
      if (url.pathname === "/api/auth/google") {
        expect(route.request().postDataJSON()).toEqual({ idToken: "google-credential" });
        return route.fulfill({ json: { token: "new-session", user: { id: "reader" } } });
      }
      if (url.pathname === "/api/books") {
        expect(route.request().headers().authorization).toBe("Bearer new-session");
        return route.fulfill({ json: [] });
      }
      return route.abort();
    }
    return route.continue();
  });
  return calls;
}

test("the public homepage works without private requests and keeps the old link usable", async ({ page }) => {
  const calls = await setup(page);
  await page.goto("/landing");
  await expect(page).toHaveURL(/\/$/);
  await expect(page).toHaveTitle(/Oryn Reader · Read your EPUBs and PDFs online/);
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeEnabled();
  await expect(page.locator("#features li")).toHaveCount(6);
  await page.getByRole("link", { name: "Features", exact: true }).click();
  await expect(page.locator("#features")).toBeInViewport();
  await page.getByRole("link", { name: "Back to top" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  await page.getByRole("button", { name: "Use sepia theme" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Use sepia theme" })).toHaveAttribute("aria-pressed", "true");
  expect(calls).toEqual([]);
});

test("Google login, returning session and logout connect the homepage and library", async ({ page }) => {
  const calls = await setup(page);
  await page.goto("/");
  const signIn = page.getByRole("button", { name: "Continue with Google" });
  await signIn.click();
  await expect(page).toHaveURL(/\/library$/);
  await expect(page.getByText("Your library is empty.", { exact: false })).toBeVisible();
  await page.goto("/");
  await expect(page).toHaveURL(/\/library$/);
  await expect(page.getByText("Your library is empty.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Logout" }).click();
  await expect(signIn).toBeEnabled();
  await expect(page).toHaveURL(/\/$/);
  expect(calls).toEqual(["/api/auth/google", "/api/books", "/api/books"]);
});

test("blocked Google client and rejected credentials can be retried", async ({ page }) => {
  await setup(page);
  await page.route("https://accounts.google.com/gsi/client", route => route.abort(), { times: 1 });
  await page.route("**/api/auth/google", route =>
    route.fulfill({ status: 401, json: { message: "Invalid Google token" } }), { times: 1 });
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("Google sign-in could not load");
  await page.getByRole("button", { name: "Retry Google sign-in" }).click();
  const signIn = page.getByRole("button", { name: "Continue with Google" });
  await signIn.click();
  await expect(page.getByRole("alert")).toContainText("Invalid Google token");
  await signIn.click();
  await expect(page).toHaveURL(/\/library$/);
});

const viewports = [
  [1440, 900], [1280, 800], [1024, 768], [941, 735],
  [820, 1180], [740, 360], [390, 844], [320, 568],
];

for (const theme of ["dark", "light", "sepia"]) {
  test(`the ${theme} theme fits desktop, tablet and phone screens`, async ({ page }) => {
    await setup(page);
    await page.goto("/");
    await page.getByRole("button", { name: `Use ${theme} theme` }).click();
    await expect(page.locator("body")).toHaveClass(theme);
    await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of viewports) {
      await page.setViewportSize({ width, height });
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator(".landing-books")).toBeVisible();
      const metrics = await page.evaluate(() => {
        const labels = [...document.querySelectorAll("h1,h2,h3,.landing-steps button span")];
        const style = el => {
          const css = getComputedStyle(el);
          return [css.fontStyle, css.fontFamily, css.fontWeight].join(" ");
        };
        const ribbon = document.querySelector(".landing-ribbon").getBoundingClientRect();
        const title = document.querySelector("#features-heading").getBoundingClientRect();
        const steps = [...document.querySelectorAll(".landing-steps li")].map(li => li.getBoundingClientRect());
        const overlapping = steps.slice(1).some((rect, i) => rect.top < steps[i].bottom && rect.left < steps[i].right);
        return { gap: title.top - ribbon.bottom, headingStyles: new Set(labels.map(style)).size, overlapping };
      });
      expect(metrics.gap).toBeGreaterThanOrEqual(54);
      expect(metrics.headingStyles).toBe(1);
      expect(metrics.overlapping).toBe(false);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
  });
}

test("all three covers lift on hover and support touch selection", async ({ page }) => {
  await setup(page);
  await page.goto("/");
  const covers = page.locator(".landing-book");
  await expect(covers).toHaveCount(3);
  for (const cover of await covers.all()) {
    const initial = await cover.boundingBox();
    await cover.hover();
    await expect.poll(async () => (await cover.boundingBox()).y).toBeLessThan(initial.y - 10);
    await page.mouse.move(0, 0);
    await expect.poll(async () => (await cover.boundingBox()).y).toBeCloseTo(initial.y, 0);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  for (const cover of await covers.all()) {
    await cover.click();
    await expect(cover).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".landing-book[aria-pressed=true]")).toHaveCount(1);
  }
});

test("mobile navigation, accordion and reduced motion remain usable", async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 375, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".landing-ribbon-track").first()).toHaveCSS("animation-name", "none");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "How it works" }).click();
  await expect(page.locator("#how-it-works")).toBeInViewport();
  await page.getByRole("button", { name: "Add a book" }).click();
  await expect(page.getByText("Choose Add book", { exact: false })).toBeVisible();
});
