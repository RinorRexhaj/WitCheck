/**
 * Window events between the round's parts (the answer form, the reveal and
 * the shell game). Plain strings so any client component can listen.
 */

/** The shell game finished playing: the answers can be enabled. */
export const SHELL_DONE_EVENT = "witcheck:shell-done";

/** The server graded the round; detail is `RoundRevealDetail`. */
export const ROUND_REVEAL_EVENT = "witcheck:round-reveal";

/** Only from the /api/submit response (CLAUDE.md rule 1). */
export type RoundRevealDetail = { choice: string; correctAnswer: string };
