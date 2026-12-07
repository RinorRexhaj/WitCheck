/**
 * Where each cup is during the shell game, as pure functions so the
 * animation and the reveal can be checked against the puzzle's answer.
 * `slotOf[cup]` = the slot (0 left, 1 middle, 2 right) that cup is in;
 * cups are named by their starting slot.
 */

/** Option keys in position order: A = left, B = middle, C = right. */
export const POSITION_KEYS = ["A", "B", "C"] as const;

/** The cups after swapping whatever is in slots `a` and `b`. */
export function applySwap(slotOf: number[], a: number, b: number): number[] {
  return slotOf.map((slot) => (slot === a ? b : slot === b ? a : slot));
}

/**
 * The cup the player sees at an option's position, or -1 for an unknown key.
 * After a half turn of the tray, the cup in slot s is seen at position 2 - s.
 */
export function cupAtPosition(
  slotOf: number[],
  turned: boolean,
  key: string,
): number {
  const position = (POSITION_KEYS as readonly string[]).indexOf(key);
  if (position < 0) return -1;
  return slotOf.indexOf(turned ? 2 - position : position);
}
