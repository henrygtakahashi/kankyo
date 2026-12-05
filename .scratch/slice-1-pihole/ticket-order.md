# Slice 1 ticket order

Renumbered 2026-12-05 (third time), old -> new: 11 -> 12, for the new ticket 11 (Container image and deployment), approved by the owner. 00 to 10 kept their numbers. Commit messages from before this renumbering use the old numbers.

Renumbered 2026-12-05 (second time), old -> new: 06 -> 07, 07 -> 08, 08 -> 09, 09 -> 10, 10 -> 11, for the new ticket 06 (Refactor to kebab-case names and feature-based layout), approved by the owner. 00 to 05 kept their numbers. This file was `ORDER.md` until the same day. Commit messages from before this renumbering use the old numbers.

Renumbered 2026-12-05, old -> new: 05 -> 06, 06 -> 07, 07 -> 08, 08 -> 09, 09 -> 10, for the new ticket 05 (Replace Radix with Base UI), approved by the owner. 00 to 04 kept their numbers. Commit messages from before this date use the old numbers.

Renumbered 2026-12-04, old -> new: 08 -> 02, 09 -> 03, 02 -> 04, 03 -> 05, 04 -> 06, 05 -> 07, 06 -> 08, 07 -> 09. 00 and 01 kept their numbers. Commit messages from before that date use the old numbers.

Tickets are implemented strictly in this order (CLAUDE.md). A ticket starts only when every ticket above it is done and merged into `main`. Changing the order, skipping, splitting or merging tickets needs the owner's explicit approval.

| # | Ticket | Status |
|---|---|---|
| 00 | Design context (`00-set-up-design-context-with-impeccable.md`) | done |
| 01 | First run and login (`01-scaffold-first-run-and-login.md`) | done, merged |
| 02 | Theme switch (`02-theme-switch.md`) | done, merged |
| 03 | Migrate styling to Tailwind v4 and shadcn/ui (`03-migrate-styling-to-tailwind-and-shadcn.md`) | done, merged |
| 04 | Session hardening (`04-session-hardening.md`) | done, merged (by hand, pending: login through Caddy from another device, and the trusted-proxy check in `docs/deployment.md`: Caddy at a fixed address that is the only value of `KANKYO_TRUSTED_PROXIES`, and no other container on `proxy` reaching Kankyō directly; completed in ticket 11 or left for the owner there with a checklist) |
| 05 | Replace Radix with Base UI under the CSP (`05-replace-radix-with-base-ui.md`) | done, merged |
| 06 | Refactor to kebab-case names and feature-based layout (`06-refactor-to-kebab-case-names-and-feature-based-layout.md`) | done, merged |
| 07 | Add a Pi-hole Instance with the connection test (`07-add-a-pi-hole-instance-with-connection-test.md`) | not started, NEXT (waits for the owner's go) |
| 08 | Default Widget with live Data points (`08-default-widget-with-live-data-points.md`) | not started |
| 09 | Failure states and stale Capabilities (`09-failure-states-and-stale-capabilities.md`) | not started |
| 10 | Pause/Resume with Audit entries (`10-pause-resume-with-audit-entries.md`) | not started |
| 11 | Container image and deployment (`11-container-image-and-deployment.md`) | not started |
| 12 | UI critique and polish (`12-ui-critique-and-polish.md`) | not started |
