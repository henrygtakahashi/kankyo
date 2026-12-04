import { PASSWORD_MIN_LENGTH } from "@kankyo/core";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, attempt, errorOf } from "../api";
import { copy, type ErrorKey } from "../copy";
import { AccessFrame, Alert, Field, SubmitButton, withCommand } from "../ui";

type Step = "code" | "owner";

/** First run (ADR-0005): the setup code from the log first, then the owner's username and password. */
export function SetupPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("code");
  const [code, setCode] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorKey | undefined>();
  const passwordRef = useRef<HTMLInputElement>(null);
  const repeatRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = `${step === "code" ? copy.setup.codeTitle : copy.setup.ownerTitle} · ${copy.brand}`;
  }, [step]);

  async function checkCode(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    const res = await attempt(() => api.setup.code.$post({ json: { code } }));
    setBusy(false);
    if (res === "unreachable") return setError("unreachable");
    if (res.status === 204) return setStep("owner");
    const key = await errorOf(res);
    if (key === "setup_closed") return void navigate({ to: "/login" });
    setError(key);
  }

  async function createOwner(event: FormEvent) {
    event.preventDefault();
    if (password.length < PASSWORD_MIN_LENGTH) {
      setError("password_too_short");
      return passwordRef.current?.focus();
    }
    if (password !== repeat) {
      setError("passwords_differ");
      return repeatRef.current?.focus();
    }
    setBusy(true);
    setError(undefined);
    const res = await attempt(() => api.setup.$post({ json: { code, username, password } }));
    setBusy(false);
    if (res === "unreachable") return setError("unreachable");
    if (res.status === 201) return void navigate({ to: "/login", search: { username: username.trim(), created: true } });
    const key = await errorOf(res);
    if (key === "setup_closed") return void navigate({ to: "/login" });
    if (key === "invalid_setup_code") {
      // Kankyō restarted since the code was checked: ask for the new one.
      setStep("code");
      setCode("");
    }
    setError(key);
  }

  const stepLabel = copy.stepOf(step === "code" ? 1 : 2, 2);

  return (
    <AccessFrame step={stepLabel}>
      {step === "code" ? (
        <div className="step" key="code">
          <h1>{copy.setup.codeTitle}</h1>
          <p className="lede">{copy.setup.codeLede}</p>
          <form className="access-form" onSubmit={checkCode} noValidate>
            {error ? <Alert>{copy.errors[error]}</Alert> : null}
            <Field
              label={copy.setup.codeLabel}
              hint={withCommand(copy.setup.codeHint, copy.setup.codeHintCommand)}
              className="input-code"
              name="setup-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              invalid={error === "invalid_setup_code"}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="XXXX-XXXX-XXXX"
              maxLength={24}
              required
              autoFocus
            />
            <SubmitButton busy={busy} label={copy.setup.continue} busyLabel={copy.setup.checking} />
          </form>
        </div>
      ) : (
        <div className="step" key="owner">
          <h1>{copy.setup.ownerTitle}</h1>
          <p className="lede">{copy.setup.ownerLede}</p>
          <form className="access-form" onSubmit={createOwner} noValidate>
            {error ? <Alert>{copy.errors[error]}</Alert> : null}
            <Field
              label={copy.setup.usernameLabel}
              name="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={64}
              required
              autoFocus
            />
            <Field
              ref={passwordRef}
              label={copy.setup.passwordLabel}
              hint={copy.setup.passwordHint}
              type="password"
              name="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              invalid={error === "password_too_short"}
              autoComplete="new-password"
              minLength={PASSWORD_MIN_LENGTH}
              required
            />
            <Field
              ref={repeatRef}
              label={copy.setup.repeatLabel}
              type="password"
              name="repeat-password"
              value={repeat}
              onChange={(e) => setRepeat(e.target.value)}
              invalid={error === "passwords_differ"}
              autoComplete="new-password"
              required
            />
            <SubmitButton busy={busy} label={copy.setup.create} busyLabel={copy.setup.creating} />
            <button
              type="button"
              className="button button-link"
              onClick={() => {
                setStep("code");
                setError(undefined);
              }}
            >
              {copy.setup.back}
            </button>
          </form>
        </div>
      )}
    </AccessFrame>
  );
}
