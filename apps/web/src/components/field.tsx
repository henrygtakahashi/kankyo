import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  label: string;
  hint?: ReactNode;
  invalid?: boolean;
  /** A code typed by hand, such as the setup code: mono, spaced, upper case. */
  code?: boolean;
  /** Keep the label for screen readers only, when a heading right above already says it. */
  hideLabel?: boolean;
  /** What is wrong with the value, said under the field; marks it invalid. */
  error?: string;
  ref?: Ref<HTMLInputElement>;
}

/** A labelled input with an optional hint and error under it, tied to it for screen readers. */
export function Field({ label, hint, error, hideLabel, invalid, code, className, ref, ...input }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  return (
    <div className="grid gap-2">
      <Label htmlFor={id} className={hideLabel ? "sr-only" : undefined}>
        {label}
      </Label>
      <Input
        ref={ref}
        id={id}
        className={cn(code && "font-mono text-body tracking-[0.12em] uppercase", className)}
        aria-invalid={invalid || error ? true : undefined}
        aria-describedby={[error ? errorId : "", hint ? hintId : ""].join(" ").trim() || undefined}
        {...input}
      />
      {hint ? (
        <p id={hintId} className="text-label text-muted [&_code]:font-mono [&_code]:text-meta [&_code]:text-ink">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-label text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
