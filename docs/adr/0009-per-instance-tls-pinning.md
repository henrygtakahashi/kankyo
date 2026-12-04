# Per-instance TLS pinning for self-signed certificates

When a homelab app uses a self-signed certificate, Kankyō pins that instance's certificate. TLS verification is never turned off globally, even though that would be the quick fix for self-signed homelab services.

The pin is set by trusting it on first use during setup: when the connection test finds a certificate it doesn't trust, the setup screen shows its SHA-256 fingerprint and asks the user to trust it. If the certificate changes later, the Instance goes down with a "certificate changed" message until the user trusts the new one. Plain `http://` URLs are allowed, since Kankyō is LAN-only (ADR-0004).
