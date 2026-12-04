import { readdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const SITE_URL = "https://dfirhub.com";
const INDEXNOW_KEY = "001d2ebbb34791c87caaf2bb9481fb44";
const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
const MAX_URLS_PER_REQUEST = 10_000;
const LIVE_SNAPSHOT_FILE = path.join(tmpdir(), "dfirhub-live-sitemap.json");
const SITEMAP_FILE_PATTERN = /^sitemap-\d+\.xml$/u;
const SITEMAP_LOC_PATTERN = /<sitemap>\s*<loc>(?<loc>[^<]+)<\/loc>/gu;
const URL_BLOCK_PATTERN = /<url>(?<body>.*?)<\/url>/gsu;
const LOC_PATTERN = /<loc>(?<loc>[^<]+)<\/loc>/u;
const LASTMOD_PATTERN = /<lastmod>(?<lastmod>[^<]+)<\/lastmod>/u;

const isProductionDeploy = () => process.env.CONTEXT === "production";

function readUrlEntries(xml) {
  return [...xml.matchAll(URL_BLOCK_PATTERN)].flatMap((block) => {
    const body = block.groups?.body ?? "";
    const loc = LOC_PATTERN.exec(body)?.groups?.loc;
    return loc ? [[loc, LASTMOD_PATTERN.exec(body)?.groups?.lastmod ?? ""]] : [];
  });
}

async function fetchText(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}`);
  }
  return response.text();
}

async function fetchLiveEntries() {
  const index = await fetchText(`${SITE_URL}/sitemap-index.xml`);
  const sitemapUrls = [...index.matchAll(SITEMAP_LOC_PATTERN)].map(
    (match) => match.groups?.loc ?? ""
  );
  const sitemaps = await Promise.all(sitemapUrls.map(fetchText));
  return Object.fromEntries(sitemaps.flatMap(readUrlEntries));
}

async function readBuiltEntries(publishDirectory) {
  const files = (await readdir(publishDirectory)).filter((file) =>
    SITEMAP_FILE_PATTERN.test(file)
  );
  const sitemaps = await Promise.all(
    files.map((file) => readFile(path.join(publishDirectory, file), "utf-8"))
  );
  return sitemaps.flatMap(readUrlEntries);
}

function selectChangedUrls(builtEntries, liveEntries) {
  return builtEntries
    .filter(([loc, lastmod]) => !(loc in liveEntries) || liveEntries[loc] !== lastmod)
    .map(([loc]) => loc);
}

async function submitToIndexNow(urls) {
  const { host } = new URL(SITE_URL);
  for (let start = 0; start < urls.length; start += MAX_URLS_PER_REQUEST) {
    const response = await fetch(INDEXNOW_ENDPOINT, {
      body: JSON.stringify({
        host,
        key: INDEXNOW_KEY,
        keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
        urlList: urls.slice(start, start + MAX_URLS_PER_REQUEST),
      }),
      headers: { "Content-Type": "application/json; charset=utf-8" },
      method: "POST",
    });
    if (!response.ok) {
      throw new Error(`IndexNow answered ${response.status}: ${await response.text()}`);
    }
  }
}

export const onPreBuild = async () => {
  if (!isProductionDeploy()) {
    return;
  }
  try {
    const liveEntries = await fetchLiveEntries();
    await writeFile(LIVE_SNAPSHOT_FILE, JSON.stringify(liveEntries));
    console.log(`IndexNow: saved ${Object.keys(liveEntries).length} live sitemap URLs`);
  } catch (error) {
    console.warn(`IndexNow: could not read the live sitemap, no URLs will be sent. ${error}`);
  }
};

export const onSuccess = async ({ constants, utils }) => {
  if (!isProductionDeploy()) {
    return;
  }
  try {
    const liveEntries = JSON.parse(await readFile(LIVE_SNAPSHOT_FILE, "utf-8"));
    const changedUrls = selectChangedUrls(
      await readBuiltEntries(constants.PUBLISH_DIR),
      liveEntries
    );
    if (changedUrls.length === 0) {
      utils.status.show({ summary: "IndexNow: no new or changed URLs" });
      return;
    }
    await submitToIndexNow(changedUrls);
    utils.status.show({ summary: `IndexNow: sent ${changedUrls.length} new or changed URLs` });
  } catch (error) {
    utils.status.show({ summary: `IndexNow: skipped (${error.message})` });
  }
};
