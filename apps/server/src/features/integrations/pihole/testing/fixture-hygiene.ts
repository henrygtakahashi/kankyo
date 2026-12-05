/**
 * Recorded Pi-hole responses are browsing history and secrets until proven otherwise
 * (ADR-0002, ADR-0003). A fixture is stored only after this check finds nothing in it, and the
 * committed fixtures are checked again by fixture-hygiene.test.ts.
 */

/** A recorded response as the fake Pi-hole replays it. Only the body and its type are kept. */
export interface PiholeFixture {
  status: number;
  contentType: string;
  body: unknown;
}

/** What a session ID and CSRF token are replaced with before a fixture is written. */
export const SID_PLACEHOLDER = "fixture-sid";
export const CSRF_PLACEHOLDER = "fixture-csrf";
const PLACEHOLDERS = new Set([SID_PLACEHOLDER, CSRF_PLACEHOLDER]);
/** The content type Pi-hole's API answers with; anything else is checked by hand first. */
const CONTENT_TYPES = new Set(["application/json; charset=utf-8"]);

const DOMAIN = /\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\b/i;
const IPV4 = /\b\d{1,3}(?:\.\d{1,3}){3}\b/;
/** A long run of token characters: a SID, a CSRF token, a hash or a key. */
const TOKEN = /[A-Za-z0-9+/_=-]{16,}/;
/**
 * A JSON key that is a plain identifier: words of one case joined by underscores, such as
 * domains_being_blocked or Pi-hole's EXTERNAL_BLOCKED_NULL. Long, but no token: a SID or a key
 * has no underscore-separated words.
 */
const IDENTIFIER_KEY = /^(?:[a-z][a-z0-9]*(?:_[a-z0-9]+)+|[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+)$/;

interface Found {
  path: string;
  value: string;
  key?: boolean;
}

function strings(value: unknown, path: string, out: Found[]): void {
  if (typeof value === "string") out.push({ path, value });
  else if (Array.isArray(value)) value.forEach((v, i) => strings(v, `${path}[${i}]`, out));
  else if (value !== null && typeof value === "object")
    for (const [k, v] of Object.entries(value)) {
      out.push({ path: `${path}.<key>`, value: k, key: true });
      strings(v, `${path}.${k}`, out);
    }
}

/** Every reason this fixture must not be committed; empty when it is clean. */
export function fixtureProblems(fixture: PiholeFixture, secrets: readonly string[] = []): string[] {
  const found: Found[] = [];
  strings(fixture.body, "body", found);
  const problems: string[] = [];
  // An empty body (a logout) may carry any type; a body is only ever JSON.
  if (fixture.body !== null && !CONTENT_TYPES.has(fixture.contentType))
    problems.push(`contentType: unexpected for a body (${fixture.contentType})`);
  for (const { path, value, key } of found) {
    if (PLACEHOLDERS.has(value)) continue;
    for (const secret of secrets) if (secret && value.includes(secret)) problems.push(`${path}: contains a secret`);
    if (DOMAIN.test(value)) problems.push(`${path}: looks like a domain name`);
    if (IPV4.test(value)) problems.push(`${path}: looks like an address`);
    if (TOKEN.test(value) && !(key && IDENTIFIER_KEY.test(value))) problems.push(`${path}: looks like a token or SID`);
  }
  return problems;
}
