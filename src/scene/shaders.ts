// GLSL for the two draw calls of the scene: the points and the lines.
// Written for WebGL2; three.js prepends its own header (attribute/varying aliases,
// projectionMatrix, modelViewMatrix, position).

export const POINTS_VERT = /* glsl */ `
uniform float uStage;      // 1 stacks, 2 lattice, 3 cloud; fractions while morphing
uniform float uStream;     // 0 cloud, 1 warehouse stream
uniform float uTime;
uniform float uPx;         // point diameter at the target depth, device pixels
uniform float uMinPx;      // smallest drawn diameter, device pixels
uniform float uDist;       // camera distance to the target
uniform float uFocus;      // 0..1 the hits of a question are lit
uniform float uDim;        // 0..1 everything else steps back
uniform float uCited;      // 0..1 only cited paragraphs stay lit
uniform float uHitMix;     // 0 previous question, 1 current question
uniform float uIsolate;    // 0..1 one topic on its own
uniform float uCluster;    // id of that topic
uniform float uSlab;       // 0..1 a question is in focus: clear what stands in front of it
uniform float uSlabDepth;  // how far in front of the target points are cleared away
uniform float uBright;
uniform vec3 uCell;        // lattice cell size, stack step, lattice half width
uniform vec4 uFadeRect;    // stage rectangle in clip space: left, bottom, right, top
uniform vec3 uFade;        // margin x, margin y (clip space), strength 0..1
uniform vec2 uStreamHalf;  // half width and half height of the stream strip
uniform vec3 uPalette[9];
uniform vec3 uAmber;
uniform vec3 uNeutral;
uniform vec3 uBlue;
uniform vec3 uText;

attribute vec4 aLayout;    // lattice tile centre (xy), stack centre (zw)
attribute vec4 aMeta;      // cluster, slot in its judgment, state before, state now
                           // state: 0 plain, 1 hit, 2 cited, 3 the question itself

varying vec3 vColor;
varying float vAlpha;
varying vec2 vShape;       // x: 0 soft disc, 1 disc with ring, 2 ring; y: sprite size in pixels

float hash(float n) {
  return fract(sin(n * 12.9898) * 43758.5453);
}

void main() {
  float id = float(gl_VertexID);
  float rnd = hash(id);
  float cluster = aMeta.x;
  float slot = aMeta.y;
  float isQuery = step(2.5, aMeta.w);

  // ---- pipeline layouts: stacks -> lattice -> cloud
  float cell = mod(slot, 12.0);
  vec2 inTile = vec2(mod(cell, 4.0) - 1.5, 1.0 - floor(cell / 4.0)) * uCell.x;
  vec3 pStack = vec3(aLayout.zw + inTile * 0.12, slot * uCell.y);
  vec3 pLattice = vec3(aLayout.xy + inTile, 0.0);
  float wave = clamp(aLayout.x / uCell.z * 0.5 + 0.5, 0.0, 1.0);
  float a = smoothstep(0.0, 1.0, clamp((clamp(uStage - 1.0, 0.0, 1.0) - wave * 0.4) / 0.6, 0.0, 1.0));
  float b = smoothstep(0.0, 1.0, clamp((clamp(uStage - 2.0, 0.0, 1.0) - rnd * 0.4) / 0.6, 0.0, 1.0));
  b = max(b, isQuery);
  vec3 p = mix(mix(pStack, pLattice, a), position, b);
  p.z += sin(b * 3.14159) * (0.1 + 0.4 * rnd) * (1.0 - isQuery);

  // ---- warehouse stream: source rows -> batches in flight -> columns
  vec3 streamTint = uNeutral;
  float streamFade = 1.0;
  float streamMix = 0.0;
  if (uStream > 0.0) {
    float r1 = hash(id * 1.31 + 7.0);
    float r2 = hash(id * 2.17 + 3.0);
    float r3 = hash(id * 0.73 + 11.0);
    float batch = floor(r1 * 12.0);
    float phase = fract(uTime / 11.0 + batch / 12.0);
    float W = uStreamHalf.x;
    float H = uStreamHalf.y;
    float r4 = hash(id * 3.71 + 1.0);
    vec2 src = vec2(mix(-0.965, -0.70, r2) * W, ((floor(r3 * 7.0) + 0.5) / 7.0 * 2.0 - 1.0) * 0.56 * H - 0.12 * H);
    float lane = mod(batch, 3.0) - 1.0;
    float leave = smoothstep(0.14, 0.24, phase);
    float travel = smoothstep(0.20, 0.62, phase);
    float land = smoothstep(0.58, 0.70, phase);
    vec2 pack = vec2(mix(-0.54, 0.50, travel) * W + (r2 - 0.5) * 0.9 * H, (lane * 0.34 - 0.12) * H + (r3 - 0.5) * 0.26 * H);
    float column = floor(r2 * 8.0);
    vec2 col = vec2(mix(0.685, 0.965, (column + 0.5) / 8.0) * W + (fract(r2 * 8.0) - 0.5) * 0.045 * H, (mix(-0.68, 0.44, r3)) * H);
    vec2 q = mix(mix(src, pack, leave), col, land);
    // One point in four takes part, so rows, batches and columns still read as points.
    streamFade = step(r4, 0.25) * smoothstep(0.0, 0.05, phase) * (1.0 - smoothstep(0.92, 1.0, phase));
    streamTint = mix(mix(uNeutral, uBlue, leave), uAmber, land);
    float s = smoothstep(0.0, 1.0, clamp((uStream - rnd * 0.35) / 0.65, 0.0, 1.0));
    p = mix(p, vec3(q, 0.0), s);
    streamFade = mix(1.0, streamFade, s) * (1.0 - isQuery * s);
    streamMix = s;
  }

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float depth = -mv.z;

  // ---- state of this point for the current question
  float hit = mix(step(0.5, aMeta.z), step(0.5, aMeta.w), uHitMix);
  float cited = mix(step(1.5, aMeta.z), step(1.5, aMeta.w), uHitMix);
  float focus = uFocus * b * (1.0 - uStream);
  float lit = focus * hit;
  float keep = mix(1.0, mix(0.2, 1.0, cited), uCited);

  vec3 color = mix(uNeutral, uPalette[int(cluster + 0.5)], b);
  color = mix(color, streamTint, streamMix);
  color = mix(color, uAmber, lit);

  float alpha = mix(0.92, 0.8 * mix(0.55, 1.0, smoothstep(uDist + 0.9, uDist - 0.9, depth)), b);
  // A question in focus: everything else keeps its topic colour at reduced strength.
  // The map behind the hits stays in view, a little fainter with distance; what stands
  // between the camera and the hits is cleared away.
  float others = uDim * focus * (1.0 - hit);
  alpha *= mix(1.0, 0.6, others);
  float behind = depth - uDist;
  float slab = (1.0 - 0.4 * smoothstep(0.0, 1.2, behind)) * smoothstep(-uSlabDepth, -uSlabDepth * 0.3, behind);
  alpha *= mix(1.0, slab, uSlab * (1.0 - hit));
  float inTopic = 1.0 - step(0.5, abs(cluster - uCluster));
  alpha *= mix(1.0, mix(0.06, 1.2, inTopic), uIsolate * (1.0 - lit));
  alpha = mix(alpha, keep, lit);
  alpha *= streamFade;

  float size = 1.0 + lit * keep * mix(0.7, 2.4, cited) + uIsolate * inTopic * 0.15 + 0.25 * others;
  float shape = step(0.5, lit * cited);

  if (isQuery > 0.5) {
    color = uText;
    alpha = uFocus * uHitMix * (1.0 - uStream);
    size = 3.6;
    shape = 2.0;
  }

  // Layouts larger than the stage fade out towards its edges instead of running under the controls.
  vec2 ndc = gl_Position.xy / gl_Position.w;
  vec2 inside = min((ndc - uFadeRect.xy) / uFade.xy, (uFadeRect.zw - ndc) / uFade.xy);
  alpha *= mix(1.0, clamp(min(inside.x, inside.y), 0.0, 1.0), uFade.z * (1.0 - isQuery));

  float px = uPx * size * (uDist / max(depth, 0.001));
  alpha *= smoothstep(0.06, 0.28, depth / uDist);
  if (px < uMinPx) {
    alpha *= px / uMinPx;
    px = uMinPx;
  }
  // Never a huge sprite for a point next to the camera, and nothing at all for one that
  // would be invisible: both only cost fill rate.
  px = min(px, uMinPx * mix(9.0, 40.0, step(0.5, shape)));
  if (alpha * uBright < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = px;
  vColor = color;
  vAlpha = alpha * uBright;
  vShape = vec2(shape, px);
}
`;

export const POINTS_FRAG = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
varying vec2 vShape;

void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float r = length(uv);
  float px = 2.0 / max(vShape.y, 2.0);
  float a;
  if (vShape.x < 0.5) {
    // Soft disc; small points keep a harder edge so they do not fade into nothing.
    a = 1.0 - smoothstep(mix(0.85, 0.45, smoothstep(2.5, 7.0, vShape.y)), 1.0, r);
  } else {
    float ring = smoothstep(0.78 - px, 0.78, r) * (1.0 - smoothstep(0.94 - px, 0.94, r));
    float core = vShape.x < 1.5 ? 1.0 - smoothstep(0.36 - px, 0.36, r) : 1.0 - smoothstep(0.2 - px, 0.2, r);
    a = max(core, ring);
  }
  a *= vAlpha;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vColor * a, a);
}
`;

export const LINES_VERT = /* glsl */ `
uniform float uGrow;       // 0..1 lines drawn out from the question
uniform float uCited;      // 0..1 keep only lines to cited paragraphs
uniform float uFocus;
uniform float uHover;      // 0..1 lines between paragraphs of the hovered judgment
uniform float uBright;
uniform vec3 uAmber;
uniform vec3 uBlue;

attribute vec3 aLine;      // x: 0 at the origin, 1 at the far end; y: 0 question, 1 judgment; z: cited

varying float vAlong;
varying float vGrow;
varying vec4 vColor;

void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vAlong = aLine.x;
  float judgment = aLine.y;
  float alpha = mix(uFocus * mix(1.0, mix(0.1, 1.0, aLine.z), uCited) * mix(0.34, 0.6, aLine.z), uHover * 0.7, judgment);
  vGrow = mix(uGrow, 1.0, judgment);
  vColor = vec4(mix(uAmber, uBlue, judgment), alpha * uBright);
}
`;

export const LINES_FRAG = /* glsl */ `
varying float vAlong;
varying float vGrow;
varying vec4 vColor;

void main() {
  if (vAlong > vGrow) discard;
  float a = vColor.a * mix(1.0, 0.7, vAlong);
  gl_FragColor = vec4(vColor.rgb * a, a);
}
`;
