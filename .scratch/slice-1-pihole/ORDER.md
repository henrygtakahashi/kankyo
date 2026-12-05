# Slice 1 ticket order

Renumbered 2026-12-04, old -> new: 08 -> 02, 09 -> 03, 02 -> 04, 03 -> 05, 04 -> 06, 05 -> 07, 06 -> 08, 07 -> 09. 00 and 01 kept their numbers. Commit messages from before that date use the old numbers.

Tickets are implemented strictly in this order (CLAUDE.md). A ticket starts only when every ticket above it is done and merged into `main`. Changing the order, skipping, splitting or merging tickets needs the owner's explicit approval.

| # | Ticket | Status |
|---|---|---|
| 00 | Design context (`00-set-up-design-context-with-impeccable.md`) | done |
| 01 | First run and login (`01-scaffold-first-run-and-login.md`) | done, merged |
| 02 | Theme switch (`02-theme-switch.md`) | done, merged |
| 03 | Migrate styling to Tailwind v4 and shadcn/ui (`03-migrate-styling-to-tailwind-and-shadcn.md`) | done, merged |
| 04 | Session hardening (`04-session-hardening.md`) | done, merged (Caddy check by hand pending) |
| 05 | Add a Pi-hole Instance with the connection test (`05-add-a-pi-hole-instance-with-connection-test.md`) | not started, NEXT |
| 06 | Default Widget with live Data points (`06-default-widget-with-live-data-points.md`) | not started |
| 07 | Failure states and stale Capabilities (`07-failure-states-and-stale-capabilities.md`) | not started |
| 08 | Pause/Resume with Audit entries (`08-pause-resume-with-audit-entries.md`) | not started |
| 09 | UI critique and polish (`09-ui-critique-and-polish.md`) | not started |
