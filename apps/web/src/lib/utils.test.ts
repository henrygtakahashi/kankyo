import { describe, expect, it } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("keeps a DESIGN.md text size and a DESIGN.md text colour together", () => {
    expect(cn("text-body text-on-brass")).toBe("text-body text-on-brass");
  });

  it("lets a later size or colour replace an earlier one", () => {
    expect(cn("text-body text-on-brass", "text-label")).toBe("text-on-brass text-label");
    expect(cn("text-muted", "text-ink")).toBe("text-ink");
  });
});
