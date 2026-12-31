import { expect, test } from "@playwright/test";

test.use({ serviceWorkers: "block" });

test("home suggestions wait for focus and use the latest input when the index arrives", async ({
  page,
}) => {
  const gate = Promise.withResolvers<null>();
  let requests = 0;
  await page.route("**/home-search.json", async (route) => {
    requests++;
    await gate.promise;
    await route.continue();
  });
  await page.goto("/");
  const input = page.locator("#home-search");
  const popup = page.locator("#home-search-results");
  const options = popup.getByRole("option");
  const action = page.locator(".landing-query button");
  try {
    await expect(input).toBeVisible();
    expect(requests).toBe(0);
    await input.fill("Event 4688");
    await expect.poll(() => requests).toBe(1);
    await input.fill("Chrome");
    await expect(action).toBeHidden();
  } finally {
    gate.resolve(null);
  }
  await expect(options.first()).toHaveAttribute("href", "/artifact/chrome");
  await expect(action).toHaveAccessibleName("Open Chrome");
  await expect(input).toHaveAttribute("aria-expanded", "true");
  await input.press("ArrowUp");
  await expect(options.last()).toHaveAttribute("aria-selected", "true");
  await expect(input).toHaveAttribute(
    "aria-activedescendant",
    await options.last().evaluate((item) => item.id)
  );
  await expect(input).toBeFocused();
  await input.press("Escape");
  await expect(input).toHaveAttribute("aria-expanded", "false");
  await expect(input).not.toHaveAttribute("aria-activedescendant");
  await expect(popup).toBeHidden();
});

test("the native home search form still opens a catalog query without suggestions", async ({
  page,
}) => {
  await page.route("**/home-search.json", (route) =>
    route.fulfill({ status: 503, body: "Unavailable" })
  );
  await page.goto("/");
  const input = page.locator("#home-search");
  await input.fill("amcache");
  await expect(page.locator("#home-search-results")).toContainText(
    "Suggestions are unavailable"
  );
  await input.press("Enter");
  await expect(page).toHaveURL("/artifacts?q=amcache");
});
