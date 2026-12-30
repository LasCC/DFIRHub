import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

import type { Framework } from "../../src/lib/frameworks";

const directory = "/ai-framework";

test("Registry filters distinguish lookups, writes and cleanup across hive spellings", async ({
  page,
}) => {
  await page.goto(directory + "?category=registry&operation=write");
  const matrix = page.locator("[data-frameworks]");
  const search = matrix.getByRole("searchbox");
  const operation = matrix.getByLabel("Registry operation");
  const evidence = matrix.getByLabel("Evidence type");
  const results = matrix.locator("a[data-kind]:visible");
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
  const matrix = page.locator("[data-frameworks]");
  const results = matrix.locator("a[data-kind]:visible");
  await expect(results).toHaveCount(1);
  const href = await results.getAttribute("href");
  const checkCategory = async (category: string) => {
    await matrix.getByLabel("Evidence type").selectOption(category);
    await expect(results).toHaveCount(1);
    await expect(results).toHaveAttribute("href", String(href));
  };
  await checkCategory("persistence");
  await checkCategory("registry");
  await results.click();
  const link = page.locator(".framework-finding:has(:target) .source-match a");
  await expect(link).toHaveText(
    String.raw`HKCU\Software\Microsoft\Windows\CurrentVersion\Run`
  );
  await expect(link).toHaveAttribute("href", /\/blob\/[0-9a-f]{40}\/.*#L\d+$/u);
});

test("AI Framework exports the profiles, findings and pinned sources behind the matrix", async ({
  page,
}) => {
  await page.goto(directory);
  const matrix = page.locator("[data-frameworks]");
  const request = page.waitForEvent("download");
  await matrix.getByRole("link", { name: /All findings/u }).click();
  const download = await request;
  expect(download.suggestedFilename()).toBe("ai-framework-evidence.json");
  const profiles: Omit<Framework, "sourceFile">[] = JSON.parse(
    await readFile(await download.path(), "utf-8")
  );
  const links = await matrix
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
    await matrix
      .locator("a[data-kind]")
      .evaluateAll((rows) => rows.map((row) => row.getAttribute("href")))
  ).toEqual(anchors);
  await expect(matrix.getByRole("status")).toHaveText(
    `${profiles.length} frameworks · ${anchors.length} findings`
  );
});

test("AI Framework counts open the matching tool records and their exact sections", async ({
  page,
}) => {
  await page.goto(directory);
  const matrix = page.locator("[data-frameworks]");
  const count = matrix.getByRole("link", { name: /^Cairn, Tool,/u });
  const total = Number(await count.getAttribute("data-count"));
  expect(total).toBeGreaterThan(0);
  await count.click();
  await expect(matrix.getByLabel("Evidence type")).toHaveValue("tool");
  await expect(matrix.getByRole("searchbox")).toHaveValue("oritera/Cairn");
  const results = matrix.locator("a[data-kind]:visible");
  await expect(results).toHaveCount(total);
  await expect(
    matrix.locator('a[data-kind="tool"][href^="/ai-framework/cairn#"]:visible')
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
  const matrix = page.locator("[data-frameworks]");
  const query = matrix.getByRole("searchbox");
  const platform = matrix.getByLabel("Platform");
  const scope = matrix.getByLabel("Evidence location");
  const path = String.raw`HKCU\Software\Microsoft\Windows\CurrentVersion\Run`;
  await expect(matrix.getByLabel("Evidence type")).toHaveValue("registry");
  await query.fill(path);
  await platform.selectOption("windows");
  await scope.selectOption("target");
  const hit = matrix.locator('a[href^="/ai-framework/cyberstrikeai#"]:visible');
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
  await expect(matrix.getByRole("status")).toHaveText(
    "0 frameworks · 0 findings"
  );
  await matrix.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(directory);
  await expect(query).toBeFocused();
  await expect(
    matrix.getByRole("link", { name: /^CyberStrikeAI, Registry,/u })
  ).toBeVisible();
});
