import { expect, test } from "@playwright/test";

/** Must never appear in a page before the player submits (CLAUDE.md rule 1). */
const FORBIDDEN_IN_PAGES = [
  "answerKey",
  "answer_key",
  "isCorrect",
  "is_correct",
  "rawResponse",
  "raw_response",
  "parsedAnswer",
  "parsed_answer",
  "modalWrongAnswer",
  "modal_wrong_answer",
  "botPar",
  "bot_par",
  "FAKE-RAW-RESPONSE",
  "FAKE SEED DATA",
];

const PLAY_LABEL = /Take on your first boss/;

test("home renders the WitCheck shell with the new-player state", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "WitCheck", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("No record yet")).toBeVisible();
  await expect(page.getByRole("link", { name: PLAY_LABEL })).toBeVisible();
  await expect(page.getByText("Streak [N]")).toHaveCount(0);
});

test("the Play button is reachable by keyboard", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: PLAY_LABEL })).toBeVisible();
  for (let presses = 0; presses < 25; presses += 1) {
    await page.keyboard.press("Tab");
    const focused = await page.evaluate(
      () => document.activeElement?.textContent ?? "",
    );
    if (PLAY_LABEL.test(focused)) break;
  }
  await expect(page.locator(":focus")).toContainText(PLAY_LABEL);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/play$/);
});

test("a round can be answered with the keyboard (1–3, Enter)", async ({
  page,
}) => {
  await page.goto("/play");
  const options = page.getByRole("radio");
  await expect(options).toHaveCount(3);
  await page.keyboard.press("2");
  await expect(options.nth(1)).toBeChecked();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("status").filter({ hasText: "Locked in" }),
  ).toBeVisible();
});

test("no answers or bot data reach the client before submission", async ({
  request,
}) => {
  for (const path of ["/", "/play"]) {
    const response = await request.get(path);
    expect(response.ok()).toBe(true);
    const html = await response.text();
    for (const word of FORBIDDEN_IN_PAGES) {
      expect(html, `${path} must not contain ${word}`).not.toContain(word);
    }
  }
});

test("every placeholder screen renders a heading", async ({ page }) => {
  for (const path of [
    "/",
    "/play",
    "/results",
    "/share",
    "/roster",
    "/rules",
  ]) {
    await page.goto(path);
    await expect(
      page.getByRole("heading", { level: 1 }).first(),
      path,
    ).toBeVisible();
  }
});

test("the theme toggle switches between light and dark", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/rules");
  const html = page.locator("html");
  await expect(html).not.toHaveClass(/dark/);
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(html).toHaveClass(/dark/);
  await page.reload();
  await expect(html).toHaveClass(/dark/);
});

test("submit grades once per round and rejects a second answer", async ({
  page,
}) => {
  await page.goto("/play"); // sets the player cookie
  const day = new Date().toISOString().slice(0, 10);
  const first = await page.request.post("/api/submit", {
    data: { day, round: 1, choice: "B" },
  });
  expect(first.status()).toBe(200);
  const body = await first.json();
  expect(body).toMatchObject({
    round: 1,
    correct: expect.any(Boolean),
    correctAnswer: expect.any(String),
  });
  const again = await page.request.post("/api/submit", {
    data: { day, round: 1, choice: "A" },
  });
  expect(again.status()).toBe(409);
  expect(await again.json()).toEqual({ error: "already_answered" });
});
