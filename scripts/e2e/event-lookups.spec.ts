import { expect, test } from "@playwright/test";

const eventPath = "/eventlogs/smbclient-connectivity/30805";
const lookupPath = "**/event-lookups/*.txt";

test("a delayed dictionary searches the latest term and keeps the copy list in sync", async ({
  page,
}) => {
  const gate = Promise.withResolvers<undefined>();
  let requests = 0;
  await page.route(lookupPath, async (route) => {
    requests++;
    await gate.promise;
    await route.continue();
  });
  await page.goto(eventPath);
  const lookup = page.locator(".field-lookup:has([data-event-lookup])");
  const filter = page.getByRole("searchbox", {
    name: "Filter fields and values",
  });
  const copy = page.locator('.event-fields [data-copy-kind="all"]');
  await expect(lookup.locator("dd")).toHaveCount(0);
  expect(requests).toBe(0);
  // Two field names match immediately. Status also matches in the dictionary.
  await filter.fill("address");
  await expect(copy).toBeDisabled();
  await expect(page.getByText("Searching known values…")).toBeVisible();
  await filter.clear();
  await expect(copy).toBeEnabled();
  await expect(copy).toHaveAccessibleName("Copy all field names to clipboard");
  await filter.fill("3225026585");
  await expect(copy).toBeDisabled();
  gate.resolve(undefined);
  await expect(lookup.locator("summary")).toHaveText("1 of 1777 known values");
  await expect(lookup.locator("dd")).toContainText(
    "chain of virtual hard disks"
  );
  await expect(copy).toBeEnabled();
  await expect(copy).toHaveAttribute("data-copy", "Status");
  await filter.fill("address");
  await expect(copy).toHaveAttribute(
    "data-copy",
    "Status\nAddressLength\nAddress"
  );
  await filter.clear();
  await expect(lookup).not.toHaveAttribute("open");
  await lookup.locator("summary").click();
  await expect(lookup.locator("dd")).toHaveCount(50);
  await lookup.getByRole("button", { name: "Show more values" }).click();
  await expect(lookup.locator("dd")).toHaveCount(100);
  await filter.fill("THE TRANSPORT CONNECTION IS NOW DISCONNECTED");
  await expect(lookup.locator("dt")).toHaveText("3221225996");
  await filter.clear();
  await expect(lookup.locator("dd")).toHaveCount(50);
  expect(requests).toBe(1);
});

test("an unavailable dictionary leaves the text link usable and retries on expansion", async ({
  page,
}) => {
  await page.route(lookupPath, (route) => route.abort(), { times: 1 });
  await page.goto(eventPath);
  const filter = page.getByRole("searchbox", {
    name: "Filter fields and values",
  });
  await filter.fill("address");
  const copy = page.getByRole("button", {
    name: "Copy matching field names to clipboard",
  });
  await expect(
    page.getByRole("button", { name: "Copy field name: AddressLength" })
  ).toBeVisible();
  await expect(
    page.getByText(/Some values could not be searched/u)
  ).toBeVisible();
  await expect(copy).toBeDisabled();
  await filter.fill("3225026585");
  await expect(
    page.getByText(/Some values could not be searched/u)
  ).toBeVisible();
  await filter.clear();
  const lookup = page.locator(".field-lookup:has([data-event-lookup])");
  await lookup.locator("summary").click();
  await expect(lookup.getByRole("link")).toBeVisible();
  await expect(lookup.locator("dd")).toHaveCount(50);
});

test.describe("event fields without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the SMB pages link to the same complete plain text list", async ({
    page,
  }) => {
    await page.goto(eventPath);
    const link = page.getByRole("link", {
      name: "View all Status values as plain text",
    });
    await page.getByText("1777 known values").click();
    const href = await link.getAttribute("href");
    expect(href).toMatch(/^\/event-lookups\/[\da-f]+\.txt$/u);
    await page.goto("/eventlogs/smbclient-connectivity/30807");
    await page.getByText("1777 known values").click();
    await expect(link).toHaveAttribute("href", href ?? "");
    await link.click();
    await expect(page.locator("body")).toContainText("3225026585");
    expect(
      (await page.locator("body").textContent())?.trim().split("\n")
    ).toHaveLength(1778);
  });
});
