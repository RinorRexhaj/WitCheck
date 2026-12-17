import { Resvg } from "@resvg/resvg-js";

/**
 * Rasterizes a puzzle SVG for model input: black lines (`currentColor`) on
 * white, the same drawing players see. System fonts are used for labels.
 */
export function svgToPng(svg: string, width = 1024): Buffer {
  return drawSvg(svg, width).png;
}

/** The same, with the picture's size in pixels. */
export function drawSvg(
  svg: string,
  width: number,
): { png: Buffer; width: number; height: number } {
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    background: "#ffffff",
    // Finding the system's fonts is slow; most drawings have no words.
    font: {
      loadSystemFonts: svg.includes("<text"),
      defaultFontFamily: "Arial",
    },
  });
  const image = resvg.render();
  return {
    png: Buffer.from(image.asPng()),
    width: image.width,
    height: image.height,
  };
}
