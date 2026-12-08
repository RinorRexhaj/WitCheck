import { expect, test, type Page } from "@playwright/test";

/** Presses the shell game's Ready button by keyboard, if this round has one. */
async function startShellIfShown(page: Page) {
  const ready = page.getByRole("button", { name: /Ready: show me the coin/ });
  // Wait for the round itself (its Ready button or its answers), never a
  // fixed sleep (review L10).
  await expect(ready.or(page.getByRole("radio")).first()).toBeVisible();
  if (!(await ready.isVisible())) return;
  await ready.focus();
  await page.keyboard.press("Enter");
}

/** The invite link (PILOT_TOKEN is set for e2e runs; see CI). */
const PILOT_LINK = `/pilot?t=${encodeURIComponent(process.env.PILOT_TOKEN ?? "")}`;

test("the playtest is invite-only", async ({ page, request }) => {
  const closed = await request.get("/pilot");
  expect(closed.status()).toBe(404);
  const wrong = await request.get("/pilot?t=wrong-token");
  expect(wrong.status()).toBe(404);
  const answer = await request.post("/api/pilot/answer", {
    data: {
      session: crypto.randomUUID(),
      puzzle: crypto.randomUUID(),
      choice: "A",
      ms: 1,
    },
  });
  expect(answer.status()).toBe(404);
  // The right link opens it and drops the token from the address bar.
  await page.goto(PILOT_LINK);
  await expect(page).toHaveURL(/\/pilot$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Help us test new puzzles",
  );
});

/** Must never appear in a playtest page (answers stay on the server). */
const FORBIDDEN = [
  "answerKey",
  "answer_key",
  "answerRule",
  "answer_rule",
  "isCorrect",
  "is_correct",
];

test("a playtest can be started and answered by keyboard without revealing answers", async ({
  page,
}) => {
  await page.goto(PILOT_LINK);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Help us test new puzzles",
  );
  await page.getByRole("button", { name: "Start the playtest" }).click();
  await expect(page).toHaveURL(/\/pilot\/[0-9a-f-]{36}$/);
  await expect(page.getByText(/^Puzzle 1 of \d+$/)).toBeVisible();

  const html = await (await page.request.get(page.url())).text();
  for (const word of FORBIDDEN) expect(html, word).not.toContain(word);

  for (const position of [1, 2, 3]) {
    await expect(
      page.getByText(new RegExp(`^Puzzle ${position} of \\d+$`)),
    ).toBeVisible();
    // Shell games start on Ready and unlock the answers once the cups stop.
    await startShellIfShown(page);
    await expect(page.getByRole("radio").first()).toBeEnabled({
      timeout: 20_000,
    });
    await page.keyboard.press("1");
    await expect(page.getByRole("radio").first()).toBeChecked();
    await page.keyboard.press("Enter");
  }
  await expect(page.getByText(/^Puzzle 4 of \d+$/)).toBeVisible();
  await expect(page.getByText(/correct|wrong|right answer/i)).toHaveCount(0);
});

test("an unknown playtest shows a way back", async ({ page }) => {
  await page.goto(PILOT_LINK); // sets the invite cookie
  await page.goto("/pilot/00000000-0000-4000-8000-000000000000");
  await expect(
    page.getByRole("heading", { name: "Playtest not found" }),
  ).toBeVisible();
});
