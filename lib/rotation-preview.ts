/**
 * What the development preview (/dev/rotation) keeps in this browser: the
 * days played and which puzzles to keep. Nothing is sent or stored elsewhere.
 */
export type Mark = "keep" | "skip";
export type PreviewState = {
  days: Record<string, { score: number; par: number }>;
  marks: Record<string, Mark>;
};

const KEY = "witcheck:rotation-preview";
const CHANGED = "witcheck:rotation-preview-changed";
const EMPTY: PreviewState = { days: {}, marks: {} };

let cached: { raw: string | null; state: PreviewState } = {
  raw: null,
  state: EMPTY,
};

export function readPreview(): PreviewState {
  const raw = window.localStorage.getItem(KEY);
  if (raw !== cached.raw) {
    let state = EMPTY;
    try {
      state = raw ? { ...EMPTY, ...(JSON.parse(raw) as PreviewState) } : EMPTY;
    } catch {
      // Not ours: start again.
    }
    cached = { raw, state };
  }
  return cached.state;
}

/** On the server there is nothing to read yet. */
export const emptyPreview = () => EMPTY;

export function updatePreview(
  change: (state: PreviewState) => PreviewState,
): void {
  window.localStorage.setItem(KEY, JSON.stringify(change(readPreview())));
  window.dispatchEvent(new Event(CHANGED));
}

export function subscribePreview(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGED, listener);
    window.removeEventListener("storage", listener);
  };
}

/** The text of "Copy my choices". */
export function choicesText({ marks }: PreviewState): string {
  const list = (mark: Mark) =>
    Object.keys(marks)
      .filter((slug) => marks[slug] === mark)
      .sort()
      .join(", ") || "none";
  return `Keep: ${list("keep")}\nSkip: ${list("skip")}`;
}
