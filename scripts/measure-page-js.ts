// Run against a local production preview after `bun run build:fast`.
// BASE_URL=http://127.0.0.1:4321 bun scripts/measure-page-js.ts
import { gzipSync } from "node:zlib";

import { chromium } from "@playwright/test";
import type { Browser } from "@playwright/test";

const origin = new URL(process.env.BASE_URL ?? "http://127.0.0.1:4321").origin;
const routes = [
  "/",
  "/artifacts",
  "/eventlogs/system/20003",
  "/registry/userassist",
  "/ai-framework",
  "/ai-framework/artex",
  "/linux/ssh-logins",
  "/dashboard",
  "/artifact/prefetch",
  "/converter",
];

// Count local production chunks actually requested, including dynamic imports.
// Compress each response separately so HTTP compression settings don't skew a
// comparison. Inline scripts are already part of the HTML measurement.
async function measure(browser: Browser, path: string) {
  const page = await browser.newPage({
    reducedMotion: "reduce",
    serviceWorkers: "block",
    viewport: { width: 1350, height: 875 },
  });
  const chunks = new Map<string, Promise<number>>();
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (
      response.ok() &&
      url.origin === origin &&
      url.pathname.startsWith("/_astro/") &&
      url.pathname.endsWith(".js")
    ) {
      chunks.set(
        url.pathname,
        response.body().then((body) => gzipSync(body, { level: 9 }).length)
      );
    }
  });
  const total = async () =>
    (await Promise.all(chunks.values())).reduce((sum, size) => sum + size, 0);
  const response = await page.goto(origin + path, { waitUntil: "networkidle" });
  if (!response?.ok() || !chunks.size) {
    throw new Error(
      `No production chunks found for ${path}. Check BASE_URL and run bun run preview.`
    );
  }
  const initial = await total();
  const html = gzipSync(await response.body(), { level: 9 }).length;
  await page.getByRole("button", { name: "Open search dialog" }).click();
  await page
    .getByRole("dialog", { name: "Search DFIRHub" })
    .getByRole("option")
    .first()
    .waitFor();
  await page.waitForLoadState("networkidle");
  const withSearch = await total();
  await page.close();
  return { path, html, initial, withSearch };
}

const browser = await chromium.launch();
try {
  const measurements = [];
  for (const path of routes) {
    // eslint-disable-next-line no-await-in-loop -- Keep each cold load isolated.
    measurements.push(await measure(browser, path));
  }
  console.log(
    "Gzip bytes per cold page load. JS totals before and after opening Quick find."
  );
  console.table(measurements);
} finally {
  await browser.close();
}
