# 00: Set up the design context with Impeccable

**What to build:** the design context Impeccable reads before any UI work in Kankyō: `PRODUCT.md` at the repository root, written by `/impeccable init` (plus whatever Impeccable itself records alongside it).

- **Audience:** one user, the homelab owner, on three devices: a PC on the home LAN, and a Mac and an Android phone that may be away from home and connect through WireGuard (ADR-0004). In the MVP the phone uses the web app in its browser; the native Android app comes later.
- **Covers:** tone, density, dark mode, and the keyboard-first and accessibility requirements.

`INITIAL_CONTEXT.md` states only one of these requirements explicitly: Widgets are placed on the grid "keyboard included". The spec adds keyboard navigation of the Board and its Actions (user story 40). Tone, density, dark mode and the accessibility level aren't decided anywhere yet; they're decided during this ticket, in Impeccable.

No visual decisions are copied into the spec, `GLOSSARY.md` or `docs/adr/`. The design context file is their only home.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] `/impeccable init` has run and `PRODUCT.md` exists at the repository root, with the audience and devices above
- [x] PRODUCT.md exists at the repo root, and CLAUDE.md has the line: UI work: read PRODUCT.md before touching any component.
- [x] Tone and the theme requirement are decided in PRODUCT.md; density and how each theme looks are recorded in DESIGN.md during ticket 01.
- [x] Keyboard-first operation and the accessibility requirements are recorded in Impeccable's design context
- [x] The Impeccable files that should be committed are identified (Impeccable lists them at the end of init)
- [x] The spec and ADRs contain no visual decisions
