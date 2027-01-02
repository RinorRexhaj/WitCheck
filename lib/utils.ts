import { createCn } from "cn/config";

/**
 * The custom sizes, radii and animations from `@theme` in app/globals.css.
 * The class merge has to know them: an unknown `text-lead` looks like a text
 * colour, so it silently dropped `text-btn-fg` and left the Play button's
 * words the same colour as its background. `lib/utils.test.ts` fails when
 * globals.css gains a name that is missing here.
 */
export const THEME_NAMES = {
  text: [
    "micro",
    "eyebrow",
    "small",
    "body",
    "lead",
    "h2",
    "metric",
    "h1",
    "display",
    "score",
  ],
  radius: ["small", "tile", "card", "panel"],
  animate: ["enter", "pop", "fill"],
  container: ["page"],
};

/** Joins class names and resolves Tailwind conflicts. The only `cn` to use. */
export const cn = createCn({ extend: { theme: THEME_NAMES } });
