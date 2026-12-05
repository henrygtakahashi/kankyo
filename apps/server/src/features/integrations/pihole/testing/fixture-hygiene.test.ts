import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fixtureProblems, type PiholeFixture } from "./fixture-hygiene.js";

const dir = new URL("./fixtures/", import.meta.url);
const fixtures = readdirSync(dir).filter((name) => name.endsWith(".json"));

describe("the recorded Pi-hole fixtures", () => {
  it("are all there", () => {
    expect(fixtures).toEqual(
      expect.arrayContaining([
        "auth-ok.json",
        "auth-logout.json",
        "auth-no-sid.json",
        "auth-wrong-password.json",
        "dns-blocking.json",
        "stats-summary.json",
        "expired-sid.json",
      ]),
    );
  });

  it.each(fixtures)("%s holds no domain, address, SID or token", (name) => {
    const fixture = JSON.parse(readFileSync(new URL(name, dir), "utf8")) as PiholeFixture;
    expect(fixtureProblems(fixture)).toEqual([]);
  });
});

describe("the fixture check", () => {
  const withMessage = (message: string): PiholeFixture => ({
    status: 200,
    contentType: "application/json; charset=utf-8",
    body: { session: { message } },
  });

  it.each([
    ["a domain", "blocked ads.example.com"],
    ["a client address", "client 192.168.1.40"],
    ["a SID", "z9Xc1fQe0LmN4pRsTuVwY2Ab"],
  ])("catches %s", (_kind, message) => {
    expect(fixtureProblems(withMessage(message))).not.toEqual([]);
  });

  it("lets a long snake_case key through, in either case, but not a key that is a domain or a token", () => {
    const keyed = (key: string): PiholeFixture => ({ ...withMessage("ok"), body: { gravity: { [key]: 1 } } });
    expect(fixtureProblems(keyed("domains_being_blocked"))).toEqual([]);
    // Pi-hole's query status names.
    expect(fixtureProblems(keyed("EXTERNAL_BLOCKED_NULL"))).toEqual([]);
    expect(fixtureProblems(keyed("EXTERNAL_BLOCKED_EDE15"))).toEqual([]);
    // Without an underscore, a long run of one case is still a token.
    expect(fixtureProblems(keyed("Z9XC1FQE0LMN4PRSTU"))).not.toEqual([]);
    expect(fixtureProblems(keyed("abcdefghijklmnopqr"))).not.toEqual([]);
    expect(fixtureProblems(keyed("ads.example.com"))).not.toEqual([]);
    expect(fixtureProblems(keyed("z9Xc1fQe0LmN4pRsTuVwY2Ab"))).not.toEqual([]);
  });

  it("catches the password it is given", () => {
    expect(fixtureProblems(withMessage("hello pw"), ["pw"])).toEqual(["body.session.message: contains a secret"]);
  });
});
