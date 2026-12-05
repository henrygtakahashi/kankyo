# 02: Session hardening

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** sessions that are safe to use from three devices behind Caddy.

- **Session lifetime:** a session expires 30 days after its last use, and 90 days after login however active it is.
- **Log out everywhere:** a button that ends every session except the current one. It's the recovery path for a lost device.
- **Rate limiting:** login attempts are rate-limited per client address. Behind Caddy, the address comes from the forwarded header, trusted only when the request comes from the proxy (ADR-0013).
- **Request protection:** state-changing routes check that requests come from the configured origin, CORS is closed, and responses carry a strict CSP and security headers with no third-party sources.

**Blocked by:** 00, 01, 09

**Status:** ready-for-agent

- [ ] Sliding 30-day expiry and absolute 90-day expiry, tested by advancing the clock
- [ ] "Log out everywhere" ends other sessions and keeps the current one
- [ ] Rate limiting by client address. From the trusted proxy, the forwarded header is used. From any other source it's ignored, so spoofing it doesn't escape the limit (tested)
- [ ] Cross-origin state-changing requests are refused (tested)
- [ ] Strict CSP and security headers on every response
- [ ] Login works through Caddy at the private name from another device (`docs/deployment.md` prerequisites done by hand)
