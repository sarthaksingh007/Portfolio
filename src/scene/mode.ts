/**
 * How much of the scene this visitor gets.
 *
 *   off   no canvas at all: no WebGL2, Save-Data on, or prefers-reduced-data.
 *         The instrument keeps its poster image.
 *   still the live scene, but nothing moves on its own: no idle rotation and
 *         no fly animations (prefers-reduced-motion).
 *   live  the full scene.
 */
export type Mode = 'off' | 'still' | 'live';

export function detectMode(): Mode {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData === true) return 'off';
  if (window.matchMedia('(prefers-reduced-data: reduce)').matches) return 'off';
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return 'off';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    return 'off';
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'still' : 'live';
}

/** Phones and other small or low-memory devices draw a subsample and a lower pixel ratio. */
export function isWeakDevice(): boolean {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const small = window.matchMedia('(max-width: 860px)').matches;
  return small || (memory !== undefined && memory < 4);
}
