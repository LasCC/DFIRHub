// Run after a full build with bun scripts/check-seo.mjs [dist-directory].
// The fast build deliberately skips the share cards this check verifies.
import { readdirSync, readFileSync } from "node:fs";
import fsPath from "node:path";
import { crc32 } from "node:zlib";

import { CONVERTER_PATH } from "../src/lib/routes.ts";
import { decodeShareState } from "../src/lib/sigma/share.ts";
import { SITE_NAME, SITE_URL } from "../src/lib/site.ts";

const dist = process.argv[2] ?? "dist";
const files = new Set();
const pages = new Map();
for (const entry of readdirSync(dist, {
  recursive: true,
  withFileTypes: true,
})) {
  if (!entry.isFile()) {
    continue;
  }
  const dir = fsPath.relative(dist, entry.parentPath);
  const file = fsPath.join(dir, entry.name).replaceAll(fsPath.sep, "/");
  files.add(file);
  // Astro emits flat HTML files. Netlify serves them at extensionless URLs.
  if (file.endsWith(".html")) {
    pages.set(file, file === "index.html" ? "/" : `/${file.slice(0, -5)}`);
  }
}
const paths = new Set(pages.values());
const errors = [];
const seen = new Map();
const anchors = new Map();
const links = new Map();
const read = (file, encoding) =>
  readFileSync(fsPath.join(dist, file), encoding);
const readText = (file) => read(file, "utf-8");

function unique(field, value, path) {
  if (!value) {
    return;
  }
  const key = `${field}:${value}`;
  if (seen.has(key)) {
    errors.push(`${path}: duplicate ${field} (also ${seen.get(key)})`);
  } else {
    seen.set(key, path);
  }
}

// Follow only the files advertised by the index. A stale, unlisted sitemap
// on disk must not make a missing URL pass.
function locations(file, root, entry) {
  const entries = Bun.XML.parse(readText(file))[root]?.[entry];
  if (!entries) {
    throw new Error(`${file}: missing ${entry} entries`);
  }
  return [entries].flat().map(({ loc }) => {
    if (typeof loc !== "string" || !loc.startsWith(`${SITE_URL}/`)) {
      throw new Error(`${file}: invalid sitemap location ${loc}`);
    }
    return loc.slice(SITE_URL.length);
  });
}

function readSitemap() {
  const index = "sitemap-index.xml";
  const urls = new Set();
  for (const path of locations(index, "sitemapindex", "sitemap")) {
    const file = path.slice(1);
    if (!files.has(file) || !file.endsWith(".xml")) {
      throw new Error(`${index}: invalid sitemap file ${path}`);
    }
    for (const url of locations(file, "urlset", "url")) {
      if (urls.has(url)) {
        errors.push(`${file}: duplicate sitemap URL ${url}`);
      }
      if (!paths.has(url)) {
        errors.push(`${file}: no built page for ${url}`);
      }
      urls.add(url);
    }
  }
  return urls;
}

// HTMLRewriter may deliver an element's text in several chunks.
function capture(values) {
  return {
    element() {
      values.push("");
    },
    text(chunk) {
      values[values.length - 1] += chunk.text;
    },
  };
}

// Astro escapes text and attributes differently, e.g. &#39; vs an apostrophe.
const ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  "#39": "'",
  quot: '"',
  apos: "'",
};
const ESCAPE = /&(?<entity>amp|lt|gt|#39|quot|apos);/gu;
const WHITESPACE = /\s+/gu;
const clean = (value) =>
  value
    ?.replaceAll(ESCAPE, (_, key) => ENTITIES[key])
    .replaceAll(WHITESPACE, " ")
    .trim();

function readPage(file, fail) {
  const path = pages.get(file);
  const ids = new Set();
  anchors.set(path, ids);
  const titles = [];
  const headings = [];
  const scripts = [];
  const tags = Object.create(null);
  function add(name, value) {
    if (name in tags) {
      fail(`duplicate ${name} tag`);
    }
    tags[name] = clean(value);
  }
  new HTMLRewriter()
    .on("head title", capture(titles))
    .on("h1", capture(headings))
    .on("[id]", {
      element: (el) => ids.add(clean(el.getAttribute("id"))),
    })
    .on("a[href]", {
      element(el) {
        const href = clean(el.getAttribute("href"));
        const url = URL.parse(href, SITE_URL + path);
        if (url?.origin === SITE_URL) {
          // A static route serves the same document for every filter query.
          const target = url.pathname + url.hash;
          if (!links.has(target)) {
            links.set(target, path);
          }
        }
      },
    })
    .on('script[type="application/ld+json"]', capture(scripts))
    .on('head link[rel~="canonical"]', {
      element: (link) => add("canonical", link.getAttribute("href")),
    })
    .on('head meta[property^="og:"]', {
      element: (meta) =>
        add(meta.getAttribute("property"), meta.getAttribute("content")),
    })
    .on("head meta[name]", {
      element(meta) {
        const name = meta.getAttribute("name").toLowerCase();
        if (
          name.startsWith("twitter:") ||
          ["description", "viewport", "robots", "title"].includes(name)
        ) {
          add(name, meta.getAttribute("content"));
        }
      },
    })
    .transform(readText(file));
  if (titles.length !== 1 || !titles[0].trim()) {
    fail("expected one nonempty title");
  }
  if (headings.length !== 1 || !headings[0].trim()) {
    fail("expected one nonempty h1");
  }
  return { title: clean(titles[0]), tags, scripts };
}

const BAD_WINDOWS_DESCRIPTION =
  /\b(?:Stored in|Check) [A-Z]:(?=[.\s]|$)|\bregex:|(?:Key files: |Look for ).*[^.]\.\.(?=\s|$)/u;

function checkMeta(path, { title, tags }, fail) {
  const url = SITE_URL + path;
  const { description } = tags;
  for (const name of [
    "viewport",
    "description",
    "og:type",
    "og:image",
    "og:image:alt",
    "og:locale",
  ]) {
    if (!tags[name]) {
      fail(`missing ${name}`);
    }
  }
  const expected = {
    title,
    canonical: url,
    "og:site_name": SITE_NAME,
    "og:url": url,
    "og:title": title,
    "og:description": description,
    "og:image:type": "image/png",
    "og:image:width": "1200",
    "og:image:height": "630",
    "twitter:card": "summary_large_image",
    "twitter:url": url,
    "twitter:title": title,
    "twitter:description": description,
    "twitter:image": tags["og:image"],
    "twitter:image:alt": tags["og:image:alt"],
  };
  for (const [name, value] of Object.entries(expected)) {
    if (!tags[name] || tags[name] !== value) {
      fail(`missing or incorrect ${name}`);
    }
  }
  unique("canonical", tags.canonical, path);
  unique("title", title?.toLowerCase(), path);
  unique("description", description?.toLowerCase(), path);
  if (
    description?.includes("…") &&
    description.split("(").length !== description.split(")").length
  ) {
    fail("description cut inside parentheses");
  }
  if (
    path.startsWith("/artifact/") &&
    BAD_WINDOWS_DESCRIPTION.test(description)
  ) {
    fail("malformed Windows file or path in description");
  }
}

// Check the PNG container and chunk checksums without decompressing every
// 1200x630 image. Checking only the header would miss truncated output.
function validCard(bytes) {
  if (
    bytes.toString("hex", 0, 16) !== "89504e470d0a1a0a0000000d49484452" ||
    bytes.length < 33 ||
    bytes.readUInt32BE(16) !== 1200 ||
    bytes.readUInt32BE(20) !== 630
  ) {
    return false;
  }
  let hasData = false;
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const type = bytes.toString("ascii", offset + 4, offset + 8);
    const end = offset + 8 + bytes.readUInt32BE(offset);
    if (
      end + 4 > bytes.length ||
      crc32(bytes.subarray(offset + 4, end)) !== bytes.readUInt32BE(end)
    ) {
      return false;
    }
    if (type === "IEND") {
      return hasData && end === offset + 8 && end + 4 === bytes.length;
    }
    hasData ||= type === "IDAT" && end > offset + 8;
    offset = end + 4;
  }
  return false;
}

const CHOOSER = /^\/eventlogs\/(?<id>\d+)$/u;
function checkCard(path, image, fail) {
  const file =
    image?.startsWith(`${SITE_URL}/`) && image.slice(SITE_URL.length + 1);
  if (!file || !files.has(file) || !file.endsWith(".png")) {
    fail(`missing or invalid local og:image ${image}`);
    return;
  }
  const bytes = read(file);
  if (!validCard(bytes)) {
    fail(`invalid 1200x630 PNG ${file}`);
  }
  const chooser = CHOOSER.exec(path);
  if (chooser && file !== `og/pages/eventlogs-${chooser.groups.id}.png`) {
    fail(`expected a dedicated event ID card, got ${file}`);
  } else if (path !== "/404") {
    unique("OG card", Bun.hash(bytes), path);
  }
}

const INTERNAL_LINKS = new Set(["@id", "url", "image", "item"]);
const SOURCE_LINKS = new Set(["isBasedOn", "sameAs"]);
const ABSOLUTE_URL = /^https:\/\/[^/\\\s][^\\\s]*$/u;
function checkUrl(key, raw, fail) {
  const url =
    typeof raw === "string" && ABSOLUTE_URL.test(raw) && URL.parse(raw);
  if (!url || (INTERNAL_LINKS.has(key) && url.origin !== SITE_URL)) {
    fail(`invalid JSON-LD URL (${key}) ${raw}`);
  } else if (url.origin === SITE_URL) {
    const asset =
      files.has(url.pathname.slice(1)) && !url.pathname.endsWith(".html");
    if (url.search || !(paths.has(url.pathname) || asset)) {
      fail(`unresolved JSON-LD URL (${key}) ${raw}`);
    }
  }
}

function checkLinks(node, fail) {
  for (const [key, value] of Object.entries(node)) {
    if (INTERNAL_LINKS.has(key) || SOURCE_LINKS.has(key)) {
      for (const raw of [value].flat()) {
        checkUrl(key, raw, fail);
      }
    } else if (value && typeof value === "object") {
      checkLinks(value, fail);
    }
  }
}

const EVENT_CHANNEL = /^(?<channel>.+) log, event \d+:/u;
function checkSchema(path, { title, tags, scripts }, fail) {
  if (!scripts.length) {
    fail("missing JSON-LD");
  }
  let article = false;
  for (const script of scripts) {
    let schema;
    try {
      schema = JSON.parse(script);
    } catch {
      fail("invalid JSON-LD syntax");
      continue;
    }
    if (
      schema?.["@context"] !== "https://schema.org" ||
      !(
        schema["@type"] ||
        (Array.isArray(schema["@graph"]) && schema["@graph"].length)
      )
    ) {
      fail("invalid JSON-LD schema");
      continue;
    }
    checkLinks(schema, fail);
    if (
      schema["@type"] === "BreadcrumbList" &&
      schema.itemListElement?.at?.(-1)?.item !== SITE_URL + path
    ) {
      fail("last JSON-LD breadcrumb must match canonical");
    }
    if (schema["@type"] === "TechArticle") {
      article = true;
      if (
        typeof schema.headline !== "string" ||
        !schema.headline.trim() ||
        schema.mainEntityOfPage?.["@id"] !== SITE_URL + path ||
        schema.image !== tags["og:image"]
      ) {
        fail("incorrect TechArticle headline, mainEntityOfPage or image");
        continue;
      }
      // A hard cut used to drop some or all of the event channel. Accept
      // either the complete channel or the site's shorter display title.
      const channel = EVENT_CHANNEL.exec(tags["og:image:alt"])?.groups.channel;
      if (
        channel &&
        !schema.headline.includes(channel) &&
        title !== `${schema.headline} | ${SITE_NAME}`
      ) {
        fail("incomplete event headline in JSON-LD");
      }
    }
  }
  if (tags["og:type"] === "article" && !article) {
    fail("missing TechArticle JSON-LD");
  }
}

const sitemap = readSitemap();
const NOINDEX = /\b(?:noindex|none)\b/iu;
if (!paths.has("/")) {
  errors.push("missing homepage");
}
for (const file of [...pages.keys()].toSorted()) {
  const path = pages.get(file);
  const fail = (message) => errors.push(`${path}: ${message}`);
  const page = readPage(file, fail);
  const noindex = NOINDEX.test(page.tags.robots);
  if (path === "/404" && !noindex) {
    fail("404 must be noindex");
  }
  if (noindex === sitemap.has(path)) {
    fail(
      noindex
        ? "noindex page in sitemap"
        : "indexable page missing from sitemap"
    );
  }
  checkMeta(path, page, fail);
  checkCard(path, page.tags["og:image"], fail);
  checkSchema(path, page, fail);
}

// Check fragments only after all pages have been read. Evidence links often
// point to a particular finding on another profile.
for (const [target, source] of links) {
  const [path, fragment] = target.split("#", 2);
  if (!paths.has(path)) {
    if (!files.has(path.slice(1))) {
      errors.push(`${source}: unresolved internal link ${target}`);
    }
  } else if (path === CONVERTER_PATH && fragment?.startsWith("s=")) {
    // The converter reads its rule from the fragment on startup.
    const encoded = new URLSearchParams(fragment).get("s");
    if (!encoded || !decodeShareState(encoded)?.rule.trim()) {
      errors.push(`${source}: invalid converter share link`);
    }
  } else if (fragment && !anchors.get(path).has(decodeURIComponent(fragment))) {
    errors.push(`${source}: missing anchor ${target}`);
  }
}

console.log(
  `Checked ${pages.size} HTML pages and ${sitemap.size} sitemap URLs.`
);
if (errors.length) {
  console.error(`${errors.length} SEO errors:\n${errors.join("\n")}`);
  process.exitCode = 1;
}
