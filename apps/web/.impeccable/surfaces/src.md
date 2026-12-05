---
version: 1
slug: "src"
primary_target: "src"
related_targets: []
---

## Scope

Whole web app shell, first built in slice 1 ticket 01: first run (setup code, then owner), login, and the empty Board. Mode: Operate. Later surfaces (Widget, Instance settings, activity) inherit this world.

## Audience and job

One technical homelab owner. PC with the tab left open at home, Mac and phone for quick checks away. Job here: claim the installation with the code from the container log, sign in, land on the Board.

## Direction contract

THESIS: A warm instrument for one homelab: dense, precise readouts where every number carries its unit and its time. It refuses the cool-grey dark-card dashboard (Homarr, Grafana) and the airy SaaS card grid.

OWN-WORLD: Warm stone neutrals, never cool grey and never cream: light ground #F1EEE8, raised #FAF8F4, ink #1E1B17; dark ground #141210, raised #1C1916, ink #ECE5DA. One warm accent, brass (#8A5A12 light / #D9A34A dark), for the primary action, focus and the current place. Thin 1px rules, tick-marked scales inside data elements only, tabular numerals. Schibsted Grotesk for language, Martian Mono for numbers, labels and timestamps. 環境 appears once, small and quiet, in the brand lockup.

STORY: The owner reads the setup code from `docker logs`, types it, is asked for a username and password, signs in, and lands on a Board that says plainly it has no Instances yet. Nothing is decorative; every label is a fact.

FIRST VIEWPORT: First run and login: a single left-aligned column (max 26rem) on the ground, under a header strip with the lockup over a plain hairline and a mono step counter (01/02). Fields stacked, primary brass button full column width. Board: 48px top bar (lockup, Board nav, username, Log out), then the Board header with a mono meta line, then Widgets on the invisible 12-column grid, or one terse empty state. The grid is never drawn: no column ruler, no guide lines, in any mode (owner decision, DESIGN.md).

FORM: seed: none (pinned) — "Take 'Technical, dense' as the base, then make it warmer and give it personality: warm neutrals and a warm accent instead of cool gray, instrument-like details (monospaced tabular numerals, thin rules, tick marks, timestamps). Borrow only the restraint from the Japanese direction (generous alignment, few elements, precise spacing, a small quiet nod to 環境), with no clichés such as waves, cherry blossoms or faux calligraphy."

SIGNATURE: The age line. Inside each Widget a 1px tick scale spans one poll interval and fills with the Snapshot's age, timestamps in mono beside it; stale data overruns it as red hatching. Ticks appear only inside data elements; never as decoration, never as a ruler over the Board's columns or under a header. Motion is short and mechanical: 150–200ms ease-out, no bounce, none under reduced motion.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Constraints

Status never by colour alone. Light and dark follow the system (the switch is ticket 08). WCAG 2.2 AA. Every asset bundled; no external requests. Copy is terse and factual, strings kept out of layout for later translation.
