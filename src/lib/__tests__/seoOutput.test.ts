import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { crc32, deflateSync } from "node:zlib";

import type { TestContext } from "vitest";
import { expect, it } from "vitest";

import { encodeShareState } from "../sigma/share";
import { SITE_NAME, SITE_URL } from "../site";

// A real grayscale PNG with a single distinguishing pixel.
function png(pixel: number, width = 1200) {
  function chunk(name: string, data: Buffer) {
    const body = Buffer.concat([Buffer.from(name), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(630, 4);
  header[8] = 8;
  const pixels = Buffer.alloc((width + 1) * 630);
  pixels[1] = pixel;
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(pixels)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const home = "og-image.png";
const chooser = "og/pages/eventlogs-1.png";
const homeCard = png(0);
const chooserCard = png(1);

function html(route: string, file = home, title = `Analyst's tools ${route}`) {
  const description = `Evidence for ${route}`;
  const url = SITE_URL + route;
  const image = `${SITE_URL}/${file}`;
  const tags = {
    title,
    description,
    viewport: "width=device-width",
    "og:type": "website",
    "og:locale": "en_US",
    "og:site_name": SITE_NAME,
    "og:title": title,
    "og:description": description,
    "og:url": url,
    "og:image": image,
    "og:image:alt": title,
    "og:image:type": "image/png",
    "og:image:width": "1200",
    "og:image:height": "630",
    "twitter:card": "summary_large_image",
    "twitter:title": title,
    "twitter:description": description,
    "twitter:url": url,
    "twitter:image": image,
    "twitter:image:alt": title,
  };
  const meta = Object.entries(tags).map(
    ([key, value]) =>
      `<meta content="${value}" ${key.startsWith("og:") ? "property" : "name"}="${key}">`
  );
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", url: SITE_URL, sameAs: ["https://example.org"] },
    ],
  };
  return `<html><head><title>${title.replace("'", "&#39;")}</title>
    ${meta.join("\n")}<link href="${url}" rel="canonical">
    ${route === "/404" ? '<meta name="robots" content="NOINDEX, follow">' : ""}
    <script type="application/ld+json">${JSON.stringify(data)}</script>
    </head><body><h1>${title}</h1></body></html>`;
}

const sitemap = (...routes: string[]) =>
  `<urlset>${routes.map((route) => `<url><loc>${SITE_URL}${route}</loc></url>`).join("")}</urlset>`;

function fixture({ onTestFinished }: TestContext) {
  const dist = mkdtempSync(path.join(tmpdir(), "dfirhub-seo-"));
  onTestFinished(() => rmSync(dist, { recursive: true, force: true }));
  function write(file: string, data: string | Buffer) {
    const output = path.join(dist, file);
    mkdirSync(path.dirname(output), { recursive: true });
    writeFileSync(output, data);
  }
  write("index.html", html("/"));
  write("404.html", html("/404"));
  write("eventlogs/1.html", html("/eventlogs/1", chooser));
  write(home, homeCard);
  write(chooser, chooserCard);
  write(
    "sitemap-index.xml",
    `<sitemapindex>
    <sitemap><loc>${SITE_URL}/sitemap-0.xml</loc></sitemap>
    <sitemap><loc>${SITE_URL}/sitemap-1.xml</loc></sitemap>
  </sitemapindex>`
  );
  write("sitemap-0.xml", sitemap("/"));
  write("sitemap-1.xml", sitemap("/eventlogs/1"));
  const run = () =>
    spawnSync("bun", ["scripts/check-seo.mjs", dist], { encoding: "utf-8" });
  return { write, run };
}

it("checks a standalone build, including the noindex 404 and split sitemap", (ctx) => {
  const result = fixture(ctx).run();
  expect(result.status, result.stderr).toBe(0);
  expect(result.stdout).toContain("3 HTML pages and 2 sitemap URLs");
});

it("resolves links and deep links after reading all pages", (ctx) => {
  const { write, run } = fixture(ctx);
  write("download.json", "{}");
  write(
    "index.html",
    html("/").replace(
      "</body>",
      `
    <a href="/eventlogs/1?view=list#example">Example</a>
    <a href="/eventlogs/1#missing">Missing</a>
    <a href="/download.json" download>Download</a>
    <a href="/unpublished">Unpublished</a></body>`
    )
  );
  write(
    "eventlogs/1.html",
    html("/eventlogs/1", chooser).replace("<h1>", '<h1 id="example">')
  );
  const { stderr, status } = run();
  expect(status).toBe(1);
  expect(stderr).toContain("2 SEO errors");
  expect(stderr).toContain("missing anchor /eventlogs/1#missing");
  expect(stderr).toContain("unresolved internal link /unpublished");
});

it("validates converter shares and still checks ordinary fragments", (ctx) => {
  const { write, run } = fixture(ctx);
  const share = encodeShareState({ rule: "title: Example", backend: "splunk" });
  write("converter.html", html("/converter"));
  write("sitemap-0.xml", sitemap("/", "/converter"));
  write(
    "index.html",
    html("/").replace(
      "</body>",
      `
      <a href="/converter#s=${share}">Try</a>
      <a href="/converter#s=bad">Broken</a>
      <a href="/converter#missing">Missing</a>
      <a href="/eventlogs/1#s=${share}">Wrong page</a></body>`
    )
  );
  const { stderr } = run();
  expect(stderr.match(/invalid converter share link/gu)).toHaveLength(1);
  expect(stderr).toContain("missing anchor /converter#missing");
  expect(stderr).toContain("missing anchor /eventlogs/1#s=");
});

it("reports missing tags and duplicate or wrong canonicals, titles and descriptions", (ctx) => {
  const { write, run } = fixture(ctx);
  write(
    "eventlogs/1.html",
    html("/", chooser).replace('name="twitter:image"', 'name="other"')
  );
  const { status, stderr } = run();
  expect(status).toBe(1);
  expect(stderr).toContain("/eventlogs/1: missing or incorrect canonical");
  expect(stderr).toContain("missing or incorrect twitter:image");
  for (const field of ["canonical", "title", "description"]) {
    expect(stderr).toContain(`duplicate ${field}`);
  }
});

it("compares both directions and ignores unlisted sitemap files", (ctx) => {
  const { write, run } = fixture(ctx);
  write("sitemap-1.xml", sitemap("/404", "/", "/gone"));
  write("sitemap-2.xml", sitemap("/eventlogs/1"));
  const { stderr } = run();
  expect(stderr).toContain("/404: noindex page in sitemap");
  expect(stderr).toContain("/eventlogs/1: indexable page missing from sitemap");
  expect(stderr).toContain("duplicate sitemap URL");
  expect(stderr).toContain("no built page for /gone");
});

it("rejects a generic event preview even when copied to the right filename", (ctx) => {
  const { write, run } = fixture(ctx);
  write("eventlogs/1.html", html("/eventlogs/1"));
  expect(run().stderr).toContain("expected a dedicated event ID card");
  write("eventlogs/1.html", html("/eventlogs/1", chooser));
  write(chooser, homeCard);
  expect(run().stderr).toContain("duplicate OG card");
});

it("rejects missing, undersized, truncated and corrupt PNG files", (ctx) => {
  const { write, run } = fixture(ctx);
  const corrupt = Buffer.from(chooserCard);
  corrupt[40] ^= 1;
  write("404.html", html("/404", "missing.png"));
  write(home, png(1, 200));
  write(chooser, chooserCard.subarray(0, -1));
  write("corrupt.png", corrupt);
  write("extra.html", html("/extra", "corrupt.png"));
  write("sitemap-1.xml", sitemap("/eventlogs/1", "/extra"));
  const { stderr } = run();
  expect(stderr).toContain("/404: missing or invalid local og:image");
  for (const file of [home, chooser, "corrupt.png"]) {
    expect(stderr).toContain(`invalid 1200x630 PNG ${file}`);
  }
});

it("checks all JSON-LD scripts and nested local and external URLs offline", (ctx) => {
  const { write, run } = fixture(ctx);
  write(
    "index.html",
    html("/")
      .replace("https://example.org", "/relative")
      .replace(`"url":"${SITE_URL}"`, `"url":"${SITE_URL}/missing"`)
      .replace(
        "</head>",
        '<script type="application/ld+json">{</script></head>'
      )
  );
  const { stderr } = run();
  expect(stderr).toContain("invalid JSON-LD URL (sameAs)");
  expect(stderr).toContain("unresolved JSON-LD URL (url)");
  expect(stderr).toContain("invalid JSON-LD syntax");
});

it("flags truncated descriptions, malformed paths and clipped event headlines", (ctx) => {
  const { write, run } = fixture(ctx);
  write(
    "artifact/test.html",
    html("/artifact/test", "test.png").replaceAll(
      "Evidence for /artifact/test",
      "Stored in C:. Files (example…"
    )
  );
  write("test.png", png(2));
  const article = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: "Event ID 1: Change - Secur",
    image: `${SITE_URL}/article.png`,
    mainEntityOfPage: { "@id": `${SITE_URL}/eventlogs/security/1` },
  };
  write("article.png", png(3));
  write(
    "eventlogs/security/1.html",
    html(
      "/eventlogs/security/1",
      "article.png",
      "Security log, event 1: Change"
    )
      .replace("website", "article")
      .replace(
        "</head>",
        `<script type="application/ld+json">${JSON.stringify(article)}</script></head>`
      )
  );
  write(
    "sitemap-1.xml",
    sitemap("/eventlogs/1", "/artifact/test", "/eventlogs/security/1")
  );
  const { stderr } = run();
  expect(stderr).toContain("3 SEO errors");
  expect(stderr).toContain("description cut inside parentheses");
  expect(stderr).toContain("malformed Windows file or path");
  expect(stderr).toContain("incomplete event headline in JSON-LD");
});
