import { expect, test } from "@playwright/test";
import sharp from "sharp";

test("the hero pattern fades before both edges on an ultrawide display", async ({
  page,
}) => {
  await page.setViewportSize({ width: 3440, height: 1440 });
  await page.goto("/");

  // A solid fill makes the actual mask measurable independently of the GPU,
  // dot positions, theme and the availability of WebGL.
  const field = await page.locator("evidence-field").screenshot({
    style: `
      .hero { background: black }
      .hero-inner, evidence-field canvas { visibility: hidden }
      evidence-field { background: white !important; opacity: 1 !important }
    `,
  });
  const columns = await sharp(field)
    .resize(100, 1, { fit: "fill" })
    .greyscale()
    .raw()
    .toBuffer();
  expect(columns[0]).toBeLessThan(5);
  expect(columns.at(-1)).toBeLessThan(5);
  expect(Math.max(...columns)).toBeGreaterThan(80);
});

test("arrow keys select an activity and Tab reaches its evidence", async ({
  browserName,
  page,
}) => {
  await page.goto("/");
  const guide = page.getByRole("group", { name: "Find evidence by activity" });
  await guide.getByRole("radio", { name: "Execution" }).press("ArrowDown");
  await expect(guide.getByRole("radio", { name: "File access" })).toBeChecked();
  await expect(guide.getByText("Did this program run?")).toBeHidden();
  // On macOS WebKit, Option-Tab includes links in the focus order.
  const linkTab = browserName === "webkit" && process.platform === "darwin";
  await page.keyboard.press(linkTab ? "Alt+Tab" : "Tab");
  const link = guide.getByRole("link", { name: /^Jump Lists/u });
  await expect(link).toBeFocused();
  await link.press("Enter");
  await expect(page).toHaveURL("/artifact/jumplists");
  await page.goBack();
  await expect(page).toHaveURL("/");
  await expect(guide.getByRole("radio", { name: "File access" })).toBeChecked();
  await expect(link).toBeVisible();
});

test.describe("mobile landing page without JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 360, height: 800 } });

  test("the guide and footer keep their links usable", async ({ page }) => {
    await page.goto("/");
    const guide = page.getByRole("group", {
      name: "Find evidence by activity",
    });
    await guide.getByText("Network", { exact: true }).click();
    await expect(
      guide.getByRole("link", { name: /^Sysmon 3/u })
    ).toHaveAttribute("href", "/eventlogs/sysmon/3");
    await expect(guide.getByRole("link")).toHaveCount(5);
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("link", { name: "Saved" })).toHaveAttribute(
      "href",
      "/dashboard?view=saved"
    );
    const links = await guide.or(footer).getByRole("link").all();
    const bounds = await Promise.all(links.map((link) => link.boundingBox()));
    for (const box of bounds) {
      expect(box?.x).toBeGreaterThanOrEqual(0);
      expect(box && box.x + box.width).toBeLessThanOrEqual(360);
    }
    await footer.getByRole("link", { name: "Back to top" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  });
});
