/**
 * Deterministically derives a 32-bit unsigned integer from an entry's id
 * (FNV-1a). Stored on the row at insert time rather than recomputed on every
 * render, so an entry's visual contribution never shifts even if this
 * function's implementation later changes.
 */
export function deriveSeed(id: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}
