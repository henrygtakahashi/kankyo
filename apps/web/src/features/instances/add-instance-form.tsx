import { APPS, credentialLabelFor, instanceUrlSchema, integrationFor, type AppKey, type ConnectionOutcome, type InstanceView } from "@kankyo/core";
import { useId, useRef, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Field } from "../../components/field";
import { copy } from "../../lib/copy";
import { CertificateToTrust, fingerprintOf, outcomeSentence, ResultMark } from "./outcome";
import type { AddInstancePort, Draft } from "./port";

/**
 * Adding an Instance, on one page (the owner's choice): App, URL, app password and name, then a
 * connection test. Only a tested draft can be saved: a passing test enables Save, an unreachable
 * one turns it into Save anyway, and an untrusted certificate must be trusted and tested again.
 * Changing any field forgets the result. The buttons sit above the result, in fixed halves, so
 * nothing the owner can press moves when a result appears (DESIGN.md).
 */
export function AddInstanceForm({ port, onSaved }: { port: AddInstancePort; onSaved: (instance: InstanceView) => void }) {
  const appLabelId = useId();
  const [app, setApp] = useState<AppKey>("pihole");
  const [url, setUrl] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [urlError, setUrlError] = useState<string>();
  const [nameError, setNameError] = useState<string>();
  const nameField = useRef<HTMLInputElement>(null);
  // An App without a default name (Host) must be named, so its Widget never reads "Host, Host".
  const defaultName = integrationFor(app).defaultInstanceName;
  const [trusted, setTrusted] = useState<string>();
  const [outcome, setOutcome] = useState<ConnectionOutcome>();
  const [busy, setBusy] = useState<"test" | "save">();
  const [failed, setFailed] = useState(false);

  /** Any edit makes the last result about a different draft. */
  function edited<T>(set: (value: T) => void) {
    return (value: T) => {
      set(value);
      setOutcome(undefined);
      setTrusted(undefined);
      setFailed(false);
    };
  }

  function draft(trust = trusted): Draft {
    return { app, url: url.trim(), password, ...(trust ? { trustFingerprint: trust } : {}) };
  }

  async function test(trust?: string) {
    if (!instanceUrlSchema.safeParse(url).success) {
      setUrlError(copy.instances.urlInvalid);
      return;
    }
    setBusy("test");
    setFailed(false);
    const result = await port.test(draft(trust));
    setBusy(undefined);
    if (result === "failed") {
      setFailed(true);
      setOutcome(undefined);
    } else {
      setOutcome(result);
    }
  }

  async function trust(fingerprint: string) {
    setTrusted(fingerprint);
    await test(fingerprint);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!canSave) return;
    if (!defaultName && name.trim() === "") {
      setNameError(copy.instances.nameRequired);
      nameField.current?.focus();
      return;
    }
    setBusy("save");
    const result = await port.create({ ...draft(), name: name.trim(), saveAnyway: outcome?.outcome === "unreachable" });
    setBusy(undefined);
    if (result === "failed") setFailed(true);
    else if ("refused" in result) setOutcome(result.refused);
    else onSaved(result.saved);
  }

  const canSave = outcome?.outcome === "ok" || outcome?.outcome === "unreachable";
  const fingerprint = fingerprintOf(outcome);

  return (
    <form className="grid gap-5" onSubmit={(e) => void save(e)} noValidate>
      {failed ? <Alert>{copy.instances.failed}</Alert> : null}
      <div className="grid gap-2">
        <span id={appLabelId} className="text-label font-[550]">
          {copy.instances.appLabel}
        </span>
        <RadioGroup
          aria-labelledby={appLabelId}
          value={app}
          onValueChange={(value) => edited(setApp)(value as AppKey)}
          className="justify-self-start"
        >
          {APPS.map((a) => (
            <RadioGroupItem key={a.app} value={a.app}>
              {a.name}
            </RadioGroupItem>
          ))}
        </RadioGroup>
      </div>
      <Field
        label={copy.instances.urlLabel}
        hint={copy.instances.urlHint}
        error={urlError}
        name="url"
        inputMode="url"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="http://192.168.1.2"
        value={url}
        onChange={(e) => {
          setUrlError(undefined);
          edited(setUrl)(e.target.value);
        }}
        required
        autoFocus
      />
      <Field
        label={credentialLabelFor(app)}
        hint={copy.instances.passwordHint[app]}
        type="password"
        name="app-password"
        autoComplete="off"
        value={password}
        onChange={(e) => edited(setPassword)(e.target.value)}
        required
      />
      <Field
        label={copy.instances.nameLabel}
        hint={defaultName ? copy.instances.nameHint : copy.instances.nameHintRequired}
        error={nameError}
        ref={nameField}
        name="name"
        autoComplete="off"
        placeholder={defaultName ?? copy.instances.namePlaceholder}
        maxLength={64}
        value={name}
        onChange={(e) => {
          setNameError(undefined);
          setName(e.target.value);
        }}
        required={!defaultName}
      />
      <div className="mt-1 grid grid-cols-2 gap-3">
        <Button
          type="button"
          variant="quiet"
          className="min-h-10 text-body"
          disabled={busy !== undefined || url.trim() === "" || password === ""}
          aria-busy={busy === "test" || undefined}
          onClick={() => void test()}
        >
          {busy === "test" ? copy.instances.testing : copy.instances.test}
        </Button>
        <Button type="submit" disabled={!canSave || busy !== undefined} aria-busy={busy === "save" || undefined}>
          {busy === "save" ? copy.instances.saving : outcome?.outcome === "unreachable" ? copy.instances.saveAnyway : copy.instances.save}
        </Button>
      </div>
      <div className="grid gap-3">
        <p role="status" aria-live="polite" className="grid min-h-[3lh] content-start gap-1 text-label">
          {outcome ? (
            <>
              <ResultMark result={outcome.outcome} />
              <span className="text-pretty text-ink">{outcomeSentence(app, outcome.outcome)}</span>
            </>
          ) : null}
        </p>
        {fingerprint ? <CertificateToTrust fingerprint={fingerprint} busy={busy !== undefined} onTrust={() => void trust(fingerprint)} /> : null}
      </div>
    </form>
  );
}
