import type { AppKey, ConnectionOutcome, ConnectionResult } from "@kankyo/core";
import { appName } from "@kankyo/core";
import { Fragment } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { StatusGlyph, type GlyphShape } from "../../components/status-glyph";
import { copy } from "../../lib/copy";

const SHAPE: Record<ConnectionResult, GlyphShape> = {
  ok: "dot",
  credential_rejected: "triangle",
  unreachable: "crossed-square",
  untrusted_certificate: "triangle",
  certificate_changed: "triangle",
};

/** A test result as a glyph and a word, never by colour alone (DESIGN.md). */
export function ResultMark({ result, className }: { result: ConnectionResult; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-[0.45em] font-mono text-label leading-[1.4] font-medium",
        result === "ok" ? "text-ok" : "text-danger",
        className,
      )}
      data-result={result}
    >
      <StatusGlyph shape={SHAPE[result]} />
      {copy.instances.result[result]}
    </span>
  );
}

/** A test result as a sentence that says what to do next. */
export function outcomeSentence(app: AppKey, result: ConnectionResult): string {
  const name = appName(app);
  const sentences = copy.instances.outcome;
  switch (result) {
    case "ok":
      return sentences.ok;
    case "credential_rejected":
      return sentences.credential_rejected(name);
    case "unreachable":
      return sentences.unreachable(name);
    case "untrusted_certificate":
      return sentences.untrusted_certificate;
    case "certificate_changed":
      return sentences.certificate_changed;
  }
}

/** The fingerprint a certificate outcome carries, if any. */
export function fingerprintOf(outcome: ConnectionOutcome | undefined): string | undefined {
  return outcome && "fingerprint" in outcome ? outcome.fingerprint : undefined;
}

/** A fingerprint in mono that wraps only between hex pairs, so no pair is ever split. */
export function Fingerprint({ value, className }: { value: string; className?: string }) {
  const pairs = value.split(":");
  return (
    <span className={cn("block font-mono text-meta leading-[1.6]", className)}>
      {pairs.map((pair, i) => (
        <Fragment key={i}>
          {pair}
          {i < pairs.length - 1 ? (
            <>
              :<wbr />
            </>
          ) : null}
        </Fragment>
      ))}
    </span>
  );
}

/**
 * A certificate's SHA-256 fingerprint, in mono so it can be compared pair by pair with the one
 * on the server, and the button that trusts (pins) it (ADR-0009).
 */
export function CertificateToTrust({
  fingerprint,
  trusted,
  busy,
  onTrust,
}: {
  fingerprint: string;
  /** The pinned fingerprint, when the certificate changed: both are shown, one above the other. */
  trusted?: string | null | undefined;
  busy: boolean;
  onTrust: () => void;
}) {
  return (
    <div className="grid gap-3 rounded-sm border border-rule bg-ground p-3">
      {trusted ? (
        <dl role="group" aria-label={copy.instances.certificates} className="grid gap-2">
          <div className="grid gap-1">
            <dt className="text-label text-muted">{copy.instances.certificateTrusted}</dt>
            <dd>
              <Fingerprint value={trusted} className="text-muted" />
            </dd>
          </div>
          <div className="grid gap-1">
            <dt className="text-label text-muted">{copy.instances.certificatePresented}</dt>
            <dd>
              <Fingerprint value={fingerprint} className="text-ink" />
            </dd>
          </div>
        </dl>
      ) : (
        <div className="grid gap-1">
          <p className="text-label text-muted">{copy.instances.fingerprintLabel}</p>
          <Fingerprint value={fingerprint} className="text-ink" />
        </div>
      )}
      <Button
        type="button"
        variant="quiet"
        className="justify-self-start"
        disabled={busy}
        aria-busy={busy || undefined}
        onClick={onTrust}
      >
        {copy.instances.trust}
      </Button>
    </div>
  );
}
