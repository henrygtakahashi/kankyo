import type { ConnectionOutcome, InstanceView, StatusesResponse } from "@kankyo/core";
import { api, attempt } from "../../lib/api";
import type { AddInstancePort, InstancePort, SaveResult, TestResult } from "./port";

type Refusal = Exclude<ConnectionOutcome, { outcome: "ok" }>;

/** A refused save or test comes back as { error, fingerprint? }: the test's outcome. */
async function refusalOf(res: Response): Promise<Refusal | undefined> {
  if (res.status !== 409 && res.status !== 422) return undefined;
  const body = (await res.json()) as { error?: string; fingerprint?: string };
  switch (body.error) {
    case "credential_rejected":
    case "unreachable":
    case "unexpected_response":
    case "no_authentication":
      return { outcome: body.error };
    case "untrusted_certificate":
    case "certificate_changed":
      return typeof body.fingerprint === "string" ? { outcome: body.error, fingerprint: body.fingerprint } : undefined;
    default:
      return undefined;
  }
}

async function saveResult(call: () => Promise<Response>): Promise<SaveResult> {
  const res = await attempt(call);
  if (res === "unreachable") return "failed";
  if (res.ok) return { saved: (await res.json()) as InstanceView };
  const refused = await refusalOf(res);
  return refused ? { refused } : "failed";
}

async function testResult(call: () => Promise<Response>): Promise<TestResult> {
  const res = await attempt(call);
  if (res === "unreachable") return "failed";
  if (res.ok) {
    const { instance, ...outcome } = (await res.json()) as ConnectionOutcome & { instance: InstanceView };
    return { outcome, instance };
  }
  const refused = await refusalOf(res);
  return refused ? { refused } : "failed";
}

export const addInstanceApi: AddInstancePort = {
  test: async (draft) => {
    const res = await attempt(() => api.instances.test.$post({ json: draft }));
    return res !== "unreachable" && res.ok ? ((await res.json()) as ConnectionOutcome) : "failed";
  },
  create: (draft) => saveResult(() => api.instances.$post({ json: draft })),
};

export function instanceApi(id: string): InstancePort {
  const param = { id };
  return {
    retest: () => testResult(() => api.instances[":id"].test.$post({ param })),
    replaceCredential: (password, saveAnyway) =>
      saveResult(() => api.instances[":id"].credential.$put({ param, json: { password, saveAnyway } })),
    trustCertificate: (fingerprint) => testResult(() => api.instances[":id"].certificate.$post({ param, json: { fingerprint } })),
    update: async (patch) => {
      const res = await attempt(() => api.instances[":id"].$patch({ param, json: patch }));
      return res !== "unreachable" && res.ok ? ((await res.json()) as InstanceView) : "failed";
    },
    remove: async () => {
      const res = await attempt(() => api.instances[":id"].$delete({ param }));
      return res !== "unreachable" && res.status === 204;
    },
  };
}

/** Every Instance, or "failed" when Kankyō couldn't answer. */
export async function loadInstances(): Promise<InstanceView[] | "failed"> {
  const res = await attempt(() => api.instances.$get());
  return res !== "unreachable" && res.ok ? ((await res.json()) as InstanceView[]) : "failed";
}

/** One Instance; "missing" when it doesn't exist (any more). */
export async function loadInstance(id: string): Promise<InstanceView | "missing" | "failed"> {
  const res = await attempt(() => api.instances[":id"].$get({ param: { id } }));
  if (res === "unreachable") return "failed";
  if (res.status === 404) return "missing";
  return res.ok ? ((await res.json()) as InstanceView) : "failed";
}

/** Every Instance's live Status, or "failed" when Kankyō couldn't answer. */
export async function loadStatuses(): Promise<StatusesResponse | "failed"> {
  const res = await attempt(() => api.statuses.$get());
  return res !== "unreachable" && res.ok ? ((await res.json()) as StatusesResponse) : "failed";
}
