import { expect, test } from "@playwright/test";
import sharp from "sharp";

test("the homepage opens a natural event query and Linux log questions on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const input = page.locator("astro-island:not([ssr]) #home-search");
  const first = page.locator("#home-search-option-0");
  await input.fill("Event 4688");
  await expect(first).toHaveAttribute("href", "/eventlogs/security/4688");
  await input.press("Enter");
  await expect(page).toHaveURL("/eventlogs/security/4688");
  await page.goto("/");
  await input.fill("Where are the Tomcat access logs on Linux?");
  await expect(first).toHaveAttribute("href", "/linux/tomcat-access");
  await first.click();
  await expect(page).toHaveURL("/linux/tomcat-access");
  await expect(page.locator("main")).toContainText("localhost_access_log");
  await page.goto("/linux?category=web-and-application-logs");
  await page.locator("#linux-search").fill("Nginx request ID");
  await page.locator('[data-results] a[href="/linux/request-ids"]').click();
  await expect(page.locator("main a[download]")).toHaveCount(3);
  await expect(page.locator("main")).toContainText("12,157");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth)
  ).toBeLessThanOrEqual(390);
});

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
  const cloud = arc.getByRole("link", { name: "Cloud artifacts" });
  await cloud.hover();
  await expect(cloud).toHaveAttribute("href", "/cloud");
  await expect(examples.getByRole("link")).toHaveText([
    "CloudTrail",
    "Entra sign-ins",
    "BigQuery",
    "S3 access",
  ]);
  await expect(input).toHaveValue("auth.log");
  await input.press("Escape");
  await linux.press("ArrowRight");
  const docker = arc.getByRole("link", { name: "Container artifacts" });
  await expect(docker).toBeFocused();
  await expect(
    examples.getByRole("link", { name: "Docker events", exact: true })
  ).toHaveAttribute("href", "/containers/docker-events");
  await docker.press("Enter");
  await expect(page).toHaveURL("/containers");
  await page.goBack();
  await arc.getByRole("link", { name: "Kubernetes artifacts" }).hover();
  await examples.getByRole("link", { name: "API audit logs" }).click();
  await expect(page).toHaveURL("/kubernetes/api-audit");
});

for (const renderer of ["default", "CSS fallback"]) {
  test(`the ${renderer} glow follows the focused icon with reduced motion`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    if (renderer === "CSS fallback") {
      await page.addInitScript(() => {
        HTMLCanvasElement.prototype.getContext = () => null;
      });
    }
    await page.goto("/");
    const arc = page.getByRole("navigation", { name: "Featured artifacts" });
    const warmth = async () => {
      // Sample the same area without the icons or labels tinting the result.
      const field = await arc.screenshot({
        style: ".hero-inner { opacity: 0 }",
      });
      const [red, , blue] = await sharp(field)
        .resize(1, 1, { fit: "fill" })
        .raw()
        .toBuffer();
      return red - blue;
    };
    await arc.getByRole("link", { name: "Windows artifacts" }).focus();
    await expect.poll(warmth).toBeLessThan(0);
    await arc.getByRole("link", { name: "Prefetch" }).focus();
    await expect.poll(warmth).toBeGreaterThan(0);
  });
}

test("the icons rotate right and pause for reading, input and reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install();
  await page.goto("/");
  const active = page.locator("[data-examples]:visible");
  const heading = page.locator(".hero h1");
  const pause = page.getByRole("button", { name: "Pause animation" });
  await expect(pause).toBeVisible();
  const icons = page.locator("[data-topic]");
  const art = icons.first().locator(".art");
  await expect(art).toHaveCSS("animation-play-state", "running");
  const topics = () =>
    icons.evaluateAll((items) => items.map((item) => item.dataset.topic));
  // The links change slots. The arc, suggestions and pause button stay put.
  const targets = () =>
    page
      .locator("[data-topic], [data-examples]:visible a, .motion")
      .evaluateAll((links) =>
        links.map((link) => {
          const { x, y, width, height } = link.getBoundingClientRect();
          return [x, y, width, height];
        })
      );
  const initial = await targets();
  const order = await topics();
  await pause.click();
  await expect(art).toHaveCSS("animation-play-state", "paused");
  await page.clock.fastForward(6000);
  await expect(active).toHaveAttribute("data-examples", "featured");
  expect(await topics()).toEqual(order);
  await page.getByRole("button", { name: "Play animation" }).click();
  await expect(art).toHaveCSS("animation-play-state", "running");
  await page.clock.fastForward(5100);
  await expect(active).toHaveAttribute("data-examples", "windows");
  await expect(page.locator("#home-search")).toHaveAttribute(
    "placeholder",
    /Amcache\.hve/u
  );
  expect(await topics()).toEqual([...order.slice(-1), ...order.slice(0, -1)]);
  await expect.poll(targets).toEqual(initial);
  await active.getByRole("link", { name: "Amcache" }).hover();
  await expect(art).toHaveCSS("animation-play-state", "paused");
  await page.clock.fastForward(6000);
  await expect(active).toHaveAttribute("data-examples", "windows");
  await heading.hover();
  await page.clock.fastForward(5100);
  await expect(active).toHaveAttribute("data-examples", "cloud");
  await expect.poll(targets).toEqual(initial);
  await page.locator("#home-search").click();
  await expect(art).toHaveCSS("animation-play-state", "paused");
  await page.clock.fastForward(6000);
  await expect(active).toHaveAttribute("data-examples", "cloud");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(art).toHaveCSS("animation-name", "none");
  await expect(pause).toBeHidden();
  await heading.click();
  await page.clock.fastForward(6000);
  await expect(active).toHaveAttribute("data-examples", "cloud");
  expect(await topics()).toEqual([...order.slice(-2), ...order.slice(0, -2)]);
  await icons.first().press("ArrowLeft");
  await expect(icons.last()).toBeFocused();
  await expect(active).toHaveAttribute("data-examples", "linux");
});

test.describe("mobile carousel", () => {
  test.use({
    hasTouch: true,
    reducedMotion: "no-preference",
    viewport: { width: 393, height: 738 },
  });

  test("floating icons and rotation resume after closing the navigation menu", async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto("/");
    const art = page.locator("[data-topic] .art");
    const heights = () =>
      art.evaluateAll((items) =>
        items.map((item) => item.getBoundingClientRect().top)
      );
    const active = page.locator("[data-examples]:visible");
    await expect(art).toHaveCount(7);
    const initial = await heights();
    await expect.poll(heights).not.toEqual(initial);
    await page.getByRole("button", { name: "Open navigation menu" }).tap();
    await expect(art.first()).toHaveCSS("animation-play-state", "paused");
    await page.clock.fastForward(6000);
    await expect(active).toHaveAttribute("data-examples", "featured");
    await page.getByRole("button", { name: "Close navigation menu" }).tap();
    await expect(art.first()).toHaveCSS("animation-play-state", "running");
    await page.clock.fastForward(5100);
    await expect(active).toHaveAttribute("data-examples", "windows");
  });
});

test("global search suspends the spotlight until the dialog closes", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install();
  await page.goto("/");
  const active = page.locator("[data-examples]:visible");
  await expect(page.locator(".motion")).toBeVisible();
  await page
    .locator("astro-island:not([ssr])")
    .getByRole("button", { name: "Open search dialog" })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.clock.fastForward(6000);
  await expect(active).toHaveAttribute("data-examples", "featured");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.clock.fastForward(5100);
  await expect(active).toHaveAttribute("data-examples", "windows");
});

test("the library links published sources and the cloud storage guide", async ({
  page,
}) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  const library = nav.getByRole("button", { name: "Library" });
  await library.press("Enter");
  const linux = nav.getByRole("link", { name: "Linux artifacts" });
  await expect(linux).toHaveAttribute("href", "/linux");
  await expect(linux).toBeVisible();
  await expect(
    nav.getByRole("link", { name: "Cloud", exact: true })
  ).toHaveAttribute("href", "/cloud");
  await page.keyboard.press("Escape");
  await expect(linux).toBeHidden();

  await expect(page.locator('.landing-cards a[href="/cloud"]')).toContainText(
    "AWS"
  );
  await nav.getByRole("link", { name: "By activity" }).click();
  await expect(
    page.getByRole("heading", { name: "Find evidence by activity" })
  ).toBeInViewport();
  await page.getByText("Cloud storage", { exact: true }).click();
  await expect(
    page.locator('#guide-cloud-storage a[href="/cloud/gcp-storage"]')
  ).toBeVisible();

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

for (const width of [1440, 768, 393, 320]) {
  test(`the icons have even gaps and clear the labels and headline at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const arc = page.getByRole("navigation", { name: "Featured artifacts" });
    const heading = page.getByRole("heading", {
      name: "Digital forensics, explained.",
    });
    const link = arc.getByRole("link", { name: "Kubernetes artifacts" });
    await link.hover();
    const label = link.locator(".topic-label");
    await expect(label).toHaveCSS("opacity", "1");
    const caption = await label.evaluate((el) =>
      el.getBoundingClientRect().toJSON()
    );
    const top = await heading.evaluate((el) => el.getBoundingClientRect().top);
    expect(caption.bottom).toBeLessThan(top);
    const icons = await arc
      .locator(".art")
      .evaluateAll((items) =>
        items.map((item) => item.getBoundingClientRect().toJSON())
      );
    expect(icons).toHaveLength(7);
    const gaps = icons.slice(1).map((icon, i) => icon.left - icons[i].right);
    expect(Math.min(...gaps)).toBeGreaterThan(0);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThanOrEqual(1);
    for (const icon of icons) {
      expect(icon.bottom).toBeLessThan(top);
      expect(
        icon.right <= caption.left ||
          icon.left >= caption.right ||
          icon.bottom <= caption.top ||
          icon.top >= caption.bottom
      ).toBe(true);
    }
  });

  test(`the library keeps all links in reading order at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const cards = page.locator(".landing-cards a");
    await expect(cards).toHaveCount(9);
    const boxes = await cards.evaluateAll((links) =>
      links.map((link) => link.getBoundingClientRect().toJSON())
    );
    expect(boxes[0].width).toBeGreaterThan(boxes[1].width);
    for (const [index, box] of boxes.entries()) {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(width);
      const previous = boxes[index - 1];
      if (previous) {
        expect(
          box.top > previous.top ||
            (box.top === previous.top && box.left >= previous.right)
        ).toBe(true);
      }
    }
    await page.locator('.landing-cards a[href="/cloud"]').press("Enter");
    await expect(page).toHaveURL("/cloud");
  });
}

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
