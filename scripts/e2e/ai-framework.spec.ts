import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

import type { Framework } from "../../src/lib/frameworks";

const directory = "/ai-framework";

test("Registry filters distinguish lookups, writes and cleanup across hive spellings", async ({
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
  await search.fill(String.raw`HKCU:\Environment`);
  await operation.selectOption("read");
  await expect(results).toHaveCount(1);
  await expect(results).toContainText("Desktop home lookup");
  await operation.selectOption("delete");
  await expect(results).toHaveCount(1);
  await expect(results).toContainText("User environment cleanup");
  await evidence.selectOption("command");
  await expect(operation).toBeHidden();
  await expect(page).not.toHaveURL(/operation=/u);
  await expect(results).toContainText("Desktop home lookup");
});

test("A single startup finding appears under command, persistence and Registry with a direct source match", async ({
  page,
}) => {
  await page.goto(directory + "?category=command&q=SystemUpdate+reg.exe");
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
    String.raw`HKCU\Software\Microsoft\Windows\CurrentVersion\Run`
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
    `${profiles.length} frameworks · ${anchors.length} findings`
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
  await page.addInitScript(() => {
    let copied = "";
    Object.defineProperty(navigator, "clipboard", {
      value: {
        readText: () => Promise.resolve(copied),
        writeText: (text: string) => {
          copied = text;
          return Promise.resolve();
        },
      },
    });
  });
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
    'a[href^="/ai-framework/cyberstrikeai#"]:visible'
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
    .locator('[data-copy-label="Indicator"]')
    .filter({ hasText: path })
    .click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(path);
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
    "0 frameworks · 0 findings"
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
  const shortcut = project.getByRole("link", { name: /Recurring scans/u });
  const href = await shortcut.getAttribute("href");
  await shortcut.click();
  await expect(page).toHaveURL(String(href));
  const reader = page.locator(".framework-finding:visible");
  await expect(reader).toHaveCount(1);
  await expect(
    reader.getByRole("heading", { name: /Recurring scans/u })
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
  await expect(reader.locator(".note-limit")).toBeHidden();
  await reader.getByText("How to verify", { exact: true }).click();
  await expect(reader.locator(".note-limit")).toBeVisible();
  await reader.locator("summary").filter({ hasText: "Sources" }).click();
  await expect(reader.locator("a[data-citation]").first()).toBeVisible();
  await page.getByRole("button", { name: "Next finding" }).click();
  await expect(
    reader.getByRole("heading", { name: /Queue delay/u })
  ).toBeVisible();
  await page.reload();
  await expect(
    reader.getByRole("heading", { name: /Queue delay/u })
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
  await search.fill("PI_CODING_AGENT_DIR");
  const options = page.locator(".finding-option:visible");
  await expect(options).toHaveCount(1);
  await options.click();
  await expect(page.locator(".framework-finding:visible")).toHaveCount(1);
  await expect(page.locator("[data-hit]:visible")).toHaveText(
    "PI_CODING_AGENT_DIR"
  );
  await page.getByRole("button", { name: "All findings" }).click();
  await expect(search).toHaveValue("PI_CODING_AGENT_DIR");
  await expect(options).toHaveCount(1);
  await search.fill("missing_test_path_123456");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(search).toHaveValue("");
  await expect(options).toHaveCount(10);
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
  await expect(project).toHaveAttribute("src", /^\/apps\/artex\./u);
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
