import { expect, test } from "@playwright/test";
import { CARDS, stubApps } from "./fixtures";

test("the home page lists every app as a card", async ({ page }) => {
  await stubApps(page);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "LGTM" }),
  ).toBeVisible();

  const cards = page.getByTestId("app-card");
  await expect(cards).toHaveCount(CARDS.length);

  const wavelength = cards.first();
  await expect(
    wavelength.getByRole("img", { name: "The Wavelength board" }),
  ).toBeVisible();
  await expect(
    wavelength.getByRole("link", { name: "Wavelength", exact: true }),
  ).toHaveAttribute("href", "https://wavelength.lgtm.page/");
  await expect(
    wavelength.getByRole("link", { name: "Wavelength source code" }),
  ).toHaveAttribute("href", "https://github.com/patsissons/wavelength");

  const broken = cards.nth(1);
  await expect(broken.getByTestId("app-card-placeholder")).toBeVisible();
  await expect(broken.getByText("unreachable")).toBeVisible();
});

test("the cards can be sorted by update, creation or name", async ({
  page,
}) => {
  await stubApps(page);
  await page.goto("/");
  const titles = page.getByTestId("app-card").getByRole("heading");
  // Last updated, newest first, by default.
  await expect(titles).toHaveText(["Wavelength", "broken.lgtm.page"]);

  await page.getByRole("button", { name: "Newest first" }).click();
  await expect(titles).toHaveText(["broken.lgtm.page", "Wavelength"]);

  const sortBy = page.getByRole("combobox", { name: "Sort by" });
  await sortBy.selectOption({ label: "Created" });
  await expect(titles).toHaveText(["broken.lgtm.page", "Wavelength"]);
  await page.getByRole("button", { name: "Newest first" }).click();
  await expect(titles).toHaveText(["Wavelength", "broken.lgtm.page"]);

  await sortBy.selectOption({ label: "Name" });
  await expect(titles).toHaveText(["broken.lgtm.page", "Wavelength"]);
  await page.getByRole("button", { name: "A to Z" }).click();
  await expect(titles).toHaveText(["Wavelength", "broken.lgtm.page"]);
});

test("typing in the filter narrows the cards and updates the count", async ({
  page,
}) => {
  await stubApps(page);
  await page.goto("/");
  const cards = page.getByTestId("app-card");
  const count = page.getByTestId("app-count");
  await expect(count).toHaveText("2 apps");

  const filter = page.getByRole("searchbox", { name: "Filter apps" });
  // Matches the description, not just the title.
  await filter.pressSequentially("minds");
  await expect(count).toHaveText("1 of 2 apps");
  await expect(cards.getByRole("heading")).toHaveText(["Wavelength"]);

  await filter.fill("nothing like this");
  await expect(count).toHaveText("0 of 2 apps");
  await expect(cards).toHaveCount(0);
  await expect(
    page.getByText('No apps match "nothing like this".'),
  ).toBeVisible();

  await filter.fill("");
  await expect(count).toHaveText("2 apps");
  await expect(cards).toHaveCount(2);

  // The filter sits to the left of the sort controls, on one row.
  const filterBox = (await filter.boundingBox())!;
  const sortBox = (await page
    .getByRole("combobox", { name: "Sort by" })
    .boundingBox())!;
  expect(filterBox.x).toBeLessThan(sortBox.x);
  expect(Math.abs(filterBox.y - sortBox.y)).toBeLessThan(4);
});

test("clicking anywhere on a card opens the app", async ({ page }) => {
  await stubApps(page);
  await page.goto("/");
  const card = page.getByTestId("app-card").first();
  await expect(card.locator("img")).toBeVisible();
  // The title link is stretched over the card, so the image is a link too.
  await card.click({ position: { x: 24, y: 24 } });
  await expect(page).toHaveURL("https://wavelength.lgtm.page/");
});

test("the page never scrolls sideways", async ({ page }) => {
  await stubApps(page);
  await page.goto("/");
  await expect(page.getByTestId("app-card")).toHaveCount(CARDS.length);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("a card with no image still fills its grid cell", async ({ page }) => {
  await stubApps(page, [
    { ...CARDS[1], slug: "short", title: "Hi", status: "ok" },
  ]);
  await page.goto("/");
  const card = page.getByTestId("app-card");
  await expect(card.getByTestId("app-card-placeholder")).toBeVisible();
  const [cardWidth, cellWidth] = await card.evaluate((el) => [
    el.getBoundingClientRect().width,
    el.parentElement!.getBoundingClientRect().width,
  ]);
  expect(cardWidth).toBe(cellWidth);
});
