import { Resvg } from "@resvg/resvg-js";

/**
 * Rasterizes a puzzle SVG for model input: black lines (`currentColor`) on
 * white, the same drawing players see. System fonts are used for labels.
 */
export function svgToPng(svg: string, width = 1024): Buffer {
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    background: "#ffffff",
    font: { loadSystemFonts: true, defaultFontFamily: "Arial" },
  });
  return Buffer.from(resvg.render().asPng());
}
