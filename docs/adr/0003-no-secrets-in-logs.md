# No secrets in logs

Kankyō's logs never contain secrets, Pi-hole SIDs, session tokens or device tokens. Anything that could carry one is masked before it is written. Logs are local-only (see ADR-0001), but they still end up in container output, backups and bug reports.
