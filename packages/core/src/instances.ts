import "./zod-config.js";
import { z } from "zod";

/**
 * The Apps Kankyō has an Integration for, and the Instance contract shared by the server and the
 * web app. Ticket 08 adds each Integration's Capability declaration (ADR-0011).
 */
export const APPS = [
  { app: "pihole", name: "Pi-hole" },
  { app: "host", name: "Host" },
] as const;
export type AppKey = (typeof APPS)[number]["app"];
export const appKeySchema = z.enum(APPS.map((a) => a.app) as [AppKey, ...AppKey[]]);
export const appName = (app: AppKey): string => APPS.find((a) => a.app === app)!.name;

/**
 * The WHATWG URL parser, present in browsers and Node alike. Core stays free of DOM and Node
 * types, so only the part used here is typed.
 */
const WhatwgUrl = (globalThis as unknown as {
  URL: new (input: string) => { protocol: string; username: string; password: string; origin: string };
}).URL;

export const INSTANCE_NAME_MAX_LENGTH = 64;
export const CREDENTIAL_MAX_LENGTH = 512;

/**
 * An Instance URL: http or https only (plain http is fine on a LAN, ADR-0004 and ADR-0009), with
 * no user name or password in it. Kept as its origin, since an App's API sits at fixed paths.
 */
export const instanceUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    try {
      const url = new WhatwgUrl(value);
      return (url.protocol === "http:" || url.protocol === "https:") && url.username === "" && url.password === "";
    } catch {
      return false;
    }
  })
  .transform((value) => new WhatwgUrl(value).origin);

/** A SHA-256 certificate fingerprint as shown to the owner: 32 hex pairs separated by colons. */
export const fingerprintSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[0-9A-F]{2}(?::[0-9A-F]{2}){31}$/);

const credentialSchema = z.string().min(1).max(CREDENTIAL_MAX_LENGTH);
const nameSchema = z.string().trim().max(INSTANCE_NAME_MAX_LENGTH);

/** What the owner fills in to test a connection before saving. */
export const connectionTestRequestSchema = z.object({
  app: appKeySchema,
  url: instanceUrlSchema,
  password: credentialSchema,
  /** The certificate fingerprint the owner chose to trust (ADR-0009). */
  trustFingerprint: fingerprintSchema.optional(),
});

export const createInstanceRequestSchema = connectionTestRequestSchema.extend({
  /**
   * Defaults to the App's `defaultInstanceName` when empty or left out; an App without one (Host)
   * needs a name, so its Widget never reads "Host, Host".
   */
  name: nameSchema.optional(),
  /** Save even though the Instance is unreachable now; it starts down. */
  saveAnyway: z.boolean().optional(),
});

export const replaceCredentialRequestSchema = z.object({
  password: credentialSchema,
  saveAnyway: z.boolean().optional(),
});

export const trustCertificateRequestSchema = z.object({ fingerprint: fingerprintSchema });

export const updateInstanceRequestSchema = z
  .object({ name: nameSchema.min(1), actionsEnabled: z.boolean() })
  .partial()
  .refine((update) => Object.keys(update).length > 0);

export type ConnectionTestRequest = z.infer<typeof connectionTestRequestSchema>;
export type CreateInstanceRequest = z.infer<typeof createInstanceRequestSchema>;

/** What a connection test found. Only `ok` means the Credential works right now. */
export type ConnectionOutcome =
  | { outcome: "ok" }
  | { outcome: "credential_rejected" }
  | { outcome: "unreachable" }
  /** A certificate nothing vouches for: the owner may trust (pin) this fingerprint. */
  | { outcome: "untrusted_certificate"; fingerprint: string }
  /** The pinned certificate was replaced by this one (ADR-0009). */
  | { outcome: "certificate_changed"; fingerprint: string }
  /** Something answered at the URL, but not as this App (an HTML page, no metrics). */
  | { outcome: "unexpected_response" }
  /** The App answered without asking for the Credential: its protection isn't on (Host's web config). */
  | { outcome: "no_authentication" };

export type ConnectionResult = ConnectionOutcome["outcome"];

/** An Instance as the API returns it. The Credential itself never appears, in any shape (ADR-0007). */
export interface InstanceView {
  id: string;
  app: AppKey;
  name: string;
  url: string;
  actionsEnabled: boolean;
  /** The pinned certificate's fingerprint, or null when none is pinned. */
  certificateFingerprint: string | null;
  /** When the current Credential was saved, in Unix seconds. */
  credentialSavedAt: number;
  /** The last connection test, in Unix seconds. */
  lastTest: { at: number; result: ConnectionResult };
}

/** Error codes the Instance routes return, besides the access ones. */
export type InstanceError =
  | "not_found"
  | "credential_rejected"
  | "unreachable"
  | "untrusted_certificate"
  | "certificate_changed"
  | "unexpected_response"
  | "no_authentication"
  | "name_required";
