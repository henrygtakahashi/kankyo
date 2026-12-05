import { copy } from "../lib/copy";

export function Lockup() {
  return (
    <span className="inline-flex items-baseline gap-2 text-body font-[650] tracking-[-0.005em] no-underline">
      {copy.brand}
      <span lang="ja" aria-hidden="true" className="text-label font-normal tracking-[0.08em] text-muted">
        {copy.brandJa}
      </span>
    </span>
  );
}
