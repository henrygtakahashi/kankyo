import { Fragment, type FormEvent, type ReactNode } from "react";
export { Field } from "../../components/field";
import { Alert as AlertBox } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Lockup } from "../../components/lockup";
import { PageFoot } from "../../components/page-foot";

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
