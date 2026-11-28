/**
 * Parser for the figure notation used in src/data/site.ts.
 *   '12{s} -> <1{s}'   => [12][s] arrow [<1][s]
 *   '50M+ {rows/day}'  => [50M+] gap [rows/day]
 */

export interface FigurePart {
  kind: 'num' | 'unit';
  text: string;
  /** A space stood before / after this part in the source string. */
  gapBefore: boolean;
  gapAfter: boolean;
}

export interface FigureSide {
  parts: FigurePart[];
}

export interface ParsedFigure {
  /** One side for a plain figure, two for "from -> to". */
  sides: FigureSide[];
  /** Plain reading, e.g. "12s to <1s". */
  text: string;
}

export interface CountSplit {
  before: string;
  digits: string;
  after: string;
  target: number;
}

function parseSide(src: string): FigureSide {
  const parts: FigurePart[] = [];
  const re = /\{([^}]*)\}|([^{}]+)/g;
  let m: RegExpExecArray | null;
  let pendingGap = false;
  while ((m = re.exec(src)) !== null) {
    const raw = m[1] ?? m[2] ?? '';
    const text = raw.trim();
    if (!text) {
      // Only a space between two parts, as in '<2{s} {p95}'.
      pendingGap = raw.length > 0;
      continue;
    }
    parts.push({
      kind: m[1] !== undefined ? 'unit' : 'num',
      text,
      gapBefore: pendingGap || /^\s/.test(raw),
      gapAfter: /\s$/.test(raw),
    });
    pendingGap = false;
  }
  // A gap belongs to both neighbours; mirror it so CSS only needs "gap before".
  for (let i = 1; i < parts.length; i++) {
    const prev = parts[i - 1]!;
    const cur = parts[i]!;
    if (prev.gapAfter) cur.gapBefore = true;
  }
  if (parts[0]) parts[0].gapBefore = false;
  return { parts };
}

export function parseFigure(src: string): ParsedFigure {
  const sides = src.split(/\s*->\s*/).map(parseSide);
  const text = src.replace(/[{}]/g, '').replace(/\s*->\s*/g, ' to ').replace(/\s+/g, ' ').trim();
  return { sides, text };
}

/** Split "35,000+" into the number that counts up and what stays around it. */
export function splitCount(text: string): CountSplit | null {
  const m = /\d[\d,]*/.exec(text);
  if (!m) return null;
  const digits = m[0];
  const target = Number(digits.replace(/,/g, ''));
  if (!Number.isFinite(target) || target <= 0) return null;
  return {
    before: text.slice(0, m.index),
    digits,
    after: text.slice(m.index + digits.length),
    target,
  };
}
