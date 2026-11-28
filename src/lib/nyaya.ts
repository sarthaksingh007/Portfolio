/**
 * Types and build-time helpers for the recorded Nyaya Search answers
 * (src/data/nyaya-demo.json). Only caseTitle() also runs in the browser,
 * for the tooltips of the embedding scene.
 */

export interface DemoSource {
  id: string;
  title: string;
  year: number | null;
  citation: string | null;
  para_no: string | null;
  page: number | null;
  snippet: string;
  /** Index into the stage 2 point cloud. Not used by the page itself. */
  point?: number;
}

export interface DemoProblem {
  type: string;
  text: string;
}

export interface DemoChecks {
  valid_citations: number;
  invalid_citations: number;
  problems: DemoProblem[];
}

export interface DemoQuestion {
  id: string;
  /** Area of law, e.g. "Constitutional law". */
  topic?: string | null;
  question: string;
  /** "answered": citations and quotes verified in code. "unverified": a quote was not found word for word. */
  status: string;
  answer: string;
  /** Null when the recording has no timings that represent the deployed service. */
  timings?: { search_ms?: number | null; llm_ms?: number | null; total_ms?: number | null } | null;
  /** Time for the same question served from the Redis answer cache. */
  cached_ms?: number | null;
  checks?: DemoChecks | null;
  sources: DemoSource[];
  /** Indexes into the stage 2 point cloud. Not used by the page itself. */
  hits?: number[];
}

export interface Demo {
  placeholder?: boolean;
  recorded_at: string | null;
  note: string | null;
  model: string | null;
  questions: DemoQuestion[];
}

// ------------------------------------------------------------ answer text

export type Inline =
  | { t: 'text'; v: string }
  | { t: 'strong'; c: Inline[] }
  | { t: 'cite'; id: string; known: boolean };

export type Block =
  | { t: 'p'; lines: Inline[][] }
  | { t: 'ol'; items: { n: number; c: Inline[] }[] }
  | { t: 'ul'; items: Inline[][] };

const CITE = /\[\s*(S\d+(?:\s*[,;]\s*S\d+)*)\s*\]/g;

function parseCites(text: string, known: Set<string>): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const m of text.matchAll(CITE)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ t: 'text', v: text.slice(last, at) });
    for (const id of (m[1] ?? '').split(/\s*[,;]\s*/)) {
      out.push({ t: 'cite', id, known: known.has(id) });
    }
    last = at + m[0].length;
  }
  if (last < text.length) out.push({ t: 'text', v: text.slice(last) });
  return out;
}

/** Inline markdown: **bold** and [S1] markers. Anything else is plain text. */
export function parseInline(text: string, known: Set<string>): Inline[] {
  const out: Inline[] = [];
  const bold = /\*\*(.+?)\*\*/g;
  let last = 0;
  for (const m of text.matchAll(bold)) {
    const at = m.index ?? 0;
    if (at > last) out.push(...parseCites(text.slice(last, at), known));
    out.push({ t: 'strong', c: parseCites(m[1] ?? '', known) });
    last = at + m[0].length;
  }
  if (last < text.length) out.push(...parseCites(text.slice(last), known));
  return out;
}

/** Paragraphs, line breaks, numbered and bulleted lists. */
export function parseAnswer(src: string, known: Set<string>): Block[] {
  const blocks: Block[] = [];
  let para: Inline[][] = [];
  let ol: { n: number; c: Inline[] }[] = [];
  let ul: Inline[][] = [];

  const flush = () => {
    if (para.length) blocks.push({ t: 'p', lines: para });
    if (ol.length) blocks.push({ t: 'ol', items: ol });
    if (ul.length) blocks.push({ t: 'ul', items: ul });
    para = [];
    ol = [];
    ul = [];
  };

  for (const rawLine of src.replace(/\r\n?/g, '\n').split('\n')) {
    const line = rawLine.trim();
    if (!line) {
      // A blank line between numbered items keeps them in one list.
      if (!ol.length) flush();
      continue;
    }
    const num = /^(\d{1,2})[.)]\s+(.*)$/.exec(line);
    const bullet = /^[-*•]\s+(.*)$/.exec(line);
    if (num) {
      if (para.length || ul.length) flush();
      ol.push({ n: Number(num[1]), c: parseInline(num[2] ?? '', known) });
    } else if (bullet) {
      if (para.length || ol.length) flush();
      ul.push(parseInline(bullet[1] ?? '', known));
    } else {
      if (ol.length || ul.length) flush();
      para.push(parseInline(line, known));
    }
  }
  flush();
  return blocks;
}

/**
 * First sentence of an answer as plain text: no bold marks, no [S1] markers.
 * A lead-in that ends in a colon before a list counts as the sentence.
 */
export function firstSentence(answer: string): string {
  const first = answer.replace(/\r\n?/g, '\n').split(/\n\s*\n/)[0] ?? '';
  const plain = first
    .replace(CITE, '')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:।])/g, '$1')
    .trim();
  // A full stop, question mark or danda that ends the text or is followed by a space and
  // a capital, quote or Devanagari letter. Single letters and "v." do not end a sentence.
  const end = /(?<!\b(?:v|vs|no|art|sec|dr|mr|ltd|co|[A-Z]))[.?!।](?=$|\s+[A-Z“"‘'(\u0900-\u097F])/u.exec(plain);
  return end ? plain.slice(0, end.index + 1) : plain;
}

// ------------------------------------------------------------ small helpers

const DEVANAGARI = /[ऀ-ॿ]/;

/** BCP 47 tag for text that is mostly Devanagari, so the browser picks a Hindi font. */
export function langOf(text: string): 'hi' | undefined {
  const letters = text.replace(/[\s\d\p{P}]/gu, '');
  if (!letters) return undefined;
  const dev = [...letters].filter((ch) => DEVANAGARI.test(ch)).length;
  return dev / letters.length > 0.3 ? 'hi' : undefined;
}

const SMALL = new Set(['of', 'and', 'the', 'in', 'on', 'for', 'to', 'by', 'at', 'with', 'through', 'from', 'a', 'an', 'or']);
const SHORT_FORMS: Record<string, string> = {
  ors: 'Ors.',
  anr: 'Anr.',
  ltd: 'Ltd.',
  pvt: 'Pvt.',
  co: 'Co.',
  corpn: 'Corpn.',
  govt: 'Govt.',
  etc: 'etc.',
  dr: 'Dr.',
  mr: 'Mr.',
  mrs: 'Mrs.',
  smt: 'Smt.',
  lrs: 'LRs.',
  lr: 'LR',
};
/** Kept in capitals. Extend when a recorded title needs it. */
const ACRONYMS = new Set([
  'NCT', 'CBI', 'UOI', 'SEBI', 'RBI', 'LIC', 'UP', 'MP', 'AP', 'HP', 'UT', 'IPC', 'CRPC', 'CPC', 'NDPS',
  'PUCL', 'ADM', 'CIT', 'ITO', 'DDA', 'MCD', 'BCCI', 'ONGC', 'BSNL', 'SBI', 'NHAI', 'ED', 'NIA', 'AIIMS',
  'ABG', 'IBC', 'GST', 'NCLT', 'NCLAT',
  'II', 'III', 'IV', 'VI', 'VII', 'VIII', 'IX',
]);

function caseWord(word: string, first: boolean): string {
  if (/^M\/S\.?$/i.test(word)) return word.endsWith('.') ? 'M/s.' : 'M/s';
  // Initials such as "K.S." or "U.P." stay in capitals.
  if (/^(?:[A-Za-z]\.){1,}[A-Za-z]?\.?$/.test(word)) return word.toUpperCase();
  const m = /^([^A-Za-z0-9]*)([A-Za-z0-9'’]+)([^A-Za-z0-9]*)$/.exec(word);
  if (!m) return word;
  const [, lead = '', core = '', tail = ''] = m;
  const lower = core.toLowerCase();
  if (SHORT_FORMS[lower]) return lead + SHORT_FORMS[lower] + tail.replace(/^\./, '');
  if (ACRONYMS.has(core.toUpperCase())) return lead + core.toUpperCase() + tail;
  if (!first && SMALL.has(lower)) return lead + lower + tail;
  return lead + lower.charAt(0).toUpperCase() + lower.slice(1) + tail;
}

/**
 * "JANHIT ABHIYAN versus UNION OF INDIA" -> "Janhit Abhiyan v. Union of India".
 * Titles that are not shouting are left alone apart from the "v." between parties.
 */
export function caseTitle(raw: string): string {
  const cleaned = raw.replace(/&(?=\S)/g, '& ').replace(/\s+/g, ' ').trim();
  const withV = cleaned.replace(/\s+(?:versus|vs\.?|v\/s\.?|v\.?)\s+/gi, ' v. ');
  const letters = withV.replace(/[^A-Za-z]/g, '');
  const upper = letters.replace(/[^A-Z]/g, '').length;
  const shouting = letters.length > 0 && upper / letters.length > 0.6;
  if (!shouting) return withV;
  return withV
    .split(' v. ')
    .map((party) =>
      party
        .split(' ')
        .map((w, i) =>
          w
            .split('-')
            .map((piece, j) => caseWord(piece, i === 0 && j === 0))
            .join('-'),
        )
        .join(' '),
    )
    .join(' v. ');
}

export function formatMs(ms: number): string {
  return `${Math.round(ms).toLocaleString('en-US')} ms`;
}

export interface Timing {
  search: number | null;
  llm: number | null;
  total: number | null;
  /** total - search - llm, when all three are known. */
  other: number;
  cached: number | null;
}

/** Timings of one answer, or null when there is nothing real to show. */
export function timingOf(q: DemoQuestion): Timing | null {
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);
  const search = num(q.timings?.search_ms);
  const llm = num(q.timings?.llm_ms);
  const total = num(q.timings?.total_ms);
  const cached = num(q.cached_ms);
  if (search === null && llm === null && total === null && cached === null) return null;
  const other = search !== null && llm !== null && total !== null ? Math.max(0, total - search - llm) : 0;
  return { search, llm, total, other, cached };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-11-27" -> "27 Nov 2026". Anything else is returned unchanged. */
export function formatDate(iso: string | null): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  if (!m) return iso ?? '';
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1] ?? ''} ${m[1]}`;
}

/** Safe fragment for ids and CSS selectors. */
export function slug(id: string): string {
  return id.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';
}

/** Where in the judgment a source sits: paragraph when known, else the page. */
export function locator(s: DemoSource): string {
  if (s.para_no !== null && s.para_no !== undefined && String(s.para_no).trim() !== '') {
    return `para ${String(s.para_no).trim()}`;
  }
  if (s.page !== null && s.page !== undefined) return `page ${s.page}`;
  return '';
}

/** Badge text for the code checker's verdict on one answer. */
export function verdict(q: DemoQuestion): { flagged: boolean; text: string } {
  const checks = q.checks ?? null;
  const problems = checks?.problems ?? [];
  const valid = checks?.valid_citations;
  const invalid = checks?.invalid_citations ?? 0;
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const flagged = q.status !== 'answered' || problems.length > 0 || invalid > 0;

  if (!flagged) {
    return {
      flagged,
      text:
        valid !== undefined
          ? `Checked in code: ${plural(valid, 'citation', 'citations')} valid, quotes verified`
          : 'Checked in code: citations valid, quotes verified',
    };
  }
  const quotes = problems.filter((p) => p.type === 'unverified_quote').length;
  const other = problems.length - quotes;
  const bits: string[] = [];
  if (quotes) bits.push(`${plural(quotes, 'quote', 'quotes')} not found word for word`);
  if (other) bits.push(plural(other, 'other problem', 'other problems'));
  if (invalid) bits.push(plural(invalid, 'invalid citation', 'invalid citations'));
  return {
    flagged,
    text: `Flagged by the checker: ${bits.length ? bits.join(', ') : `status "${q.status}"`}`,
  };
}
