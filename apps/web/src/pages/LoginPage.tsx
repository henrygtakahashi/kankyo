import { useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, attempt, errorOf } from "../api";
import { copy, type ErrorKey } from "../copy";
import { AccessFrame, Alert, Field, SubmitButton } from "../ui";

export function LoginPage() {
  const navigate = useNavigate();
  const search = useSearch({ from: "/login" });
  const [username, setUsername] = useState(search.username ?? "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorKey | undefined>();
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = `${copy.login.title} · ${copy.brand}`;
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    const res = await attempt(() => api.login.$post({ json: { username, password } }));
    setBusy(false);
    if (res === "unreachable") return setError("unreachable");
    if (res.status === 204) return void navigate({ to: "/", replace: true });
    setError(await errorOf(res));
    passwordRef.current?.select();
  }

  return (
    <AccessFrame>
      <div className="step">
        <h1>{copy.login.title}</h1>
        {search.created ? (
          <p className="lede" role="status">
            {copy.login.created}
          </p>
        ) : (
          <p className="lede">{copy.login.lede}</p>
        )}
        <form className="access-form" onSubmit={submit} noValidate>
          {error ? <Alert>{copy.errors[error]}</Alert> : null}
          <Field
            label={copy.login.usernameLabel}
            name="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={64}
            required
            autoFocus={!search.username}
          />
          <Field
            ref={passwordRef}
            label={copy.login.passwordLabel}
            type="password"
            name="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            invalid={error === "invalid_credentials"}
            autoComplete="current-password"
            required
            autoFocus={!!search.username}
          />
          <SubmitButton busy={busy} label={copy.login.submit} busyLabel={copy.login.submitting} />
        </form>
      </div>
    </AccessFrame>
  );
}
