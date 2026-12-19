import { expect, test } from "@playwright/test";

// The e2e build isn't the live site (no VERCEL_ENV=production or SITE_URL),
// so crawlers are kept out everywhere; lib/seo.test.ts covers the live rules.
test("a non-live build keeps crawlers out", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toMatch(/User-Agent: \*\s+Disallow: \//);
  const home = await (await request.get("/")).text();
  expect(home).toMatch(/<meta name="robots" content="noindex, nofollow"/);
});

test("llms.txt, the manifest and the icons are served", async ({ request }) => {
  const llms = await request.get("/llms.txt");
  expect(llms.headers()["content-type"]).toContain("text/markdown");
  expect(await llms.text()).toMatch(/^# WitCheck\n/);

  const manifest = await request.get("/manifest.webmanifest");
  expect(await manifest.json()).toMatchObject({
    short_name: "WitCheck",
    start_url: "/",
  });
  for (const path of [
    "/favicon.ico",
    "/icon.svg",
    "/apple-icon.png",
    "/brand/icon-192.png",
    "/brand/icon-512.png",
  ])
    expect((await request.get(path)).status(), path).toBe(200);
});

test("pages carry a preview image; personal pages are noindex", async ({
  request,
}) => {
  const home = await (await request.get("/rules")).text();
  const image = home.match(/property="og:image" content="([^"]+)"/)?.[1];
  expect(image).toContain("/opengraph-image");
  const png = await request.get(
    new URL(image!.replaceAll("&amp;", "&")).pathname,
  );
  expect(png.headers()["content-type"]).toBe("image/png");
  for (const path of ["/results", "/share"]) {
    const html = await (await request.get(path)).text();
    expect(html, path).toMatch(/<meta name="robots" content="noindex/);
  }
});

test("crawler-facing files never set a player cookie", async ({ request }) => {
  for (const path of [
    "/robots.txt",
    "/sitemap.xml",
    "/llms.txt",
    "/manifest.webmanifest",
    "/opengraph-image",
    "/favicon.ico",
    "/icon.svg",
  ]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    expect(response.headers()["set-cookie"], path).toBeUndefined();
  }
});

test("the sitemap pages name their canonical address", async ({ request }) => {
  for (const path of ["/", "/rules", "/roster", "/suggest", "/feedback"]) {
    const html = await (await request.get(path)).text();
    expect(html, path).toMatch(/<link rel="canonical" href="[^"]+"/);
  }
});
