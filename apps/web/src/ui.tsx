import { Fragment, useId, type FormEvent, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import { Alert as AlertBox } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { copy } from "./lib/copy";
import { ThemeSwitch } from "./components/theme-switch";

export function Lockup() {
  return (
    <span className="inline-flex items-baseline gap-2 text-body font-[650] tracking-[-0.005em] no-underline">
      {copy.brand}
      <span lang="ja" aria-hidden="true" className="text-label font-normal tracking-[0.08em] text-muted">
        {copy.brandJa}
      </span>
    </span>
  );
}

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  label: string;
  hint?: ReactNode;
  invalid?: boolean;
  /** A code typed by hand, such as the setup code: mono, spaced, upper case. */
  code?: boolean;
  ref?: Ref<HTMLInputElement>;
}

export function Field({ label, hint, invalid, code, className, ref, ...input }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        ref={ref}
        id={id}
        className={cn(code && "font-mono text-body tracking-[0.12em] uppercase", className)}
        aria-invalid={invalid || undefined}
        aria-describedby={hint ? hintId : undefined}
        {...input}
      />
      {hint ? (
        <p id={hintId} className="text-label text-muted [&_code]:font-mono [&_code]:text-meta [&_code]:text-ink">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Alert({ children }: { children: ReactNode }) {
  return <AlertBox>{children}</AlertBox>;
}

export function SubmitButton({ busy, label, busyLabel }: { busy: boolean; label: string; busyLabel: string }) {
  return (
    <Button type="submit" variant="primary" disabled={busy} aria-busy={busy}>
      {busy ? busyLabel : label}
    </Button>
  );
}

/** The foot of every page: where this Kankyō lives, and the theme for this device. */
/** The page foot. `children` are extra controls for signed-in pages, placed before the theme switch. */
export function PageFoot({ children }: { children?: ReactNode }) {
  return (
    <footer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-rule px-6 pt-3 pb-4 text-muted narrow:px-4">
      <p className="mono">
        {copy.footLocal} · {window.location.host}
      </p>
      {children ? (
        <div className="flex flex-wrap items-start justify-end gap-x-6 gap-y-3">
          {children}
          <ThemeSwitch />
        </div>
      ) : (
        <ThemeSwitch />
      )}
    </footer>
  );
}

/** Frame shared by first run and login: lockup and step over a hairline, one column, a quiet foot. */
export function AccessFrame({ step, children }: { step?: string; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr_auto]">
      <header className="flex items-baseline justify-between gap-4 border-b border-rule px-6 pt-4 pb-3 narrow:px-4">
        <Lockup />
        {step ? <span className="mono text-muted">{step}</span> : null}
      </header>
      <main className="mx-auto w-full max-w-[26rem] px-6 pt-[clamp(2rem,14vh,9rem)] pb-12">{children}</main>
      <PageFoot />
    </div>
  );
}

/** One step of an access screen: it slides in a few pixels, following from the last one. */
export function AccessStep({ children }: { children: ReactNode }) {
  return (
    <div
      className={cn(
        "[transition:opacity_200ms_var(--ease-out),transform_200ms_var(--ease-out)]",
        "starting:opacity-0 starting:[transform:translateX(0.5rem)] motion-reduce:starting:[transform:none]",
      )}
    >
      {children}
    </div>
  );
}

export function AccessTitle({ children }: { children: ReactNode }) {
  return <h1 className="text-title leading-[1.2] font-semibold tracking-[-0.015em] text-balance">{children}</h1>;
}

export function Lede({ children, role }: { children: ReactNode; role?: "status" }) {
  return (
    <p role={role} className="mt-2 text-pretty text-muted">
      {children}
    </p>
  );
}

export function AccessForm({ onSubmit, children }: { onSubmit: (event: FormEvent) => void; children: ReactNode }) {
  return (
    <form className="mt-8 grid gap-6" onSubmit={onSubmit} noValidate>
      {children}
    </form>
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
