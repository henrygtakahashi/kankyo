# 08: Failure states and stale Capabilities

**UI ticket:** use Impeccable for design and Emil Kowalski skills for motion and interaction details.

**What to build:** the Board tells the truth when things go wrong.

- **Down:** an unreachable Pi-hole shows "down · last data X min ago" along with its last Snapshot.
- **Invalid password:** a rejected Credential shows "invalid password".
- **Certificate changed:** a changed certificate makes the Instance down, with a "certificate changed" message.
- **After a restart:** the saved Snapshot is shown with its real age, plus a "checking…" marker until the first poll finishes.
- **Stale Capabilities:** a Widget that refers to a Data point or Action no longer declared still loads. The stale entry renders as a removable "no longer available" placeholder, and an Action placeholder can't be clicked (ADR-0011).

**Blocked by:** 00, 07

**Status:** ready-for-agent

- [ ] Status becomes `down` and `auth_error` in the matching failure cases, and the Board shows the Snapshot's age while down (tested)
- [ ] Restart: a second server on the same database shows the saved Snapshot with Status unknown until the first poll (tested)
- [ ] A Board with an unknown Data point key and an unknown Action key loads and returns both as placeholders next to the valid items; removing a placeholder works (tested)
- [ ] Seam 2 component tests: an Action placeholder can't be clicked or focused as a button; a Data point placeholder shows "no longer available" with a remove control
