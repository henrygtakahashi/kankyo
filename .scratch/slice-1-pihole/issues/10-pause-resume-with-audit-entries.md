# 10: Pause/Resume with Audit entries

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** with Actions switched on, the Widget offers Pause for 5, 15 or 30 minutes and Resume. Both are Risk level safe, so there's no confirmation. A re-pause replaces the timer, and the Widget updates right away through an immediate re-poll.

- **When buttons show:** Action buttons are hidden when Actions are switched off, and disabled with a short reason when Status isn't ok (including unknown).
- **Audit:** every attempt becomes an Audit entry with plain-text copies of the username, the device (`web`), the App and the Instance name, plus the parameters and result. A request for an Instance with Actions switched off is refused and audited as `denied`. A read-only activity page lists recent entries. A daily cleanup job deletes entries older than 90 days.
- **Minutes to seconds:** the conversion lives only in the Pause Action's definition.

**Blocked by:** 00, 09

**Status:** ready-for-agent

- [ ] Pause 5, 15 and 30 minutes send `timer` 300, 900 and 1800, as seen by the fake Pi-hole (tested)
- [ ] The minutes-to-seconds conversion exists only in the Pause Action's definition; no other code knows Pi-hole's timer unit (checked in review)
- [ ] Resume sends blocking enabled; a re-pause replaces the timer (tested)
- [ ] Each attempt produces an Audit entry with the right copies and result; Actions switched off → refused and `denied` (tested)
- [ ] Renaming and then deleting the Instance leaves past Audit entries unchanged (tested)
- [ ] Database-level test: a fresh Audit entry can't be deleted; a 91-day-old entry is removed by the cleanup job
- [ ] Seam 2 component tests: Action buttons disabled with a reason when Status is `down`, `auth_error` or unknown, and hidden when Actions are switched off
- [ ] The activity page is added to the secrets check, and no Audit entry (including its error message and parameters) ever contains the Credential, even when the Action fails (tested)
- [ ] The `audit_log` table accepts account events: `app` and `instance_name` are nullable (deferred from ticket 04)
- [ ] The glossary's **Audit entry** definition covers account events as well as Actions (deferred from ticket 04)
- [ ] "Log out everywhere" writes an Audit entry with the number of sessions ended and the device, with a test that the entry never contains a session token or cookie value (deferred from ticket 04)
- [ ] **Manual acceptance check (slice 1 done):** against the real Pi-hole at `http://192.168.1.2:8081`, switch Actions on, pause for 5 minutes from the Widget, confirm Pi-hole's own UI shows blocking disabled with about 5 minutes remaining, then resume from the Widget
