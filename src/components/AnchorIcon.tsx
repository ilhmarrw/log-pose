/** Inline anchor drawn in currentColor; the ⚓ glyph renders as a colour emoji on most platforms and ignores the ink colours. */
export default function AnchorIcon() {
  return (
    <svg viewBox="0 0 24 24" className="inline-block size-[1em] align-[-0.125em]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="5" r="3" />
      <path d="M12 22V8M5 12H2a10 10 0 0 0 20 0h-3" />
    </svg>
  )
}
