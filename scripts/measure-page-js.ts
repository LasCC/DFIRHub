// Run against a local production preview after `bun run build:fast`.
// BASE_URL=http://127.0.0.1:4321 RUNS=5 LATENCY_MS=30 bun scripts/measure-page-js.ts
import { gzipSync } from "node:zlib";

import { chromium } from "@playwright/test";
import type { Browser } from "@playwright/test";

const origin = new URL(process.env.BASE_URL ?? "http://127.0.0.1:4321").origin;
const runs = Number(process.env.RUNS ?? 1);
const latency = Number(process.env.LATENCY_MS ?? 0);
if (
  !Number.isSafeInteger(runs) ||
  runs < 1 ||
  !Number.isFinite(latency) ||
  latency < 0
) {
  throw new Error("Use a positive integer RUNS and nonnegative LATENCY_MS.");
}
if (!origin.startsWith("http://")) {
  throw new Error(
    "Use an HTTP preview for BASE_URL. External HTTPS requests are blocked during measurement."
  );
}
const routes = [
  "/",
  "/artifacts",
  "/eventlogs",
  "/eventlogs/system/20003",
  "/registry/userassist",
  "/ai-framework",
  "/ai-framework/artex",
  "/linux/ssh-logins",
  "/dashboard",
  "/artifact/prefetch",
  "/artifact/kapetriage",
  "/converter",
];

// Count local production chunks actually requested, including dynamic imports.
// Compress each response separately so HTTP compression settings don't skew a
// comparison. Inline scripts are already part of the HTML measurement.
async function measure(browser: Browser, path: string, search: boolean) {
  const page = await browser.newPage({
    reducedMotion: "reduce",
    serviceWorkers: "block",
    viewport: { width: 1350, height: 875 },
  });
  const context = page.context();
  const session = await context.newCDPSession(page);
  await session.send("Network.enable");
  // Keep the converter's CDN and other third-party traffic out of local runs.
  await session.send("Network.setBlockedURLs", { urls: ["https://*"] });
  if (latency) {
    await session.send("Network.emulateNetworkConditions", {
      offline: false,
      latency,
      downloadThroughput: -1,
      uploadThroughput: -1,
    });
  }
  const chunks = new Map<string, Promise<number>>();
  context.on("response", (response) => {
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
  const requests = chunks.size;
  const html = gzipSync(await response.body(), { level: 9 }).length;
  const timing = await page.evaluate(() => {
    const [navigation] = performance.getEntriesByType(
      "navigation"
    ) as PerformanceNavigationTiming[];
    const [paint] = performance.getEntriesByName("first-contentful-paint");
    return { dcl: navigation.domContentLoadedEventEnd, fcp: paint.startTime };
  });
  if (search) {
    await page.getByRole("button", { name: "Open search dialog" }).click();
    await page
      .getByRole("dialog", { name: "Search DFIRHub" })
      .getByRole("option")
      .first()
      .waitFor();
    await page.waitForLoadState("networkidle");
  }
  const withSearch = await total();
  await page.close();
  return { path, html, initial, requests, withSearch, ...timing };
}

function median(values: number[]) {
  const sorted = values.toSorted((a, b) => a - b);
  const mid = Math.floor(values.length / 2);
  return Math.round((sorted[mid] + sorted[values.length - mid - 1]) / 2);
}

const browser = await chromium.launch();
try {
  const measurements = [];
  for (const path of routes) {
    const samples = [];
    for (let i = 0; i < runs; i++) {
      // eslint-disable-next-line no-await-in-loop -- Keep each cold load isolated.
      samples.push(await measure(browser, path, i === 0));
    }
    measurements.push({
      ...samples[0],
      dcl: median(samples.map((sample) => sample.dcl)),
      fcp: median(samples.map((sample) => sample.fcp)),
    });
  }
  console.log(
    `Gzip bytes per cold page load. JS before and after Quick find, initial JS requests, median DOMContentLoaded and first contentful paint in ms (${runs} runs, ${latency} ms latency).`
  );
  console.table(measurements);
} finally {
  await browser.close();
}
