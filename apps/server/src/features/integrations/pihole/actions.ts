/**
 * What each Pi-hole Action sends (spec). The minutes-to-seconds conversion lives here and only
 * here: nothing else in Kankyō knows that Pi-hole's timer counts seconds. Parameters arrive
 * already checked against the Action's declared schema in @kankyo/core.
 */
export interface PiholeCall {
  method: "POST";
  path: string;
  body: Record<string, unknown>;
}

export const PIHOLE_ACTIONS: Record<string, (params: Record<string, unknown>) => PiholeCall> = {
  pause_blocking: (params) => ({
    method: "POST",
    path: "/api/dns/blocking",
    body: { blocking: false, timer: (params.duration_minutes as number) * 60 },
  }),
  resume_blocking: () => ({ method: "POST", path: "/api/dns/blocking", body: { blocking: true, timer: null } }),
};
