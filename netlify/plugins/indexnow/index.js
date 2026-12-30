import { readFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const SITE_URL = "https://dfirhub.com";
const INDEXNOW_KEY = "001d2ebbb34791c87caaf2bb9481fb44";
const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
// A shared template edit can advance lastmod for hundreds of pages at once.
// Use the sitemap for bulk changes rather than flooding IndexNow on deploy.
const MAX_NOTIFICATIONS = 20;
const NOTIFICATION_INTERVAL_MS = 1000;
let liveEntries;
const SITEMAP_FILE_PATTERN = /^sitemap-\d+\.xml$/u;
const SITEMAP_LOC_PATTERN = /<sitemap>\s*<loc>(?<loc>[^<]+)<\/loc>/gu;
const URL_BLOCK_PATTERN = /<url>(?<body>.*?)<\/url>/gsu;
const LOC_PATTERN = /<loc>(?<loc>[^<]+)<\/loc>/u;
const LASTMOD_PATTERN = /<lastmod>(?<lastmod>[^<]+)<\/lastmod>/u;

const isProductionDeploy = () => process.env.CONTEXT === "production";

function readUrlEntries(xml) {
  const blocks = [...xml.matchAll(URL_BLOCK_PATTERN)];
  if (!blocks.length || !xml.includes("</urlset>")) {
    throw new Error("Empty or incomplete sitemap");
  }
  return blocks.map(({ groups: { body } }) => {
    const loc = LOC_PATTERN.exec(body)?.groups.loc.trim();
    if (!loc?.startsWith(`${SITE_URL}/`)) {
      throw new Error("Invalid sitemap URL");
    }
    return [loc, Date.parse(LASTMOD_PATTERN.exec(body)?.groups.lastmod ?? "")];
  });
}

async function fetchText(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}`);
  }
  return response.text();
}

// Read the actual index on both sides. A missing shard must never look like
// the removal of every URL in it.
async function readSitemap(read) {
  const index = await read("sitemap-index.xml");
  const files = [...index.matchAll(SITEMAP_LOC_PATTERN)].map((match) => {
    const url = match.groups.loc.trim();
    const file = url.slice(SITE_URL.length + 1);
    if (!url.startsWith(`${SITE_URL}/`) || !SITEMAP_FILE_PATTERN.test(file)) {
      throw new Error("Invalid sitemap filename");
    }
    return file;
  });
  if (
    !files.length ||
    !index.includes("</sitemapindex>") ||
    files.length !== index.split("</sitemap>").length - 1
  ) {
    throw new Error("Empty or invalid sitemap index");
  }
  const sitemaps = await Promise.all(files.map(read));
  return new Map(sitemaps.flatMap(readUrlEntries));
}

function selectChangedUrls(builtEntries, liveEntries) {
  const added = [];
  const updated = [];
  for (const [loc, lastmod] of builtEntries) {
    if (!liveEntries.has(loc)) {
      added.push(loc);
    } else if (lastmod > liveEntries.get(loc)) {
      // Missing or invalid dates on either side compare false.
      updated.push(loc);
    }
  }
  // Removed URLs no longer have a sitemap entry to prompt a recrawl.
  const removed = [...liveEntries.keys()].filter((url) => !builtEntries.has(url));
  return [...removed, ...added, ...updated];
}

async function submitToIndexNow(url) {
  const endpoint = new URL(INDEXNOW_ENDPOINT);
  endpoint.searchParams.set("url", url);
  endpoint.searchParams.set("key", INDEXNOW_KEY);
  const response = await fetch(endpoint, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) {
    throw new Error(`IndexNow answered ${response.status}`);
  }
}

export const onPreBuild = async () => {
  liveEntries = undefined;
  if (!isProductionDeploy()) {
    return;
  }
  try {
    liveEntries = await readSitemap((file) => fetchText(`${SITE_URL}/${file}`));
    console.log(`IndexNow: saved ${liveEntries.size} live sitemap URLs`);
  } catch (error) {
    console.warn(`IndexNow: could not read the live sitemap, no URLs will be sent. ${error}`);
  }
};

export const onSuccess = async ({ constants, utils }) => {
  if (!isProductionDeploy()) {
    return;
  }
  let sent = 0;
  try {
    if (!liveEntries) {
      utils.status.show({ summary: "IndexNow: skipped (live sitemap unavailable)" });
      return;
    }
    const changedUrls = selectChangedUrls(
      await readSitemap((file) =>
        readFile(path.join(constants.PUBLISH_DIR, file), "utf-8")
      ),
      liveEntries
    );
    if (changedUrls.length === 0) {
      utils.status.show({ summary: "IndexNow: no URL changes" });
      return;
    }
    for (const url of changedUrls.slice(0, MAX_NOTIFICATIONS)) {
      if (sent > 0) {
        await delay(NOTIFICATION_INTERVAL_MS);
      }
      await submitToIndexNow(url);
      sent++;
    }
    const remaining = changedUrls.length - sent;
    const fallback = remaining ? `; ${remaining} over notification budget` : "";
    utils.status.show({ summary: `IndexNow: sent ${sent} URL changes${fallback}` });
  } catch (error) {
    utils.status.show({ summary: `IndexNow: stopped after ${sent} URLs (${error.message})` });
  }
};
