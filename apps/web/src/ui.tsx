import { Fragment, useId, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import { copy } from "./copy";

export function Lockup() {
  return (
    <span className="lockup">
      {copy.brand}
      <span lang="ja" aria-hidden="true">
        {copy.brandJa}
      </span>
    </span>
  );
}

/** The signature: a rule with graduated ticks. Decorative; the meaning is always in text nearby. */
export function Ruler({ ticks = 12 }: { ticks?: number }) {
  return <div className="ruler" aria-hidden="true" style={{ ["--ticks" as string]: ticks }} />;
}

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  label: string;
  hint?: ReactNode;
  invalid?: boolean;
  ref?: Ref<HTMLInputElement>;
}

export function Field({ label, hint, invalid, className, ref, ...input }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        ref={ref}
        id={id}
        className={className}
        aria-invalid={invalid || undefined}
        aria-describedby={hint ? hintId : undefined}
        {...input}
      />
      {hint ? (
        <p id={hintId} className="hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Alert({ children }: { children: ReactNode }) {
  return (
    <div className="alert" role="alert">
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <path d="M7 1.5 13 12.5H1Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M7 5.5v3.2M7 10.2v.3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <span>{children}</span>
    </div>
  );
}

export function SubmitButton({ busy, label, busyLabel }: { busy: boolean; label: string; busyLabel: string }) {
  return (
    <button type="submit" className="button button-primary" disabled={busy} aria-busy={busy}>
      {busy ? busyLabel : label}
    </button>
  );
}

/** Frame shared by first run and login: lockup and step on a ruled strip, one column, a quiet foot. */
export function AccessFrame({ step, children }: { step?: string; children: ReactNode }) {
  return (
    <div className="access">
      <header>
        <div className="access-bar">
          <Lockup />
          {step ? <span className="mono">{step}</span> : null}
        </div>
        <Ruler ticks={24} />
      </header>
      <main className="access-main">{children}</main>
      <footer className="access-foot">
        <span className="mono">{copy.footLocal}</span>
        <span className="mono">{window.location.host}</span>
      </footer>
    </div>
  );
}

/** Renders a sentence whose "{command}" placeholder becomes a code element (strings stay whole). */
export function withCommand(sentence: string, command: string): ReactNode {
  return sentence.split("{command}").map((part, i) => (
    <Fragment key={i}>
      {i > 0 ? <code>{command}</code> : null}
      {part}
    </Fragment>
  ));
}
