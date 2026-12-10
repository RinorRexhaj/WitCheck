import { expect, test } from "@playwright/test";

test("a puzzle idea can be sent by keyboard from the menu", async ({
  page,
}) => {
  await page.goto("/rules");
  // On a phone the site links sit behind the menu button.
  const menu = page.getByRole("button", { name: "Menu" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("link", { name: "Stump the AI" }).first().click();
  await expect(page).toHaveURL(/\/suggest$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Stump the AI" }),
  ).toBeVisible();

  // Every field has a real label.
  await page
    .getByLabel("What kind of puzzle is it?")
    .selectOption("altered_classic");
  await page
    .getByLabel("The puzzle")
    .fill(
      "A farmer must cross a river with a wolf, a goat and a cabbage. The boat holds all of them. How many crossings?",
    );
  await page.getByLabel("Option A", { exact: true }).fill("1");
  await page.getByLabel("Option B", { exact: true }).fill("7");
  await page.getByLabel("Option C", { exact: true }).fill("3");
  await page.getByLabel("Option A is the right answer").check();
  await page
    .getByLabel("Why is it right?")
    .fill("The boat fits everything, so one trip does it.");
  await page.getByLabel("Name for the credit (optional)").fill("E2E tester");
  await page.getByLabel(/This is my own idea/).check();
  // Send with the keyboard.
  await page.getByRole("button", { name: "Send my puzzle" }).focus();
  await page.keyboard.press("Enter");

  await expect(page.getByRole("status")).toContainText("we read every idea");
  // Nothing of the idea (or its answer) is echoed back.
  await expect(page.getByText("farmer")).toHaveCount(0);
  await page.getByRole("button", { name: "Suggest another" }).click();
  await expect(page.getByLabel("The puzzle")).toHaveValue("");
});

test("a missing field is explained and keeps what was typed", async ({
  page,
}) => {
  await page.goto("/suggest");
  await page.getByLabel("The puzzle").fill("Half a puzzle");
  await page.getByRole("button", { name: "Send my puzzle" }).click();

  // (Next.js's route announcer is an alert too.)
  await expect(
    page.getByRole("alert").filter({ hasText: "Some fields need a look" }),
  ).toBeVisible();
  await expect(page.getByLabel("Option A", { exact: true })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(page.getByText(/Needs a look: Write option A\./)).toBeVisible();
  await expect(page.getByLabel("The puzzle")).toHaveValue("Half a puzzle");
});
