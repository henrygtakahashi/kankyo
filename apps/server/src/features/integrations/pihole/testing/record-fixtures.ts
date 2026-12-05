/**
 * Records the Pi-hole responses the fake Pi-hole replays, from the owner's real Pi-hole.
 *
 *   1. Put the Pi-hole's URL and an app password (no app_sudo) in .env.pihole at the
 *      repository root, which git ignores (.env.*):
 *        KANKYO_PIHOLE_URL=http://192.168.1.2:8081
 *        KANKYO_PIHOLE_PASSWORD=...
 *   2. npx tsx apps/server/src/features/integrations/pihole/testing/record-fixtures.ts
 *
 * Only read-only calls are made: a login, the blocking state and the 24-hour summary, a logout,
 * a request with no session, one with a session that no longer exists, and a wrong password
 * (last, since Pi-hole refuses logins for a moment after a failed one). Nothing on the Pi-hole
 * changes, and the session it opens is closed at once. The password is never printed or
 * written: the SID and CSRF token are replaced with placeholders, and a fixture is written only
 * if fixtureProblems() finds no domain, address, token or the password.
 */
import { existsSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CSRF_PLACEHOLDER, SID_PLACEHOLDER, fixtureProblems, type PiholeFixture } from "./fixture-hygiene.js";

const envFile = fileURLToPath(new URL("../../../../../../../.env.pihole", import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);
const base = process.env.KANKYO_PIHOLE_URL;
const password = process.env.KANKYO_PIHOLE_PASSWORD;
if (!base || !password) {
  console.error("Set KANKYO_PIHOLE_URL and KANKYO_PIHOLE_PASSWORD in .env.pihole first.");
  process.exit(1);
}

/** A wrong password that can't be the real one. */
const WRONG_PASSWORD = "kankyo-fixture-wrong-password";

async function call(method: string, path: string, init: { body?: unknown; sid?: string } = {}) {
  const res = await fetch(new URL(path, base), {
    method,
    headers: {
      ...(init.body === undefined ? {} : { "content-type": "application/json" }),
      ...(init.sid ? { "x-ftl-sid": init.sid } : {}),
    },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
  });
  const text = await res.text();
  return { status: res.status, contentType: res.headers.get("content-type") ?? "", text };
}

/** Swaps the session's SID and CSRF token for placeholders, wherever they appear. */
function scrub(text: string, secrets: { sid?: string; csrf?: string }): unknown {
  let out = text;
  if (secrets.sid) out = out.split(secrets.sid).join(SID_PLACEHOLDER);
  if (secrets.csrf) out = out.split(secrets.csrf).join(CSRF_PLACEHOLDER);
  return out === "" ? null : (JSON.parse(out) as unknown);
}

const recorded: Record<string, PiholeFixture> = {};

const login = await call("POST", "/api/auth", { body: { password } });
const session = (JSON.parse(login.text) as { session?: { sid?: string; csrf?: string } }).session ?? {};
if (login.status !== 200 || !session.sid) {
  console.error(`Login failed (HTTP ${login.status}). Check the app password; nothing was written.`);
  process.exit(1);
}
recorded["auth-ok"] = { status: login.status, contentType: login.contentType, body: scrub(login.text, session) };

const blocking = await call("GET", "/api/dns/blocking", { sid: session.sid });
recorded["dns-blocking"] = { status: blocking.status, contentType: blocking.contentType, body: scrub(blocking.text, session) };

const summary = await call("GET", "/api/stats/summary", { sid: session.sid });
recorded["stats-summary"] = { status: summary.status, contentType: summary.contentType, body: scrub(summary.text, session) };

const logout = await call("DELETE", "/api/auth", { sid: session.sid });
recorded["auth-logout"] = { status: logout.status, contentType: logout.contentType, body: scrub(logout.text, session) };

// The session just ended, so its SID now answers as an expired one does.
const expired = await call("GET", "/api/dns/blocking", { sid: session.sid });
recorded["expired-sid"] = { status: expired.status, contentType: expired.contentType, body: scrub(expired.text, session) };

const noSid = await call("GET", "/api/auth");
recorded["auth-no-sid"] = { status: noSid.status, contentType: noSid.contentType, body: scrub(noSid.text, {}) };

// Last: Pi-hole refuses logins for a moment after a failed one, so the real login goes first.
const wrong = await call("POST", "/api/auth", { body: { password: WRONG_PASSWORD } });
recorded["auth-wrong-password"] = { status: wrong.status, contentType: wrong.contentType, body: scrub(wrong.text, {}) };

const secrets = [password, session.sid, session.csrf].filter((s): s is string => Boolean(s));
let clean = true;
for (const [name, fixture] of Object.entries(recorded)) {
  for (const problem of fixtureProblems(fixture, secrets)) {
    console.error(`${name}: ${problem}`);
    clean = false;
  }
}
if (!clean) {
  console.error("Nothing was written: fix the scrubbing first.");
  process.exit(1);
}
for (const [name, fixture] of Object.entries(recorded)) {
  writeFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), `${JSON.stringify(fixture, null, 2)}\n`);
  console.log(`wrote ${name}.json (HTTP ${fixture.status})`);
}
