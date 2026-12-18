import { appName, integrationFor, type ConnectionOutcome, type InstanceStatus, type InstanceView } from "@kankyo/core";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Field } from "../../components/field";
import { copy } from "../../lib/copy";
import { LiveStatus } from "./live-status";
import { CertificateToTrust, Fingerprint, fingerprintOf, outcomeSentence, ResultMark } from "./outcome";
import type { InstancePort, SaveResult, TestResult } from "./port";

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", hourCycle: "h23" });

function Moment({ seconds }: { seconds: number }) {
  const ms = seconds * 1000;
  return <time dateTime={new Date(ms).toISOString()}>{dateTime.format(ms)}</time>;
}

/** One part of the page: a heading over a hairline, named for screen readers by that heading. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="grid gap-4 border-t border-rule pt-6">
      <h2 id={id} className="text-heading font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Words under a control, in a polite live region that is always there and reserves its line. */
function Said({ children, tone = "ink" }: { children: ReactNode; tone?: "ink" | "danger" }) {
  return (
    <p role="status" aria-live="polite" className={tone === "danger" ? "min-h-[1lh] text-label text-danger" : "min-h-[1lh] text-label text-ink"}>
      {children}
    </p>
  );
}

/**
 * An Instance's page: its live Status beside its name, what is known about its connection (only
 * when the password was saved, never the password; the connection test is the last one, not the
 * current state), and everything the owner can change. Each part acts on its own and says its
 * result in words under its control.
 */
export function InstanceSettings({
  instance: initial,
  live,
  now = Date.now(),
  port,
  onDeleted,
  reviewCertificate = false,
}: {
  instance: InstanceView;
  /** The live Status; left out when it didn't load, rather than guessed. */
  live?: InstanceStatus | undefined;
  now?: number;
  port: InstancePort;
  onDeleted: () => void;
  /** Arrived from the Board's "Review the certificate": test at once so both fingerprints show. */
  reviewCertificate?: boolean;
}) {
  const [instance, setInstance] = useState(initial);
  const app = appName(instance.app);

  return (
    <div className="grid gap-8">
      <header className="grid gap-1">
        <h1 className="text-title font-semibold tracking-[-0.015em] break-words">{instance.name}</h1>
        <p className="mono break-all text-muted">
          {app} · {instance.url}
        </p>
        {live ? <LiveStatus live={live} now={now} className="mt-2" /> : null}
      </header>
      <Connection instance={instance} port={port} onChange={setInstance} testNow={reviewCertificate} />
      <ReplaceCredential instance={instance} port={port} onChange={setInstance} />
      <Rename instance={instance} port={port} onChange={setInstance} />
      {/* Only for an App that declares Actions: Host has none, so no switch and no hint. */}
      {integrationFor(instance.app).actions.length > 0 ? <ActionsSwitch instance={instance} port={port} onChange={setInstance} /> : null}
      <Delete instance={instance} port={port} onDeleted={onDeleted} />
    </div>
  );
}

interface PartProps {
  instance: InstanceView;
  port: InstancePort;
  onChange: (instance: InstanceView) => void;
}

function Connection({ instance, port, onChange, testNow }: PartProps & { testNow: boolean }) {
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<ConnectionOutcome>();
  const [failed, setFailed] = useState(false);

  async function run(call: () => Promise<TestResult>) {
    setBusy(true);
    setFailed(false);
    const result = await call();
    setBusy(false);
    if (result === "failed") return setFailed(true);
    if ("refused" in result) return setOutcome(result.refused);
    setOutcome(result.outcome);
    onChange(result.instance);
  }

  // Once, on arrival: the test only reads the certificate; trusting it stays the owner's press.
  const tested = useRef(false);
  useEffect(() => {
    if (!testNow || tested.current) return;
    tested.current = true;
    void run(port.retest);
  });

  const fingerprint = fingerprintOf(outcome);
  return (
    <Section title={copy.instances.connection}>
      <dl className="grid grid-cols-[max-content_minmax(0,1fr)] items-baseline gap-x-6 gap-y-2 text-label narrow:grid-cols-1 narrow:gap-y-0.5">
        <div className="contents">
          <dt className="text-muted">{copy.instances.lastTest}</dt>
          <dd className="mb-1.5 flex flex-wrap items-baseline gap-x-2">
            <ResultMark result={instance.lastTest.result} />
            <span className="mono text-muted">
              {copy.instances.testedAt} <Moment seconds={instance.lastTest.at} />
            </span>
          </dd>
        </div>
        <div className="contents">
          <dt className="text-muted">{copy.instances.passwordSavedOn}</dt>
          <dd className="mono mb-1.5 text-ink">
            <Moment seconds={instance.credentialSavedAt} />
          </dd>
        </div>
        {instance.certificateFingerprint ? (
          <div className="contents">
            <dt className="text-muted">{copy.instances.certificatePinned}</dt>
            <dd>
              <Fingerprint value={instance.certificateFingerprint} className="text-ink" />
            </dd>
          </div>
        ) : null}
      </dl>
      <div className="grid gap-2">
        <Button
          type="button"
          variant="quiet"
          className="justify-self-start"
          disabled={busy}
          aria-busy={busy || undefined}
          onClick={() => void run(port.retest)}
        >
          {busy ? copy.instances.testing : copy.instances.testAgain}
        </Button>
        <Said tone={failed ? "danger" : "ink"}>
          {failed ? copy.instances.failed : outcome ? outcomeSentence(instance.app, outcome.outcome) : null}
        </Said>
      </div>
      {fingerprint ? (
        <CertificateToTrust
          fingerprint={fingerprint}
          trusted={outcome?.outcome === "certificate_changed" ? instance.certificateFingerprint : undefined}
          busy={busy} onTrust={() => void run(() => port.trustCertificate(fingerprint))} />
      ) : null}
    </Section>
  );
}

function ReplaceCredential({ instance, port, onChange }: PartProps) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Exclude<SaveResult, { saved: InstanceView }> | "replaced">();

  async function replace(event: FormEvent) {
    event.preventDefault();
    if (password === "") return;
    setBusy(true);
    const anyway = result !== undefined && result !== "failed" && result !== "replaced" && result.refused.outcome === "unreachable";
    const answer = await port.replaceCredential(password, anyway);
    setBusy(false);
    if (answer !== "failed" && "saved" in answer) {
      setPassword("");
      setResult("replaced");
      onChange(answer.saved);
    } else {
      setResult(answer);
    }
  }

  const unreachable = typeof result === "object" && result.refused.outcome === "unreachable";
  return (
    <Section title={copy.instances.replaceTitle[instance.app]}>
      <form className="grid gap-4" onSubmit={(e) => void replace(e)} noValidate>
        <Field
          label={copy.instances.newPasswordLabel[instance.app]}
          hint={copy.instances.replaceHint}
          type="password"
          name="new-app-password"
          autoComplete="off"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setResult(undefined);
          }}
        />
        <div className="grid gap-2">
          <Button
            type="submit"
            variant="quiet"
            className="justify-self-start"
            disabled={busy || password === ""}
            aria-busy={busy || undefined}
          >
            {unreachable ? copy.instances.replaceAnyway : copy.instances.replace}
          </Button>
          <Said tone={result === "replaced" || result === undefined ? "ink" : "danger"}>
          {result === "replaced"
            ? copy.instances.replaced[instance.app]
            : result === "failed"
              ? copy.instances.failed
              : result
                ? outcomeSentence(instance.app, result.refused.outcome)
                : null}
          </Said>
        </div>
      </form>
    </Section>
  );
}

function Rename({ instance, port, onChange }: PartProps) {
  const [name, setName] = useState(instance.name);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<"renamed" | "failed">();

  async function rename(event: FormEvent) {
    event.preventDefault();
    const next = name.trim();
    if (next === "" || next === instance.name) return;
    setBusy(true);
    const answer = await port.update({ name: next });
    setBusy(false);
    if (answer === "failed") return setSaid("failed");
    setSaid("renamed");
    setName(answer.name);
    onChange(answer);
  }

  return (
    <Section title={copy.instances.renameTitle}>
      <form className="grid gap-4" onSubmit={(e) => void rename(e)} noValidate>
        <Field
          label={copy.instances.nameLabel}
          hideLabel
          name="name"
          autoComplete="off"
          maxLength={64}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setSaid(undefined);
          }}
        />
        <div className="grid gap-2">
          <Button
            type="submit"
            variant="quiet"
            className="justify-self-start"
            disabled={busy || name.trim() === "" || name.trim() === instance.name}
            aria-busy={busy || undefined}
          >
            {copy.instances.rename}
          </Button>
          <Said tone={said === "failed" ? "danger" : "ink"}>
            {said === "renamed" ? copy.instances.renamed : said === "failed" ? copy.instances.failed : null}
          </Said>
        </div>
      </form>
    </Section>
  );
}

function ActionsSwitch({ instance, port, onChange }: PartProps) {
  const labelId = useId();
  const hintId = useId();
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<"changed" | "failed">();
  // Arrived from a Widget's "Allow Actions" (#actions): the switch takes focus, which also scrolls to it.
  const control = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (location.hash === "#actions") control.current?.focus();
  }, []);

  async function toggle(actionsEnabled: boolean) {
    setBusy(true);
    const answer = await port.update({ actionsEnabled });
    setBusy(false);
    if (answer === "failed") return setSaid("failed");
    setSaid("changed");
    onChange(answer);
  }

  return (
    <Section title={copy.instances.actionsTitle}>
      <div className="flex items-start gap-3">
        <Switch
          ref={control}
          className="mt-0.5"
          checked={instance.actionsEnabled}
          disabled={busy}
          aria-labelledby={labelId}
          aria-describedby={hintId}
          onCheckedChange={(checked) => void toggle(checked)}
        />
        <div className="grid gap-1">
          <span id={labelId} className="text-label font-[550]">
            {copy.instances.actionsLabel}
          </span>
          <p id={hintId} className="text-label text-pretty text-muted">
            {copy.instances.actionsHint}
          </p>
        </div>
      </div>
      <Said tone={said === "failed" ? "danger" : "ink"}>
        {said === "failed"
          ? copy.instances.failed
          : said === "changed"
            ? instance.actionsEnabled
              ? copy.instances.actionsOn
              : copy.instances.actionsOff
            : null}
      </Said>
    </Section>
  );
}

function Delete({ instance, port, onDeleted }: Omit<PartProps, "onChange"> & { onDeleted: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function remove() {
    setBusy(true);
    const ok = await port.remove();
    setBusy(false);
    if (ok) {
      setOpen(false);
      onDeleted();
    } else {
      setFailed(true);
    }
  }

  return (
    <Section title={copy.instances.deleteTitle}>
      <p className="text-label text-pretty text-muted">{copy.instances.deleteHint[instance.app]}</p>
      <AlertDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          setFailed(false);
        }}
      >
        <AlertDialogTrigger render={<Button variant="danger" className="justify-self-start" />}>{copy.instances.delete}</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogTitle>{copy.instances.deleteConfirmTitle(instance.name)}</AlertDialogTitle>
          <AlertDialogDescription>{copy.instances.deleteConfirmBody[instance.app]}</AlertDialogDescription>
          <Said tone="danger">{failed ? copy.instances.deleteFailed : null}</Said>
          <AlertDialogFooter>
            <AlertDialogClose render={<Button variant="quiet" />}>{copy.instances.cancel}</AlertDialogClose>
            <Button type="button" variant="danger" disabled={busy} aria-busy={busy || undefined} onClick={() => void remove()}>
              {busy ? copy.instances.deleting : copy.instances.delete}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Section>
  );
}
