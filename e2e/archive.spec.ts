import { expect, test } from "@playwright/test";

/** Today's game number, from the home page's boss card. */
async function todaysNumber(
  request: import("@playwright/test").APIRequestContext,
) {
  const html = await (await request.get("/")).text();
  // React may split the text with a <!-- --> marker before the number.
  const match = html.match(/Turing Trap #(?:<!-- -->)?(\d+)/i);
  expect(match, "home shows today's game number").not.toBeNull();
  return Number(match![1]);
}

test("the archive lists finished days, never today", async ({
  page,
  request,
}) => {
  const today = await todaysNumber(request);
  await page.goto("/days");
  await expect(
    page.getByRole("heading", { level: 1, name: "Past days" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", {
      name: new RegExp(`Turing Trap #${today - 1}\\b`),
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: new RegExp(`Turing Trap #${today}\\b`) }),
  ).toHaveCount(0);

  // Today's page is a 404 (a real one for link unfurlers).
  const unfurl = await request.get(`/days/${today}`, {
    headers: { "user-agent": "facebookexternalhit/1.1" },
  });
  expect(unfurl.status()).toBe(404);
  expect((await request.get(`/days/${today}/card.png`)).status()).toBe(404);
});

test("a finished day shows its answers and the boss's replies", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const yesterday = (await todaysNumber(request)) - 1;
  await page.goto(`/days/${yesterday}`);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: new RegExp(`Turing Trap #${yesterday}`),
    }),
  ).toBeVisible();
  await expect(page.getByText("Correct", { exact: true })).toHaveCount(5);
  await page
    .getByText(/Show the boss's answers/)
    .first()
    .click();
  await expect(page.locator("pre").first()).toBeVisible();
  // Grid answers render pictures: no invalid nesting, no hydration error.
  expect(errors).toEqual([]);
  const card = await request.get(`/days/${yesterday}/card.png`);
  expect(card.headers()["content-type"]).toBe("image/png");
  expect(card.headers()["set-cookie"]).toBeUndefined();
});
