// Start `bun run dev`, then run `bun scripts/check-hero-previews.ts`.
// The gallery only exists in development, outside the production e2e suite.
import type { Page } from "@playwright/test";
import { chromium, expect } from "@playwright/test";

import { designs, previewPath } from "../src/components/hero-preview/designs";

const baseURL = process.env.BASE_URL ?? "http://127.0.0.1:4321";

// Start on the homepage. Visiting a hydrated page first can hide a missing
// Fast Refresh runtime when Quick find is the first React component loaded.
async function checkQuickFind(page: Page) {
  await page.goto("/");
  await page.keyboard.press("Meta+k");
  const dialog = page.getByRole("dialog", { name: "Search DFIRHub" });
  const input = dialog.getByRole("combobox").first();
  await expect(input).toBeFocused();
  await expect(dialog.getByRole("option").first()).toBeVisible();
  await input.fill("Prefetch");
  await expect(
    dialog.getByRole("option", { name: /Prefetch/u }).first()
  ).toBeVisible();
  await input.press("Escape");
  await expect(dialog).toBeHidden();
}

async function checkLayout(page: Page, index: number) {
  const { name } = designs[index];
  const picker = page.getByLabel("Choose a design");
  const markers = page.locator(".arc a[data-topic][href]");
  if (index > 0) {
    await picker.selectOption(previewPath(index));
  }
  await expect(page.locator("main")).toHaveAttribute("data-arrangement", name);
  await expect(markers).toHaveCount(7);
  await page.evaluate(() => document.fonts.ready);
  // Sample the artwork itself. A foreground heading can cover just part
  // of an otherwise visible link, especially at the ends of the arc.
  const blocked = () =>
    markers.evaluateAll((links) =>
      links
        .filter((link) => {
          const art = link
            .querySelector("[data-detail]")
            ?.getBoundingClientRect();
          if (!art?.width || !art.height) {
            return true;
          }
          const x = art.left + art.width / 2;
          const y = art.top + art.height / 2;
          return [-10, 0, 10].some(
            (offset) =>
              !link.contains(document.elementFromPoint(x + offset, y)) ||
              !link.contains(document.elementFromPoint(x, y + offset))
          );
        })
        .map((link) => link.getAttribute("data-topic"))
    );
  await expect
    .poll(blocked, { message: `${name} at ${page.viewportSize()?.width}px` })
    .toEqual([]);
}

async function checkControls(page: Page) {
  await page.clock.install();
  await page.goto(previewPath(0));
  const markers = page.locator(".arc [data-topic]");
  const motion = page.locator(".motion");
  const examples = page.locator("[data-examples]:visible");
  await expect(motion).toBeHidden();
  await expect(markers.first().locator(".art")).toHaveCSS(
    "animation-name",
    "none"
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByRole("button", { name: "Pause animation" }).click();
  await page.clock.fastForward(5500);
  await expect(examples).toHaveAttribute("data-examples", "featured");
  await page.getByRole("button", { name: "Play animation" }).click();
  await page.clock.fastForward(5500);
  await expect(examples).not.toHaveAttribute("data-examples", "featured");

  await markers.first().press("ArrowLeft");
  await expect(markers.last()).toBeFocused();
  await expect(page).toHaveURL(previewPath(0));
  const input = page.locator("#home-search");
  await input.fill("Event 4688");
  await expect(page.locator("#home-search-option-0")).toHaveAttribute(
    "href",
    "/eventlogs/security/4688"
  );
  await input.press("Escape");
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(previewPath(1));

  // The dock also lifts the nearest neighbor, but less than the target.
  await page.locator('[data-topic="linux"]').hover();
  await expect
    .poll(() =>
      markers.locator(".art").evaluateAll((icons) => {
        const scales = icons.map(
          (icon) => new DOMMatrix(getComputedStyle(icon).transform).a
        );
        return scales[4] > scales[5] && scales[5] > scales[6];
      })
    )
    .toBe(true);
}

const browser = await chromium.launch();
try {
  await Promise.all(
    [390, 1366].map(async (width) => {
      const page = await browser.newPage({
        baseURL,
        hasTouch: width === 390,
        reducedMotion: "reduce",
        viewport: { width, height: 900 },
      });
      await checkQuickFind(page);
      await page.goto(previewPath(0));
      await expect(
        page.getByLabel("Choose a design").locator("option")
      ).toHaveCount(10);
      for (const index of designs.keys()) {
        // Each selection navigates the same tab.
        // oxlint-disable-next-line no-await-in-loop
        await checkLayout(page, index);
      }
      if (width === 1366) {
        await checkControls(page);
      }
      await page.close();
    })
  );
  console.log("Quick find and hero previews passed on desktop and mobile.");
} finally {
  await browser.close();
}
