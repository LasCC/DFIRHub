import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import type { Finding, Framework } from "../../src/lib/frameworks";
import { clipboard, trackClipboard } from "./clipboard";

const directory = "/ai-framework";

test.describe("AI Framework before the page scripts load", () => {
  test.use({
    serviceWorkers: "block",
    hasTouch: true,
    viewport: { width: 360, height: 800 },
  });

  async function delayModules(page: Page, path: string) {
    const gate = Promise.withResolvers<null>();
    await page.route("**/_astro/*.js", async (route) => {
      await gate.promise;
      await route.continue();
    });
    await page.goto(path, { waitUntil: "commit" });
    return () => gate.resolve(null);
  }

  test("early layout taps take effect and survive filtering and back navigation", async ({
    page,
  }) => {
    const release = await delayModules(page, directory);
    const catalog = page.locator("[data-frameworks]");
    const grid = catalog.getByRole("button", { name: "Grid view" });
    const list = catalog.getByRole("button", { name: "List view" });
    const cells = catalog.locator(".framework-cells").first();
    try {
      await list.tap();
      await expect(catalog).not.toHaveAttribute("data-ready", "");
      await expect(list).toHaveAttribute("aria-pressed", "true");
      await expect(cells).toBeVisible();
      await expect(page).toHaveURL(directory + "?layout=list");
      await grid.tap();
      await expect(cells).toBeHidden();
      await expect(page).toHaveURL(directory);
      await list.tap();
    } finally {
      release();
    }
    await expect(catalog).toHaveAttribute("data-ready", "");
    await expect(cells).toBeVisible();
    await catalog.getByLabel("Evidence location").selectOption("target");
    await expect(cells).toBeHidden();
    await catalog.getByRole("button", { name: "Clear filters" }).tap();
    await expect(cells).toBeVisible();
    await catalog.locator("h2 a").first().tap();
    await expect(page.locator("[data-explorer]")).toHaveAttribute(
      "data-ready",
      ""
    );
    await page.goBack();
    await expect(list).toHaveAttribute("aria-pressed", "true");
    await expect(cells).toBeVisible();
    await grid.tap();
    await expect(page).toHaveURL(directory);
    await expect(cells).toBeHidden();
  });

  for (const width of [360, 1280]) {
    test(`the first finding stays put when the toolbar becomes active at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      const release = await delayModules(page, directory + "/cyberstrikeai");
      const explorer = page.locator("[data-explorer]");
      const first = explorer.locator(".finding-option").first();
      const offset = () =>
        first.evaluate((row) => {
          const panel = row.closest(".finding-browser");
          if (!panel) {
            throw new Error("Missing findings panel");
          }
          return (
            row.getBoundingClientRect().top - panel.getBoundingClientRect().top
          );
        });
      let before: number;
      try {
        await expect(first).toBeVisible();
        await expect(explorer).not.toHaveAttribute("data-ready", "");
        before = await offset();
      } finally {
        release();
      }
      await expect(explorer).toHaveAttribute("data-ready", "");
      await expect(explorer.getByRole("searchbox")).toBeVisible();
      expect(await offset()).toBeCloseTo(before, 0);
    });
  }
});

test.describe("AI Framework without JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 360, height: 800 } });

  test("scoped links explain all locations, offer the target export and keep every finding reachable", async ({
    page,
  }) => {
    await page.goto(directory + "?scope=target");
    await expect(page.locator(".framework-filters")).toBeHidden();
    await expect(page.locator(".catalog-heading")).toContainText(
      "filters in links don’t apply",
      { useInnerText: true }
    );
    const download = page.getByRole("link", { name: /target hunts \(JSON\)/u });
    await expect(download).toBeVisible();
    await expect(download).toHaveAttribute(
      "href",
      directory + "/target-hunts.json"
    );
    await expect(download).toHaveAttribute(
      "download",
      "ai-framework-target-hunts.json"
    );

    await page.goto(directory + "/cyberstrikeai?scope=target");
    await expect(page.locator(".finding-scope-note")).toBeVisible();
    await expect(page.locator(".finding-toolbar")).toHaveCSS("display", "none");
    const options = page.locator(".finding-option:visible");
    await expect(page.locator(".framework-finding:visible")).toHaveCount(
      await options.count()
    );
    await expect(
      page.locator('.finding-option[data-scope="Target"]').first()
    ).toBeVisible();
    await page
      .locator('.finding-option[data-scope="Controller"]')
      .first()
      .click();
    await expect(page.locator(".framework-finding h2:target")).toBeInViewport();
  });
});

test("Registry filters match hive spellings and exclude writes from read and deletion results", async ({
  page,
}) => {
  await page.goto(directory + "?category=registry&operation=write");
  const directoryView = page.locator("[data-frameworks]");
  const search = directoryView.getByRole("searchbox");
  const operation = directoryView.getByLabel("Registry operation");
  const evidence = directoryView.getByLabel("Evidence type");
  const results = directoryView.locator("a[data-kind]:visible");
  await expect(operation).toHaveValue("write");
  await search.fill(
    String.raw`HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Run`
  );
  await expect(results).toHaveCount(1);
  await expect(results).toHaveAttribute("data-operation", "write");
  await expect(results).toContainText("SystemUpdate");
  await search.fill(
    String.raw`HKCU:\Software\Microsoft\Windows\CurrentVersion\Run`
  );
  await expect(results).toHaveCount(1);
  await operation.selectOption("read");
  await expect(results).toHaveCount(0);
  await operation.selectOption("delete");
  await expect(results).toHaveCount(0);
  await evidence.selectOption("command");
  await expect(operation).toBeHidden();
  await expect(page).not.toHaveURL(/operation=/u);
  await expect(results).toContainText("SystemUpdate");
});

test("A single startup finding appears under command, persistence and Registry with a direct source match", async ({
  page,
}) => {
  await page.goto(directory + "?category=command&q=SystemUpdate+REG_SZ");
  const directoryView = page.locator("[data-frameworks]");
  const results = directoryView.locator("a[data-kind]:visible");
  await expect(results).toHaveCount(1);
  const href = await results.getAttribute("href");
  const checkCategory = async (category: string) => {
    await directoryView.getByLabel("Evidence type").selectOption(category);
    await expect(results).toHaveCount(1);
    await expect(results).toHaveAttribute("href", String(href));
  };
  await checkCategory("persistence");
  await checkCategory("registry");
  await results.click();
  const link = page.locator(".framework-finding:has(:target) .source-match a");
  await expect(link).toHaveAttribute(
    "title",
    String.raw`reg add HKCU\Software\Microsoft\Windows\CurrentVersion\Run /v SystemUpdate /t REG_SZ`
  );
  await expect(link).toHaveAttribute("href", /\/blob\/[0-9a-f]{40}\/.*#L\d+$/u);
});

test("AI Framework exports the profiles, findings and pinned sources behind the directory", async ({
  page,
}) => {
  await page.goto(directory);
  const directoryView = page.locator("[data-frameworks]");
  const request = page.waitForEvent("download");
  await page.getByRole("link", { name: /All findings/u }).click();
  const download = await request;
  expect(download.suggestedFilename()).toBe("ai-framework-evidence.json");
  const profiles: Omit<Framework, "sourceFile">[] = JSON.parse(
    await readFile(await download.path(), "utf-8")
  );
  const links = await directoryView
    .locator("h2 a")
    .evaluateAll((anchors) =>
      anchors.map((anchor) => anchor.getAttribute("href"))
    );
  expect(links).toContain("/ai-framework/artex");
  expect(links).toEqual(profiles.map((profile) => profile.href));
  const anchors = profiles.flatMap(({ repo, revision, findings, href }) =>
    findings.map(({ id, sources }) => {
      const prefix = `https://github.com/${repo}/blob/${revision}/`;
      expect(sources.some((url) => url.startsWith(prefix))).toBe(true);
      return `${href}#${id}`;
    })
  );
  expect(
    await directoryView
      .locator("a[data-kind]")
      .evaluateAll((rows) => rows.map((row) => row.getAttribute("href")))
  ).toEqual(anchors);
  await expect(directoryView.getByRole("status")).toHaveText(
    `${anchors.length} findings in ${profiles.length} frameworks`
  );
});

test("AI Framework counts open the matching tool records and their exact sections", async ({
  page,
}) => {
  await page.goto(directory);
  const directoryView = page.locator("[data-frameworks]");
  await directoryView.getByRole("button", { name: "List view" }).click();
  const count = directoryView.getByRole("link", { name: /^Cairn, Tool,/u });
  const total = Number(await count.getAttribute("data-count"));
  expect(total).toBeGreaterThan(0);
  await count.click();
  await expect(directoryView.getByLabel("Evidence type")).toHaveValue("tool");
  await expect(directoryView.getByRole("searchbox")).toHaveValue(
    "oritera/Cairn"
  );
  const results = directoryView.locator("a[data-kind]:visible");
  await expect(results).toHaveCount(total);
  await expect(
    directoryView.locator(
      'a[data-kind="tool"][href^="/ai-framework/cairn#"]:visible'
    )
  ).toHaveCount(total);
  const finding = results.last();
  const title = await finding.locator("strong").textContent();
  expect(title).toBeTruthy();
  const href = await finding.getAttribute("href");
  await finding.click();
  await expect(page).toHaveURL(String(href));
  await expect(page.locator("main h1")).toHaveText("Cairn");
  await expect(page.locator("main :target")).toContainText(String(title));
  await expect(page.locator("main :target")).toBeInViewport();
  await page.goBack();
  await expect(results).toHaveCount(total);
});

test("AI Framework mobile search preserves target scope and copies the original registry path", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await trackClipboard(page);
  await page.goto(directory + "?category=registry");
  const directoryView = page.locator("[data-frameworks]");
  const query = directoryView.getByRole("searchbox");
  const platform = directoryView.getByLabel("Platform");
  const scope = directoryView.getByLabel("Evidence location");
  const path = String.raw`HKCU\Software\Microsoft\Windows\CurrentVersion\Run`;
  await expect(directoryView.getByLabel("Evidence type")).toHaveValue(
    "registry"
  );
  await query.fill(path);
  await platform.selectOption("windows");
  await scope.selectOption("target");
  const hit = directoryView.locator(
    'a[data-kind][href^="/ai-framework/cyberstrikeai?scope=target#"]:visible'
  );
  await expect(hit.locator("code")).toHaveText(path);
  await page.reload();
  await expect(query).toHaveValue(path);
  await expect(platform).toHaveValue("windows");
  await expect(scope).toHaveValue("target");
  await expect(hit).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth)
  ).toBeLessThanOrEqual(360);
  await hit.click();
  await expect(page.locator("main h1")).toHaveText("CyberStrikeAI");
  await page
    .getByRole("button", { name: "Copy indicator " + path, exact: true })
    .click();
  await expect.poll(() => clipboard(page)).toBe(path);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth)
  ).toBeLessThanOrEqual(360);

  await page.goBack();
  await expect(scope).toHaveValue("target");
  await platform.selectOption("linux");
  await expect(hit).toBeHidden();
  await platform.selectOption("windows");
  await expect(hit).toBeVisible();
  await scope.selectOption("controller");
  await expect(directoryView.getByRole("status")).toHaveText(
    "0 findings in 0 frameworks"
  );
  await directoryView.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(directory);
  await expect(query).toBeFocused();
  await expect(
    directoryView.getByRole("link", {
      name: /^SystemUpdate Run key|Registry SystemUpdate Run key/u,
    })
  ).toBeVisible();
});

test("A project card opens a single record with its exact matching indicator and verification notes", async ({
  page,
}) => {
  await page.goto(directory);
  const catalog = page.locator("[data-frameworks]");
  const project = catalog
    .locator(".framework-profile")
    .filter({ has: page.getByRole("heading", { name: /^RedAmon/u }) });
  await expect(project.locator("a[data-kind]:visible")).toHaveCount(3);
  const shortcut = project.getByRole("link", { name: /Cache canary/u });
  const href = await shortcut.getAttribute("href");
  await shortcut.click();
  await expect(page).toHaveURL(String(href));
  const reader = page.locator(".framework-finding:visible");
  await expect(reader).toHaveCount(1);
  await expect(
    reader.getByRole("heading", { name: /Cache canary/u })
  ).toBeVisible();
  const line = reader.locator(".source-match a");
  await expect(line).toHaveAttribute(
    "href",
    /^https:\/\/github\.com\/samugit83\/redamon\/blob\/[0-9a-f]{40}\/.*#L\d+$/u
  );
  const term = await line.getAttribute("title");
  await expect(
    reader.locator(".indicator-row:has(.source-match) code")
  ).toHaveText(String(term));
  await expect(reader.locator(".note-limit")).toBeVisible();
  await reader.getByText("How to verify", { exact: true }).click();
  await expect(reader.locator(".note-limit")).toBeHidden();
  await reader.locator("summary").filter({ hasText: "Sources" }).click();
  await expect(reader.locator("a[data-citation]").first()).toBeVisible();
  await page.getByRole("button", { name: "Next finding" }).click();
  await expect(
    reader.getByRole("heading", { name: /Authenticated and anonymous reads/u })
  ).toBeVisible();
  await page.reload();
  await expect(
    reader.getByRole("heading", { name: /Authenticated and anonymous reads/u })
  ).toBeVisible();
  await page.getByRole("button", { name: "Previous finding" }).click();
  await expect(page).toHaveURL(String(href));
});

test("Mobile project search preserves the filtered list when returning from a record", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 720 });
  await page.goto(directory + "/cairn");
  const search = page.getByRole("searchbox", { name: "Search findings" });
  const options = page.locator(".finding-option:visible");
  const total = await options.count();
  expect(total).toBeGreaterThan(1);
  await search.fill("PI_CODING_AGENT_DIR");
  await expect(options).toHaveCount(1);
  await options.click();
  await expect(page.locator(".framework-finding:visible")).toHaveCount(1);
  await expect(page.locator("[data-hit]:visible")).toContainText(
    "PI_CODING_AGENT_DIR"
  );
  await page.getByRole("button", { name: "All findings" }).click();
  await expect(search).toHaveValue("PI_CODING_AGENT_DIR");
  await expect(options).toHaveCount(1);
  await search.fill("missing_test_path_123456");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(search).toHaveValue("");
  await expect(options).toHaveCount(total);
});

test("Clearing the framework search keeps active filters and reset restores the project grid", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(directory + "?category=network&q=RedAmon");
  const catalog = page.locator("[data-frameworks]");
  const input = catalog.getByRole("searchbox");
  const type = catalog.getByLabel("Evidence type");
  await expect(input).toHaveValue("RedAmon");
  await catalog.getByRole("button", { name: "Clear search" }).click();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("");
  await expect(type).toHaveValue("network");
  await expect(page).toHaveURL(directory + "?category=network");
  await catalog.getByRole("button", { name: "Clear filters" }).click();
  await expect(
    catalog.getByRole("button", { name: "Grid view" })
  ).toHaveAttribute("aria-pressed", "true");
  const project = catalog.locator('a[href="/ai-framework/artex"] img');
  await expect(project).toHaveAttribute(
    "src",
    /^\/apps\/artex\.[\w-]+\.48\.webp$/u
  );
  await expect(project).toHaveAttribute(
    "srcset",
    /^\/apps\/artex\.[\w-]+\.webp 2x$/u
  );
  await expect(project).toHaveAttribute("loading", "eager");
  await expect(catalog.locator(".category-art img").last()).toHaveAttribute(
    "loading",
    "lazy"
  );
  await expect
    .poll(() => project.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await project.click();
  const panel = page.locator(".finding-browser");
  const filter = panel.getByLabel("Filter evidence");
  await filter.selectOption("log");
  await panel.getByRole("searchbox").fill("exploration_id");
  await panel.getByRole("button", { name: "Clear search" }).click();
  await expect(filter).toHaveValue("log");
  await expect(panel.getByRole("searchbox")).toHaveValue("");
  await expect(page.locator(".framework-finding:visible")).toHaveCount(1);
});

test("List rows and location results fit their content on a wide screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 2286, height: 1240 });
  await page.goto(directory);
  const catalog = page.locator("[data-frameworks]");
  const cards = catalog.locator(".framework-profile:visible");
  const location = catalog.getByLabel("Evidence location");
  const checkRows = async () => {
    const gaps = await cards.evaluateAll((rows) =>
      rows.map((row) => {
        const bounds = row.getBoundingClientRect();
        const content = [...row.children].map((el) =>
          el.getBoundingClientRect()
        );
        return bounds.bottom - Math.max(...content.map((box) => box.bottom));
      })
    );
    expect(gaps.length).toBeGreaterThan(1);
    expect(Math.max(...gaps)).toBeLessThan(16);
  };
  await catalog.getByRole("button", { name: "List view" }).click();
  await expect(catalog.locator(".framework-cells").first()).toBeVisible();
  await checkRows();
  const checkLocation = async (scope: string) => {
    await location.selectOption(scope);
    await expect(
      catalog.locator("a[data-kind]:visible").first()
    ).toHaveAttribute("data-scope", scope);
    await checkRows();
  };
  await checkLocation("target");
  await checkLocation("runtime");
  await checkLocation("controller");
  await catalog.getByRole("button", { name: "Clear filters" }).click();
  await checkRows();
  await catalog.getByRole("button", { name: "Grid view" }).click();
  await checkLocation("target");
});

test("The framework grid fills the last row and stacks shortcuts on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 2100, height: 1100 });
  await page.goto(directory);
  const grid = page.locator("#framework-results");
  const measure = () =>
    grid.evaluate((element) => {
      const { left, right } = element.getBoundingClientRect();
      const cards = [...element.querySelectorAll(".framework-profile")].map(
        (card) => {
          const box = card.getBoundingClientRect();
          const links = [...card.querySelectorAll("a[data-kind]")]
            .map((link) => link.getBoundingClientRect())
            .filter((rect) => rect.width && rect.height);
          return {
            left: box.left,
            right: box.right,
            top: box.top,
            width: box.width,
            count: links.length,
            available: card.querySelectorAll("a[data-kind]").length,
            columns: new Set(links.map((link) => link.left)).size,
          };
        }
      );
      return { left, right, cards };
    });

  const wide = await measure();
  const rows = [...Map.groupBy(wide.cards, (card) => card.top).values()];
  expect(rows.length).toBeGreaterThan(1);
  for (const row of rows) {
    const last = row === rows.at(-1);
    expect(row).toHaveLength(last ? 2 : 4);
    expect(row[0].left).toBeCloseTo(wide.left, 0);
    expect(row.at(-1)?.right).toBeCloseTo(wide.right, 0);
    for (const card of row) {
      expect(card.width).toBeCloseTo(row[0].width, 0);
      expect(card.count).toBe(last ? Math.min(6, card.available) : 3);
      expect(card.columns).toBe(last ? 2 : 1);
    }
  }

  await page.setViewportSize({ width: 360, height: 800 });
  const mobile = await measure();
  expect(mobile.cards).toHaveLength(wide.cards.length);
  for (const card of mobile.cards) {
    expect(card.left).toBeCloseTo(mobile.left, 0);
    expect(card.right).toBeCloseTo(mobile.right, 0);
    expect(card.count).toBe(3);
    expect(card.columns).toBe(1);
  }
});

test("a target-only link stays empty when a profile has no target findings", async ({
  page,
}) => {
  await page.goto(directory + "/pentagi?scope=target");
  const explorer = page.locator("[data-explorer][data-ready]");
  await expect(explorer.locator("[data-total]")).toHaveText("0");
  await expect(explorer.locator(".framework-finding:visible")).toHaveCount(0);
  await explorer.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(directory + "/pentagi");
  await expect(explorer.locator(".framework-finding:visible")).toHaveCount(1);
});

test("Target exports and deep links keep controller records out of the selected scope", async ({
  page,
}) => {
  await page.goto(directory);
  await page.getByRole("link", { name: /Browse \d+ target hunts/u }).click();
  const catalog = page.locator("[data-frameworks]");
  await expect(catalog.getByLabel("Evidence location")).toHaveValue("target");
  const rows = catalog.locator("a[data-kind]:visible");
  await expect(
    catalog.locator('a[data-kind]:not([data-scope="target"]):visible')
  ).toHaveCount(0);
  const pending = page.waitForEvent("download");
  await catalog.getByRole("link", { name: /target hunts \(JSON\)/u }).click();
  const file = await pending;
  expect(file.suggestedFilename()).toBe("ai-framework-target-hunts.json");
  const targets: (Finding & { href: string })[] = JSON.parse(
    await readFile(await file.path(), "utf-8")
  );
  expect(targets.length).toBeGreaterThan(0);
  expect(
    targets.every(
      (f) => f.scope === "Target" && f.basis === "Source" && f.hunt.query
    )
  ).toBe(true);
  expect(
    await rows.evaluateAll((links) => links.map((a) => a.getAttribute("href")))
  ).toEqual(targets.map(({ href }) => href));
  const first = catalog
    .locator('a[data-kind][href*="/cyberstrikeai?scope=target#"]')
    .first();
  const href = await first.getAttribute("href");
  await first.click();
  await expect(page).toHaveURL(String(href));
  const toggle = page.getByRole("button", { name: "Target only" });
  const controllers = page.locator(
    '.finding-option[data-scope="Controller"]:visible'
  );
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(controllers).toHaveCount(0);
  await toggle.click();
  await expect(page).not.toHaveURL(/scope=target/u);
  await expect(controllers.first()).toBeVisible();
  await controllers.first().click();
  await toggle.click();
  await expect(page).toHaveURL(/\?scope=target$/u);
  await expect(controllers).toHaveCount(0);
  await expect(
    page.locator('.finding-option[aria-current="true"]')
  ).toHaveAttribute("data-scope", "Target");
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(controllers).toHaveCount(0);
});

for (const engine of ["ripgrep", "PostgreSQL"]) {
  test(`Shiki highlights ${engine} hunts without changing the copied evidence`, async ({
    page,
  }) => {
    await trackClipboard(page);
    const theme = engine === "ripgrep" ? "dark" : "light";
    await page.addInitScript(
      (name) => localStorage.setItem("dfirhub-theme", name),
      theme
    );
    const response = await page.request.get(directory + "/evidence.json");
    const all: Framework[] = await response.json();
    const profile = all.find((p) => p.slug === "pentagi");
    if (!profile) {
      throw new Error("Missing PentAGI evidence");
    }
    const finding = profile.findings.find((f) => f.hunt.engine === engine);
    if (!finding) {
      throw new Error("Missing " + engine + " query");
    }
    await page.goto(profile.href + "#" + finding.id);
    await expect(
      page.getByText(/No distinct target marker verified/u)
    ).toBeVisible();
    const reader = page.locator(".framework-finding:visible");
    const hunt = reader.locator(".finding-hunt");
    const code = hunt.locator("pre.shiki code");
    await expect(
      code
        .locator(engine === "ripgrep" ? ".tok-command" : ".tok-keyword")
        .first()
    ).toBeVisible();
    expect(await code.textContent()).toBe(finding.hunt.query);
    const colors = await code
      .locator("span[class^=tok-]")
      .evaluateAll((spans) => [
        ...new Set(spans.map((span) => getComputedStyle(span).color)),
      ]);
    expect(colors.length).toBeGreaterThanOrEqual(3);
    await hunt.getByRole("button", { name: /Copy hunt query/iu }).click();
    await expect.poll(() => clipboard(page)).toBe(finding.hunt.query);
    if (finding.hunt.engine === "ripgrep") {
      await hunt.getByRole("button", { name: /Copy regex/iu }).click();
      await expect.poll(() => clipboard(page)).toBe(finding.hunt.pattern);
      const indicator = reader.locator(".indicator-row code.shiki").first();
      await expect(indicator.locator(".tok-command").first()).toBeVisible();
      expect(await indicator.textContent()).toBe(finding.indicators[0]);
      await indicator.click();
      await expect.poll(() => clipboard(page)).toBe(finding.indicators[0]);
    }
  });
}

test("The client hunt returns a highlighted YARA rule with identical text in the download and export", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const result = await page.request.get(directory + "/target-hunts.json");
  const targets: (Finding & { href: string })[] = await result.json();
  const beacon = targets.find((finding) => finding.hunt.engine === "YARA");
  if (!beacon) {
    throw new Error("Missing CyberStrikeAI rule");
  }
  await page.goto(directory + "?scope=target&q=yara");
  const match = page.locator("a[data-kind]:visible").first();
  await expect(match).toHaveAttribute("href", beacon.href);
  await match.click();
  const panel = page.locator(
    "[data-explorer][data-ready] .finding-hunt:visible"
  );
  await expect(panel).toHaveCount(1);
  const code = panel.locator("pre.shiki code");
  await expect(code.locator(".tok-variable").first()).toBeVisible();
  expect(await code.textContent()).toBe(beacon.hunt.query);
  const downloading = page.waitForEvent("download");
  await panel.getByRole("link", { name: "Download YARA rule" }).click();
  const file = await downloading;
  expect(file.suggestedFilename()).toMatch(/\.yar$/u);
  expect(await readFile(await file.path(), "utf-8")).toBe(beacon.hunt.query);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth)
  ).toBeLessThanOrEqual(360);
});
