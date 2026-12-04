# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

The native Android app (Expo) comes after the MVP and is a separate surface. In the MVP the phone uses the web app in its browser.

## Stack

Decided by the owner before init (`docs/INITIAL_CONTEXT.md`): a monorepo with a Hono server on Node.js LTS, a Vite + React + TanStack Router web app served by that server, an Expo app for Android only (after the MVP), and shared zod schemas typed end to end through Hono RPC. SQLite is the single source of truth. It ships as one Docker container behind Caddy.

## Users

Exactly one user: the homelab's owner, who is technical and runs the homelab themselves. There are no other audiences, no sign-up and no second user (ADR-0004).

They use Kankyō on three devices:
- **PC:** always on the home LAN.
- **Mac and Android phone:** may be away from home, and then reach Kankyō through WireGuard.

Their job: know whether everything in the homelab is OK, see the last known state when something isn't, and act on an app (for example, pausing Pi-hole blocking) without opening that app's own admin UI.

## Product Purpose

Kankyō (環境, "environment") is a homelab dashboard. It connects to the homelab's apps through their APIs, shows their data on one configurable Board, and lets the owner trigger Actions on those apps directly. Success means the owner opens Kankyō instead of each app's admin UI, trusts what it shows (including how old the data is), and never worries about what it does with their data.

## Positioning

Homepage (YAML config), Homarr (drag-and-drop GUI) and Glance (feeds) already offer customizable widgets, so widgets alone don't set Kankyō apart. What does:
- **Health at a glance:** the answer to "is everything OK?".
- **Honest staleness:** when an app goes down, its last known data stays visible with its age ("down · last data 4 min ago").
- **Actions as first-class citizens:** each Action has a Risk level, confirmation is reserved for operations that are actually destructive, and every Action is audited.
- **Pluggable Integrations** for each App.
- **User-built Widgets** made from the Data points and Actions an Integration declares.
- **Zero third parties:** nothing ever leaves the homelab.

## Operating Context

Used both ways, equally:
- **Kept open on the PC at home:** watched over time, where Data points refresh every 15 seconds.
- **Quick checks from the Mac and phone when away:** open, see whether everything is OK, maybe act, close.

Access is LAN or WireGuard only, through Caddy at a private name over HTTPS with Caddy's internal CA. The Board's arrangement is set on desktop. Narrow screens stack Widgets in a single column (ADR-0012).

## Capabilities and Constraints

- Vocabulary is defined in `GLOSSARY.md`: App, Integration, Instance, Credential, Capability (Data point | Action), Risk level, Audit entry, Status, Health, Snapshot, Board, Widget, Default Widget, Display, Link. UI copy uses these terms.
- **UI language:** English. Interface text is kept ready for translation later (no strings baked into layout or concatenated from fragments).
- **Theme:** supports both light and dark. It follows the device's system setting by default, and an in-app switch overrides it.
- **Privacy:** nothing is loaded from or sent to a third party: no CDN, analytics or external fonts, and every asset is bundled (ADR-0001). Pi-hole data is treated as browsing history: domains never appear in logs or notifications, and "top domains" is shown only on demand (ADR-0002).
- **Credentials:** a Credential is never shown back. The UI shows only when it was saved (ADR-0007).
- **Actions:** off per Instance by default. Risk levels: safe (runs immediately), confirm (simple dialog), dangerous (typed confirmation; never shown on a Widget, only in the command palette).
- **Slice 1 scope:** first run, login, one Pi-hole Instance, its Default Widget, Pause/Resume, and the activity page (`.scratch/slice-1-pihole/spec.md`).

## Brand Commitments

- **Name:** Kankyō (環境, "environment"). Working tagline: "Your homelab's environment."
- **Voice:** terse and factual, like a good status console, e.g. "down · last data 4 min ago", "invalid password". No chatter, no exclamation marks.

## Evidence on Hand

None. There's no logo, icon set, screenshot or real data yet. Pi-hole fixtures will be recorded from the owner's real Pi-hole and scrubbed of domains and secrets. Never fabricate usage numbers, testimonials or comparisons.

## Product Principles

1. **Truth over polish:** always show how old data is and why something failed. Never present stale data as live.
2. **Nothing leaves the homelab:** convenience never justifies a third party.
3. **Read-only until asked:** Kankyō changes nothing in the homelab unless the owner switched Actions on, and every change is audited.
4. **Glanceable first, deep on demand:** the Board answers "is everything OK?" at a glance. Detail and Actions are one step away.
5. **Keyboard is a first-class input**, not an afterthought.

## Accessibility & Inclusion

- **Standard:** WCAG 2.2 AA.
- **Keyboard:** every task can be completed by keyboard alone, with visible focus. This includes placing Widgets on the grid.
- **Status:** never conveyed by color alone (text or shape accompanies it).
- **Reduced motion:** honored on every device.
