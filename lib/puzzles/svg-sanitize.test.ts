import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { svgAssetSchema } from "./assets";
import { GENERATORS, seeds } from "./registry";
import { SvgRejectedError, sanitizeSvg } from "./svg-sanitize";

const CANDIDATES = path.join(process.cwd(), "puzzles", "candidates");
const OPEN = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">`;

/** Every SVG string anywhere in a parsed JSON value. */
function svgsIn(value: unknown): string[] {
  if (typeof value === "string") return value.startsWith("<svg") ? [value] : [];
  if (value && typeof value === "object")
    return Object.values(value).flatMap(svgsIn);
  return [];
}

function candidateSvgs(): { file: string; svg: string }[] {
  return readdirSync(CANDIDATES, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".json"))
    .flatMap((file) =>
      svgsIn(JSON.parse(readFileSync(path.join(CANDIDATES, file), "utf8"))).map(
        (svg) => ({ file, svg }),
      ),
    );
}

describe("sanitizeSvg", () => {
  it("leaves every puzzle candidate's SVG byte-for-byte unchanged", () => {
    const all = candidateSvgs();
    expect(all.length).toBeGreaterThan(0);
    for (const { file, svg } of all) expect(sanitizeSvg(svg), file).toBe(svg);
  });

  it("leaves freshly generated SVGs unchanged, beyond the candidate seeds", () => {
    const svgs = GENERATORS.flatMap((g) =>
      // The 107 visual generators are slower, and share their drawing code.
      seeds(1, g.roundType === "visual" ? 4 : 40).flatMap((seed) =>
        svgsIn(g.generate(seed).assets),
      ),
    );
    expect(svgs.length).toBeGreaterThan(0);
    for (const svg of svgs) expect(sanitizeSvg(svg)).toBe(svg);
  }, 60_000);

  it("is idempotent and drops comments", () => {
    const once = sanitizeSvg(
      `${OPEN}<!-- note --><title>a &amp; b</title></svg>`,
    );
    expect(once).toBe(`${OPEN}<title>a &amp; b</title></svg>`);
    expect(sanitizeSvg(once)).toBe(once);
  });

  it("allows local markers and <use> references", () => {
    const svg =
      `${OPEN}<defs><marker id="m" orient="auto"><path d="M0,0 L5,5"/></marker></defs>` +
      `<line x1="0" y1="0" x2="5" y2="5" marker-end="url(#m)"/><use href="#m" x="1"/></svg>`;
    expect(sanitizeSvg(svg)).toBe(svg);
  });

  // The security review's bypasses (M7), and a few more.
  const BYPASSES: Record<string, string> = {
    script: `${OPEN}<script>alert(1)</script></svg>`,
    "handler after a slash": `${OPEN}<image href="x"/onerror="alert(1)"/></svg>`,
    "handler on an allowed element": `${OPEN}<rect onclick="alert(1)"/></svg>`,
    "entity-encoded javascript: link": `${OPEN}<a href="java&#115;cript:alert(1)"><text>x</text></a></svg>`,
    "animate setting href": `${OPEN}<animate attributeName="href" values="javascript:alert(1)"/></svg>`,
    "external image": `${OPEN}<image href="https://example.com/x.png"/></svg>`,
    "style element": `${OPEN}<style>@import url(https://example.com/x.css);</style></svg>`,
    "style attribute": `${OPEN}<rect style="fill:url(https://example.com/x)"/></svg>`,
    "external use": `${OPEN}<use href="https://example.com/x.svg#a"/></svg>`,
    "xlink href": `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><use xlink:href="#a"/></svg>`,
    "url() in fill": `${OPEN}<rect fill="url(https://example.com/x)"/></svg>`,
    "external marker": `${OPEN}<line marker-end="url(https://example.com/x#m)"/></svg>`,
    foreignObject: `${OPEN}<foreignObject><div>x</div></foreignObject></svg>`,
    "HTML namespace": `${OPEN}<h:img xmlns:h="http://www.w3.org/1999/xhtml" src="x"/></svg>`,
    "default namespace switch": `${OPEN}<g xmlns="http://www.w3.org/1999/xhtml"><img src="x"/></g></svg>`,
    "no SVG namespace": `<svg viewBox="0 0 10 10"><rect/></svg>`,
    "nested svg": `${OPEN}<svg/></svg>`,
    doctype: `<!DOCTYPE svg [<!ENTITY x "y">]>${OPEN}<text>&x;</text></svg>`,
    "processing instruction": `${OPEN}<?xml-stylesheet href="x.css"?></svg>`,
    "two roots": `${OPEN}</svg><svg xmlns="http://www.w3.org/2000/svg"/>`,
    "malformed XML": `${OPEN}<rect></svg>`,
    "HTML-only syntax": `${OPEN}<rect x=1></svg>`,
  };

  for (const [name, svg] of Object.entries(BYPASSES))
    it(`rejects: ${name}`, () => {
      expect(() => sanitizeSvg(svg)).toThrow(SvgRejectedError);
      const parsed = svgAssetSchema.safeParse({ kind: "svg", svg, alt: "x" });
      expect(parsed.success).toBe(false);
    });

  it("escapes text so markup in it stays text", () => {
    const svg = `${OPEN}<text>&lt;script&gt;</text></svg>`;
    expect(sanitizeSvg(svg)).toBe(svg);
    const cdata = `${OPEN}<text><![CDATA[<b>]]></text></svg>`;
    expect(sanitizeSvg(cdata)).toBe(`${OPEN}<text>&lt;b&gt;</text></svg>`);
  });

  it("is what the asset schema hands to the page", () => {
    const parsed = svgAssetSchema.parse({
      kind: "svg",
      svg: `${OPEN}<!-- x --><rect width="1"/></svg>`,
      alt: "x",
    });
    expect(parsed.svg).toBe(`${OPEN}<rect width="1"/></svg>`);
  });
});
