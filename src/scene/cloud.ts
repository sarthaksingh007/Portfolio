// Reads public/data/nyaya-cloud.bin and prepares what the shader needs:
// positions turned to face the camera, the draw set, and the pipeline layouts.

export interface CloudQuestion {
  query: [number, number, number];
  hits: number[];
  sources: Record<string, number>;
  cluster: number;
}

export interface CloudMeta {
  count: number;
  total_embedded: number;
  clusters: { id: number; label: string; count: number }[];
  questions: Record<string, CloudQuestion>;
}

export interface Lattice {
  /** Size of one paragraph cell, world units. */
  cell: number;
  /** Half extent of the whole lattice. */
  halfW: number;
  halfH: number;
}

export interface Cloud {
  /** Points in the file. Slot `n` of every array is the question itself. */
  n: number;
  /** Display-space positions, 3 per point. */
  pos: Float32Array;
  /** Lattice tile centre (xy) and stack centre (zw), 4 per point. */
  layout: Float32Array;
  /** cluster, slot in its judgment, state for the previous question, state now; 4 per point. */
  state: Uint8Array;
  cluster: Uint8Array;
  /** Year minus 2000; 0 means before 2000. */
  year: Uint8Array;
  judgment: Uint16Array;
  /** Indexes of the points that are drawn, in file order. */
  drawn: Uint16Array;
  /** Other drawn paragraphs of the same judgment. */
  siblings(point: number): number[];
  /** Raw file coordinates to display space. */
  toDisplay(p: readonly number[]): [number, number, number];
  /** Recompute tiles and stacks for a stage of this width / height. */
  layoutFor(aspect: number): Lattice;
}

const SCALE = 1.25 / 32767;
const TILE_COLS = 4;
const TILE_ROWS = 3;
const TILE_SLOTS = TILE_COLS * TILE_ROWS;
const STACK_DEPTH = 2.2;

/** Principal axes of the cloud (rows, widest first), by Jacobi rotation of the covariance. */
function principalAxes(pos: Float32Array, n: number, mean: number[]): number[][] {
  const c = [0, 0, 0, 0, 0, 0]; // xx xy xz yy yz zz
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3]! - mean[0]!;
    const y = pos[i * 3 + 1]! - mean[1]!;
    const z = pos[i * 3 + 2]! - mean[2]!;
    c[0]! += x * x; c[1]! += x * y; c[2]! += x * z; c[3]! += y * y; c[4]! += y * z; c[5]! += z * z;
  }
  const a = [
    [c[0]! / n, c[1]! / n, c[2]! / n],
    [c[1]! / n, c[3]! / n, c[4]! / n],
    [c[2]! / n, c[4]! / n, c[5]! / n],
  ];
  const v = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  for (let sweep = 0; sweep < 24; sweep++) {
    for (const [p, q] of [[0, 1], [0, 2], [1, 2]] as const) {
      if (Math.abs(a[p]![q]!) < 1e-12) continue;
      const theta = (a[q]![q]! - a[p]![p]!) / (2 * a[p]![q]!);
      const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
      const cos = 1 / Math.sqrt(t * t + 1);
      const sin = t * cos;
      for (let k = 0; k < 3; k++) {
        const akp = a[k]![p]!, akq = a[k]![q]!;
        a[k]![p] = cos * akp - sin * akq;
        a[k]![q] = sin * akp + cos * akq;
      }
      for (let k = 0; k < 3; k++) {
        const apk = a[p]![k]!, aqk = a[q]![k]!;
        a[p]![k] = cos * apk - sin * aqk;
        a[q]![k] = sin * apk + cos * aqk;
      }
      for (let k = 0; k < 3; k++) {
        const vkp = v[k]![p]!, vkq = v[k]![q]!;
        v[k]![p] = cos * vkp - sin * vkq;
        v[k]![q] = sin * vkp + cos * vkq;
      }
    }
  }
  const order = [0, 1, 2].sort((i, j) => a[j]![j]! - a[i]![i]!);
  const axes = order.map((i) => [v[0]![i]!, v[1]![i]!, v[2]![i]!]);
  // Fixed signs, so the picture is the same on every load; third axis keeps it right-handed.
  for (const axis of axes.slice(0, 2)) {
    const lead = axis.reduce((m, x) => (Math.abs(x) > Math.abs(m) ? x : m), 0);
    if (lead < 0) for (let k = 0; k < 3; k++) axis[k] = -axis[k]!;
  }
  const [x, y] = axes as [number[], number[]];
  axes[2] = [x[1]! * y[2]! - x[2]! * y[1]!, x[2]! * y[0]! - x[0]! * y[2]!, x[0]! * y[1]! - x[1]! * y[0]!];
  return axes;
}

export function buildCloud(bin: ArrayBuffer, meta: CloudMeta, maxPoints: number): Cloud {
  const n = meta.count;
  if (bin.byteLength < n * 10) throw new Error('point cloud file is shorter than its description');
  const raw = new Int16Array(bin, 0, n * 3);
  const cluster = new Uint8Array(bin, n * 6, n);
  const year = new Uint8Array(bin, n * 7, n);
  const judgment = new Uint16Array(bin, n * 8, n);

  // Centre the cloud and turn its widest face to the camera.
  const file = new Float32Array(n * 3);
  const mean = [0, 0, 0];
  for (let i = 0; i < n * 3; i++) {
    file[i] = raw[i]! * SCALE;
    mean[i % 3]! += file[i]! / n;
  }
  const axes = principalAxes(file, n, mean);
  const toDisplay = (p: readonly number[]): [number, number, number] => {
    const d = [p[0]! - mean[0]!, p[1]! - mean[1]!, p[2]! - mean[2]!];
    return axes.map((axis) => axis[0]! * d[0]! + axis[1]! * d[1]! + axis[2]! * d[2]!) as [number, number, number];
  };
  const pos = new Float32Array((n + 1) * 3);
  for (let i = 0; i < n; i++) pos.set(toDisplay([file[i * 3]!, file[i * 3 + 1]!, file[i * 3 + 2]!]), i * 3);

  // The file is shuffled, so a prefix is a fair subsample. Paragraphs that a recorded
  // question hits or cites are always kept.
  const keep = new Uint8Array(n);
  const prefix = Math.min(n, maxPoints);
  keep.fill(1, 0, prefix);
  if (prefix < n) {
    for (const q of Object.values(meta.questions)) {
      for (const i of q.hits) keep[i] = 1;
      for (const i of Object.values(q.sources)) keep[i] = 1;
    }
  }
  let count = 0;
  for (let i = 0; i < n; i++) count += keep[i]!;
  const drawn = new Uint16Array(count);
  for (let i = 0, k = 0; i < n; i++) if (keep[i]) drawn[k++] = i;

  // Drawn paragraphs grouped by judgment, oldest judgment first.
  const groups = new Map<number, number[]>();
  for (const i of drawn) {
    const j = judgment[i]!;
    const list = groups.get(j);
    if (list) list.push(i);
    else groups.set(j, [i]);
  }
  const order = [...groups.keys()].sort((p, q) => year[groups.get(p)![0]!]! - year[groups.get(q)![0]!]! || p - q);

  const state = new Uint8Array((n + 1) * 4);
  for (let i = 0; i < n; i++) state[i * 4] = cluster[i]!;
  state[n * 4 + 3] = 3;
  let tiles = 0;
  for (const j of order) {
    const list = groups.get(j)!;
    list.forEach((i, slot) => (state[i * 4 + 1] = slot));
    tiles += Math.ceil(list.length / TILE_SLOTS);
  }

  const layout = new Float32Array((n + 1) * 4);
  const layoutFor = (aspect: number): Lattice => {
    // Tiles of 4 x 3 cells with one empty cell between them, filling a sheet of this aspect.
    const pitchX = TILE_COLS + 1;
    const pitchY = TILE_ROWS + 1;
    const cols = Math.max(1, Math.ceil(Math.sqrt((tiles * aspect * pitchY) / pitchX)));
    const rows = Math.ceil(tiles / cols);
    const halfH = 0.78;
    const cell = (2 * halfH) / (rows * pitchY);
    const halfW = (cols * pitchX * cell) / 2;
    let tile = 0;
    for (const j of order) {
      const list = groups.get(j)!;
      const first = tile;
      const centre = (t: number): [number, number] => [
        ((t % cols) + 0.5) * pitchX * cell - halfW,
        halfH - (Math.floor(t / cols) + 0.5) * pitchY * cell,
      ];
      // Stacks stand on a deeper floor than the sheet, so rows of stacks stay apart when
      // the floor is seen at an angle.
      const [sx, sy] = centre(first);
      list.forEach((i, slot) => {
        const [tx, ty] = centre(first + Math.floor(slot / TILE_SLOTS));
        layout.set([tx, ty, sx, sy * STACK_DEPTH], i * 4);
      });
      tile += Math.ceil(list.length / TILE_SLOTS);
    }
    return { cell, halfW, halfH };
  };

  return {
    n,
    pos,
    layout,
    state,
    cluster,
    year,
    judgment,
    drawn,
    siblings: (point) => (groups.get(judgment[point]!) ?? []).filter((i) => i !== point),
    toDisplay,
    layoutFor,
  };
}

/**
 * Draw order for one question: plain points first, then its hits, then the cited
 * paragraphs, then the question itself, so the marked ones are never painted over.
 * Also writes the per-point state (previous question -> this one).
 */
export function markQuestion(cloud: Cloud, question: CloudQuestion | null, index: Uint16Array): void {
  const { n, state, drawn } = cloud;
  for (let i = 0; i < n; i++) {
    state[i * 4 + 2] = state[i * 4 + 3]!;
    state[i * 4 + 3] = 0;
  }
  if (question) {
    for (const i of question.hits) state[i * 4 + 3] = 1;
    for (const i of Object.values(question.sources)) state[i * 4 + 3] = 2;
    cloud.pos.set(cloud.toDisplay(question.query), n * 3);
  }
  let k = 0;
  for (let level = 0; level < 3; level++) {
    for (const i of drawn) if (state[i * 4 + 3] === level) index[k++] = i;
  }
  index[k] = n;
}
