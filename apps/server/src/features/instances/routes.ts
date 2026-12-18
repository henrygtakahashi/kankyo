import {
  connectionTestRequestSchema,
  createInstanceRequestSchema,
  replaceCredentialRequestSchema,
  trustCertificateRequestSchema,
  updateInstanceRequestSchema,
  type AppKey,
  type ConnectionOutcome,
} from "@kankyo/core";
import { Hono, type Context } from "hono";
import { apiError, validJson } from "../../shared/http/api-error.js";
import { testConnection } from "../integrations/index.js";
import type { InstancesContext } from "./context.js";
import {
  credentialFor,
  deleteInstance,
  findInstance,
  insertInstance,
  listInstances,
  pinCertificate,
  recordTest,
  replaceCredential,
  updateInstance,
} from "./store.js";

/** A pin only means something over https; a plain http Instance never stores one. */
const pinFor = (url: string, fingerprint: string | undefined | null) =>
  new URL(url).protocol === "https:" ? (fingerprint ?? null) : null;

/**
 * The answer when a connection test stops a save: a rejected Credential blocks it (422), the
 * rest are about the Instance itself (409). Only "unreachable" can be saved anyway, and a
 * certificate can be trusted; an App answering without its protection, or something that isn't
 * the App at all, must be fixed on the server first.
 */
function refusal(c: Context, outcome: Exclude<ConnectionOutcome, { outcome: "ok" }>) {
  switch (outcome.outcome) {
    case "credential_rejected":
      return c.json(apiError("credential_rejected"), 422);
    case "untrusted_certificate":
    case "certificate_changed":
      return c.json({ ...apiError(outcome.outcome), fingerprint: outcome.fingerprint }, 409);
    default:
      return c.json(apiError(outcome.outcome), 409);
  }
}

/** Instances: add with a connection test, re-test, replace the Credential, trust a certificate, rename, the Actions switch, delete. */
export function instanceRoutes(ctx: InstancesContext) {
  const test = (app: AppKey, url: string, password: string, pin: string | null, pinIsStored: boolean) =>
    testConnection(app, { url, password, pin, pinIsStored, timeoutMs: ctx.outboundTimeoutMs });

  return new Hono()
    .get("/", (c) => c.json(listInstances(ctx)))
    .post("/test", validJson(connectionTestRequestSchema), async (c) => {
      const { app, url, password, trustFingerprint } = c.req.valid("json");
      const outcome = await test(app, url, password, pinFor(url, trustFingerprint), false);
      ctx.logger.info("instance: connection tested before saving", { app, result: outcome.outcome });
      return c.json(outcome, 200);
    })
    .post("/", validJson(createInstanceRequestSchema), async (c) => {
      const { app, url, password, trustFingerprint, name, saveAnyway } = c.req.valid("json");
      // An App without a default name (Host) must be named, before anything is sent to it.
      const instanceName = name || ctx.integrationFor(app).defaultInstanceName;
      if (!instanceName) return c.json(apiError("name_required"), 400);
      const pin = pinFor(url, trustFingerprint);
      const outcome = await test(app, url, password, pin, false);
      const savable = outcome.outcome === "ok" || (outcome.outcome === "unreachable" && saveAnyway === true);
      if (!savable) {
        ctx.logger.info("instance: not saved", { app, result: outcome.outcome });
        return refusal(c, outcome);
      }
      const instance = insertInstance(ctx, { app, name: instanceName, url, pin, password, result: outcome.outcome });
      ctx.logger.info("instance: saved", { instanceId: instance.id, app, result: outcome.outcome });
      ctx.instanceEvents.saved(instance.id);
      return c.json(instance, 201);
    })
    .get("/:id", (c) => {
      const instance = findInstance(ctx, c.req.param("id"));
      return instance ? c.json(instance, 200) : c.json(apiError("not_found"), 404);
    })
    .post("/:id/test", async (c) => {
      const found = findInstance(ctx, c.req.param("id"));
      if (!found) return c.json(apiError("not_found"), 404);
      const pin = found.certificateFingerprint;
      const outcome = await test(found.app, found.url, credentialFor(ctx, found.id), pin, pin !== null);
      recordTest(ctx, found.id, outcome.outcome);
      ctx.logger.info("instance: connection tested", { instanceId: found.id, result: outcome.outcome });
      return c.json({ ...outcome, instance: findInstance(ctx, found.id)! }, 200);
    })
    .put("/:id/credential", validJson(replaceCredentialRequestSchema), async (c) => {
      const found = findInstance(ctx, c.req.param("id"));
      if (!found) return c.json(apiError("not_found"), 404);
      const { password, saveAnyway } = c.req.valid("json");
      const pin = found.certificateFingerprint;
      const outcome = await test(found.app, found.url, password, pin, pin !== null);
      const savable = outcome.outcome === "ok" || (outcome.outcome === "unreachable" && saveAnyway === true);
      if (!savable) {
        ctx.logger.info("instance: credential not replaced", { instanceId: found.id, result: outcome.outcome });
        return refusal(c, outcome);
      }
      replaceCredential(ctx, found.id, password, outcome.outcome);
      ctx.logger.info("instance: credential replaced", { instanceId: found.id, result: outcome.outcome });
      ctx.instanceEvents.changed(found.id);
      return c.json(findInstance(ctx, found.id)!, 200);
    })
    .post("/:id/certificate", validJson(trustCertificateRequestSchema), async (c) => {
      const found = findInstance(ctx, c.req.param("id"));
      if (!found) return c.json(apiError("not_found"), 404);
      const { fingerprint } = c.req.valid("json");
      if (new URL(found.url).protocol !== "https:") return c.json(apiError("invalid_request"), 400);
      // Pinned only once the Instance really presents this certificate.
      const outcome = await test(found.app, found.url, credentialFor(ctx, found.id), fingerprint, false);
      if (outcome.outcome === "unreachable" || outcome.outcome === "untrusted_certificate") {
        ctx.logger.info("instance: certificate not trusted", { instanceId: found.id, result: outcome.outcome });
        return refusal(c, outcome);
      }
      pinCertificate(ctx, found.id, fingerprint);
      recordTest(ctx, found.id, outcome.outcome);
      ctx.logger.info("instance: certificate trusted", { instanceId: found.id, result: outcome.outcome });
      ctx.instanceEvents.changed(found.id);
      return c.json({ ...outcome, instance: findInstance(ctx, found.id)! }, 200);
    })
    .patch("/:id", validJson(updateInstanceRequestSchema), (c) => {
      const found = findInstance(ctx, c.req.param("id"));
      if (!found) return c.json(apiError("not_found"), 404);
      const { name, actionsEnabled } = c.req.valid("json");
      updateInstance(ctx, found.id, {
        ...(name === undefined ? {} : { name }),
        ...(actionsEnabled === undefined ? {} : { actionsEnabled }),
      });
      ctx.logger.info("instance: updated", { instanceId: found.id });
      return c.json(findInstance(ctx, found.id)!, 200);
    })
    .delete("/:id", (c) => {
      const id = c.req.param("id");
      if (!deleteInstance(ctx, id)) return c.json(apiError("not_found"), 404);
      ctx.logger.info("instance: deleted with its credential", { instanceId: id });
      ctx.instanceEvents.deleted(id);
      return c.body(null, 204);
    });
}
