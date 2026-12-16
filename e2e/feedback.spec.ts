import { expect, test } from "@playwright/test";

test("feedback can be sent by keyboard from the menu", async ({ page }) => {
  await page.goto("/rules");
  // On a phone the site links sit behind the menu button.
  const menu = page.getByRole("button", { name: "Menu" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("link", { name: "Feedback" }).first().click();
  await expect(page).toHaveURL(/\/feedback$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Feedback" }),
  ).toBeVisible();

  await page.getByLabel("What is it about?").selectOption("bug");
  await page
    .getByLabel("Your message")
    .fill("E2E: the theme toggle flickers on load.");
  await page.getByLabel("Include my browser and device type").check();
  await page.getByRole("button", { name: "Send feedback" }).focus();
  await page.keyboard.press("Enter");

  await expect(page.getByRole("status")).toContainText("we read everything");
  await expect(page.getByText("flickers")).toHaveCount(0);
  await page.getByRole("button", { name: "Send more feedback" }).click();
  await expect(page.getByLabel("Your message")).toHaveValue("");
});

test("a puzzle report link fills in its context, and a missing message is explained", async ({
  page,
}) => {
  await page.goto("/feedback?kind=puzzle&day=2026-12-07&round=3&from=%2Fplay");
  await expect(page.getByLabel("What is it about?")).toHaveValue("puzzle");
  await expect(page.getByText("The page you came from: /play")).toBeVisible();
  await expect(page.getByText("The puzzle: Mon 7 Dec, round 3")).toBeVisible();
  // Shown in words, sent as the plain date.
  await expect(page.locator('input[name="day"]')).toHaveValue("2026-12-07");

  await page.getByRole("button", { name: "Send feedback" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Some fields need a look" }),
  ).toBeVisible();
  await expect(page.getByLabel("Your message")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  // The context survives the failed attempt.
  await expect(page.getByText("The puzzle: Mon 7 Dec, round 3")).toBeVisible();
});

test("a link can't smuggle an outside address in as the page", async ({
  page,
}) => {
  await page.goto("/feedback?from=https%3A%2F%2Fevil.example");
  await expect(page.getByText(/The page you came from/)).toHaveCount(0);
});
