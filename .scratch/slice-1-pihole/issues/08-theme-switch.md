# 08: Theme switch

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** a three-state theme control (System, Light, Dark) that defaults to System, so the owner can override the device's light/dark setting (PRODUCT.md, "Theme").

- **Storage:** the choice is stored per device, in the browser. There is no server setting and no database column.
- **No flash:** the theme is applied before first paint, so a page never flashes the wrong theme. ADR-0006's strict CSP forbids plain inline scripts, so whatever applies the theme early must fit that CSP (for example, an inline script allowed by its hash, or a small external script that blocks rendering in the document head). The CSP is not loosened for this.
- **Following the system:** while set to System, Kankyō follows the device's setting live, including when it changes while a page is open.
- **Timing:** this ticket is meant to be done right after ticket 01, and can run any time after 01. It doesn't change the order or scope of tickets 01–07.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] A three-state control (System, Light, Dark) defaults to System on a device that has never chosen
- [ ] The choice persists per device across reloads and restarts, and nothing about it is sent to or stored on the server
- [ ] The chosen theme is applied before first paint: no flash of the wrong theme on load or reload, in either direction
- [ ] With System selected, changing the device's light/dark setting updates Kankyō without a reload
- [ ] The strict CSP stays as it is; no `unsafe-inline` is added
- [ ] The control is keyboard-operable, shows visible focus, and has an accessible name that announces the current choice
- [ ] Both themes keep meeting WCAG 2.2 AA contrast
