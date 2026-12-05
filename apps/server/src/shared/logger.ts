/**
 * The one logger used everywhere (ADR-0003). Field values whose key looks like it could carry a
 * secret are masked before anything is written. Messages are fixed strings: never interpolate
 * request data into them, pass it as a field instead.
 */
export type Fields = Record<string, unknown>;

export interface Logger {
  info(message: string, fields?: Fields): void;
  warn(message: string, fields?: Fields): void;
  error(message: string, fields?: Fields): void;
  /**
   * Writes the first-run setup code in clear. The one deliberate exception to ADR-0003,
   * allowed by ADR-0005: the operator has to read it from the container log.
   */
  setupCode(code: string): void;
}

const SENSITIVE_KEY = /pass(word)?|secret|token|sid|session|cookie|credential|authorization|code|key/i;
export const MASK = "[masked]";

function mask(value: unknown, depth = 0): unknown {
  if (depth > 4) return "[…]";
  if (value instanceof Error) return { name: value.name, message: value.message };
  if (Array.isArray(value)) return value.map((v) => mask(v, depth + 1));
  if (value !== null && typeof value === "object") {
    const out: Fields = {};
    for (const [k, v] of Object.entries(value)) out[k] = SENSITIVE_KEY.test(k) ? MASK : mask(v, depth + 1);
    return out;
  }
  return value;
}

function format(level: string, message: string, fields: Fields | undefined, now: Date): string {
  const parts = [now.toISOString(), level.toUpperCase(), message];
  if (fields && Object.keys(fields).length > 0) parts.push(JSON.stringify(mask(fields)));
  return parts.join(" ");
}

export function createLogger(write: (line: string) => void, now: () => Date = () => new Date()): Logger {
  return {
    info: (message, fields) => write(format("info", message, fields, now())),
    warn: (message, fields) => write(format("warn", message, fields, now())),
    error: (message, fields) => write(format("error", message, fields, now())),
    setupCode: (code) =>
      write(format("info", `first run: setup code: ${code} (enter it on the first-run screen)`, undefined, now())),
  };
}
