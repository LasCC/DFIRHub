import { expect, test } from "@playwright/test";
import sharp from "sharp";

test("the featured icons update examples without replacing the search query", async ({
  page,
}) => {
  await page.goto("/");
  const arc = page.getByRole("navigation", { name: "Featured artifacts" });
  const input = page.locator("astro-island:not([ssr]) #home-search");
  const examples = page.locator("[data-examples]:visible");
  const linux = arc.getByRole("link", { name: "Linux artifacts" });
  await expect(page.locator(".motion")).toBeHidden();
  await linux.hover();
  await expect(examples.getByRole("link")).toHaveText([
    "SSH logins",
    "Cron",
    "Journal",
    "sudo",
  ]);
  await expect(input).toHaveAttribute("placeholder", /\/var\/log\/auth\.log/u);
  await input.fill("auth.log");
  await arc.getByRole("link", { name: "Cloud-init logs" }).hover();
  await expect(input).toHaveValue("auth.log");
  await input.press("Escape");
  await linux.press("ArrowRight");
  const docker = arc.getByRole("link", { name: "Docker host records" });
  await expect(docker).toBeFocused();
  await expect(
    examples.getByRole("link", { name: "Docker", exact: true })
  ).toHaveAttribute("href", "/linux/docker");
  await docker.press("Enter");
  await expect(page).toHaveURL("/linux/docker");
  await page.goBack();
  await arc.getByRole("link", { name: "Kubernetes client config" }).hover();
  await examples.getByRole("link", { name: "Kubeconfig" }).click();
  await expect(page).toHaveURL("/artifact/developercloudcredentials");
});

test("the arc moves left and pauses for reading, input and reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install();
  await page.goto("/");
  const first = page.locator("[data-topic]").first();
  const active = page.locator("[data-examples]:visible");
  const pause = page.getByRole("button", { name: "Pause animation" });
  await expect(pause).toBeVisible();
  await pause.click();
  await page.clock.fastForward(6000);
  await expect(first).toHaveAttribute("data-topic", "terminal");
  await page.getByRole("button", { name: "Play animation" }).click();
  await page.clock.fastForward(5100);
  await expect(first).toHaveAttribute("data-topic", "cloud");
  await expect(active).toHaveAttribute("data-examples", "linux");
  await active.getByRole("link", { name: "SSH logins" }).hover();
  await page.clock.fastForward(6000);
  await expect(first).toHaveAttribute("data-topic", "cloud");
  await page.locator("#home-search").click();
  await page.clock.fastForward(6000);
  await expect(first).toHaveAttribute("data-topic", "cloud");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(pause).toBeHidden();
  await page.locator("h1").click();
  await page.clock.fastForward(6000);
  await expect(first).toHaveAttribute("data-topic", "cloud");
});

test("the library links published sources and separates planned coverage", async ({
  page,
}) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  const library = nav.getByRole("button", { name: "Library" });
  await library.press("Enter");
  const linux = nav.getByRole("link", { name: "Linux artifacts" });
  await expect(linux).toHaveAttribute("href", "/linux");
  await expect(linux).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(linux).toBeHidden();

  const planned = page.getByRole("list", { name: "Planned coverage" });
  await expect(planned.getByRole("listitem")).toHaveText([
    "Cloud",
    "Containers",
    "Kubernetes",
  ]);
  await expect(planned.getByRole("link")).toHaveCount(0);
  await nav.getByRole("link", { name: "By activity" }).click();
  await expect(
    page.getByRole("heading", { name: "Find evidence by activity" })
  ).toBeInViewport();

  await library.click();
  await linux.click();
  await expect(page).toHaveURL("/linux");
  await page.locator("#linux-search").fill("/var/log/secure");
  const results = page.locator('[data-results="linux"]');
  await results.locator('a[href="/linux/ssh-logins"]').click();
  await expect(
    page.getByRole("heading", { name: "SSH authentication" })
  ).toBeVisible();
  await expect(page.locator(".query-result:visible")).toContainText("grep -E");
  await page
    .locator(".query-formats")
    .getByText("Live", { exact: true })
    .click();
  await expect(page.locator(".query-result:visible")).toContainText(
    "journalctl"
  );
});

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
    await expect(page.locator("[data-topic=linux]")).toHaveAttribute(
      "href",
      "/linux"
    );
    await expect(page.locator(".motion")).toBeHidden();
    await expect(
      page.getByRole("link", { name: "SSH logins" })
    ).toHaveAttribute("href", "/linux/ssh-logins");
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
