/**
 * Build-time view of public/data/nyaya-cloud.json, the description of the point cloud
 * that the scene draws. The components read it so every caption states what the file states.
 */
import raw from '../../public/data/nyaya-cloud.json';

export interface CloudCluster {
  id: number;
  label: string;
  terms: string[];
  count: number;
  centroid: [number, number, number];
}

export interface CloudQuestion {
  /** Position of the question itself in the projected space. */
  query: [number, number, number];
  /** Point indexes of its nearest paragraphs. */
  hits: number[];
  /** Citation id ("S1") to point index. */
  sources: Record<string, number>;
  cluster: number;
}

export interface CloudMeta {
  count: number;
  total_embedded: number;
  total_judgments: number;
  judgments_in_sample: number;
  projection: string;
  sample_note: string;
  cluster_note: string;
  clusters: CloudCluster[];
  questions: Record<string, CloudQuestion>;
}

export function cloudMeta(): CloudMeta {
  return raw as unknown as CloudMeta;
}

export const formatInt = (n: number) => n.toLocaleString('en-US');

/**
 * A question whose position is practically the same as another one's (the Hindi and
 * English versions of one question). Returns the other id and how many hits they share,
 * or null when no other question is that close.
 */
export function twinOf(id: string, meta: CloudMeta): { id: string; shared: number; distance: number } | null {
  const me = meta.questions[id];
  if (!me) return null;
  // 0.02 is 1% of the cloud's width; unrelated questions are 0.3 or more apart.
  const LIMIT = 0.02;
  let best: { id: string; shared: number; distance: number } | null = null;
  for (const [otherId, other] of Object.entries(meta.questions)) {
    if (otherId === id) continue;
    const distance = Math.hypot(...me.query.map((v, i) => v - (other.query[i] ?? 0)));
    if (distance > LIMIT || (best && best.distance <= distance)) continue;
    const mine = new Set(me.hits);
    best = { id: otherId, distance, shared: other.hits.filter((h) => mine.has(h)).length };
  }
  return best;
}
