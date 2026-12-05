import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fixtureProblems, type PiholeFixture } from "./fixture-hygiene.js";

const dir = new URL("./fixtures/", import.meta.url);
const fixtures = readdirSync(dir).filter((name) => name.endsWith(".json"));

describe("the recorded Pi-hole fixtures", () => {
  it("are all there", () => {
    expect(fixtures).toEqual(
      expect.arrayContaining(["auth-ok.json", "auth-logout.json", "auth-no-sid.json", "auth-wrong-password.json"]),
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

  it("catches the password it is given", () => {
    expect(fixtureProblems(withMessage("hello pw"), ["pw"])).toEqual(["body.session.message: contains a secret"]);
  });
});
