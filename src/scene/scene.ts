// The one three.js scene of the page: the paragraph embeddings of Nyaya Search as a
// point cloud on the fixed canvas behind everything. It docks into anchors in the page
// (hero, embedding window, warehouse strip), follows them while the page scrolls, and
// turns into a dim backdrop where there is no anchor. One to three draw calls a frame:
// the points, the lines, and the points again for the small map of a question in focus.

import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DynamicDrawUsage,
  LineSegments,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from 'three';
import { caseTitle } from '../lib/nyaya';
import { ui, type UiState } from '../scripts/instrument';
import { Tween, clamp, easeInOut, easeOut, lerp } from './anim';
import { buildCloud, markQuestion, type CloudMeta, type CloudQuestion, type Lattice } from './cloud';
import { isWeakDevice, type Mode } from './mode';
import { AMBER, BLUE, CLUSTER_COLORS, NEUTRAL } from './palette';
import { LINES_FRAG, LINES_VERT, POINTS_FRAG, POINTS_VERT } from './shaders';

export interface SceneInput {
  canvas: HTMLCanvasElement;
  mode: Exclude<Mode, 'off'>;
  bin: ArrayBuffer;
  meta: CloudMeta;
}

type DockName = 'hero' | 'instrument' | 'strip' | 'ambient';

/** Where the cloud sits on screen: centre, diameter, clip rectangle, brightness. CSS pixels. */
interface Pose {
  cx: number;
  cy: number;
  size: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  bright: number;
}

/** What the camera looks at. `r` is the world radius that fills the pose's diameter. */
interface View {
  tx: number;
  ty: number;
  tz: number;
  r: number;
  yaw: number;
  pitch: number;
  /** 1: the slow idle turn applies. 0: the layout faces the camera squarely. */
  spin: number;
  slab: number;
}

const FOV = 22;
const TAN = Math.tan((FOV * Math.PI) / 360);
/** World radius of the whole cloud that is fitted into an anchor. */
const CLOUD_R = 0.88;
const SUBSAMPLE = 12000;
const QUESTION_LINES = 56;
const JUDGMENT_LINES = 48;
const TEXT = '#e8ebf0';

const rgb = (hex: string) =>
  new Vector3(
    parseInt(hex.slice(1, 3), 16) / 255,
    parseInt(hex.slice(3, 5), 16) / 255,
    parseInt(hex.slice(5, 7), 16) / 255,
  );

export function startScene({ canvas, mode, bin, meta }: SceneInput): void {
  const root = document.documentElement;
  const still = mode === 'still';
  // "?full" in the address draws every point on any device (the poster script uses it).
  const weak = isWeakDevice() && !new URLSearchParams(window.location.search).has('full');
  const cloud = buildCloud(bin, meta, weak ? SUBSAMPLE : meta.count);
  const N = cloud.n;
  const ms = (duration: number) => (still ? 0 : duration);

  // ------------------------------------------------------------- renderer
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, depth: false, stencil: false });
  const dpr = Math.min(window.devicePixelRatio || 1, weak ? 1.5 : 2);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  // A frame can be two passes (the cloud, then the small map), so the counters are reset by hand.
  renderer.info.autoReset = false;
  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.05, 40);
  /** Looks at the whole cloud for the small map shown while a question is in focus. */
  const mapCamera = new PerspectiveCamera(FOV, 1, 0.05, 40);

  const shared = {
    uFocus: { value: 0 },
    uCited: { value: 0 },
    uBright: { value: 0 },
    uAmber: { value: rgb(AMBER) },
    uBlue: { value: rgb(BLUE) },
  };

  const pointUniforms = {
    ...shared,
    uStage: { value: 3 },
    uStream: { value: 0 },
    uTime: { value: 0 },
    uPx: { value: 3 },
    uMinPx: { value: 1.4 * dpr },
    uDist: { value: 8 },
    uDim: { value: 0 },
    uHitMix: { value: 1 },
    uIsolate: { value: 0 },
    uCluster: { value: -1 },
    uSlab: { value: 0 },
    uSlabDepth: { value: 1 },
    uCell: { value: new Vector3(0.01, 0.01, 1) },
    uFadeRect: { value: new Vector4(-1, -1, 1, 1) },
    uFade: { value: new Vector3(0.1, 0.1, 0) },
    uStreamHalf: { value: new Vector2(3, 0.5) },
    uPalette: { value: CLUSTER_COLORS.map(rgb) },
    uNeutral: { value: rgb(NEUTRAL) },
    uText: { value: rgb(TEXT) },
  };
  const blend = {
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    blendSrcAlpha: OneFactor,
    blendDstAlpha: OneMinusSrcAlphaFactor,
  } as const;

  const geometry = new BufferGeometry();
  const posAttr = new BufferAttribute(cloud.pos, 3);
  const layoutAttr = new BufferAttribute(cloud.layout, 4);
  const stateAttr = new BufferAttribute(cloud.state, 4);
  posAttr.setUsage(DynamicDrawUsage);
  stateAttr.setUsage(DynamicDrawUsage);
  const index = new Uint16Array(cloud.drawn.length + 1);
  const indexAttr = new BufferAttribute(index, 1);
  indexAttr.setUsage(DynamicDrawUsage);
  geometry.setAttribute('position', posAttr);
  geometry.setAttribute('aLayout', layoutAttr);
  geometry.setAttribute('aMeta', stateAttr);
  geometry.setIndex(indexAttr);
  const points = new Points(
    geometry,
    new ShaderMaterial({ uniforms: pointUniforms, vertexShader: POINTS_VERT, fragmentShader: POINTS_FRAG, ...blend }),
  );
  points.frustumCulled = false;

  const lineUniforms = { ...shared, uGrow: { value: 0 }, uHover: { value: 0 } };
  const linePos = new Float32Array((QUESTION_LINES + JUDGMENT_LINES) * 6);
  const lineInfo = new Float32Array((QUESTION_LINES + JUDGMENT_LINES) * 6);
  const linePosAttr = new BufferAttribute(linePos, 3);
  const lineInfoAttr = new BufferAttribute(lineInfo, 3);
  linePosAttr.setUsage(DynamicDrawUsage);
  lineInfoAttr.setUsage(DynamicDrawUsage);
  const lineGeometry = new BufferGeometry();
  lineGeometry.setAttribute('position', linePosAttr);
  lineGeometry.setAttribute('aLine', lineInfoAttr);
  const lines = new LineSegments(
    lineGeometry,
    new ShaderMaterial({ uniforms: lineUniforms, vertexShader: LINES_VERT, fragmentShader: LINES_FRAG, ...blend }),
  );
  lines.frustumCulled = false;
  lines.visible = false;
  scene.add(lines, points);

  // -------------------------------------------------------------- anchors
  const heroAnchor = document.querySelector<HTMLElement>('[data-scene-anchor="hero"]');
  const instWindow = document.querySelector<HTMLElement>('[data-scene-anchor="instrument"]');
  const instStage = instWindow?.querySelector<HTMLElement>('[data-scene-stage]') ?? instWindow;
  const stripWindow = document.querySelector<HTMLElement>('[data-scene-anchor="strip"]');
  const anchors: [DockName, HTMLElement | null | undefined][] = [
    ['hero', heroAnchor],
    ['instrument', instWindow],
    ['strip', stripWindow],
  ];
  const barHeight = () => document.querySelector<HTMLElement>('[data-bar]')?.offsetHeight ?? 56;

  let W = 1;
  let H = 1;
  let bar = 56;
  let heroBright = 1;
  let heroFit = 1;
  let heroClip = false;
  let lattice: Lattice = { cell: 0.01, halfW: 1, halfH: 0.78 };
  let latticeAspect = 0;

  const resize = () => {
    W = Math.max(1, canvas.clientWidth);
    H = Math.max(1, canvas.clientHeight);
    renderer.setSize(W, H, false);
    bar = barHeight();
    if (heroAnchor) {
      const style = getComputedStyle(heroAnchor);
      heroBright = Number(style.getPropertyValue('--cloud')) || 1;
      heroFit = Number(style.getPropertyValue('--fit')) || 1;
      heroClip = Number(style.getPropertyValue('--clip')) === 1;
    }
    const stage = instStage?.getBoundingClientRect();
    const aspect = stage && stage.height > 0 ? clamp(stage.width / stage.height, 0.6, 3) : 1.6;
    if (Math.abs(aspect - latticeAspect) > 0.08) {
      latticeAspect = aspect;
      lattice = cloud.layoutFor(aspect);
      pointUniforms.uCell.value.set(lattice.cell, lattice.cell * 0.6, lattice.halfW);
      layoutAttr.needsUpdate = true;
    }
  };

  // ----------------------------------------------------------------- state
  let dock: DockName = 'ambient';
  let state: UiState = ui.get();
  let question: CloudQuestion | null = null;
  let questionId = '';
  const pose: Pose = { cx: 0, cy: 0, size: 1, x0: 0, y0: 0, x1: 1, y1: 1, bright: 0 };
  const poseFrom: Pose = { ...pose };
  const poseTo: Pose = { ...pose };
  const glide = new Tween(1);

  const view: View = { tx: 0, ty: 0, tz: 0, r: CLOUD_R, yaw: 0, pitch: 0.16, spin: 1, slab: 0 };
  const viewFrom: View = { ...view };
  const viewTo: View = { ...view };
  const fly = new Tween(1);
  let flyBump = 0;

  const appear = new Tween(0);
  const stage = new Tween(3);
  const stream = new Tween(0);
  const focus = new Tween(0);
  const dim = new Tween(0);
  const cited = new Tween(0);
  const hitMix = new Tween(1);
  const grow = new Tween(0);
  const isolate = new Tween(0);
  const hoverLines = new Tween(0);
  const mapAmount = new Tween(0);
  const userYaw = new Tween(0);
  const userPitch = new Tween(0);
  const tweens = [glide, fly, appear, stage, stream, focus, dim, cited, hitMix, grow, isolate, hoverLines, mapAmount, userYaw, userPitch];

  let spinAngle = -0.35;
  let lastInput = -1e9;
  let dragging: { id: number; x: number; y: number; touch: boolean } | null = null;
  let scrollUntil = 0;
  let introPlayed = still;
  let intro: { start: number; step: number } | null = null;
  /** True while the scene itself moves the step (the intro), as opposed to the visitor. */
  let ownStep = false;
  const setStep = (step: number): void => {
    ownStep = true;
    ui.set({ step });
    ownStep = false;
  };
  let frames = 0;
  /** Camera distance of the main view in the current frame. */
  let viewDistance = 8;
  /** Smoothed script time of one frame (update, draw calls, tags), for measuring. */
  let scriptMs = 0;

  // ---------------------------------------------------------------- poses
  const readPose = (name: DockName, out: Pose): void => {
    out.x0 = 0;
    out.y0 = 0;
    out.x1 = W;
    out.y1 = H;
    if (name === 'hero' && heroAnchor) {
      const r = heroAnchor.getBoundingClientRect();
      out.cx = r.left + r.width / 2;
      out.cy = r.top + r.height / 2;
      out.size = Math.min(r.width, r.height) * heroFit;
      out.bright = heroBright;
      if (heroClip) {
        // One-column layout: the anchor is a band of its own and nothing is drawn outside it.
        out.x0 = r.left;
        out.y0 = r.top;
        out.x1 = r.right;
        out.y1 = r.bottom;
      }
    } else if (name === 'instrument' && instWindow && instStage) {
      const w = instWindow.getBoundingClientRect();
      const r = instStage.getBoundingClientRect();
      out.cx = r.left + r.width / 2;
      out.cy = r.top + r.height / 2;
      out.size = Math.min(r.width, r.height);
      out.x0 = w.left + 1;
      out.y0 = w.top + 1;
      out.x1 = w.right - 1;
      out.y1 = w.bottom - 1;
      out.bright = 1;
    } else if (name === 'strip' && stripWindow) {
      const r = stripWindow.getBoundingClientRect();
      out.cx = r.left + r.width / 2;
      out.cy = r.top + r.height / 2;
      out.size = r.height;
      out.x0 = r.left + 1;
      out.y0 = r.top + 1;
      out.x1 = r.right - 1;
      out.y1 = r.bottom - 1;
      out.bright = 1;
      pointUniforms.uStreamHalf.value.set((0.5 * 0.92 * r.width) / Math.max(1, r.height), 0.5 * 0.92);
    } else {
      // Backdrop: wide, centred, dim. Seen in the gutters and between sections.
      out.cx = W / 2;
      out.cy = H * 0.52;
      out.size = Math.max(W * 0.9, H * 0.9);
      out.bright = 0.26;
    }
  };

  /** The anchor that owns the cloud right now: the one that fills most of the screen. */
  const pickDock = (): DockName => {
    let best: DockName = 'ambient';
    let bestScore = 0.3;
    const room = Math.max(1, H - bar);
    for (const [name, el] of anchors) {
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0) continue;
      const visible = Math.min(r.bottom, H) - Math.max(r.top, bar);
      const score = visible / Math.min(r.height, room) + (name === dock ? 0.15 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = name;
      }
    }
    return best;
  };

  // ---------------------------------------------------------------- views
  const overview = (): View => ({ tx: 0, ty: 0, tz: 0, r: CLOUD_R, yaw: 0, pitch: 0.16, spin: 1, slab: 0 });

  const questionView = (q: CloudQuestion): View => {
    // Middle of the hits (median, so one far hit does not pull the camera away).
    const ids = [...q.hits, ...Object.values(q.sources)];
    const axis = (k: number) => {
      const values = ids.map((i) => cloud.pos[i * 3 + k]!).sort((a, b) => a - b);
      return values[values.length >> 1]!;
    };
    const [qx, qy, qz] = cloud.toDisplay(q.query);
    const c = [lerp(axis(0), qx, 0.25), lerp(axis(1), qy, 0.25), lerp(axis(2), qz, 0.25)] as const;
    const reach = ids
      .map((i) => Math.hypot(cloud.pos[i * 3]! - c[0], cloud.pos[i * 3 + 1]! - c[1], cloud.pos[i * 3 + 2]! - c[2]))
      .sort((a, b) => a - b);
    // Close enough to tell the hits apart: the group fills about two fifths of the stage. The
    // small map carries "where in the cloud", so the main view does not have to pull back for it.
    // A small stage (phones) goes a little closer, so the group of hits is as large on screen.
    const closest = 0.062 * clamp(poseTo.size / 520, 0.6, 1);
    const r = clamp(reach[Math.floor(reach.length * 0.85)]! * 2.3, closest, 0.32);
    return { tx: c[0], ty: c[1], tz: c[2], r, yaw: 0, pitch: 0.16, spin: 1, slab: 1 };
  };

  const targetView = (): View => {
    if (dock === 'strip') return { tx: 0, ty: 0, tz: 0, r: 0.5, yaw: 0, pitch: 0, spin: 0, slab: 0 };
    if (dock !== 'instrument') return overview();
    // Steps 01 and 02 are seen close enough to tell one paragraph from the next: a cell of
    // the sheet is a few pixels wide and the layout runs past the edges of the stage.
    const stageSize = Math.max(1, poseTo.size);
    const cellRadius = (px: number) => Math.min(lattice.halfH / 0.92, (stageSize * lattice.cell) / (2 * px));
    if (state.step === 1) {
      // From the front and below the sheet's normal: the sheet becomes a floor and the stacks stand on it.
      return { tx: 0, ty: 0, tz: lattice.cell * 3, r: cellRadius(5.4), yaw: 0.16, pitch: -1.0, spin: 0, slab: 0 };
    }
    if (state.step === 2) return { tx: 0, ty: 0, tz: 0, r: cellRadius(3.4), yaw: 0, pitch: 0, spin: 0, slab: 0 };
    if ((state.step === 4 || state.step === 5) && question) return questionView(question);
    return overview();
  };

  const flyTo = (to: View, duration: number, now: number): void => {
    Object.assign(viewFrom, view);
    Object.assign(viewTo, to);
    // A long trip at high zoom pulls back first, so the cloud does not streak past.
    const travel = Math.hypot(to.tx - view.tx, to.ty - view.ty, to.tz - view.tz);
    flyBump = Math.log(1 + travel / (view.r + to.r)) * 0.55;
    fly.value = 0;
    fly.target = 0;
    fly.to(1, ms(duration), now, easeInOut);
    if (still) Object.assign(view, to);
  };

  const setQuestion = (id: string, now: number): void => {
    if (id === questionId) return;
    questionId = id;
    question = meta.questions[id] ?? null;
    markQuestion(cloud, question, index);
    stateAttr.needsUpdate = true;
    indexAttr.needsUpdate = true;
    posAttr.needsUpdate = true;
    hitMix.value = 0;
    hitMix.target = 0;
    hitMix.to(1, ms(500), now);

    // Lines from the question to each hit and each cited paragraph.
    linePos.fill(0, 0, QUESTION_LINES * 6);
    lineInfo.fill(0, 0, QUESTION_LINES * 6);
    if (question) {
      const [qx, qy, qz] = cloud.toDisplay(question.query);
      const citedSet = new Set(Object.values(question.sources));
      const ends = [...new Set([...question.hits, ...citedSet])].slice(0, QUESTION_LINES);
      ends.forEach((i, k) => {
        linePos.set([qx, qy, qz, cloud.pos[i * 3]!, cloud.pos[i * 3 + 1]!, cloud.pos[i * 3 + 2]!], k * 6);
        const isCited = citedSet.has(i) ? 1 : 0;
        lineInfo.set([0, 0, isCited, 1, 0, isCited], k * 6);
      });
    }
    linePosAttr.needsUpdate = true;
    lineInfoAttr.needsUpdate = true;
    grow.value = 0;
    grow.target = 0;
    sources = question ? Object.entries(question.sources) : [];
    tagsFresh = true;
  };

  /** Bring every animated value in line with the dock and the controls. */
  const retarget = (now: number, viewDuration: number): void => {
    const inWindow = dock === 'instrument';
    const step = inWindow ? state.step : 3;
    const lit = inWindow && step >= 4 && question !== null;
    stage.to(Math.min(step, 3), ms(Math.abs(Math.min(step, 3) - stage.value) > 1.2 ? 1700 : step === 3 ? 2000 : 1400), now);
    stream.to(dock === 'strip' ? 1 : 0, ms(1300), now);
    focus.to(lit ? 1 : 0, ms(600), now);
    dim.to(lit ? (step === 6 ? 0.3 : 1) : 0, ms(700), now);
    cited.to(lit && step === 5 ? 1 : 0, ms(600), now);
    if (lit && step !== 6) grow.to(1, ms(900), now, easeOut, still ? 0 : 500);
    else grow.to(0, ms(300), now);
    isolate.to(inWindow && state.cluster !== null ? 1 : 0, ms(220), now);
    if (state.cluster !== null) pointUniforms.uCluster.value = state.cluster;
    mapAmount.to(lit && step !== 6 ? 1 : 0, ms(450), now);
    flyTo(targetView(), viewDuration, now);
  };

  ui.on((next, previous) => {
    const now = performance.now();
    state = next;
    // Any choice the visitor makes ends the intro for good.
    if (!ownStep && (next.step !== previous.step || next.question !== previous.question)) {
      intro = null;
      introPlayed = true;
    }
    setQuestion(next.question, now);
    const moved = next.step !== previous.step || next.question !== previous.question || next.resets !== previous.resets;
    if (next.step !== previous.step || next.resets !== previous.resets) {
      userYaw.to(0, ms(700), now);
      userPitch.to(0, ms(700), now);
    }
    if (moved) retarget(now, next.step >= 4 && next.step <= 5 ? 1700 : 1400);
    else {
      isolate.to(dock === 'instrument' && state.cluster !== null ? 1 : 0, ms(220), now);
      if (state.cluster !== null) pointUniforms.uCluster.value = state.cluster;
    }
    invalidate();
  });

  // ----------------------------------------------------- tags and tooltip
  const tagLayer = instWindow?.querySelector<HTMLElement>('[data-tags]') ?? null;
  const leaderLayer = instWindow?.querySelector<SVGSVGElement>('[data-leaders]') ?? null;
  const tip = instWindow?.querySelector<HTMLElement>('[data-tip]') ?? null;
  const ring = instWindow?.querySelector<HTMLElement>('[data-ring]') ?? null;
  let sources: [string, number][] = [];
  let tagsFresh = true;
  let tagsShown = false;
  const tagPool: { el: HTMLElement; line: SVGLineElement | null; x: number; y: number }[] = [];
  const tagAt = (k: number) => {
    while (tagPool.length <= k && tagLayer) {
      const el = document.createElement('span');
      el.className = 'mark';
      el.hidden = true;
      tagLayer.append(el);
      const line = leaderLayer ? document.createElementNS('http://www.w3.org/2000/svg', 'line') : null;
      if (line) leaderLayer!.append(line);
      tagPool.push({ el, line, x: 0, y: 0 });
    }
    return tagPool[k]!;
  };
  const hideTags = () => {
    if (!tagsShown) return;
    tagsShown = false;
    tagsFresh = true;
    for (const tag of tagPool) {
      tag.el.hidden = true;
      tag.line?.setAttribute('visibility', 'hidden');
    }
  };

  const projected = new Vector3();
  /** World position to CSS pixels in the viewport; z > 1 means behind the camera. */
  const toScreen = (x: number, y: number, z: number, through: PerspectiveCamera = camera) => {
    projected.set(x, y, z).project(through);
    return { x: (projected.x * 0.5 + 0.5) * W, y: (0.5 - projected.y * 0.5) * H, z: projected.z };
  };

  // The small map: the whole cloud at its resting angle, in a corner of the window, while
  // the main view is close to a question. It answers "where in the cloud is this?".
  const mapBox = instWindow?.querySelector<HTMLElement>('[data-map]') ?? null;
  const mapMark = mapBox?.querySelector<HTMLElement>('[data-map-mark]') ?? null;
  /** Viewport rectangle of the map in this frame, or null when it is not drawn. */
  let mapRect: DOMRect | null = null;

  const placeTags = (): void => {
    const show = dock === 'instrument' && instWindow && question && focus.value > 0.6 && stage.value > 2.99 && !glide.active;
    if (!show || !instWindow || !question) return hideTags();
    const frame = instWindow.getBoundingClientRect();
    const overviewOnly = state.step === 6;
    const marks: { text: string; px: number; py: number; query: boolean }[] = [];
    if (!overviewOnly) {
      for (const [id, i] of sources) {
        const p = toScreen(cloud.pos[i * 3]!, cloud.pos[i * 3 + 1]!, cloud.pos[i * 3 + 2]!);
        if (p.z < 1) marks.push({ text: id, px: p.x - frame.left, py: p.y - frame.top, query: false });
      }
    }
    const q = toScreen(cloud.pos[N * 3]!, cloud.pos[N * 3 + 1]!, cloud.pos[N * 3 + 2]!);
    const qNo = document.querySelector(`.iq[data-q="${CSS.escape(questionId)}"] .iq__no`)?.textContent ?? 'Q';
    if (q.z < 1) marks.push({ text: qNo, px: q.x - frame.left, py: q.y - frame.top, query: true });

    // Tags sit on a ring around the group, each on the side its point is on, and are
    // then spread until no two are closer than one tag apart.
    const cx = marks.reduce((s, m) => s + m.px, 0) / Math.max(1, marks.length);
    const cy = marks.reduce((s, m) => s + m.py, 0) / Math.max(1, marks.length);
    const placed = marks
      .map((m, k) => ({ ...m, angle: Math.hypot(m.px - cx, m.py - cy) < 1 ? k * 2.4 : Math.atan2(m.py - cy, m.px - cx) }))
      .sort((a, b) => a.angle - b.angle);
    const gap = Math.min(0.72, (Math.PI * 2) / Math.max(1, placed.length));
    for (let pass = 0; pass < 12; pass++) {
      for (let k = 0; k < placed.length; k++) {
        const a = placed[k]!;
        const b = placed[(k + 1) % placed.length]!;
        if (a === b) continue;
        const between = (b.angle - a.angle + Math.PI * 2 * (k + 1 === placed.length ? 1 : 0) + Math.PI * 4) % (Math.PI * 2);
        if (between < gap) {
          a.angle -= (gap - between) / 2;
          b.angle += (gap - between) / 2;
        }
      }
    }
    tagsShown = true;
    const reach = overviewOnly ? 26 : 46;
    placed.forEach((m, k) => {
      const tag = tagAt(k);
      const inside = m.px > 4 && m.py > 4 && m.px < frame.width - 4 && m.py < frame.height - 4;
      tag.el.hidden = !inside;
      tag.line?.setAttribute('visibility', inside ? 'visible' : 'hidden');
      if (!inside) return;
      if (tag.el.textContent !== m.text) tag.el.textContent = m.text;
      tag.el.classList.toggle('mark--q', m.query);
      let tx = clamp(m.px + Math.cos(m.angle) * reach, 20, frame.width - 20);
      let ty = clamp(m.py + Math.sin(m.angle) * reach * 0.8, 14, frame.height - 14);
      if (mapRect) {
        // Keep clear of the small map: leave by the nearest of its inner sides.
        const left = mapRect.left - frame.left - 22;
        const right = mapRect.right - frame.left + 22;
        const bottom = mapRect.bottom - frame.top + 14;
        if (tx > left && tx < right && ty < bottom) {
          const down = bottom - ty;
          const sideways = [left > 20 ? left - tx : Infinity, right < frame.width - 20 ? right - tx : Infinity].reduce((a, b) =>
            Math.abs(b) < Math.abs(a) ? b : a,
          );
          if (Math.abs(down) <= Math.abs(sideways)) ty = bottom;
          else tx += sideways;
        }
      }
      // Eased so tags do not jitter while the cloud sways; exact when nothing is animating.
      const snap = tagsFresh || still;
      tag.x = snap ? tx : lerp(tag.x, tx, 0.3);
      tag.y = snap ? ty : lerp(tag.y, ty, 0.3);
      tag.el.style.transform = `translate(${(tag.x - 0.5).toFixed(1)}px, ${tag.y.toFixed(1)}px) translate(-50%, -50%)`;
      if (tag.line) {
        // Stop the leader at the ring of the point and at the edge of the tag.
        const dx = tag.x - m.px;
        const dy = tag.y - m.py;
        const length = Math.hypot(dx, dy) || 1;
        const from = m.query ? 12 : 10;
        const to = Math.max(from, length - 13);
        tag.line.setAttribute('x1', (m.px + (dx / length) * from).toFixed(1));
        tag.line.setAttribute('y1', (m.py + (dy / length) * from).toFixed(1));
        tag.line.setAttribute('x2', (m.px + (dx / length) * to).toFixed(1));
        tag.line.setAttribute('y2', (m.py + (dy / length) * to).toFixed(1));
      }
    });
    for (let k = placed.length; k < tagPool.length; k++) {
      tagPool[k]!.el.hidden = true;
      tagPool[k]!.line?.setAttribute('visibility', 'hidden');
    }
    tagsFresh = false;
  };

  // Hover: nearest drawn point under the mouse, its judgment, and that judgment's other paragraphs.
  let pointer: { x: number; y: number } | null = null;
  let hovered = -1;
  let titles: [string, number][] | null = null;
  let titlesRequested = false;
  const loadTitles = () => {
    if (titlesRequested) return;
    titlesRequested = true;
    fetch('/data/nyaya-titles.json')
      .then((response) => (response.ok ? response.json() : null))
      .then((list: [string, number][] | null) => {
        titles = list;
        if (hovered >= 0) showTip(hovered);
      })
      .catch(() => {});
  };

  const showTip = (i: number): void => {
    if (!tip || !instWindow) return;
    const entry = titles?.[cloud.judgment[i]!];
    const year = cloud.year[i]! > 0 ? 2000 + cloud.year[i]! : entry?.[1];
    const topic = meta.clusters[cloud.cluster[i]!]?.label ?? '';
    const role = cloud.state[i * 4 + 3] === 2 ? 'cited in the answer' : cloud.state[i * 4 + 3] === 1 ? 'one of the nearest paragraphs' : '';
    const title = document.createElement('b');
    title.textContent = entry ? caseTitle(entry[0]) : 'Loading the judgment title';
    const info = document.createElement('span');
    info.textContent = [year, topic, focus.value > 0.5 ? role : ''].filter(Boolean).join(' · ');
    tip.replaceChildren(title, info);
    tip.hidden = false;
  };

  const setHover = (i: number, now: number): void => {
    if (i === hovered) return;
    hovered = i;
    const base = QUESTION_LINES * 6;
    linePos.fill(0, base);
    lineInfo.fill(0, base);
    if (i < 0) {
      hoverLines.to(0, ms(160), now);
      if (tip) tip.hidden = true;
    } else {
      loadTitles();
      cloud
        .siblings(i)
        .slice(0, JUDGMENT_LINES)
        .forEach((j, k) => {
          linePos.set(
            [cloud.pos[i * 3]!, cloud.pos[i * 3 + 1]!, cloud.pos[i * 3 + 2]!, cloud.pos[j * 3]!, cloud.pos[j * 3 + 1]!, cloud.pos[j * 3 + 2]!],
            base + k * 6,
          );
          lineInfo.set([0, 1, 0, 1, 1, 0], base + k * 6);
        });
      hoverLines.value = 0;
      hoverLines.target = 0;
      hoverLines.to(1, ms(200), now);
      showTip(i);
    }
    linePosAttr.needsUpdate = true;
    lineInfoAttr.needsUpdate = true;
  };

  const pick = (now: number): void => {
    const can = pointer && !dragging && dock === 'instrument' && !glide.active && stage.value > 2.99 && instWindow;
    if (!can || !pointer || !instWindow) {
      if (ring) ring.hidden = true;
      return setHover(-1, now);
    }
    const frame = instWindow.getBoundingClientRect();
    const e = camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse).elements;
    const dist = viewDistance;
    // Same rule as the shader: with a question in focus, what stands between the camera
    // and the hits is cleared away and cannot be picked.
    const frontLimit = viewDistance * 0.55 * 0.6;
    const slabOn = view.slab > 0.5;
    const focused = focus.value > 0.5;
    let best = -1;
    let bestScore = 11 * 11;
    for (const i of cloud.drawn) {
      const x = cloud.pos[i * 3]!;
      const y = cloud.pos[i * 3 + 1]!;
      const z = cloud.pos[i * 3 + 2]!;
      const w = e[3]! * x + e[7]! * y + e[11]! * z + e[15]!;
      if (w <= 0.01) continue;
      const marked = cloud.state[i * 4 + 3]! > 0;
      if (slabOn && !marked && dist - w > frontLimit) continue;
      const sx = ((e[0]! * x + e[4]! * y + e[8]! * z + e[12]!) / w) * 0.5 + 0.5;
      const dx = sx * W - pointer.x;
      if (dx > 11 || dx < -11) continue;
      const sy = 0.5 - ((e[1]! * x + e[5]! * y + e[9]! * z + e[13]!) / w) * 0.5;
      const dy = sy * H - pointer.y;
      // Marked points win over plain ones at the same distance; nearer points win over farther.
      const score = (dx * dx + dy * dy) * (focused && marked ? 0.35 : 1) * (0.6 + 0.4 * (w / dist));
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    }
    setHover(best, now);
    if (ring) ring.hidden = best < 0;
    if (best >= 0 && tip) {
      const p = toScreen(cloud.pos[best * 3]!, cloud.pos[best * 3 + 1]!, cloud.pos[best * 3 + 2]!);
      if (ring) ring.style.transform = `translate(${(p.x - frame.left).toFixed(1)}px, ${(p.y - frame.top).toFixed(1)}px)`;
      const flipX = p.x - frame.left > frame.width - 340;
      const flipY = p.y - frame.top > frame.height - 90;
      tip.style.transform =
        `translate(${(p.x - frame.left + (flipX ? -14 : 14)).toFixed(0)}px, ${(p.y - frame.top + (flipY ? -14 : 14)).toFixed(0)}px)` +
        ` translate(${flipX ? '-100%' : '0'}, ${flipY ? '-100%' : '0'})`;
    }
  };

  // --------------------------------------------------------------- pointer
  if (instWindow) {
    const overControl = (target: EventTarget | null) =>
      target instanceof Element && target.closest('button, a, label, input, .read, .inst__legend, .inst__qs') !== null;
    instWindow.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || overControl(event.target) || dock !== 'instrument') return;
      dragging = { id: event.pointerId, x: event.clientX, y: event.clientY, touch: event.pointerType !== 'mouse' };
      instWindow.setPointerCapture(event.pointerId);
      instWindow.toggleAttribute('data-drag', true);
      instWindow.closest('[data-inst]')?.toggleAttribute('data-touched', true);
      intro = null;
      introPlayed = true;
      invalidate();
    });
    instWindow.addEventListener('pointermove', (event) => {
      if (dragging && event.pointerId === dragging.id) {
        userYaw.value = userYaw.target = userYaw.value - (event.clientX - dragging.x) * 0.006;
        if (!dragging.touch) {
          userPitch.value = userPitch.target = clamp(userPitch.value + (event.clientY - dragging.y) * 0.005, -1.1, 1.1);
        }
        dragging.x = event.clientX;
        dragging.y = event.clientY;
        lastInput = performance.now();
        invalidate();
      } else if (event.pointerType === 'mouse') {
        const overMap =
          mapRect !== null &&
          event.clientX > mapRect.left &&
          event.clientX < mapRect.right &&
          event.clientY > mapRect.top &&
          event.clientY < mapRect.bottom;
        pointer = overControl(event.target) || overMap ? null : { x: event.clientX, y: event.clientY };
        invalidate();
      }
    });
    const release = (event: PointerEvent) => {
      if (!dragging || event.pointerId !== dragging.id) return;
      dragging = null;
      instWindow.removeAttribute('data-drag');
      lastInput = performance.now();
      invalidate();
    };
    instWindow.addEventListener('pointerup', release);
    instWindow.addEventListener('pointercancel', release);
    instWindow.addEventListener('pointerleave', () => {
      pointer = null;
      invalidate();
    });
  }

  // ------------------------------------------------------------------ loop
  let raf = 0;
  let lastStep = 0;
  let lastRender = 0;
  let lost = false;
  let dirty = true;
  let stageBox = '';

  const invalidate = (): void => {
    dirty = true;
    if (!raf && !document.hidden && !lost) raf = requestAnimationFrame(frame);
  };

  const update = (now: number, dt: number): void => {
    // Which anchor owns the cloud.
    const next = pickDock();
    if (next !== dock) {
      Object.assign(poseFrom, pose);
      dock = next;
      glide.value = 0;
      glide.target = 0;
      glide.to(1, ms(950), now);
      if (still) glide.value = 1;
      userYaw.to(0, ms(700), now);
      userPitch.to(0, ms(700), now);
      retarget(now, 1100);
      if (dock !== 'instrument' && intro) {
        // Scrolled away in the middle of the intro: put the cloud back and play it another time.
        intro = null;
        introPlayed = false;
        setStep(3);
      }
    }

    // The intro: stacks, lattice, cloud, once, the first time the window is well in view
    // and the page has come to rest there.
    if (!introPlayed && dock === 'instrument' && instWindow && state.step === 3 && now > scrollUntil && !glide.active) {
      const r = instWindow.getBoundingClientRect();
      if (Math.min(r.bottom, H) - Math.max(r.top, bar) > r.height * 0.55) {
        introPlayed = true;
        intro = { start: now, step: 1 };
        setStep(1);
      }
    }
    if (intro) {
      const t = now - intro.start;
      const wanted = t > 5400 ? 3 : t > 2700 ? 2 : 1;
      if (wanted !== intro.step) {
        intro.step = wanted;
        if (wanted === 3) intro = null;
        setStep(wanted);
      }
    }

    for (const tween of tweens) tween.tick(now);

    // The stage inside the window can change size (phone layout); glide instead of jumping.
    readPose(dock, poseTo);
    if (dock === 'instrument' && instWindow) {
      const box = `${Math.round(poseTo.cx - poseTo.x0)},${Math.round(poseTo.cy - poseTo.y0)},${Math.round(poseTo.size)}`;
      if (stageBox && box !== stageBox && !glide.active && !still) {
        Object.assign(poseFrom, pose);
        glide.value = 0;
        glide.target = 0;
        glide.to(1, 600, now);
      }
      stageBox = box;
    } else {
      stageBox = '';
    }
    const g = glide.value;
    for (const key of ['cx', 'cy', 'size', 'x0', 'y0', 'x1', 'y1', 'bright'] as const) {
      pose[key] = g >= 1 ? poseTo[key] : lerp(poseFrom[key], poseTo[key], g);
    }

    // Camera path.
    const f = fly.value;
    if (f >= 1) Object.assign(view, viewTo);
    else {
      for (const key of ['tx', 'ty', 'tz', 'yaw', 'pitch', 'spin', 'slab'] as const) view[key] = lerp(viewFrom[key], viewTo[key], f);
      view.r = Math.exp(lerp(Math.log(viewFrom.r), Math.log(viewTo.r), f) + flyBump * Math.sin(Math.PI * f));
    }

    // Slow idle turn of the whole cloud; a small sway while looking at a question.
    // Nothing turns while the mouse is over the window: a point under the cursor stays there.
    const resting = !still && !dragging && pointer === null && hovered < 0 && now - lastInput > 2500;
    const close = dock === 'instrument' && (state.step === 4 || state.step === 5);
    if (resting && !close && view.spin > 0.99) spinAngle += dt * 0.05;
    if (spinAngle > Math.PI) spinAngle -= Math.PI * 2;
    const sway = !still && close ? Math.sin(now * 0.00042) * 0.09 * fly.value : 0;
    const yaw = view.yaw + view.spin * spinAngle + userYaw.value + sway;
    const pitch = clamp(view.pitch + userPitch.value, -1.35, 1.35);

    const scale = pose.size / (2 * view.r); // CSS pixels per world unit at the target
    const distance = H / (2 * scale * TAN);
    camera.aspect = W / H;
    camera.near = Math.max(0.01, distance * 0.04);
    camera.far = distance + 8;
    camera.position.set(
      view.tx + distance * Math.sin(yaw) * Math.cos(pitch),
      view.ty + distance * Math.sin(pitch),
      view.tz + distance * Math.cos(yaw) * Math.cos(pitch),
    );
    camera.lookAt(view.tx, view.ty, view.tz);
    // Lens shift: the target lands on the centre of the anchor, wherever that is on screen.
    camera.setViewOffset(W, H, W / 2 - pose.cx, H / 2 - pose.cy, W, H);
    camera.updateMatrixWorld();

    // Point size grows with zoom, but slower than the zoom itself.
    const density = Math.sqrt(N / cloud.drawn.length);
    const cloudPx = clamp(2.1 * Math.pow(scale / 300, 0.44) * Math.pow(density, 0.6), 1.1, 9);
    const latticePx = clamp(lattice.cell * scale * 0.86, 1.2, 6);
    const morph = clamp(stage.value - 2, 0, 1);
    const streamPx = clamp(pose.size / 56, 1.8, 3.2);
    const u = pointUniforms;
    u.uPx.value = lerp(lerp(latticePx, cloudPx, morph), streamPx, stream.value) * dpr;
    u.uDist.value = distance;
    viewDistance = distance;
    u.uStage.value = stage.value;
    u.uStream.value = stream.value;
    // The stream repeats every 11 s; keeping the clock small keeps it precise in the shader.
    u.uTime.value = still ? 4.2 : (now / 1000) % 110;
    u.uFocus.value = focus.value;
    u.uDim.value = dim.value;
    u.uCited.value = cited.value;
    u.uHitMix.value = hitMix.value;
    u.uIsolate.value = isolate.value;
    u.uSlab.value = view.slab;
    u.uSlabDepth.value = distance * 0.55;
    // A dip in the middle of a glide, so the cloud is quiet while it crosses the text.
    u.uBright.value = pose.bright * appear.value * (1 - 0.45 * Math.sin(Math.PI * clamp(g, 0, 1)));
    if (dock === 'instrument' && instStage) {
      const r = instStage.getBoundingClientRect();
      u.uFadeRect.value.set((r.left / W) * 2 - 1, 1 - (r.bottom / H) * 2, (r.right / W) * 2 - 1, 1 - (r.top / H) * 2);
      u.uFade.value.set(72 / W, 72 / H, (1 - morph) * g);
    } else if (dock === 'hero' && heroClip && heroAnchor) {
      // The hero band: points thin out towards its edges, so the clip never cuts through any.
      const r = heroAnchor.getBoundingClientRect();
      u.uFadeRect.value.set((r.left / W) * 2 - 1, 1 - (r.bottom / H) * 2, (r.right / W) * 2 - 1, 1 - (r.top / H) * 2);
      u.uFade.value.set(36 / W, 36 / H, g);
    } else {
      u.uFade.value.z = 0;
    }
    lineUniforms.uGrow.value = grow.value;
    lineUniforms.uHover.value = hoverLines.value;
    lines.visible = (focus.value > 0.01 && grow.value > 0.001) || hoverLines.value > 0.01;
  };

  const render = (): void => {
    renderer.info.reset();
    renderer.setScissorTest(false);
    renderer.clear();
    mapRect = null;
    const x0 = clamp(pose.x0, 0, W);
    const x1 = clamp(pose.x1, 0, W);
    const y0 = clamp(Math.max(pose.y0, bar), 0, H);
    const y1 = clamp(pose.y1, 0, H);
    if (x1 - x0 < 1 || y1 - y0 < 1) return;
    renderer.setScissorTest(true);
    renderer.setScissor(x0, H - y1, x1 - x0, y1 - y0);
    renderer.render(scene, camera);
    frames++;
    if (mapBox && mapAmount.value > 0.01 && dock === 'instrument') drawMap(mapBox.getBoundingClientRect(), x0, y0, x1, y1);
  };

  /** Second pass: the same points again, small, into the map box. */
  const drawMap = (box: DOMRect, x0: number, y0: number, x1: number, y1: number): void => {
    const left = Math.max(box.left + 1, x0);
    const right = Math.min(box.right - 1, x1);
    const top = Math.max(box.top + 1, y0);
    const bottom = Math.min(box.bottom - 1, y1);
    if (right - left < 16 || bottom - top < 16) return;
    mapRect = box;
    renderer.setScissor(left, H - bottom, right - left, bottom - top);
    // Wipe the close-up out of the box first.
    renderer.clear();

    const scale = (Math.min(box.width, box.height) * 1.12) / (2 * CLOUD_R);
    const distance = H / (2 * scale * TAN);
    const pitch = overview().pitch;
    mapCamera.aspect = W / H;
    mapCamera.near = distance * 0.04;
    mapCamera.far = distance + 8;
    mapCamera.position.set(
      distance * Math.sin(spinAngle) * Math.cos(pitch),
      distance * Math.sin(pitch),
      distance * Math.cos(spinAngle) * Math.cos(pitch),
    );
    mapCamera.lookAt(0, 0, 0);
    mapCamera.setViewOffset(W, H, W / 2 - (box.left + box.width / 2), H / 2 - (box.top + box.height / 2 + 7), W, H);
    mapCamera.updateMatrixWorld();

    // update() sets every one of these again before the next main pass.
    const u = pointUniforms;
    u.uPx.value = clamp(1.2 * Math.pow(N / cloud.drawn.length, 0.3), 1, 2) * dpr;
    u.uDist.value = distance;
    u.uStage.value = 3;
    u.uStream.value = 0;
    u.uSlab.value = 0;
    // Quieter than the main view, so the amber ring and hits are what the eye finds.
    u.uDim.value = 1;
    u.uBright.value = 0.9 * mapAmount.value;
    u.uFade.value.z = 0;
    const linesOn = lines.visible;
    lines.visible = false;
    renderer.render(scene, mapCamera);
    lines.visible = linesOn;

    if (mapMark) {
      const at = toScreen(cloud.pos[N * 3]!, cloud.pos[N * 3 + 1]!, cloud.pos[N * 3 + 2]!, mapCamera);
      mapMark.style.transform = `translate(${(at.x - box.left).toFixed(1)}px, ${(at.y - box.top).toFixed(1)}px)`;
    }
  };

  const busy = (now: number): boolean =>
    tweens.some((tween) => tween.active) || dragging !== null || intro !== null || now < scrollUntil;

  const frame = (now: number): void => {
    raf = 0;
    if (document.hidden || lost) return;
    const fullRate = busy(now) || (!still && (dock === 'instrument' || dock === 'strip'));
    // The backdrop only turns slowly: half the frames are plenty.
    if (!fullRate && !dirty && now - lastRender < 31) {
      raf = requestAnimationFrame(frame);
      return;
    }
    // Set before the work: anything below that calls invalidate() then knows a frame is coming.
    raf = -1;
    const dt = Math.min(0.1, (now - lastStep) / 1000);
    lastStep = now;
    dirty = false;
    const began = performance.now();
    update(now, dt);
    render();
    lastRender = now;
    placeTags();
    if (pointer || hovered >= 0) pick(now);
    scriptMs += (performance.now() - began - scriptMs) * 0.1;
    if (root.dataset.gl !== 'live') root.dataset.gl = 'live';
    raf = busy(now) || !still || dirty ? requestAnimationFrame(frame) : 0;
  };

  // --------------------------------------------------------------- wiring
  const drawnText = cloud.drawn.length.toLocaleString('en-US');
  for (const el of document.querySelectorAll<HTMLElement>('[data-drawn-count]')) el.textContent = drawnText;

  window.addEventListener(
    'scroll',
    () => {
      scrollUntil = performance.now() + 200;
      invalidate();
    },
    { passive: true },
  );
  new ResizeObserver(() => {
    resize();
    invalidate();
  }).observe(canvas);
  if (instStage) new ResizeObserver(() => invalidate()).observe(instStage);
  document.addEventListener('visibilitychange', () => {
    lastStep = performance.now();
    if (!document.hidden) invalidate();
  });
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    lost = true;
    root.dataset.gl = 'off';
  });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    invalidate();
  });

  resize();
  const start = performance.now();
  lastStep = start;
  setQuestion(state.question, start);
  hitMix.value = hitMix.target = 1;
  dock = pickDock();
  readPose(dock, pose);
  Object.assign(poseFrom, pose);
  Object.assign(view, targetView());
  Object.assign(viewTo, view);
  retarget(start, 0);
  fly.value = fly.target = 1;
  stage.value = stage.target = dock === 'instrument' ? Math.min(state.step, 3) : 3;
  stream.value = stream.target = dock === 'strip' ? 1 : 0;
  appear.to(1, ms(900), start, easeOut);
  if (still) appear.value = 1;

  // For the poster script and for measuring: what the renderer drew last.
  (window as unknown as { __nyayaScene?: unknown }).__nyayaScene = {
    stats: () => ({
      calls: renderer.info.render.calls,
      points: renderer.info.render.points,
      lines: renderer.info.render.lines,
      drawn: cloud.drawn.length,
      total: N,
      frames,
      scriptMs: Math.round(scriptMs * 100) / 100,
      busy: busy(performance.now()),
      step: state.step,
      dock,
      pixelRatio: dpr,
      size: [W, H],
    }),
    /** Screen position of point `i`, in CSS pixels. */
    at: (i: number) => {
      const p = toScreen(cloud.pos[i * 3]!, cloud.pos[i * 3 + 1]!, cloud.pos[i * 3 + 2]!);
      return { x: p.x, y: p.y };
    },
  };

  invalidate();
}
