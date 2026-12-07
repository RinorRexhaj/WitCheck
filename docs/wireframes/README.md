# Lo-fi wireframes

These files are the source of the lo-fi wireframes made on a design canvas. They are **reference only**: they use a canvas-specific template syntax (`<x-dc>`, `{{holes}}`, `<sc-for>`, `<sc-if>`, `<dc-import>`) and a `support.js` runtime that is not in this repo, so they will not render as plain HTML. Read them for layout, hierarchy, copy, spacing and colours; rebuild the screens as React components with Tailwind and the tokens in `docs/DESIGN.md`.

Placeholders like `[N]`, `[W]–[L]`, `[XX]%`, `[DATE]`, `[WitCheck URL]` stand for real data. Never ship invented numbers.

## Files → screens

| File | Screen | Viewport |
|---|---|---|
| `Main.dc.html` | Home (returning player). `newPlayer` prop switches to the empty state | Phone 390 × 1200 (scrolls) |
| `MainNew.dc.html` | Home, new player (wraps `Main` with `newPlayer=true`) | Phone |
| `RoundPhysics.dc.html` | Round 1 — physics diagram + 3 options | Phone 390 × 844 |
| `RoundShell.dc.html` | Round 3 — shell game (3 cups) | Phone |
| `Results.dc.html` | Results & reveal (expandable raw answer per round) | Phone |
| `Share.dc.html` | Share card + text version | Phone |
| `Roster.dc.html` | Boss roster | Phone |
| `DeskHome.dc.html` | Home. Props: `dark`, `newPlayer` | Desktop 1440 wide, fluid |
| `DeskHomeNew.dc.html` | Desktop home, new player | Desktop |
| `DeskRound.dc.html` | Round, two columns (puzzle left, question right). Prop: `dark` | Desktop |
| `DeskResults.dc.html` | Results + share merged. Prop: `dark` | Desktop |
| `DeskRoster.dc.html` | Roster table + slayer leaderboard. Prop: `dark` | Desktop |
| `Dark*.dc.html` | Same desktop screens with `dark=true` | Desktop |

## Screen anatomy (summary)

**Home (phone, top to bottom):** header (WitCheck logo, streak pill for returning players, menu button) → boss card (model mark, "TURING TRAP #N · TODAY'S BOSS", model name, tier, "par hidden") → Humans vs AI all-time rounds won (two big numbers, humans in accent) with today's tug-of-war bar → Play button ("5 rounds · about 2 minutes"; new players: "Take on your first boss") → daily quote with source link → Your stats (4 tiles, or "No record yet" empty state) → The game so far (2 tiles) → footer links (Boss roster, Rules of engagement, How it works).

**Round:** quit button, 5-segment progress, timer → round label + question → puzzle area (SVG diagram or animation) → 3 options (key badge + label; selected uses accent border + soft fill) → "Lock in answer".

**Results:** score "You 4 – 2" with par and record → table: round / you (Won/Lost) / bot runs (e.g. 1/10) / most common wrong answer / expand → expanded row shows the raw model response in monospace and "All 10 runs" → tug-of-war → Share and Boss roster buttons → link to Rules of engagement.

**Share:** card with "WitCheck #N · Turing Trap", "vs <model>", "Me 4 – AI 2", two rows of 5 squares (filled = solved, outlined = missed), humanity status, URL → text version in monospace → Copy text / Save image.

**Roster:** your overall stats (3 tiles) → tabs (My records / All-time) → model list or table (tier and days, your record, humanity win rate, last met) → weekly ladder note; desktop adds a slayer leaderboard.
