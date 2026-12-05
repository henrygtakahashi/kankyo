import { useState } from "react";
import { Button } from "@/components/ui/button";
import { copy } from "../../lib/copy";

/** Ends the owner's other sessions; resolves to how many ended, or "failed". */
export type EndOtherSessions = () => Promise<number | "failed">;

/**
 * "Log out everywhere", the recovery path for a lost device (ADR-0006). One click acts; the
 * result is said in words in a polite live region that is always present, so it is announced
 * and never carried by colour. The words sit in a reserved line under the button, out of the
 * flow, so no control moves when they appear (DESIGN.md: state changes never reflow controls).
 */
export function LogOutEverywhere({ endOthers }: { endOthers: EndOtherSessions }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");

  async function run() {
    setBusy(true);
    setResult("");
    const ended = await endOthers();
    setBusy(false);
    setResult(ended === "failed" ? copy.sessions.failed : copy.sessions.ended(ended));
  }

  return (
    <div className="grid justify-items-end gap-1 text-label">
      <Button type="button" variant="quiet" disabled={busy} aria-busy={busy || undefined} onClick={() => void run()}>
        {copy.sessions.logOutEverywhere}
      </Button>
      {/* A reserved line: the words take no width, so they never move a control. */}
      <div className="relative h-[1lh] w-full">
        <p role="status" aria-live="polite" className="absolute top-0 right-0 whitespace-nowrap text-ink">
          {result}
        </p>
      </div>
    </div>
  );
}
