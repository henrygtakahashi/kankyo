/**
 * The drawn shapes that carry a state as much as colour does (DESIGN.md, Shapes): a filled dot
 * (ok), a crossed square (down, unreachable), a triangle with a bar (rejected, refused), a dashed
 * ring (unknown, checking). One stroke weight; colour comes from the surrounding text.
 */
export type GlyphShape = "dot" | "crossed-square" | "triangle" | "dashed-ring";

export function StatusGlyph({ shape }: { shape: GlyphShape }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      {shape === "dot" && <circle cx="6" cy="6" r="4" fill="currentColor" />}
      {shape === "crossed-square" && (
        <path d="M1.5 1.5h9v9h-9zM3.5 3.5l5 5M8.5 3.5l-5 5" fill="none" stroke="currentColor" strokeWidth="1.4" />
      )}
      {shape === "triangle" && (
        <>
          <path d="M6 1.2 11 10.5H1Z" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M6 4.6v2.6M6 8.6v.2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </>
      )}
      {shape === "dashed-ring" && (
        <circle cx="6" cy="6" r="4.3" fill="none" stroke="currentColor" strokeWidth="1.3" strokeDasharray="2 1.7" />
      )}
    </svg>
  );
}
