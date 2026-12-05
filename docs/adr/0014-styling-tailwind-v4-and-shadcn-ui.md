# Styling: Tailwind v4 and shadcn/ui

The web app is styled with Tailwind CSS v4, and its components come from shadcn/ui, replacing the single hand-written `styles.css`. The owner chose this stack for a codebase that is easier to extend screen by screen. Four rules keep it from changing what Kankyō looks like or what it trusts:

- **DESIGN.md is the source of truth for tokens.** Its colours, type, spacing and radii are mapped into Tailwind's `@theme` in the one CSS entry file. A token changes in DESIGN.md first, then in `@theme`; components use the mapped names (`bg-raised`, `text-muted`, `border-rule`), never raw values.
- **shadcn components are copied into the repo and restyled.** The CLI copies their source into `apps/web/src/components/ui/`; nothing is fetched at runtime and no hosted service is involved (ADR-0001). Every copied component is restyled to the DESIGN.md look before it ships. None is used with its default appearance. Their runtime dependencies (`@base-ui/react`, `class-variance-authority`, `clsx`, `tailwind-merge`) are bundled like any other library. The Base UI registry style (`base-nova`) is used; until ticket 05 it was the Radix one (see "Amended in ticket 05").
- **Dark mode is driven by `data-theme` on `<html>`.** A custom variant applies the dark tokens when `data-theme="dark"` is set, or when no `data-theme` is set and the device prefers dark (System). `public/theme.js` keeps setting the attribute before first paint, and the theme switch keeps working unchanged.
- **Fonts are self-hosted.** Schibsted Grotesk and Martian Mono stay bundled from `@fontsource-variable` packages; no font CDN.

## Check against the strict CSP planned in ticket 04

Ticket 04 adds a strict CSP: scripts from `'self'` only, with no `'unsafe-inline'`. This check assumes styles get the same treatment (`style-src 'self'`), the strictest likely policy.

**How styles behave under `style-src 'self'`**, tested in Firefox on 2026-12-04 with a page carrying that policy:

| Mechanism | Result |
|---|---|
| A stylesheet file from the same origin (Tailwind's built CSS) | applied |
| `element.style.x = …` or `style.setProperty(…)` from a script (CSSOM) | applied |
| A `style="…"` attribute in HTML, or `setAttribute("style", …)` | blocked (`style-src-attr`) |
| A `<style>` element, including one created by a script | blocked (`style-src-elem`) |

React's `style` prop is applied through CSSOM on the client, so it is allowed. Kankyō renders only on the client, with no server-side rendering. If server rendering is ever added, `style` props would turn into blocked attributes, and that change needs its own ADR.

**Components used by this migration:**

| Component | Runtime code | Verdict |
|---|---|---|
| Button | `cva`, `radix-ui` Slot (Base UI Button since ticket 05) | OK |
| Input | plain `<input>` | OK |
| Label | `radix-ui` Label (a plain `<label>` since ticket 05) | OK |
| Alert | plain markup | OK |
| Radio Group | `radix-ui` RadioGroup; its hidden form input uses a `style` prop (Base UI Radio Group since ticket 05) | OK (CSSOM) |
| Card | plain markup (Base UI `useRender` since ticket 05) | OK |
| Badge | `cva` | OK |

None injects `<style>` elements, uses `dangerouslySetInnerHTML`, `eval` or `new Function`. Kankyō's own code sets `style` props for grid placement and scale fills; these are also CSSOM and allowed.

**Flagged for later, not usable as they are:**
- Radix **Select** and **Scroll Area** render a `<style>` element (`dangerouslySetInnerHTML`).
- **Dialog, Alert Dialog, Sheet, Drawer, Popover, Dropdown Menu, Context Menu and Select** lock scrolling through `react-remove-scroll`, whose `react-style-singleton` creates `<style>` elements at runtime.
- Under the planned CSP, those styles would be dropped silently: the component still runs, but scroll locking and some layout break. Adopting one of them later means replacing it or restyling it without injected styles.
- If the only remaining option is a nonce, that is a change to the CSP and needs the owner's approval and an ADR.
- **Toggle Group** sets a CSS variable through a `style` prop. That is allowed (CSSOM), but the Radio Group is used for the theme switch instead.

**Development only:** the Vite dev server injects CSS through `<style>` elements for hot reload. The CSP is set by Kankyō's server on the built app, so development is unaffected and the built app carries none of them.

## Result in ticket 04

The CSP shipped as planned, with `style-src 'self'` and no `'unsafe-inline'` or `'unsafe-eval'` anywhere (`apps/server/src/security-headers.ts`, since ticket 06 `apps/server/src/shared/http/security-headers.ts`). Every screen and every Board preview state was loaded in Firefox under the real headers, with no CSP violation. Two changes were needed, neither of which weakens the policy:
- **Vite no longer inlines small assets** (`assetsInlineLimit: 0`). One font file had been inlined as a `data:` URI, which `font-src 'self'` blocks.
- **Zod runs jitless.** Zod 4 probes for eval with `Function("")` once per page load and falls back when it's refused, but the browser still reports the refusal as a violation. `@kankyo/core` sets `jitless` before any schema exists.

## Amended in ticket 05: Base UI instead of Radix

The shadcn components moved from Radix to their Base UI versions (`@base-ui/react`, pinned to an exact version), so Kankyō no longer depends on Radix, whose overlay components inject `<style>` elements that the CSP blocks (the flagged list above).

| Component | Now | Verdict under the CSP |
|---|---|---|
| Button | Base UI Button: a native `<button>`, with `render` instead of `asChild` | OK |
| Radio Group | Base UI Radio Group and Radio; each item is rendered as a native `<button role="radio">` (`nativeButton`) so it looks and behaves as before; its hidden input is styled through CSSOM | OK |
| Card | Base UI `useRender`, so a Widget is `<Card render={<article />}>` | OK |
| Label | a plain `<label>`, as in shadcn's Base UI registry (Base UI has no label primitive) | OK |
| Input, Alert, Badge | unchanged; they never used Radix | OK |
| Alert Dialog (ticket 07) | Base UI Alert Dialog, to confirm deleting an Instance; its scroll lock and focus trap need no `<style>` element; the CSP test opens and closes it | OK |
| Switch (ticket 07) | Base UI Switch, for an Instance's Actions; the CSP test toggles it by click and by keyboard | OK |

- **`CSPProvider` with `disableStyleElements`** wraps the app, the design preview and the CSP test gallery (`apps/web/src/providers.tsx`). A test shows it is what keeps Base UI from rendering a `<style>` element. Base UI renders no inline `<script>` in the parts Kankyō uses, so no nonce is needed.
- **Still not usable:** Scroll Area, and Select with `alignItemWithTrigger`. They hide native scrollbars with an injected `<style>`, which `disableStyleElements` removes, so their scrollbars would show. Using one needs its scrollbar styles in the stylesheet first, and its own check under the CSP.
- **Checked in a real browser:** `apps/web/test/csp.test.ts` builds a gallery of every UI component, in each state Kankyō uses, like production, serves it through the server's own `securityHeaders` middleware and drives it in headless Firefox. Any CSP violation fails the test; a canary page proves the test sees one. Every app screen and design preview state was also loaded with no violation.
- **No visual change:** all 60 screenshots (every screen and preview state, 1440 and 360px, both themes and both forced themes) are pixel-identical to those taken before the change.
- **Behaviour kept:** Tab reaches the chosen theme and the arrow keys move and check it, as with Radix. The one difference is Label: Radix's Label stopped a double click from selecting the label's text; a plain `<label>` doesn't.
- **A new component** adopted later gets the same treatment: its Base UI version, restyled, added to the gallery so the CSP test covers it.
