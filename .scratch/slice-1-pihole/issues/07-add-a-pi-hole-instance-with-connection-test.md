# 07: Add a Pi-hole Instance with the connection test

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** the owner picks Pi-hole from the App list, enters a URL, app password and name (defaulting to "Pi-hole"), and tests the connection.

- **Test outcomes:** a rejected Credential blocks saving. An unreachable Pi-hole offers "Save anyway", and the Instance starts down. An untrusted certificate shows its SHA-256 fingerprint and can be trusted, which pins it (ADR-0009). Plain `http://` URLs are accepted.
- **After saving:** the Credential is encrypted with the master key (ADR-0007), and the Instance page shows only "password saved on…" and the last test result.
- **Managing the Instance:** the owner can re-test, replace the Credential, trust a new certificate, rename, switch Actions on or off (off by default), and delete. Deleting removes the Instance's Credential with it.

This ticket sets up the fake Pi-hole (a real localhost HTTP server replaying recorded, scrubbed responses, recording every request, and scriptable to fail) and the Seam 1 **secrets check**, which later tickets extend.

**Blocked by:** 00, 01, 05, 06

**Status:** done

- 2026-12-05: Done, in small commits on `slice-1/07-pihole-instance`, each passing the full tests, lint, typecheck and build; 126 tests. Decisions and differences worth knowing:
  - **The owner's visual decisions:** an "Instances" item in the top bar next to Board, plus an "Add Instance" button in the Board's empty state; adding is one page (App, URL, app password, name, Test connection, the result under it); deleting is confirmed in a dialog.
  - **Fixtures:** recorded by the owner from their own Pi-hole with `apps/server/src/features/integrations/pihole/testing/record-fixtures.ts`, which reads `.env.pihole` (gitignored) and never prints the password. It scrubs the SID and CSRF token and refuses to write a fixture with a domain, an IP address, a token-like string or the password in it; a test runs the same check on every committed fixture. Pi-hole refuses a login for a moment after a failed one, so the recorder logs in before it tries the wrong password.
  - **`credentials.last_test_result`** (one of the five outcomes) replaces a yes/no `last_test_ok`, so the page can say what the last test found, not only that it failed.
  - **A fifth outcome, `certificate_changed`:** a pinned certificate that no longer matches is reported apart from an untrusted one, with the new fingerprint, and nothing is sent to it. Trusting the new one re-tests with it before pinning.
  - **"Starts down":** Status arrives in ticket 08; until then an Instance saved anyway shows its last test, "unreachable".
  - **Deleting the Credential** is checked through the API (the Instance and its re-test answer 404); the tests never read tables.
  - **The server build** now keeps its build record in `dist/`, so deleting `dist/` makes `tsc -b` emit again.
  - **New UI components**, restyled and in the CSP gallery: the Base UI Alert Dialog (the test opens and closes it) and Switch (toggled by click and keyboard), and a danger button. A disabled primary button is now dashed. ADR-0014's table and DESIGN.md list them.
  - **Seen in the real app** against a fake Pi-hole over http and https, both themes, 1440 and 360px: every outcome, Save anyway, trusting a certificate, a later certificate change, the Actions switch, the delete dialog. The 60 existing screenshots stay pixel-identical apart from the new nav item and the empty Board's new button.

- [x] Each connection-test outcome is tested against the fake Pi-hole: rejected blocks saving; unreachable allows "Save anyway"; untrusted certificate returns a fingerprint, and trusting it pins it
- [x] A later certificate change is detected as a mismatch on the next connection test
- [x] No response ever contains the Credential: the add-Instance response, re-test, every error response (tested)
- [x] The password never appears in captured logs or error messages (tested)
- [x] Recorded Pi-hole fixtures are checked for domains, client names and SIDs before they're committed
- [x] Re-test, replace the Credential, rename, the Actions switch, and delete all work through the UI
