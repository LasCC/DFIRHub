import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  onPreBuild,
  onSuccess,
} from "../../../netlify/plugins/indexnow/index.js";
import { SITE_URL } from "../../lib/site";

vi.mock("node:timers/promises", () => ({ setTimeout: vi.fn() }));

const index = `<sitemapindex><sitemap><loc>${SITE_URL}/sitemap-0.xml</loc></sitemap></sitemapindex>`;

function page(route: string, date?: string) {
  const lastmod = date ? `<lastmod>${date}</lastmod>` : "";
  return `<url><loc>${SITE_URL}/${route}</loc>${lastmod}</url>`;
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

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("production IndexNow notifications", () => {
  it("sends new and newer URLs individually, ignoring date format changes", async () => {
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
    const { requests } = await deploy(`<urlset>${live}</urlset>`, built, 202);
    const urls = requests.map((request) => {
      const url = new URL(request.url);
      expect(request.method).toBe("GET");
      expect(url.origin + url.pathname).toBe(
        "https://api.indexnow.org/indexnow"
      );
      expect(url.searchParams.get("key")).toBeTruthy();
      return url.searchParams.get("url");
    });
    expect(urls).toEqual([`${SITE_URL}/new`, `${SITE_URL}/changed`]);
    expect(delay).toHaveBeenCalledOnce();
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
    expect(
      requests.map(({ url }) => new URL(url).searchParams.get("url"))
    ).toEqual([`${SITE_URL}/old`, `${SITE_URL}/new`]);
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
      page("new") + page("next"),
      429
    );
    expect(requests).toHaveLength(1);
    expect(show).toHaveBeenCalledWith({
      summary: expect.stringContaining("429"),
    });
  });

  it("leaves bulk changes to the sitemap after the notification budget", async () => {
    const changes = Array.from({ length: 25 }, (_, i) => page(`new-${i}`));
    const { requests, show } = await deploy(
      `<urlset>${page("")}</urlset>`,
      page("") + changes.join("")
    );
    expect(requests).toHaveLength(20);
    expect(show).toHaveBeenCalledWith({
      summary: expect.stringContaining("5 over notification budget"),
    });
  });
});
