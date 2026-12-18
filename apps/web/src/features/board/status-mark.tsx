import { Badge } from "@/components/ui/badge";
import { StatusGlyph, type GlyphShape } from "../../components/status-glyph";
import type { Status } from "./view";

/** The words for each Status, in the mark, the age line and the Actions' reasons. */
export const STATUS_TEXT: Record<Status, string> = {
  ok: "ok",
  down: "down",
  auth_error: "invalid password",
  unknown: "checking…",
};

const STATUS_TONE = { ok: "ok", down: "danger", auth_error: "danger", unknown: "muted" } as const;

const STATUS_SHAPE: Record<Status, GlyphShape> = { ok: "dot", down: "crossed-square", auth_error: "triangle", unknown: "dashed-ring" };

/** Shape carries the status as much as colour does: dot, crossed square, triangle, dashed ring. */
export function StatusMark({ status }: { status: Status }) {
  return (
    <Badge tone={STATUS_TONE[status]} data-status={status}>
      <StatusGlyph shape={STATUS_SHAPE[status]} />
      {STATUS_TEXT[status]}
    </Badge>
  );
}
