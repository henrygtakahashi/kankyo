const integer = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const clock = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });

export const formatCount = (n: number) => integer.format(n);
export const formatPercent = (n: number) => oneDecimal.format(n);
export const formatClock = (ms: number) => clock.format(ms);

/** "12 s ago", "4 min ago", "2 h ago" */
export function formatAge(seconds: number): string {
  if (seconds < 60) return `${Math.max(0, Math.floor(seconds))} s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  return `${Math.floor(seconds / 3600)} h ago`;
}

/** The same age in full words, for screen readers: "12 seconds ago", "1 minute ago", "2 hours ago". */
export function formatAgeSpoken(seconds: number): string {
  const [n, unit] =
    seconds < 60 ? [Math.max(0, Math.floor(seconds)), "second"] : seconds < 3600 ? [Math.floor(seconds / 60), "minute"] : [Math.floor(seconds / 3600), "hour"];
  return `${n} ${unit}${n === 1 ? "" : "s"} ago`;
}

/** "6:52" */
export function formatRemaining(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
