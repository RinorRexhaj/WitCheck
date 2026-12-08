/**
 * Rebuilds a puzzle SVG from an allowlist, so only known-safe markup is ever
 * rendered inline (security review M7). The input is parsed with a real XML
 * parser; anything not on the allowlist (an element, an attribute, a
 * processing instruction, a doctype, a foreign namespace) is rejected rather
 * than dropped, so a bad puzzle fails validation instead of shipping changed.
 * Comments are dropped. The output is serialised from the parsed tree, never
 * copied from the input.
 */
import { DOMParser } from "@xmldom/xmldom";

import { escapeXml } from "./svg";

const SVG_NS = "http://www.w3.org/2000/svg";
const XMLNS_NS = "http://www.w3.org/2000/xmlns/";

/** Presentation attributes allowed on every element. */
const COMMON = [
  "id",
  "fill",
  "fill-opacity",
  "fill-rule",
  "stroke",
  "stroke-width",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-opacity",
  "opacity",
  "transform",
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "text-anchor",
  "dominant-baseline",
  "marker-start",
  "marker-mid",
  "marker-end",
];

/** Elements and the attributes each may carry, besides COMMON. */
const ALLOWED: Record<string, readonly string[]> = {
  svg: ["viewBox", "width", "height", "preserveAspectRatio"],
  title: [],
  g: [],
  defs: [],
  path: ["d"],
  line: ["x1", "y1", "x2", "y2"],
  polyline: ["points"],
  polygon: ["points"],
  circle: ["cx", "cy", "r"],
  ellipse: ["cx", "cy", "rx", "ry"],
  rect: ["x", "y", "width", "height", "rx", "ry"],
  text: ["x", "y", "dx", "dy"],
  tspan: ["x", "y", "dx", "dy"],
  marker: [
    "viewBox",
    "refX",
    "refY",
    "markerWidth",
    "markerHeight",
    "markerUnits",
    "orient",
  ],
  use: ["href", "x", "y", "width", "height"],
};

const LOCAL_ID = /^#[A-Za-z][\w-]*$/;
const MARKER_REF = /^(?:none|url\(#[A-Za-z][\w-]*\))$/;
const MARKER_ATTRS = new Set(["marker-start", "marker-mid", "marker-end"]);

export class SvgRejectedError extends Error {}

function reject(reason: string): never {
  throw new SvgRejectedError(`svg rejected: ${reason}`);
}

/** Minimal shapes of the xmldom nodes we read. */
type XAttr = {
  name: string;
  value: string;
  prefix: string | null;
  namespaceURI: string | null;
};
type XNode = {
  nodeType: number;
  nodeName: string;
  data?: string;
  localName?: string | null;
  prefix?: string | null;
  namespaceURI?: string | null;
  attributes?: { length: number; item(index: number): XAttr | null };
  childNodes: { length: number; item(index: number): XNode | null };
};

function checkValue(element: string, name: string, value: string): void {
  if (name === "href") {
    if (element !== "use" || !LOCAL_ID.test(value))
      reject(`href must be a local #id on <use>`);
    return;
  }
  if (MARKER_ATTRS.has(name)) {
    if (!MARKER_REF.test(value)) reject(`${name} must be url(#id) or none`);
    return;
  }
  if (/url\s*\(|javascript:|expression\s*\(/i.test(value))
    reject(`${name} has a disallowed value`);
}

function serialise(node: XNode, isRoot: boolean): string {
  const name = node.localName ?? node.nodeName;
  if (node.namespaceURI !== SVG_NS || node.prefix)
    reject(`<${node.nodeName}> is not in the SVG namespace`);
  const allowed = ALLOWED[name];
  if (!allowed || (name === "svg") !== isRoot)
    reject(`<${name}> is not allowed here`);

  let out = `<${name}`;
  let declared = false;
  const attrs = node.attributes!;
  for (let i = 0; i < attrs.length; i++) {
    const attr = attrs.item(i)!;
    if (attr.namespaceURI === XMLNS_NS) {
      // Only the default SVG namespace declaration, on the root.
      if (!isRoot || attr.name !== "xmlns" || attr.value !== SVG_NS)
        reject(`namespace declaration ${attr.name}`);
      out += ` xmlns="${SVG_NS}"`;
      declared = true;
      continue;
    }
    if (attr.prefix || attr.namespaceURI)
      reject(`namespaced attribute ${attr.name}`);
    if (!COMMON.includes(attr.name) && !allowed.includes(attr.name))
      reject(`attribute ${attr.name} on <${name}>`);
    checkValue(name, attr.name, attr.value);
    out += ` ${attr.name}="${escapeXml(attr.value)}"`;
  }

  if (isRoot && !declared) reject("the root must declare the SVG namespace");

  let children = "";
  for (let i = 0; i < node.childNodes.length; i++) {
    const child = node.childNodes.item(i)!;
    switch (child.nodeType) {
      case 1: // element
        children += serialise(child, false);
        break;
      case 3: // text
      case 4: // CDATA: kept as escaped text
        children += escapeXml(child.data ?? "");
        break;
      case 8: // comment: dropped
        break;
      default:
        reject(`node type ${child.nodeType}`);
    }
  }
  return children ? `${out}>${children}</${name}>` : `${out}/>`;
}

/**
 * Parses `svg` and returns it rebuilt from the allowlist, or throws
 * SvgRejectedError. Idempotent: sanitising the output returns it unchanged.
 */
export function sanitizeSvg(svg: string): string {
  let doc: { childNodes: XNode["childNodes"] };
  try {
    doc = new DOMParser({
      onError: (level, message) => {
        throw new Error(`${level}: ${message}`);
      },
    }).parseFromString(svg, "image/svg+xml") as unknown as typeof doc;
  } catch (error) {
    reject(`not well-formed XML (${(error as Error).message.split("\n")[0]})`);
  }
  let root: XNode | null = null;
  for (let i = 0; i < doc.childNodes.length; i++) {
    const node = doc.childNodes.item(i)!;
    if (node.nodeType === 8) continue; // comment
    if (node.nodeType !== 1 || root) reject(`unexpected top-level node`);
    root = node;
  }
  if (!root) reject("no root element");
  return serialise(root, true);
}
