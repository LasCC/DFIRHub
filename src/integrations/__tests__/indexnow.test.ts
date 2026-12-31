import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  onPreBuild,
  onSuccess,
} from "../../../netlify/plugins/indexnow/index.js";
import { SITE_URL } from "../../lib/site";

const index = `<sitemapindex><sitemap><loc>${SITE_URL}/sitemap-0.xml</loc></sitemap></sitemapindex>`;

function page(route: string, date?: string) {
  const lastmod = date ? `<lastmod>${date}</lastmod>` : "";
  return `<url><loc>${SITE_URL}/${route}</loc>${lastmod}</url>`;
}

function newPages(count: number) {
  return Array.from({ length: count }, (_, i) => page(`linux/new-${i}`)).join(
    ""
  );
}

async function deploy(
  live: string,
  built: string,
  status = 200,
  builtIndex = index
) {
  const publish = await mkdtemp(path.join(tmpdir(), "dfirhub-indexnow-"));
  const requests: Request[] = [];
  const show = vi.fn();
  vi.stubEnv("CONTEXT", "production");
  vi.stubGlobal("fetch", (url: string | URL, init?: RequestInit) => {
    if (url === `${SITE_URL}/sitemap-index.xml`) {
      return new Response(index);
    }
    if (url === `${SITE_URL}/sitemap-0.xml`) {
      return new Response(live);
    }
    requests.push(new Request(url, init));
    return new Response(null, { status });
  });

  try {
    await onPreBuild();
    await writeFile(path.join(publish, "sitemap-index.xml"), builtIndex);
    await writeFile(
      path.join(publish, "sitemap-0.xml"),
      `<urlset>${built}</urlset>`
    );
    await onSuccess({
      constants: { PUBLISH_DIR: publish },
      utils: { status: { show } },
    });
    return { requests, show };
  } finally {
    await rm(publish, { recursive: true, force: true });
  }
}

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("production IndexNow notifications", () => {
  it("posts unique new and newer URLs, ignoring date format changes", async () => {
    const live =
      page("changed", "2026-11-02") +
      page("same", "2026-11-02") +
      page("older", "2026-11-02") +
      page("missing");
    const built =
      page("changed", "2026-11-03") +
      page("same", "2026-11-02T00:00:00Z") +
      page("older", "2026-11-01") +
      page("missing", "2026-11-02") +
      page("new") +
      page("new");
    const { requests, show } = await deploy(
      `<urlset>${live}</urlset>`,
      built,
      202
    );
    expect(requests).toHaveLength(1);
    const [request] = requests;
    expect(request.url).toBe("https://api.indexnow.org/indexnow");
    expect(request.method).toBe("POST");
    expect(request.headers.get("content-type")).toContain("application/json");
    const body = await request.json();
    expect(body).toEqual({
      host: new URL(SITE_URL).host,
      key: expect.any(String),
      keyLocation: `${SITE_URL}/${body.key}.txt`,
      urlList: [`${SITE_URL}/new`, `${SITE_URL}/changed`],
    });
    expect(await readFile(`public/${body.key}.txt`, "utf-8")).toBe(body.key);
    expect(show).toHaveBeenCalledWith({
      summary: expect.stringContaining("2 pending key validation"),
    });
  });

  it("skips unchanged sitemaps", async () => {
    const same = page("artifact/blooddesk", "2026-12-30");
    const { requests } = await deploy(`<urlset>${same}</urlset>`, same);
    expect(requests).toHaveLength(0);
  });

  it("does not fetch or notify outside production", async () => {
    vi.stubEnv("CONTEXT", "deploy-preview");
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const show = vi.fn();
    await onPreBuild();
    await onSuccess({
      constants: { PUBLISH_DIR: "dist" },
      utils: { status: { show } },
    });
    expect(fetch).not.toHaveBeenCalled();
    expect(show).not.toHaveBeenCalled();
  });

  it("does not treat an unusable live sitemap as a new site", async () => {
    const { requests } = await deploy("<html>Unavailable</html>", page("new"));
    expect(requests).toHaveLength(0);
  });

  it("requests a recrawl for removed URLs ahead of discoveries", async () => {
    const { requests } = await deploy(
      `<urlset>${page("")}${page("old")}</urlset>`,
      page("") + page("new")
    );
    expect(requests).toHaveLength(1);
    await expect(requests[0].json()).resolves.toMatchObject({
      urlList: [`${SITE_URL}/old`, `${SITE_URL}/new`],
    });
  });

  it("skips the whole change set if a built sitemap is missing", async () => {
    const partialIndex = index.replace(
      "</sitemapindex>",
      `<sitemap><loc>${SITE_URL}/sitemap-1.xml</loc></sitemap></sitemapindex>`
    );
    const { requests, show } = await deploy(
      `<urlset>${page("old")}</urlset>`,
      page("new"),
      200,
      partialIndex
    );
    expect(requests).toHaveLength(0);
    expect(show).toHaveBeenCalledWith({
      summary: expect.stringContaining("ENOENT"),
    });
  });

  it("stops on rate limiting without failing the deploy", async () => {
    const { requests, show } = await deploy(
      `<urlset>${page("")}</urlset>`,
      page("") + newPages(10_001),
      429
    );
    expect(requests).toHaveLength(1);
    expect(show).toHaveBeenCalledWith({
      summary: expect.stringContaining("stopped after 0 URLs (HTTP 429)"),
    });
  });

  it("includes every new guide even when a deploy adds more than 20", async () => {
    const { requests, show } = await deploy(
      `<urlset>${page("old")}${page("", "2026-12-29")}</urlset>`,
      page("", "2026-12-30") + newPages(164)
    );
    expect(requests).toHaveLength(1);
    const { urlList } = await requests[0].json();
    expect(urlList).toEqual([
      `${SITE_URL}/old`,
      ...Array.from({ length: 164 }, (_, i) => `${SITE_URL}/linux/new-${i}`),
      `${SITE_URL}/`,
    ]);
    expect(show).toHaveBeenCalledWith({
      summary: expect.stringContaining("164 new, 1 updated, 1 removed"),
    });
  });

  it("splits a large change set at the IndexNow POST limit", async () => {
    const { requests, show } = await deploy(
      `<urlset>${page("")}</urlset>`,
      page("") + newPages(10_001)
    );
    expect(requests).toHaveLength(2);
    const { urlList } = await requests[0].json();
    expect(urlList).toHaveLength(10_000);
    expect(urlList.at(-1)).toBe(`${SITE_URL}/linux/new-9999`);
    await expect(requests[1].json()).resolves.toMatchObject({
      urlList: [`${SITE_URL}/linux/new-10000`],
    });
    expect(show).toHaveBeenCalledWith({
      summary: expect.stringContaining("sent 10001 URLs"),
    });
  });
});
