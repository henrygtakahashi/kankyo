# 04: Session hardening

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** sessions that are safe to use from three devices behind Caddy.

- **Session lifetime:** a session expires 30 days after its last use, and 90 days after login however active it is.
- **Log out everywhere:** a button that ends every session except the current one. It's the recovery path for a lost device.
- **Rate limiting:** login attempts are rate-limited per client address. Behind Caddy, the address comes from the forwarded header, trusted only when the request comes from the proxy (ADR-0013).
- **Request protection:** state-changing routes check that requests come from the configured origin, CORS is closed, and responses carry a strict CSP and security headers with no third-party sources.

**Blocked by:** 00, 01, 03

**Status:** done (the Caddy check is manual)

- [x] Sliding 30-day expiry and absolute 90-day expiry, tested by advancing the clock
- [x] "Log out everywhere" ends other sessions and keeps the current one
- [x] Rate limiting by client address. From the trusted proxy, the forwarded header is used. From any other source it's ignored, so spoofing it doesn't escape the limit (tested)
- [x] Cross-origin state-changing requests are refused (tested)
- [x] Strict CSP and security headers on every response
- [ ] (manual) The checks through Caddy, done in ticket 11 (Container image and deployment), whose "Checks through Caddy" list is the one to tick: login through Caddy from another device over HTTPS with the internal CA trusted; `KANKYO_TRUSTED_PROXIES` is the single Caddy address (or the narrowest range containing only Caddy) and no other container on `proxy` reaches Kankyō directly; the access log shows each device's own address, so rate limiting counts per device and the `remote_ip` allowlist works (including the WireGuard MASQUERADE check); requests from outside the allowed subnets are refused and the home IP has no open port 443

## Comments

- 2026-12-05: Done. Sessions slide to 30 days on each use and end 90 days after login. "Log out everywhere" is in the Board's page foot and writes a server log line with the count and the device; its Audit entry moved to ticket 10, Pause/Resume with Audit entries (owner's decision). 10 failed logins in 15 minutes refuse an address; `X-Forwarded-For` is used only from `KANKYO_TRUSTED_PROXIES`. State-changing requests must come from `KANKYO_ORIGIN`. Every response carries the strict CSP and security headers; every screen and Board preview state loads in Firefox with no CSP violation. The Caddy check is left to the owner (`docs/deployment.md`).
