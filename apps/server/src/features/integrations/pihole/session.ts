import type { DataPointValues, StatusValue } from "@kankyo/core";
import { z } from "zod";
import { OutboundError, outbound } from "../../../shared/http/outbound.js";

/** Where one Pi-hole is and how to log in, read fresh for every call. */
export interface PiholeTarget {
  url: string;
  /** The decrypted app password; asked for only when a login is needed. */
  password: () => string;
  pin: string | null;
  timeoutMs: number;
}

/** What one read found. `down` covers no answer, a timeout and a pinned certificate that changed. */
export type ReadResult =
  | { status: "ok"; values: DataPointValues }
  | { status: "down"; detail?: "certificate_changed" }
  | { status: "auth_error" };

const loginSchema = z.object({ session: z.object({ valid: z.boolean(), sid: z.string().nullable() }) });
const blockingSchema = z.object({ blocking: z.string(), timer: z.number().nullable().optional() });
const summarySchema = z.object({ queries: z.object({ total: z.number(), percent_blocked: z.number() }) });

class Rejected extends Error {}
class NoAnswer extends Error {}

/**
 * One Pi-hole session for one Instance (spec, SID handling): a single SID kept in memory and
 * reused by every read. A call answered 401 logs in again once and is retried once; a second
 * 401, or a login refused, means the Credential is rejected. The SID only ever travels in the
 * X-FTL-SID header, and is never logged or returned.
 */
export class PiholeSession {
  #sid: string | undefined;
  #target: PiholeTarget | undefined;

  async read(target: PiholeTarget): Promise<ReadResult> {
    this.#target = target;
    try {
      const [blocking, summary] = [
        blockingSchema.parse(await this.#get("/api/dns/blocking")),
        summarySchema.parse(await this.#get("/api/stats/summary")),
      ];
      return {
        status: "ok",
        values: {
          blocking_status: blockingValue(blocking),
          queries_total: summary.queries.total,
          percent_blocked: summary.queries.percent_blocked,
        },
      };
    } catch (error) {
      if (error instanceof Rejected) return { status: "auth_error" };
      if (error instanceof OutboundError && error.kind === "pin_mismatch") return { status: "down", detail: "certificate_changed" };
      // No answer, a refused certificate, or an answer that isn't Pi-hole's.
      if (error instanceof NoAnswer || error instanceof OutboundError || error instanceof z.ZodError) return { status: "down" };
      throw error;
    }
  }

  /** Ends the session on the Pi-hole, if there is one. Never throws. */
  async logout(): Promise<void> {
    const sid = this.#sid;
    const target = this.#target;
    this.#sid = undefined;
    if (!sid || !target) return;
    await this.#call(target, "DELETE", "/api/auth", { "x-ftl-sid": sid }).catch(() => undefined);
  }

  async #get(path: string): Promise<unknown> {
    const target = this.#target!;
    this.#sid ??= await this.#login(target);
    let res = await this.#call(target, "GET", path, { "x-ftl-sid": this.#sid });
    if (res.status === 401) {
      // Expired: one new login, one retry.
      this.#sid = await this.#login(target);
      res = await this.#call(target, "GET", path, { "x-ftl-sid": this.#sid });
      if (res.status === 401) {
        this.#sid = undefined;
        throw new Rejected();
      }
    }
    if (res.status !== 200) throw new NoAnswer();
    return parse(res.text);
  }

  async #login(target: PiholeTarget): Promise<string> {
    const res = await this.#call(
      target,
      "POST",
      "/api/auth",
      { "content-type": "application/json" },
      JSON.stringify({ password: target.password() }),
    );
    if (res.status === 401) throw new Rejected();
    if (res.status !== 200) throw new NoAnswer();
    const { session } = loginSchema.parse(parse(res.text));
    if (!session.valid || session.sid === null) throw new Rejected();
    return session.sid;
  }

  #call(target: PiholeTarget, method: string, path: string, headers: Record<string, string>, body?: string) {
    return outbound({
      url: new URL(path, target.url),
      method,
      headers,
      ...(body === undefined ? {} : { body }),
      pin: target.pin,
      timeoutMs: target.timeoutMs,
    });
  }
}

/**
 * Pi-hole's blocking state as a status value. A disabled state with a timer is a pause, with the
 * seconds it had left; anything Pi-hole reports outside enabled or disabled is unknown (spec).
 */
function blockingValue({ blocking, timer }: z.infer<typeof blockingSchema>): StatusValue {
  if (blocking === "enabled") return { value: "enabled" };
  if (blocking === "disabled") return typeof timer === "number" && timer > 0 ? { value: "paused", remainingSeconds: timer } : { value: "disabled" };
  return { value: "unknown" };
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new NoAnswer();
  }
}
