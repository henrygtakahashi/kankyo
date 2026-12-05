# 09: Failure states and stale Capabilities

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** the Board tells the truth when things go wrong.

- **Down:** an unreachable Pi-hole shows "down · last data X min ago" along with its last Snapshot.
- **Invalid password:** a rejected Credential shows "invalid password".
- **Certificate changed:** a changed certificate makes the Instance down, with a "certificate changed" message.
- **After a restart:** the saved Snapshot is shown with its real age, plus a "checking…" marker until the first poll finishes.
- **Stale Capabilities:** a Widget that refers to a Data point or Action no longer declared still loads. The stale entry renders as a removable "no longer available" placeholder, and an Action placeholder can't be clicked (ADR-0011).

**Blocked by:** 00, 08

**Status:** done

- 2026-12-05: Done on `slice-1/09-failure-states`, every commit passing the full tests, lint, typecheck and build. Decisions and differences worth knowing:
  - **The owner's visual decisions:**
    - **"certificate changed":** the words in the age line are the link to the Instance's page, with accessible name "Review certificate for <Instance name>". There is no extra line, so the Widget is no taller than in its other failure states. The owner first chose a separate "Review the certificate" line under the age line. Measured, it made the Widget 28px taller at 360px and outgrew the card at 1440px, so the owner chose this instead.
    - **Placeholders:** each is a dashed box with the key in mono, "no longer available" and Remove (24px target, no confirmation). An Action placeholder is never a button.
  - **The Instance page, reached from that link** (`?review=certificate`): it tests the connection at once and shows the trusted and the presented fingerprints side by side. It never trusts by itself: "Trust this certificate" stays a press. The same comparison now shows whenever a test finds a changed certificate.
  - **API additions:**
    - The Board response gains `statusDetail` (`certificate_changed` or null).
    - Placeholders come back as `{key, position, placeholder: true}` in the entry's place.
    - `DELETE /api/board/widgets/:id/data-points/:position` and `/actions/:position` remove one placeholder. A declared entry answers 409 (the Widget editor comes later), and a missing one 404.
  - **Testing an older Kankyō:** the Capability declarations are injected into the server factory (`integrationFor`), and the harness can restart with new options. The stale-key tests save a Widget under an "older" declaration and then restart on today's, on the same database.
  - **A new browser test,** `apps/web/test/widget-layout.test.ts`, lays out every Widget state at 1440 and 360px. It checks that the certificate state is exactly as tall as the tallest other failure state, and that the link's and Remove's targets are at least 24×24px. A deliberate extra line made it fail at both widths. The Pi-hole Widget also joins the CSP gallery, in its certificate-changed state with both kinds of placeholder.
  - **Measured in Firefox, both themes:**
    - the link at 6.3:1 (light) and 7.2:1 (dark), with the 2px brass focus ring;
    - placeholder words at 6.4:1 and 7.0:1, its dashed border at 3.5:1 and 4.3:1;
    - each placeholder box 58px tall, against 64px for a reading row.
  - **Seen in the real app** against the fake Pi-holes, light at 1440 and dark at 360:
    - one Pi-hole stopped answering and showed "down · last data 16 s ago" with its readings kept;
    - the other's certificate changed and showed "down · certificate changed";
    - the link opened its page with Trusted and Presented now, and nothing was trusted without a press.

    The 60 existing screenshots are unchanged, apart from the empty Board's "as of" time.

- [x] Status becomes `down` and `auth_error` in the matching failure cases, and the Board shows the Snapshot's age while down (tested)
- [x] Restart: a second server on the same database shows the saved Snapshot with Status unknown until the first poll (tested)
- [x] A Board with an unknown Data point key and an unknown Action key loads and returns both as placeholders next to the valid items; removing a placeholder works (tested)
- [x] Seam 2 component tests: an Action placeholder can't be clicked or focused as a button; a Data point placeholder shows "no longer available" with a remove control
