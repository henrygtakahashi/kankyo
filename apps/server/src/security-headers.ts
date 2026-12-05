import { createMiddleware } from "hono/factory";

/**
 * Response headers for every response (spec: security headers; ADR-0001, ADR-0014). The CSP
 * allows the app's own origin only: no third-party source, nothing inline, nothing evaluated.
 * Styles get the same rule as scripts: React's style props go through CSSOM, which the CSP
 * allows, and the build inlines no assets (ADR-0014's check).
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self'",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const HEADERS: Record<string, string> = {
  "Content-Security-Policy": CONTENT_SECURITY_POLICY,
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), clipboard-read=()",
  // Only honoured over HTTPS, so it applies behind Caddy and is ignored on http://localhost.
  "Strict-Transport-Security": "max-age=31536000",
};

export const securityHeaders = createMiddleware(async (c, next) => {
  await next();
  for (const [name, value] of Object.entries(HEADERS)) c.res.headers.set(name, value);
});
