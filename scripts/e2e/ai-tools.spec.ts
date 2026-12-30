import { expect, test } from "@playwright/test";

const icon = "/categories/ai-tools.webp";

for (const [catalog, href] of [
  ["linux", "/linux?category=ai-tools"],
  ["artifacts", "/category/ai-tools"],
]) {
  test(`${catalog} shows the same robot in the sidebar and the AI tools card`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/${catalog}`);
    const shortcut = page.locator(`.nav-children a[href="${href}"]:visible`);
    const card = page.locator(`a.category-title[href="${href}"]`);
    await Promise.all(
      [shortcut, card].map(async (link) => {
        const image = link.locator("img");
        await expect(image).toBeVisible();
        await expect(image).toHaveAttribute("src", icon);
        await expect
          .poll(() =>
            image.evaluate((img: HTMLImageElement) => img.naturalWidth)
          )
          .toBeGreaterThan(0);
      })
    );
    await shortcut.click();
    await expect(page).toHaveURL(href);
    await expect(shortcut).toHaveAttribute("aria-current", "page");
  });
}

test("Linux and Windows AI filters find the same database and link to each other on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const openDatabase = async (catalog: string, href: string) => {
    await page.goto(`/${catalog}?category=ai-tools`);
    await expect(page.getByLabel("Filter by category")).toHaveValue("ai-tools");
    const rows = page.locator("[data-catalog-rows] [data-artifact-link]");
    await expect.poll(() => rows.count()).toBeGreaterThan(20);
    await expect(rows.locator('img[src^="/apps/"]')).toHaveCount(
      await rows.count()
    );
    await page.locator(`#${catalog}-search`).fill("opencode.db");
    await expect(rows).toHaveCount(1);
    await expect(rows).toHaveAttribute("href", href);
    await rows.click();
    await expect(page).toHaveURL(href);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(390);
  };
  await openDatabase("artifacts", "/artifact/opencode");
  await openDatabase("linux", "/linux/opencode-sessions");
  await page
    .locator(
      'ul[aria-labelledby="windows-tools-heading"] a[href="/artifact/opencode"]'
    )
    .click();
  await expect(
    page.locator('a[href$="/Targets/Apps/OpenCode.tkape"]')
  ).toBeVisible();
  await expect(
    page.locator(
      'ul[aria-labelledby="linux-tools-heading"] a[href="/linux/opencode-sessions"]'
    )
  ).toBeVisible();
});

test("Windows AI tools exposes local definitions and the Linux category", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/category/ai-tools");
  await expect(page.locator("main h1")).toHaveText("AI tools on Windows");
  await expect(
    page.locator(".catalog-heading .category-art img")
  ).toHaveAttribute("src", icon);
  await expect(
    page.getByRole("link", { name: "Linux AI tools", exact: true })
  ).toHaveAttribute("href", "/linux?category=ai-tools");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth)
  ).toBeLessThanOrEqual(390);
  await page.locator("#category-search").fill("LM Studio");
  await page.locator('#category-targets a[href="/artifact/lmstudio"]').click();
  const path = "/targets/ai-tools/LMStudio.tkape";
  await expect(page.locator(".detail-art img")).toHaveAttribute(
    "src",
    /^\/apps\/lmstudio\.[\w-]{12}\.webp$/u
  );
  await expect(page.locator(`a[href="${path}"]`)).toBeVisible();
  const response = await page.request.get(path);
  expect(response.ok()).toBe(true);
  expect(await response.text()).toContain("Author: DFIRHub");
});
