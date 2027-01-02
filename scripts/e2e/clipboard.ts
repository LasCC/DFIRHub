import type { Page } from "@playwright/test";

// Keep copy tests isolated from the machine clipboard and from parallel tests.
export async function trackClipboard(page: Page) {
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
}

export function clipboard(page: Page) {
  return page.evaluate(() => navigator.clipboard.readText());
}
