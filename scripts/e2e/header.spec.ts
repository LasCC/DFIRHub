import { expect, test } from "@playwright/test";

test.use({
  hasTouch: true,
  serviceWorkers: "block",
  viewport: { width: 390, height: 844 },
});

test("the first tap opens navigation before any scripts load", async ({
  page,
}) => {
  const gate = Promise.withResolvers<null>();
  const icons: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path === "/sources/linux.svg" || path === "/categories/apps.svg") {
      icons.push(path);
    }
  });
  await page.route("**/_astro/*.js", async (route) => {
    await gate.promise;
    await route.continue();
  });
  const menu = page.getByRole("button", { name: "Open navigation menu" });
  const drawer = page.getByRole("dialog", { name: "Navigation" });
  const linux = drawer.getByRole("link", { name: "Linux artifacts" });
  const linkTop = () =>
    linux.evaluate((link) => link.getBoundingClientRect().top);
  let initialTop: number;
  try {
    await page.goto("/artifact/prefetch", { waitUntil: "commit" });
    await expect(page.locator(".open-drawer")).toBeVisible();
    await expect(page.locator("main h1").first()).toBeVisible();
    expect(icons).toEqual([]);
    await menu.tap();
    await expect(linux).toBeVisible();
    await drawer.getByRole("button", { name: "Close navigation menu" }).tap();
    await expect(drawer).toBeHidden();
    await menu.press("Enter");
    await expect(
      drawer.getByRole("link", { name: "DFIRHub home" })
    ).toBeFocused();
    await linux.focus();
    initialTop = await linkTop();
  } finally {
    gate.resolve(null);
  }
  const expand = drawer.locator('[data-source="linux"] summary');
  await expect(expand).toHaveAccessibleName("Expand Linux artifacts");
  await expect(expand).toBeVisible();
  await expect(linux).toBeFocused();
  expect(await linkTop()).toBeCloseTo(initialTop, 0);
  await expand.tap();
  await expect(expand).toHaveAccessibleName("Collapse Linux artifacts");
  await expect(
    drawer.getByRole("link", { name: "Shell activity" })
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(menu).toBeFocused();
});

test("one navigation tree follows the breakpoint across page swaps", async ({
  page,
}) => {
  await page.goto("/artifact/prefetch");
  const menu = page.getByRole("button", { name: "Open navigation menu" });
  const drawer = page.getByRole("dialog", { name: "Navigation" });
  const rail = page.locator(".workspace-rail");
  const linux = { name: "Linux artifacts" };
  await menu.tap();
  await drawer.locator('[data-source="linux"] summary').tap();
  await expect(
    drawer.getByRole("link", { name: "Shell activity" })
  ).toBeVisible();

  await page.setViewportSize({ width: 1280, height: 844 });
  await expect(drawer).toBeHidden();
  await expect(
    rail.getByRole("link", { name: "Shell activity" })
  ).toBeVisible();
  await rail.getByRole("link", linux).click();
  await expect(page).toHaveURL("/linux");
  await expect(rail.getByRole("link", linux)).toHaveAttribute(
    "aria-current",
    "page"
  );

  await page.setViewportSize({ width: 390, height: 844 });
  await menu.tap();
  await expect(drawer.getByRole("link", linux)).toBeVisible();
  await expect(page.locator(".rail-links")).toHaveCount(1);
});

test.describe("static landing header", () => {
  test.use({ javaScriptEnabled: false });

  test("the Library menu opens the main sections without JavaScript", async ({
    page,
  }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Main navigation" });
    await expect(
      nav.getByRole("link", { name: "Sigma converter" })
    ).toBeVisible();
    await nav.getByRole("button", { name: "Library" }).tap();
    await nav.getByRole("link", { name: "Linux artifacts" }).tap();
    await expect(page).toHaveURL("/linux");
    await expect(nav.getByRole("link", { name: "Dashboard" })).toBeVisible();
  });
});
