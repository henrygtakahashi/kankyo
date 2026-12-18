---
name: Kankyō
description: A warm instrument for one homelab. Dense, precise readouts where every number carries its unit and its time.
colors:
  ground: "#F1EEE8"
  raised: "#FAF8F4"
  ink: "#1E1B17"
  muted: "#625A50"
  faint: "#8C8378"
  rule: "#D8D2C8"
  brass: "#8A5A12"
  on-brass: "#FFFFFF"
  danger: "#A8322A"
  ok: "#3F6B35"
  paused: "#A3440F"
  dark-ground: "#141210"
  dark-raised: "#1C1916"
  dark-ink: "#ECE5DA"
  dark-muted: "#ADA395"
  dark-faint: "#857C70"
  dark-rule: "#342F29"
  dark-brass: "#D9A34A"
  dark-on-brass: "#1A1408"
  dark-danger: "#F08A7E"
  dark-ok: "#93C47D"
  dark-paused: "#F0975A"
typography:
  page-title:
    fontFamily: "Schibsted Grotesk Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Schibsted Grotesk Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Schibsted Grotesk Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.5
  reading:
    fontFamily: "Martian Mono Variable, ui-monospace, monospace"
    fontSize: "1.5rem"
    fontWeight: 450
    lineHeight: 1.1
    letterSpacing: "-0.03em"
  meta:
    fontFamily: "Martian Mono Variable, ui-monospace, monospace"
    fontSize: "0.6875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0.02em"
rounded:
  sm: "3px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "24px"
  "6": "32px"
  "7": "48px"
components:
  button-primary:
    backgroundColor: "{colors.brass}"
    textColor: "{colors.on-brass}"
    rounded: "{rounded.sm}"
    height: "40px"
  button-quiet:
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    height: "32px"
  button-action:
    textColor: "{colors.ink}"
    typography: "{typography.meta}"
    rounded: "{rounded.sm}"
    height: "32px"
  widget:
    backgroundColor: "{colors.raised}"
    rounded: "{rounded.sm}"
    padding: "16px"
  input:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    height: "44px"
---

# Kankyō design system

Built in slice 1, ticket 01; moved to Tailwind v4 and shadcn/ui in ticket 03 with no visual change (ADR-0014). This file is the source of truth for tokens: they are mapped into Tailwind's `@theme` in `apps/web/src/index.css` (colours, type sizes, radius, easing), and components use the mapped names, never raw values. Spacing uses Tailwind's 4px unit: step 1 = `1`, 2 = `2`, 3 = `3`, 4 = `4`, 5 = `6`, 6 = `8`, 7 = `12`. Dark mode is a custom `dark` variant on `data-theme`. Copied shadcn components live in `apps/web/src/components/ui/` and are always restyled to this file.

## Overview

Technical and dense, made warm. The owner reads Kankyō like an instrument: numbers in a measured mono, thin rules, tick scales and timestamps, on warm stone neutrals with one brass accent. Restraint comes from Japanese practice (precise alignment, few elements, generous but exact spacing), shown only as discipline. The one literal nod is 環境, set small and muted beside the name. No waves, blossoms or brush lettering.

Mode: Operate. Standard web controls and navigation; the world contributes type, palette, density and one signature move.

**Density.** Compact but readable. 15px body, 13px labels, 11px mono meta, 24px readings. Widgets pad 16px with 16px gaps; the top bar is 48px. A Widget shows its readings, its status, its age and its Actions without scrolling, and nothing decorative competes with them.

## Colors

Restrained: warm neutrals plus one accent, with state colours only where they carry meaning.

- **Ground, raised:** warm stone, never cool grey and never cream. Widgets and inputs sit on `raised`.
- **Ink, muted:** text. `muted` is for labels, meta lines and stale readings.
- **Faint:** ticks and control borders only (3:1 non-text contrast). Never used for text.
- **Rule:** hairline dividers inside Widgets and under the top bar.
- **Brass:** the primary action, focus rings, the current nav item, the percent-blocked bar, paused and disabled blocking marks.
- **Danger, ok:** Status colours, always paired with a shape and a word.
- **Paused:** persimmon, only for the value of a paused Blocking row. Distinct in hue from brass and danger; always with the pause glyph and the words "paused · 6:52 left".

Light and dark both follow the system setting (`prefers-color-scheme`) by default, live. The theme switch in the page foot overrides it per device: `data-theme="light"` or `"dark"` on `<html>` forces one, and no attribute means System. The choice lives in the browser (`localStorage`, key `kankyo.theme`), never on the server. `public/theme.js`, an external blocking script in `<head>`, applies it before first paint, so there is no flash and a strict CSP needs no `unsafe-inline`. Theme changes are instant: colours never transition.

**Light theme:** stone ground `#F1EEE8`, near-white raised `#FAF8F4`, warm near-black ink, deep brass `#8A5A12` with white text on it.
**Dark theme:** warm charcoal ground `#141210`, raised `#1C1916`, warm off-white ink, bright brass `#D9A34A` with near-black text on it.

**Contrast (WCAG 2.2 AA), measured:**

| Pair | Light | Dark |
| --- | --- | --- |
| ink on ground / raised | 14.8 / 16.2 | 14.9 / 14.0 |
| muted on ground / raised | 5.9 / 6.4 | 7.5 / 7.0 |
| brass on ground / raised | 5.1 / 5.6 | 8.3 / 7.7 |
| text on brass button | 5.9 | 8.1 |
| danger on ground / raised | 5.8 / 6.3 | 7.7 / 7.2 |
| ok on ground / raised | 5.4 / 5.9 | 9.3 / 8.7 |
| paused on raised | 5.8 | 7.7 |
| faint (non-text) on ground / raised | 3.2 / 3.5 | 4.6 / 4.3 |

## Typography

- **Schibsted Grotesk** (variable, OFL) for language: headings, labels, buttons, prose.
- **Martian Mono** (variable, OFL) for measurement only: readings, units, timestamps, counts, the setup code, status words. Never as a costume for labels or headings.
- Tabular figures on every number; slashed zero in mono.
- Both faces are bundled with the build through Fontsource. Nothing is fetched from a third party (ADR-0001).

## Layout

- **The Board is a 12-column grid used as an invisible layout system** (ADR-0012). Each Widget has one placement (x, y, w, h) in grid units; rows are at least 8.5rem and grow with content; gaps are 16px.
- **The grid is never drawn. Rejected explicitly, in every mode:** a column ruler or numbered scale (01–12) above the Board, and visible column guide lines behind or between Widgets. This holds for the future Widget editor too. When the editor needs to show where a Widget will land, it uses a different treatment (for example, highlighting the target cells), decided when the editor is designed.
- **Mid widths (≤ 64rem):** two columns, Widgets in (y, x) reading order; Widgets 8 or more columns wide take a full row.
- **Narrow screens (≤ 40rem):** one column in (y, x) reading order (ADR-0012).
- Pages pad 24px at the sides (16px on narrow screens); the Board's content is capped at 90rem.

## Elevation & Depth

Flat. Depth comes from the `raised` surface and 1px rules, not shadows. The top bar is sticky with a hairline under it.

## Shapes

One radius, 3px, on Widgets, buttons, inputs and status marks. Status marks are drawn SVG shapes in one stroke weight:

| Status | Shape | Word |
| --- | --- | --- |
| ok | filled dot | ok |
| down | crossed square | down |
| auth_error | triangle with a bar | invalid password |
| unknown | dashed ring | checking… |

Blocking states: enabled (filled square), disabled (hollow square), paused (two filled bars, with the time left), unknown (dashed ring).

checking… has no motion: its badge glyph is a still dashed ring (no spinner) and its age line is a still dashed rule. The words carry the state.

## Components

- **Widget:** every Widget is drawn the same way, from its Data points' Displays (ADR-0011): title and Instance name on the left, the Status mark on the right; then the readings in the order the Widget stores them, each by its Display (a `status_badge` as one compact row across the Widget, a `number` in one of two columns, a `list` across both), the age line, and the App's own part under a hairline. Pi-hole's Actions row is the only part that belongs to one App, since an Action has no Display.
- **Units:** a narrow non-breaking space (U+202F) before every unit, `%` included: "8,5 %", "52 °C", "12,4 Mbit/s". It is drawn and is in the accessible text, so a unit reads naturally in every locale and never wraps away from its number. The unit is set at 0.6em in `muted`, after the number at reading size. The space is drawn at reading size in the sans face, about 4px: Martian Mono would draw it a full character wide, and at the unit's size it would all but vanish. A denominator is not a unit: "3/3" takes no space.
- **Status mark vs. Data points:** the header mark is the Instance's reachability Status only (ok, down, invalid password, checking…). It never shows what the App is doing: pausing Pi-hole leaves it "ok".
- **Blocking leads the Pi-hole Widget, as one compact row:** the first row of the readings, label "Blocking" on the left and the value on the right, both at label size (13px), with a hairline under it. No box, no border, no tint, no extra padding, no larger type. Enabled: filled square in `ok` green + "enabled". Disabled: hollow square + "disabled". Paused: the pause glyph (two bars) + "paused · 6:51 left" in the paused tone, the countdown ticking every second. Tone is never the only signal: the glyph and the words carry it. When the Instance isn't ok, the value drops to muted ink like every stale reading.
- **Age line (the signature):** a tick scale spanning one poll interval, filled by the Snapshot's age, with "updated 12 s ago" and the clock time in mono. The fill glides with the clock within one Snapshot and snaps back to empty when a new one arrives; it never sweeps backward. When the Instance is down or its password is rejected the scale turns into red hatching and reads "down · last data 4 min ago" (or "invalid password · …"). checking… is not a failure: its line is a dashed rule in the muted tone of its words, with no ticks, no fill, no hatching and no animation, at the same height as in ok and down (3:1 or more against the card in both themes), and it reads "checking… · last data 4 min ago" in muted words. The words never wrap. Where the age line is too narrow for the long phrase and the clock (by its own width, a container query, never device detection), a failure state drops "last data" (and, beside a changed certificate, the "down" the Status mark already says) and sets the clock aside: "down · 4 min ago", "invalid password · 4 min ago", "checking… · 4 min ago", "certificate changed · 4 min ago". ok always keeps the clock. Screen readers get the full phrase at every width ("invalid password, last data 4 minutes ago"), and the exact time stays as the words' title. A pinned certificate that changed reads "down · certificate changed · last data 4 min ago": the words "certificate changed", underlined and never broken across lines, are the link to the Instance's page (accessible name "Review certificate for <Instance name>"), with a hit area reaching 24px tall that doesn't make the line taller. No extra line: the Widget is never taller than in its other failure states, checked at 1440 and 360px by `apps/web/test/widget-layout.test.ts`. The link only goes there; trusting the new certificate is a press on that page.
- **Placeholders (stale Capability keys, ADR-0011):** a Widget entry Kankyō no longer declares sits between the readings and the age line as a dashed box (the `faint` border, 3:1 or more in both themes): the stored key in mono, then "no longer available" in muted words and a "Remove" text button (accessible name "Remove <key>", 24px target) on one line. Removing needs no confirmation. An Action placeholder is the same box and is never a button: only Remove can be pressed or focused. Each box is shorter than a reading row.
- **Stale readings** stay visible in `muted` ink, badges included. Never blanked, never shown as live (Truth over polish).
- **Percent scale:** a 0–100 tick scale with a brass bar under every percent reading, whatever its App: it belongs to the `percent` kind.
- **Actions:** one row of 32px buttons: "Pause" then "5 min", "15 min", "30 min" in mono, and at the row's right end a fixed slot for "Resume". The slot always holds its space. When blocking isn't paused it is hidden (`visibility: hidden` and `inert`: invisible, unfocusable, out of the accessibility tree). When paused, Resume fades in over 150ms as a filled brass button, the Widget's primary action, with no fade under reduced motion. Nothing else moves, and the Widget's height never changes. On phones the visual "Pause" word is hidden in every state (the group keeps its accessible name "Pause blocking for"), so the row fits on one line. When unavailable, buttons turn dashed and the reason is written under them. Every target is at least 24x24 px (buttons are 32px tall). While an Action is out, its button shows busy and every Action button waits, so nothing is sent twice. A failed Action is said under the buttons in a status region, in the danger tone with the triangle glyph: "Pause failed: instance unreachable.", "Resume refused: Actions are switched off for this Instance." It stays until the next Action that works. This line, like the unavailable reason, is the one place the Widget grows: below every control, so nothing moves under the cursor. An Action that finds the Instance unreachable leaves its Status checking… (not the ok from before) until the re-poll answers; meanwhile the buttons wait with "Actions wait for the check to finish." Keyboard focus never drops: a busy button stays focusable but can't be pressed (`aria-disabled`), a pressed button that becomes unavailable keeps focus until focus leaves the row, and when Resume goes away after resuming, focus moves to "5 min". With Actions switched off there are no buttons: one muted line in the row's place reads "Actions are off. Allow Actions", the last two words a link (accessible name "Allow Actions for <Instance name>") to the Instance's page at `#actions`, where the switch takes focus. Each Widget is named "<title>, <Instance name>", so two Pi-holes never share a name.
- **State changes never reflow interactive controls.** A control never moves out from under the cursor after a click. Anything that appears with a state (Resume, a future Action) gets a slot that always reserves its space, hidden with `visibility`, never `display: none`. A Widget's height doesn't change between states. Checked by `apps/web/src/features/board/widget.test.tsx` (same buttons by name and order in ok and paused, Resume inert until paused) and by a screenshot pixel diff of the Pause buttons in both states (0 changed pixels at 1440 and 360 px).
- **Access screens (first run, login):** one 24rem column, left-aligned on the page's optical centre, on the ground colour with no card. A top strip holds the lockup and, during first run, the step in mono ("01/02", "02/02"), over a plain 1px hairline like the Board's top bar. The page foot closes the column. Fields are full width with the label above and the hint below; the primary button is full-width brass. Errors sit at the top of the form as an alert (triangle glyph, words, danger tone) and the field at fault gets the danger border and the focus. A wrong password is selected so it can be retyped. Login after first run fills in the username and focuses the password.
- **Page foot:** on every page, first run and login included, under a hairline: "Local to this homelab · host" in mono on the left, the theme switch on the right. On phones the switch wraps under the text.
- **Theme switch:** "Theme" then a segmented control: a radio group of three options, System, Light, Dark, 28px tall. The chosen option is raised and bordered (shape, not only colour) at the same weight as the others, so choosing never shifts its neighbours. Tab reaches the current choice and the arrow keys change it, with the brass focus ring; screen readers hear "Theme" and the checked option. A choice made in another tab on the same device is followed.
- **Log out everywhere:** a quiet button in the Board's page foot, before the theme switch; not on first run or login, which have no session. One click acts, with no confirm step: it is undone by signing in again. The result is said in words ("Logged out 2 other sessions.", "No other sessions.") in a polite live region, in a line reserved under the button and taken out of the flow, so the words never move a control.
- **Top bar:** lockup, the main nav (Board, Instances, Activity; the current item underlined in brass and marked `aria-current="page"`), "Signed in as …" and a quiet "Log out". One 48px row on wide screens. On phones (the narrow breakpoint) it is two rows, placed by the grid only so the keyboard order stays lockup → nav → Log out: the lockup and Log out on a 48px first row, then the nav on a 40px row under a hairline. No hamburger menu, no popover. Labels never wrap; a nav row too long for the screen scrolls sideways, with the focus ring drawn inside each item so it isn't clipped, and each item padded so the ring clears its label. Changing page moves nothing: only the underline and the ink change. Checked at 1440 and 360px, longer labels included, by `apps/web/test/shell-layout.test.ts`.
- **Instance pages:** the list is one row per Instance over hairlines: its name as a link and "App · URL" in mono, then at the right its live Status as on the Board (the Status mark and "updated 12 s ago", "last data 4 min ago" or "no data yet"), refreshed at the Board's pace, and under it, quieter, "Last test", a glyph, a word and a time; on phones these wrap under the name. A Status that didn't load is left out, never guessed. An Instance's page shows the same live Status under its name; its Connection section labels the connection test "Last test", a secondary fact, not the current state. Adding one is a single 34rem column: App (a segmented control), URL, the password (labelled by the App's declaration: "App password" for Pi-hole, "Password" for Host), name (empty means the App's default name; an App without one, such as Host, must be named, with "server" as the example, and Save without a name says so at the field and focuses it), then Test connection and Save in fixed halves side by side, with the result under them, so nothing that can be pressed moves when a result appears. Save stays dashed until a test allows it; for an unreachable Instance it reads "Save anyway". An Instance's page is a 40rem column of sections under hairlines (Connection, Replace the password, Name, Actions, Delete), each saying its result in a reserved line under its button. The Actions section, switch and hint, appears only for an App that declares Actions: Host has none.
- **Activity page:** a 48rem column under the title and a one-line lede. The Audit entries are an ordered list (accessible name "Audit entries"), newest first, as rows over hairlines. Left column: the result as a glyph and a word in mono (filled dot "ok" in `ok` green, triangle "error" in the danger tone, crossed square "denied" in ink), then the time in mono, with the date too for entries not from today. Right: what happened in words, the Action's label and its parameter ("Pause blocking · 15 min", "Log out everywhere · 1 other session"), then the Instance name and App kept with the entry, "owner · web" in mono, and the reason when it failed ("instance unreachable") or was refused ("Actions were switched off"). Each row is named by what happened, how it ended and when. Nothing in a row can be pressed. On phones the result and time move under the text. The latest 100 come first; a quiet "Show more" loads the next 100 and says so in words when Kankyō doesn't answer. With no entries: a hairline box saying "No activity yet" and what gets recorded.
- **Test results:** a glyph and a word in mono, like the Status mark: a filled dot for ok, a crossed square for unreachable (no answer), a triangle for everything the owner must fix first: a rejected password, a certificate that isn't trusted or changed, "unexpected answer" (something answered, but not as the App) and "no password asked" (the App answered without its protection, such as node_exporter without its web config). The sentence beside it says what to do next, in the App's own words; only unreachable offers "Save anyway".
- **Certificate fingerprints:** SHA-256 in mono, wrapping only between hex pairs so the owner can compare them pair by pair, in a hairline box with "Trust this certificate". When the pinned certificate changed, the box lists "Trusted" (muted) above "Presented now" (ink), so the two can be compared before trusting. Arriving from the Board's "certificate changed" tests the connection at once to fetch the presented one.
- **Disabled primary button:** dashed faint border, no fill, muted words, like an unavailable Action. While busy it stays brass.
- **Alert dialog:** only to confirm what can't be undone (deleting an Instance). A raised panel with a hairline over the page dimmed with ink, settling from 0.98 over 150ms; Cancel, then the danger button, outlined in the danger tone. A click outside doesn't close it; Escape and Cancel do.
- **Switch:** a 36×20 pill with a hairline, brass when on, the thumb sliding in 150ms; the words beside it and a line under it say what it does and what changed.
- **Buttons:** press scales to 0.97 over 160ms with a strong ease-out; hover only on devices that hover.

Motion is short and mechanical: 150–200ms, `cubic-bezier(0.23, 1, 0.32, 1)`, no bounce. The age bar advances linearly each second. Under reduced motion, transforms and the age bar's transition are off.

## Do's and Don'ts

- Do pair every Status colour with a shape and a word.
- Do show how old data is, everywhere data appears.
- Do keep the grid invisible.
- Do reserve space for every control a state can reveal: state changes never reflow interactive controls.
- Don't draw a column ruler, numbered column scale or column guide lines on the Board, in any mode, including a future edit mode.
- Don't use tick-mark strips or rulers as decoration anywhere in the app: not under headers, not as dividers, not as edges. Ticks belong only inside a data element, where they measure something (the percent scale, the age line, a future bar or timeline).
- Don't use cool greys, cream grounds or a second accent colour.
- Don't use mono for anything that isn't a measurement, a code or a time.
- Don't add shadows, gradients, glass or one-sided border accents.
- Don't insert, remove or resize a control next to others when state changes; hide it in its reserved slot instead.
- Don't animate keyboard-driven actions or anything that repeats every poll beyond the age bar.

## Pending

Nothing pending. (Ticket 12 resolved checking… looking like down; see the age line under Components.)
