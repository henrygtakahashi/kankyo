import { describe, expect, it } from "vitest";
import { formatAge, formatAgeSpoken } from "./format";

describe("a Snapshot's age", () => {
  it("never says 1 s for a Snapshot under a second old", () => {
    for (const seconds of [0, 0.001, 0.4, 0.999]) {
      expect(formatAge(seconds)).toBe("0 s ago");
      expect(formatAgeSpoken(seconds)).toBe("0 seconds ago");
    }
  });

  it("says 1 s once a whole second has passed", () => {
    expect(formatAge(1)).toBe("1 s ago");
    expect(formatAgeSpoken(1.5)).toBe("1 second ago");
  });

  it("never reads below zero when the clocks disagree by a little", () => {
    expect(formatAge(-0.3)).toBe("0 s ago");
    expect(formatAgeSpoken(-0.3)).toBe("0 seconds ago");
  });
});
