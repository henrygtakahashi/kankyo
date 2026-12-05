import type { AppKey, ConnectionResult, InstanceView } from "@kankyo/core";
import { unixSeconds } from "../../shared/clock.js";
import { openCredential, sealCredential } from "../../shared/credential-crypto.js";
import { ulid } from "../../shared/ids.js";
import type { InstancesContext } from "./context.js";

interface InstanceRow {
  id: string;
  app: AppKey;
  name: string;
  url: string;
  actions_enabled: number;
  tls_pin_sha256: string | null;
  credential_created_at: number;
  last_test_at: number;
  last_test_result: ConnectionResult;
}

const SELECT = `
  SELECT i.id, i.app, i.name, i.url, i.actions_enabled, i.tls_pin_sha256,
         c.created_at AS credential_created_at, c.last_test_at, c.last_test_result
  FROM instances i JOIN credentials c ON c.instance_id = i.id`;

function toView(row: InstanceRow): InstanceView {
  return {
    id: row.id,
    app: row.app,
    name: row.name,
    url: row.url,
    actionsEnabled: row.actions_enabled === 1,
    certificateFingerprint: row.tls_pin_sha256,
    credentialSavedAt: row.credential_created_at,
    lastTest: { at: row.last_test_at, result: row.last_test_result },
  };
}

export function listInstances(ctx: InstancesContext): InstanceView[] {
  return (ctx.db.prepare(`${SELECT} ORDER BY i.created_at, i.id`).all() as unknown as InstanceRow[]).map(toView);
}

export function findInstance(ctx: InstancesContext, id: string): InstanceView | undefined {
  const row = ctx.db.prepare(`${SELECT} WHERE i.id = ?`).get(id) as unknown as InstanceRow | undefined;
  return row && toView(row);
}

function inTransaction<T>(ctx: InstancesContext, work: () => T): T {
  ctx.db.exec("BEGIN");
  try {
    const result = work();
    ctx.db.exec("COMMIT");
    return result;
  } catch (error) {
    ctx.db.exec("ROLLBACK");
    throw error;
  }
}

export function insertInstance(
  ctx: InstancesContext,
  draft: { app: AppKey; name: string; url: string; pin: string | null; password: string; result: ConnectionResult },
): InstanceView {
  const id = ulid(ctx.clock);
  const now = unixSeconds(ctx.clock);
  const sealed = sealCredential(ctx.masterKey, id, draft.password);
  inTransaction(ctx, () => {
    ctx.db
      .prepare("INSERT INTO instances (id, app, name, url, tls_pin_sha256, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(id, draft.app, draft.name, draft.url, draft.pin, now, now);
    ctx.db
      .prepare(
        `INSERT INTO credentials (instance_id, kind, ciphertext, nonce, created_at, last_test_at, last_test_result)
         VALUES (?, 'password', ?, ?, ?, ?, ?)`,
      )
      .run(id, sealed.ciphertext, sealed.nonce, now, now, draft.result);
  });
  return findInstance(ctx, id)!;
}

/** The stored Credential in clear, for a connection to the Instance only: never for a response. */
export function credentialFor(ctx: InstancesContext, id: string): string {
  const row = ctx.db.prepare("SELECT ciphertext, nonce FROM credentials WHERE instance_id = ?").get(id) as
    | { ciphertext: Uint8Array; nonce: Uint8Array }
    | undefined;
  if (!row) throw new Error("instance has no credential");
  return openCredential(ctx.masterKey, id, { ciphertext: Buffer.from(row.ciphertext), nonce: Buffer.from(row.nonce) });
}

export function recordTest(ctx: InstancesContext, id: string, result: ConnectionResult): void {
  ctx.db
    .prepare("UPDATE credentials SET last_test_at = ?, last_test_result = ? WHERE instance_id = ?")
    .run(unixSeconds(ctx.clock), result, id);
}

/** Replaces the Credential: a new nonce, a new "saved on" date, and the test that vouched for it. */
export function replaceCredential(ctx: InstancesContext, id: string, password: string, result: ConnectionResult): void {
  const now = unixSeconds(ctx.clock);
  const sealed = sealCredential(ctx.masterKey, id, password);
  ctx.db
    .prepare(
      `UPDATE credentials SET ciphertext = ?, nonce = ?, created_at = ?, last_test_at = ?, last_test_result = ?
       WHERE instance_id = ?`,
    )
    .run(sealed.ciphertext, sealed.nonce, now, now, result, id);
}

export function pinCertificate(ctx: InstancesContext, id: string, fingerprint: string): void {
  ctx.db.prepare("UPDATE instances SET tls_pin_sha256 = ?, updated_at = ? WHERE id = ?").run(fingerprint, unixSeconds(ctx.clock), id);
}

export function updateInstance(ctx: InstancesContext, id: string, update: { name?: string; actionsEnabled?: boolean }): void {
  const now = unixSeconds(ctx.clock);
  if (update.name !== undefined) ctx.db.prepare("UPDATE instances SET name = ?, updated_at = ? WHERE id = ?").run(update.name, now, id);
  if (update.actionsEnabled !== undefined)
    ctx.db
      .prepare("UPDATE instances SET actions_enabled = ?, updated_at = ? WHERE id = ?")
      .run(update.actionsEnabled ? 1 : 0, now, id);
}

/** Deletes the Instance; its Credential goes with it (ON DELETE CASCADE). */
export function deleteInstance(ctx: InstancesContext, id: string): boolean {
  return ctx.db.prepare("DELETE FROM instances WHERE id = ?").run(id).changes > 0;
}
