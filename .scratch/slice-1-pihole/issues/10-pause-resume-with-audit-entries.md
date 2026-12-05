# 10: Pause/Resume with Audit entries

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** with Actions switched on, the Widget offers Pause for 5, 15 or 30 minutes and Resume. Both are Risk level safe, so there's no confirmation. A re-pause replaces the timer, and the Widget updates right away through an immediate re-poll.

- **When buttons show:** Action buttons are hidden when Actions are switched off, and disabled with a short reason when Status isn't ok (including unknown).
- **Audit:** every attempt becomes an Audit entry with plain-text copies of the username, the device (`web`), the App and the Instance name, plus the parameters and result. A request for an Instance with Actions switched off is refused and audited as `denied`. A read-only activity page lists recent entries. A daily cleanup job deletes entries older than 90 days.
- **Minutes to seconds:** the conversion lives only in the Pause Action's definition.

**Blocked by:** 00, 09

**Status:** done, except the manual acceptance check, which waits for the owner

- 2026-12-05: Built on `slice-1/10-pause-resume`, every commit passing the full tests, lint, typecheck and build. Decisions and differences worth knowing:
  - **The owner's visual decisions:**
    - **A failed Action** is said in words under the buttons, in a status region: "Pause failed: instance unreachable.", "Resume refused: Actions are switched off for this Instance.", "Pause failed: Kankyō didn't answer." The words stay until the next Action that works. While one is out, its button is busy and the others wait.
    - **The activity page** is rows over hairlines, newest first:
      - the result as a glyph and a word;
      - the time, with the date for entries not from today;
      - the Action with its parameter;
      - the Instance name and App copies;
      - who and from which device;
      - the reason on failure or refusal.

      It loads the latest 100, then "Show more". It's an ordered list named "Audit entries", read-only, with no filters.
    - **The top bar on phones** is two rows: the lockup and Log out, then Board, Instances and Activity under a hairline. The grid places them, so the keyboard order stays lockup, nav, Log out. It has no menu. Adding Activity made the single row too wide at 360px.
  - **API:**
    - `POST /api/actions {instanceId, action, params}` answers `{result: "ok"}` or `{result: "error", error}` with a fixed code.
    - It answers 403 `actions_disabled` when Actions are switched off (audited as denied), 404 for an unknown Instance or Action (no entry, since there is nothing to copy), and 400 for parameters outside the declared schema (no entry; nothing is sent).
    - `GET /api/activity[?before=<id>]` answers `{entries, more}`, 100 at a time.
  - **Sessions:** Actions run through the same Pi-hole session as the polls; a 401 means one re-login and one retry, as for reads. After an Action that worked, the server re-polls before answering, so the Board shows the result at once. After a failure it answers at once and the re-poll runs on its own. Otherwise an unreachable Pi-hole made the owner wait out two timeouts (10 s), which the walk-through showed.
  - **Audit:**
    - `audit_log` follows the reference schema, except that `app` and `instance_name` are nullable (account events) and the server writes `at` from its clock.
    - Error messages are fixed words ("instance unreachable", "password rejected", "certificate changed", "unexpected answer from the instance"), never Pi-hole's text.
    - "Log out everywhere" is an entry `log_out_everywhere` with `{ended}` and no App or Instance. The test checks that no cookie value the browsers ever received appears in it.
    - The cleanup runs at boot and then every 24 hours on the server's clock, deleting entries past 90 days by SQLite's clock, as the trigger does.
  - **Minutes to seconds (checked in review):** only `apps/server/src/features/integrations/pihole/actions.ts` multiplies by 60. The read side (ticket 08) passes Pi-hole's `timer` through as the `remainingSeconds` it reports. It converts nothing, but it does take that number to be seconds.
  - **The fake Pi-hole** now takes `POST /api/dns/blocking` and answers in the recorded blocking fixture's shape. That answer isn't itself recorded, since the recorder never pauses the real Pi-hole.
  - **Glossary:** **Audit entry** now covers account events and the 90-day retention.
  - **Tests:**
    - The Action and Audit scenarios over HTTP against the fake: timers, Resume, re-pause, the immediate re-poll, denied, errors, copies after a rename and a delete, 404s, log out everywhere, paging, and the secrets check over every response and log line, failures included.
    - The database-level retention test.
    - Component tests through `LiveBoard`: buttons offered, sent, busy, failed, disabled with the reason for down, auth_error and unknown, and hidden when switched off.
    - Activity list tests: empty, a failure with its reason, a refusal, an account event, entries after the Instance is gone, today against older dates, Show more and its failure.
    - A Firefox layout test of the top bar at 1440 and 360.

    Seven deliberate breaks were each caught (seconds as milliseconds, Resume without `timer: null`, no wait for the re-poll, denied not audited, the switch ignored, the id copied instead of the name, an 80-day cleanup).
  - **Seen in the real app** against the fake Pi-hole, light at 1440 and dark at 360:
    - switched Actions on;
    - paused for 5 min, and the Widget showed "paused · 5:00 left" at once;
    - resumed;
    - made the Pi-hole hang, paused again, and saw "Pause failed: instance unreachable." about 5 s later;
    - the activity page listed all three.

    Of the 60 existing screenshots, first run and login are unchanged. The signed-in screens change by the new nav item at 1440, and by the two-row bar at 360.

- [x] Pause 5, 15 and 30 minutes send `timer` 300, 900 and 1800, as seen by the fake Pi-hole (tested)
- [x] The minutes-to-seconds conversion exists only in the Pause Action's definition; no other code knows Pi-hole's timer unit (checked in review)
- [x] Resume sends blocking enabled; a re-pause replaces the timer (tested)
- [x] Each attempt produces an Audit entry with the right copies and result; Actions switched off → refused and `denied` (tested)
- [x] Renaming and then deleting the Instance leaves past Audit entries unchanged (tested)
- [x] Database-level test: a fresh Audit entry can't be deleted; a 91-day-old entry is removed by the cleanup job
- [x] Seam 2 component tests: Action buttons disabled with a reason when Status is `down`, `auth_error` or unknown, and hidden when Actions are switched off
- [x] The activity page is added to the secrets check, and no Audit entry (including its error message and parameters) ever contains the Credential, even when the Action fails (tested)
- [x] The `audit_log` table accepts account events: `app` and `instance_name` are nullable (deferred from ticket 04)
- [x] The glossary's **Audit entry** definition covers account events as well as Actions (deferred from ticket 04)
- [x] "Log out everywhere" writes an Audit entry with the number of sessions ended and the device, with a test that the entry never contains a session token or cookie value (deferred from ticket 04)
- [ ] **Manual acceptance check (slice 1 done):** against the real Pi-hole at `http://192.168.1.2:8081`, switch Actions on, pause for 5 minutes from the Widget, confirm Pi-hole's own UI shows blocking disabled with about 5 minutes remaining, then resume from the Widget. **Waits for the owner:** it pauses the real Pi-hole.
