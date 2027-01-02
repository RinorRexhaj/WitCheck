import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";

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
  "FAKE RUN",
];

const PLAY_LABEL = /Take on your first boss/;

/** Today's puzzle day from the server (UTC), never the runner's clock. */
async function serverDay(request: APIRequestContext): Promise<string> {
  const stats = (await (await request.get("/api/stats")).json()) as {
    today: { day: string };
  };
  return stats.today.day;
}

/**
 * Waits for the current round to render, then says whether it is a shell
 * game waiting on Ready (no fixed sleeps: review L10).
 */
async function isShellRound(page: Page): Promise<boolean> {
  const ready = page.getByRole("button", { name: /Ready: show me the coin/ });
  await expect(ready.or(page.getByRole("radio")).first()).toBeVisible();
  return ready.isVisible();
}

/** Answers rounds with "1" until the shell game (seed round 3) is shown. */
async function playUntilShell(page: Page) {
  for (let round = 1; round <= 5; round += 1) {
    await expect(
      page.getByText(new RegExp(`Round ${round} / 5`)),
    ).toBeVisible();
    if (await isShellRound(page)) return;
    await expect(async () => {
      await page.keyboard.press("1");
      await expect(page.getByRole("radio").first()).toBeChecked({
        timeout: 500,
      });
    }).toPass();
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Next round" }).click();
  }
  throw new Error("no shell round today");
}

test("home renders the WitCheck shell with the new-player state", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "WitCheck", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("No record yet")).toBeVisible();
  const play = page.getByRole("link", { name: PLAY_LABEL });
  await expect(play).toBeVisible();
  // Its words can be read: not the same colour as the button.
  const [text, background] = await play.evaluate((el) => {
    const style = getComputedStyle(el);
    return [style.color, style.backgroundColor];
  });
  expect(text).not.toBe(background);
  await expect(page.getByText("Streak [N]")).toHaveCount(0);
});

test("home says the AI boss, and a button opens which AI it is", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "The AI boss", exact: true }),
  ).toBeVisible();
  const name = page.getByText("[FAKE BOSS]");
  await expect(name).toBeHidden();
  const button = page.getByRole("button", { name: "Which AI is it?" });
  // Retried: a key pressed before hydration is not seen.
  await expect(async () => {
    await button.press("Enter");
    await expect(button).toHaveAttribute("aria-expanded", "true", {
      timeout: 500,
    });
  }).toPass();
  await expect(name).toBeVisible();
  await page.getByRole("link", { name: "See exactly how it was run" }).click();
  await expect(page).toHaveURL(/\/rules#todays-boss$/);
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

test("a full day can be played by keyboard, with a reveal only after each answer", async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  await page.goto("/play");
  for (let round = 1; round <= 5; round += 1) {
    await expect(
      page.getByText(new RegExp(`Round ${round} / 5`)),
    ).toBeVisible();
    // You vs the boss: your points only, never a boss total.
    await expect(page.getByText(/^You \d+ points?$/)).toBeVisible();
    // Each new round starts at the top with focus on its heading.
    if (round > 1) await expect(page.locator("#round-heading")).toBeFocused();
    // Before answering, the page HTML holds no answer or bot data.
    const html = await (await page.request.get("/play")).text();
    for (const word of FORBIDDEN_IN_PAGES)
      expect(html, `round ${round} must not contain ${word}`).not.toContain(
        word,
      );
    // A suggested puzzle's credit (seed round 2) only comes with the reveal.
    expect(html).not.toContain("FAKE PLAYER");
    await expect(page.getByRole("heading", { level: 2 })).toHaveCount(0);
    const report = page.getByRole("link", {
      name: "Report a problem with this puzzle",
    });
    await expect(report).toHaveCount(0);

    const options = page.getByRole("radio");
    await expect(options).toHaveCount(3);
    // Shell games start on Ready (by keyboard), then unlock when the cups stop.
    const ready = page.getByRole("button", { name: /Ready: show me the coin/ });
    if (await isShellRound(page)) {
      await ready.focus();
      await page.keyboard.press("Enter");
    }
    await expect(options.first()).toBeEnabled({ timeout: 20_000 });
    // Retried: a key pressed before hydration is not seen.
    await expect(async () => {
      await page.keyboard.press("1");
      await expect(options.first()).toBeChecked({ timeout: 500 });
    }).toPass();
    await page.keyboard.press("Enter");

    const reveal = page.getByRole("heading", {
      level: 2,
      name: /You got it|Not this time/,
    });
    await expect(reveal).toBeVisible();
    await expect(page.getByText(/^\d+ of \d+ runs right$/)).toBeVisible();
    await expect(page.getByText("Puzzle idea by [FAKE PLAYER]")).toHaveCount(
      round === 2 ? 1 : 0,
    );
    // Reporting a problem is offered only now, for this round.
    await expect(report).toHaveAttribute(
      "href",
      new RegExp(
        `^/feedback\\?kind=puzzle&day=\\d{4}-\\d{2}-\\d{2}&round=${round}&from=%2Fplay$`,
      ),
    );
    // The right answer is marked in place, in words as well as colour.
    await expect(page.getByText("Correct", { exact: true })).toBeVisible();
    const next = page.getByRole("button", {
      name: round === 5 ? "See results" : "Next round",
    });
    await expect(next).toBeFocused();
    await page.keyboard.press("Enter");
  }
  await expect(page).toHaveURL(/\/results$/);
  // Loaded afresh, the page hydrates cleanly: the grid round's pictures sit
  // in valid HTML. On a small phone the header stays on one row.
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ["/", "/results"]) {
    await page.goto(path, { waitUntil: "networkidle" });
    const header = await page.getByRole("banner").boundingBox();
    expect(header!.height, `${path} header`).toBeLessThan(80);
  }
  await page.setViewportSize(size);
  expect(errors).toEqual([]);
  // The results lead with the verdict, then the score against the par, and
  // count down to the next rounds.
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: /^You beat .+|.+ wins today$|^You scored \d of 6$/,
    }),
  ).toBeVisible();
  await expect(page.getByText(/^You \d, the boss's par \d$/)).toBeAttached();
  await expect(page.getByText(/The boss's par was \d of 6/)).toBeVisible();
  await expect(
    page.getByText(/Next rounds in/).filter({ visible: true }),
  ).toBeVisible();
  // Home shows the finished day instead of a Play button.
  await page.goto("/");
  await expect(page.getByText(/^You \d – \d par/)).toBeVisible();
  await expect(
    page.getByRole("link", { name: "See today’s results" }),
  ).toBeVisible();
  // A finished day sends /play to the results.
  await page.goto("/play");
  await expect(page).toHaveURL(/\/results$/);

  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/share");
  await expect(page.getByText(/^Me [■□]{5}$/m)).toBeVisible();
  // Copying answers at once; the share is counted in the background.
  const counted = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/share-event") && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Copy text" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Copied" }),
  ).toBeVisible();
  expect((await counted).status()).toBe(204);
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/^WitCheck #\d+ · vs the AI boss \(\w+\)\s/);
  for (const word of FORBIDDEN_IN_PAGES) expect(copied).not.toContain(word);

  // The copied link opens a public, spoiler-free share page for anyone.
  const link = copied.trim().split("\n").at(-1)!;
  expect(link).toMatch(/\/s\/[0-9A-Za-z]{10}$/);
  const stranger = await browser.newContext();
  const shared = await stranger.newPage();
  const response = await shared.goto(new URL(link).pathname);
  expect(response?.status()).toBe(200);
  // Same day, and the stranger hasn't played: the boss's score stays hidden.
  await expect(shared.getByText(/^Me \d – AI \?$/)).toBeVisible();
  await expect(shared.getByText(/stays hidden until you finish/)).toBeVisible();
  // Kept out of search by a header too, not only the streamed meta tag.
  expect(response?.headers()["x-robots-tag"]).toBe("noindex");
  const html = await response!.text();
  for (const word of FORBIDDEN_IN_PAGES) expect(html).not.toContain(word);
  const image = html.match(/property="og:image" content="([^"]+)"/)?.[1];
  // Outside /api/, which robots.txt closes to X's and LinkedIn's fetchers.
  expect(image).toMatch(/\/s\/[0-9A-Za-z]{10}\/card\.png$/);
  const imageUrl = new URL(image!.replaceAll("&amp;", "&"));
  const png = await shared.request.get(imageUrl.pathname);
  expect(png.headers()["content-type"]).toBe("image/png");
  // The hidden-boss image is cached only until the daily reset, and sets
  // no player cookie (unfurlers fetch it).
  expect(png.headers()["cache-control"]).not.toContain("immutable");
  expect(png.headers()["set-cookie"]).toBeUndefined();
  expect(png.headers()["x-robots-tag"]).toBeUndefined();
  // The older /api/og address still answers for links already shared.
  const legacy = await shared.request.get(
    `/api/og?share=${imageUrl.pathname.split("/")[2]}`,
  );
  expect(legacy.headers()["content-type"]).toBe("image/png");
  expect((await shared.request.get("/s/AAAAAAAAAA/card.png")).status()).toBe(
    404,
  );
  // The sharer has finished today, so their own link shows the boss's side.
  await page.goto(new URL(link).pathname);
  await expect(page.getByText(/^Me \d – AI \d$/)).toBeVisible();
  await expect(page.getByText(/stays hidden until you finish/)).toHaveCount(0);
  // Preview URLs never come from the request's Host (security review L3).
  const spoofed = await shared.request.get(new URL(link).pathname, {
    headers: { "x-forwarded-host": "evil.example" },
  });
  expect(await spoofed.text()).not.toContain("evil.example");
  // The old ?day= image is gone (security review L4).
  expect(
    (
      await shared.request.get(`/api/og?day=${await serverDay(shared.request)}`)
    ).status(),
  ).toBe(400);
  // Link unfurlers wait for metadata, so an unknown share is a real 404 for
  // them (code review L4); browsers stream, so theirs stays 200.
  const unfurl = await shared.request.get("/s/AAAAAAAAAA", {
    headers: { "user-agent": "facebookexternalhit/1.1" },
  });
  expect(unfurl.status()).toBe(404);
  // Unknown IDs show the not-found page (streamed, so the status stays 200).
  await shared.goto("/s/AAAAAAAAAA");
  await expect(shared.getByText(/could not be found/i)).toBeVisible();
  await expect(shared.getByText(/^Me \d – AI [\d?]$/)).toHaveCount(0);
  await stranger.close();
});

test("the Humans vs AI score refreshes live as players finish the day", async ({
  page,
  browser,
}) => {
  await page.clock.install();
  await page.goto("/");
  const headline = page.getByRole("region", {
    name: "Humans vs AI · all-time games won",
  });
  const total = async () => {
    const numbers = (await headline.innerText()).match(/^[\d,]+$/gm) ?? [];
    return numbers.reduce((sum, n) => sum + Number(n.replace(/,/g, "")), 0);
  };
  await expect(headline).toBeVisible();
  const before = await total();

  // Five other players finish today's rounds: scores stay hidden until
  // there are at least MIN_PUBLIC_COUNT (5) finished games.
  const day = await serverDay(page.request);
  for (let player = 0; player < 5; player += 1) {
    const other = await browser.newContext();
    await other.request.get("/rules"); // gets a player cookie
    for (let round = 1; round <= 5; round += 1) {
      const response = await other.request.post("/api/submit", {
        data: { day, round, choice: "A" },
      });
      expect(response.status()).toBe(200);
    }
    await other.close();
  }

  await page.clock.fastForward(20_000);
  await expect.poll(total).toBeGreaterThan(before);
  await expect(headline.getByText(/^Today \d+%/)).toBeVisible();
});

test("the shell game still plays, visibly, with reduced motion", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/play");
  // Answer rounds until the shell game (seed round 3) is on screen.
  const ready = page.getByRole("button", { name: /Ready: show me the coin/ });
  await playUntilShell(page);
  await expect(ready).toBeVisible();
  await ready.click();
  await expect(page.getByText("The cups are moving.")).toBeVisible({
    timeout: 10_000,
  });
  // The cups really move: Web Animations run despite the CSS reset. Polled,
  // because there is a short rest between swaps.
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            document
              .getAnimations()
              .filter((a) => a.playState === "running" && a.effect).length,
        ),
      { timeout: 5_000, intervals: [100] },
    )
    .toBeGreaterThan(0);
  await expect(page.getByRole("radio").first()).toBeEnabled({
    timeout: 30_000,
  });
});

test("a shell round left mid-shuffle can still be played on return", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto("/play");
  const ready = page.getByRole("button", { name: /Ready: show me the coin/ });
  await playUntilShell(page);
  await ready.click();
  await expect(page.getByText("The cups are moving.")).toBeVisible({
    timeout: 10_000,
  });
  // Leave during the shuffle, then come back through the home page.
  await page.getByRole("link", { name: "Quit to home" }).click();
  await page.getByRole("link", { name: /Continue today’s rounds/ }).click();
  await expect(ready).toBeVisible();
  await ready.click();
  await expect(page.getByRole("radio").first()).toBeEnabled({
    timeout: 30_000,
  });
});

test("the daily jobs route is hidden without the secret", async ({
  request,
}) => {
  expect((await request.get("/api/cron/daily")).status()).toBe(404);
  const wrong = await request.get("/api/cron/daily", {
    headers: { authorization: "Bearer wrong" },
  });
  expect(wrong.status()).toBe(404);
});

test("submit refuses cross-site and non-JSON requests", async ({ page }) => {
  await page.goto("/rules"); // gets a signed player cookie
  const day = await serverDay(page.request);
  const body = JSON.stringify({ day, round: 1, choice: "A" });
  // A form or no-cors fetch from another site arrives as text/plain.
  const plain = await page.request.post("/api/submit", {
    headers: { "content-type": "text/plain" },
    data: body,
  });
  expect(plain.status()).toBe(415);
  const foreign = await page.request.post("/api/submit", {
    headers: {
      "content-type": "application/json",
      origin: "https://evil.example",
    },
    data: body,
  });
  expect(foreign.status()).toBe(403);
  // The API never mints identities: no cookie, no game.
  const stranger = await page.context().browser()!.newContext();
  const anonymous = await stranger.request.post("/api/submit", {
    data: { day, round: 1, choice: "A" },
  });
  expect(anonymous.status()).toBe(400);
  expect(await anonymous.json()).toEqual({ error: "missing_player" });
  await stranger.close();
});

test("no answers or bot data reach the client before submission", async ({
  request,
}) => {
  for (const path of ["/", "/play", "/rules"]) {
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

test("every page sends the security headers", async ({ request }) => {
  for (const path of ["/", "/play", "/results", "/api/stats"]) {
    const headers = (await request.get(path)).headers();
    expect(headers["x-content-type-options"], path).toBe("nosniff");
    expect(headers["x-frame-options"], path).toBe("DENY");
    expect(headers["referrer-policy"], path).toBe(
      "strict-origin-when-cross-origin",
    );
    for (const directive of [
      "frame-ancestors 'none'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ])
      expect(headers["content-security-policy"], path).toContain(directive);
    expect(headers["permissions-policy"], path).toContain("camera=()");
  }
});

test("dark is the default, and a picked theme is remembered", async ({
  page,
}) => {
  // Dark whatever the system prefers, until the player chooses.
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/rules");
  const html = page.locator("html");
  await expect(html).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(html).not.toHaveClass(/dark/);
  await page.reload();
  await expect(html).not.toHaveClass(/dark/);
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(html).toHaveClass(/dark/);
});

test("submit grades once per round and rejects a second answer", async ({
  page,
}) => {
  await page.goto("/play"); // sets the player cookie
  const day = await serverDay(page.request);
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
