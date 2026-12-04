# HTTPS through Caddy's internal CA under a private name

The `Secure` session cookie (ADR-0006) needs HTTPS, and Kankyō is never exposed to the internet (ADR-0004). Kankyō is served over HTTPS by Caddy with its internal CA (`tls internal`), under a private name such as `kankyo.home.arpa`. It's reachable only on the LAN, on port 443, and remotely through WireGuard. No public domain, DNS-provider token or public CA is involved, so nothing about the installation is published in Certificate Transparency logs or depends on an outside service (ADR-0001).

The Kankyō container joins the external Docker network `proxy` and publishes no port. Caddy reaches it by container name. The browser trusts Caddy's root CA, so the `Secure` cookie works. Plain `http://` is used only on `localhost` during development.

The Android app will trust this CA explicitly (a network security config) or pin the certificate, consistent with ADR-0009. Which one is chosen gets recorded when the Android slice is specified.

## Considered Options

- **A public domain with a DNS-01 certificate from a public CA**: rejected. It needs a public name and an API token held by a third party, and the name is published in Certificate Transparency logs.
- **Kankyō terminating TLS itself with a self-signed certificate**: rejected. Every device would have to trust a certificate per service, and Kankyō would take on certificate management that Caddy already does.

## Consequences

- Access by name works only while Caddy is running.
- Access depends on Pi-hole's DNS: the private name is a local DNS record in Pi-hole. If Pi-hole is down, the name doesn't resolve, even though Kankyō is up.
- Each device (PC, Android) must install Caddy's root CA certificate once.
- Behind Caddy, Kankyō must take the client address from Caddy's forwarded headers (trusting only the proxy) for login rate limiting, and must expect the origin `https://<private name>` for its same-origin checks.
