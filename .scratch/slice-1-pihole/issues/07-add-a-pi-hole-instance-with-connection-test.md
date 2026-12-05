# 07: Add a Pi-hole Instance with the connection test

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** the owner picks Pi-hole from the App list, enters a URL, app password and name (defaulting to "Pi-hole"), and tests the connection.

- **Test outcomes:** a rejected Credential blocks saving. An unreachable Pi-hole offers "Save anyway", and the Instance starts down. An untrusted certificate shows its SHA-256 fingerprint and can be trusted, which pins it (ADR-0009). Plain `http://` URLs are accepted.
- **After saving:** the Credential is encrypted with the master key (ADR-0007), and the Instance page shows only "password saved on…" and the last test result.
- **Managing the Instance:** the owner can re-test, replace the Credential, trust a new certificate, rename, switch Actions on or off (off by default), and delete. Deleting removes the Instance's Credential with it.

This ticket sets up the fake Pi-hole (a real localhost HTTP server replaying recorded, scrubbed responses, recording every request, and scriptable to fail) and the Seam 1 **secrets check**, which later tickets extend.

**Blocked by:** 00, 01, 05, 06

**Status:** ready-for-agent

- [ ] Each connection-test outcome is tested against the fake Pi-hole: rejected blocks saving; unreachable allows "Save anyway"; untrusted certificate returns a fingerprint, and trusting it pins it
- [ ] A later certificate change is detected as a mismatch on the next connection test
- [ ] No response ever contains the Credential: the add-Instance response, re-test, every error response (tested)
- [ ] The password never appears in captured logs or error messages (tested)
- [ ] Recorded Pi-hole fixtures are checked for domains, client names and SIDs before they're committed
- [ ] Re-test, replace the Credential, rename, the Actions switch, and delete all work through the UI
