"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Grid, PerformanceMonitor } from "@react-three/drei";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { LEVELS, Tape, tickToPrice, type Side } from "@/lib/market";

/* ── composition ──────────────────────────────────────────────────
   The book is two living particle walls facing each other across a
   glowing spread canyon that runs toward the viewer. Depth away from
   camera = distance from the touch. Wall height = resting liquidity.
   Executions detonate as cyan sparks in the canyon. One draw call
   per wall-cloud, one for sparks — the organism look is free.       */

const GAP = 0.13; // half-width of the spread gap — the two sides nearly touch
const XSPAN = 2.05; // how far the price axis reaches per side
const XPOW = 1.5; // >1 packs levels tight at the touch and fans them out in the tails
const HS = 0.009; // depth units → world height
const GX = 3.8; // book center sits clear of the headline column
const LOOK = 1.9; // camera aim — book rides right of screen center
const RUNG = 4; // a rung every Nth *level* — so rungs crowd toward the spread
const PER_LEVEL = 13; // particles per price level per side — sparse, plexus-joined
const SPARKS = 900;

/** price-axis position for a (fractional) level — JS mirror of the shader */
const levelX = (lvl: number) => Math.pow(lvl / LEVELS, XPOW) * XSPAN;

/** Rungs sit on evenly-spaced *levels*, so the compression shows: they bunch
    together approaching the touch and fan apart out in the tails. Spacing them
    evenly in screen x instead would cancel the convergence entirely. */
const rungLevels = Array.from({ length: Math.ceil(LEVELS / RUNG) }, (_, k) => k * RUNG);

interface TapeSceneProps {
  tape: Tape;
  speedRef: React.MutableRefObject<number>;
  paused: React.MutableRefObject<boolean>;
  onHover: (h: HoverInfo | null) => void;
  onPick: (side: Side, tick: number) => void;
  quality: "high" | "low";
  active: boolean;
}

export interface HoverInfo {
  side: Side;
  tick: number;
  depth: number;
  x: number;
  y: number;
}

interface Burst {
  side: Side;
  mag: number;
}

/* ── the particle walls ─────────────────────────────────────────── */

const bookVert = /* glsl */ `
uniform float uTime;
uniform float uPixelRatio;
uniform float uHeights[${LEVELS * 2}];
attribute float aSide;
attribute float aLevel;
attribute vec3 aRand;
attribute float aTw;
varying float vGlow;
varying float vSide;
varying float vTw;
void main() {
  int idx = int(aSide * ${LEVELS}.0 + aLevel + 0.5);
  float hgt = uHeights[idx];
  float sgn = aSide * 2.0 - 1.0;
  float xl = pow(max(0.0, (aLevel + aRand.x) / ${LEVELS}.0), ${XPOW.toFixed(1)}) * ${XSPAN.toFixed(1)};
  float x = sgn * (${GAP.toFixed(2)} + xl);
  float z = (aRand.z - 0.5) * 1.7;
  // bias particles toward the crest so each level reads as a capped column
  // rather than a full-height column of grass
  float yF = pow(aRand.y, 0.45);
  float y = yF * hgt + 0.02;
  y += sin(uTime * 0.65 + aTw * 6.2831 + aLevel) * 0.045;
  x += sin(uTime * 0.4 + aTw * 12.0) * 0.03 * sgn;
  vGlow = smoothstep(0.5, 0.98, yF);
  vSide = aSide;
  vTw = aTw;
  vec4 mv = modelViewMatrix * vec4(x, y, z, 1.0);
  gl_Position = projectionMatrix * mv;
  float size = mix(3.1, 5.4, step(0.9, aTw)) + vGlow * 2.2;
  gl_PointSize = size * uPixelRatio * (13.0 / max(0.4, -mv.z));
}
`;

/* the web between particles — same vertex math, so endpoints always agree */
const edgeFrag = /* glsl */ `
varying float vGlow;
varying float vSide;
varying float vTw;
void main() {
  vec3 body = mix(vec3(0.10, 0.44, 0.28), vec3(0.52, 0.14, 0.16), vSide);
  vec3 cap  = mix(vec3(0.32, 1.05, 0.68), vec3(1.15, 0.36, 0.36), vSide);
  vec3 col = mix(body, cap, vGlow);
  gl_FragColor = vec4(col, 0.16 + vGlow * 0.14);
}
`;

/* the ladder rungs — crisp verticals from floor to crest at every Nth level */
const ladderFrag = /* glsl */ `
varying float vGlow;
varying float vSide;
varying float vTw;
void main() {
  vec3 cap = mix(vec3(0.30, 1.05, 0.68), vec3(1.15, 0.36, 0.36), vSide);
  // bright at the crest, fading toward the floor so the rungs read as depth
  gl_FragColor = vec4(cap * 1.25, 0.10 + vGlow * 0.42);
}
`;

/* the depth-profile silhouette riding each wall's crest */
const outlineFrag = /* glsl */ `
varying float vGlow;
varying float vSide;
varying float vTw;
void main() {
  vec3 cap = mix(vec3(0.32, 1.05, 0.68), vec3(1.2, 0.38, 0.38), vSide);
  gl_FragColor = vec4(cap * 1.4, 0.6);
}
`;

const bookFrag = /* glsl */ `
uniform float uTime;
varying float vGlow;
varying float vSide;
varying float vTw;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = length(d);
  float a = smoothstep(0.5, 0.12, r);
  if (a < 0.02) discard;
  vec3 bidBody = vec3(0.06, 0.34, 0.22);
  vec3 bidCap  = vec3(0.32, 1.15, 0.72);
  vec3 askBody = vec3(0.42, 0.10, 0.12);
  vec3 askCap  = vec3(1.25, 0.36, 0.36);
  vec3 body = mix(bidBody, askBody, vSide);
  vec3 cap  = mix(bidCap, askCap, vSide);
  float tw = 0.75 + 0.25 * sin(uTime * 2.2 + vTw * 40.0);
  vec3 col = mix(body, cap, vGlow) * tw;
  col *= 0.55 + vGlow * 0.9;
  gl_FragColor = vec4(col, a * (0.5 + vGlow * 0.5));
}
`;

function Book({
  tape,
  speedRef,
  paused,
  burstsRef,
}: {
  tape: Tape;
  speedRef: React.MutableRefObject<number>;
  paused: React.MutableRefObject<boolean>;
  burstsRef: React.MutableRefObject<Burst[]>;
}) {
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const heights = useMemo(() => new Float32Array(LEVELS * 2), []);
  const smoothSpeed = useRef(1);

  const { geoPts, geoEdges, geoOutline, geoLadder } = useMemo(() => {
    const n = LEVELS * 2 * PER_LEVEL;
    const side = new Float32Array(n);
    const level = new Float32Array(n);
    const rand = new Float32Array(n * 3);
    const tw = new Float32Array(n);
    let i = 0;
    for (let s = 0; s < 2; s++) {
      for (let l = 0; l < LEVELS; l++) {
        for (let p = 0; p < PER_LEVEL; p++, i++) {
          side[i] = s;
          level[i] = l;
          rand[i * 3] = Math.random();
          rand[i * 3 + 1] = Math.random();
          rand[i * 3 + 2] = Math.random();
          tw[i] = Math.random();
        }
      }
    }

    const fromIndices = (idx: number[]) => {
      const m = idx.length;
      const g = new THREE.BufferGeometry();
      const pos = new Float32Array(m * 3);
      const sd = new Float32Array(m);
      const lv = new Float32Array(m);
      const rd = new Float32Array(m * 3);
      const t = new Float32Array(m);
      idx.forEach((pi, k) => {
        sd[k] = side[pi];
        lv[k] = level[pi];
        rd[k * 3] = rand[pi * 3];
        rd[k * 3 + 1] = rand[pi * 3 + 1];
        rd[k * 3 + 2] = rand[pi * 3 + 2];
        t[k] = tw[pi];
      });
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setAttribute("aSide", new THREE.BufferAttribute(sd, 1));
      g.setAttribute("aLevel", new THREE.BufferAttribute(lv, 1));
      g.setAttribute("aRand", new THREE.BufferAttribute(rd, 3));
      g.setAttribute("aTw", new THREE.BufferAttribute(t, 1));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, -8), 24);
      return g;
    };

    // points: every particle
    const geoPts = fromIndices(Array.from({ length: n }, (_, k) => k));

    // plexus edges: a loose chain inside each level + occasional cross-level ties
    const edgeIdx: number[] = [];
    const at = (s: number, l: number, p: number) => (s * LEVELS + l) * PER_LEVEL + p;
    for (let s = 0; s < 2; s++) {
      for (let l = 0; l < LEVELS; l++) {
        for (let p = 0; p < PER_LEVEL - 1; p++) {
          if (Math.random() < 0.2) {
            edgeIdx.push(at(s, l, p), at(s, l, p + 1));
          }
          // cross-level ties span far apart out in the tails, so keep them rare
          if (l < LEVELS - 1 && Math.random() < 0.05) {
            edgeIdx.push(at(s, l, p), at(s, l + 1, Math.floor(Math.random() * PER_LEVEL)));
          }
        }
      }
    }
    const geoEdges = fromIndices(edgeIdx);

    // crest outline: synthetic particles pinned to each level's top rim,
    // joined level-to-level — the classic depth-chart silhouette
    const crest = () => {
      const m = (LEVELS - 1) * 2 * 2; // segments per side, 2 verts each
      const g = new THREE.BufferGeometry();
      const pos = new Float32Array(m * 3);
      const sd = new Float32Array(m);
      const lv = new Float32Array(m);
      const rd = new Float32Array(m * 3);
      const t = new Float32Array(m);
      let k = 0;
      for (let s = 0; s < 2; s++) {
        for (let l = 0; l < LEVELS - 1; l++) {
          for (const ll of [l, l + 1]) {
            sd[k] = s;
            lv[k] = ll;
            rd[k * 3] = 0.5;
            rd[k * 3 + 1] = 1;
            rd[k * 3 + 2] = 0.5;
            t[k] = 0.5;
            k++;
          }
        }
      }
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setAttribute("aSide", new THREE.BufferAttribute(sd, 1));
      g.setAttribute("aLevel", new THREE.BufferAttribute(lv, 1));
      g.setAttribute("aRand", new THREE.BufferAttribute(rd, 3));
      g.setAttribute("aTw", new THREE.BufferAttribute(t, 1));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, -8), 24);
      return g;
    };
    const geoOutline = crest();

    // straight, distinguishable ladder lines: floor → crest at every level
    const ladder = () => {
      const m = rungLevels.length * 2 * 2;
      const g = new THREE.BufferGeometry();
      const pos = new Float32Array(m * 3);
      const sd = new Float32Array(m);
      const lv = new Float32Array(m);
      const rd = new Float32Array(m * 3);
      const t = new Float32Array(m);
      let k = 0;
      for (let s = 0; s < 2; s++) {
        for (const l of rungLevels) {
          for (const yTop of [0, 1]) {
            sd[k] = s;
            lv[k] = l;
            rd[k * 3] = 0.5;
            rd[k * 3 + 1] = yTop;
            rd[k * 3 + 2] = 0.5;
            t[k] = 0.5;
            k++;
          }
        }
      }
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setAttribute("aSide", new THREE.BufferAttribute(sd, 1));
      g.setAttribute("aLevel", new THREE.BufferAttribute(lv, 1));
      g.setAttribute("aRand", new THREE.BufferAttribute(rd, 3));
      g.setAttribute("aTw", new THREE.BufferAttribute(t, 1));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 12);
      return g;
    };
    const geoLadder = ladder();

    return { geoPts, geoEdges, geoOutline, geoLadder };
  }, []);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(typeof window !== "undefined" ? window.devicePixelRatio : 1, 1.5) },
      uHeights: { value: heights },
    }),
    [heights],
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    uniforms.uTime.value += dt;
    if (!paused.current) {
      // Ease toward the throttle target. Snapping straight to a new rate makes
      // the book lurch into a different regime in a single frame, which is the
      // jarring part of dragging the slider — not the speed itself.
      const target = speedRef.current || 1;
      smoothSpeed.current += (target - smoothSpeed.current) * Math.min(1, dt * 3);
      // Advance in bounded slices: one oversized step lets the mid jump several
      // ticks at once, which rolls the depth arrays and reads as a teleport.
      let remaining = dt * 1000 * smoothSpeed.current;
      let bidExec = 0;
      let askExec = 0;
      let guard = 0;
      while (remaining > 0.001 && guard++ < 16) {
        const slice = Math.min(30, remaining);
        remaining -= slice;
        for (const e of tape.step(slice)) {
          if (e.type === "exec") {
            if (e.side === 0) bidExec += e.qty;
            else askExec += e.qty;
          }
        }
      }
      if (bidExec > 0) burstsRef.current.push({ side: 0, mag: Math.min(1, bidExec / 260) });
      if (askExec > 0) burstsRef.current.push({ side: 1, mag: Math.min(1, askExec / 260) });
    }
    // smooth toward the live book — in time, and across neighbouring levels so
    // the crest reads as a depth curve instead of per-level sawtooth noise
    const k = Math.min(1, dt * 7);
    const sample = (arr: Float32Array, l: number) => Math.min(300, arr[Math.max(0, Math.min(LEVELS - 1, l))]);
    // radius-3 triangular blur: enough to turn per-level noise into a readable
    // depth mound while still tracking real shifts in liquidity
    const blur = (arr: Float32Array, l: number) => {
      let sum = 0;
      let wsum = 0;
      for (let d = -3; d <= 3; d++) {
        const w = 4 - Math.abs(d);
        sum += sample(arr, l + d) * w;
        wsum += w;
      }
      return (sum / wsum) * HS;
    };
    for (let l = 0; l < LEVELS; l++) {
      heights[l] += (blur(tape.bidDepth, l) - heights[l]) * k;
      heights[LEVELS + l] += (blur(tape.askDepth, l) - heights[LEVELS + l]) * k;
    }
  });

  return (
    <group>
      <points geometry={geoPts} frustumCulled={false}>
        <shaderMaterial
          ref={matRef}
          vertexShader={bookVert}
          fragmentShader={bookFrag}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      <lineSegments geometry={geoEdges} frustumCulled={false}>
        <shaderMaterial
          vertexShader={bookVert}
          fragmentShader={edgeFrag}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </lineSegments>
      <lineSegments geometry={geoOutline} frustumCulled={false}>
        <shaderMaterial
          vertexShader={bookVert}
          fragmentShader={outlineFrag}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </lineSegments>
      <lineSegments geometry={geoLadder} frustumCulled={false}>
        <shaderMaterial
          vertexShader={bookVert}
          fragmentShader={ladderFrag}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </lineSegments>
    </group>
  );
}

/* ── execution sparks in the canyon ─────────────────────────────── */

const sparkVert = /* glsl */ `
uniform float uTime;
uniform float uPixelRatio;
attribute vec3 aVel;
attribute float aT0;
attribute float aDur;
attribute float aKind;
varying float vFade;
void main() {
  float t = clamp((uTime - aT0) / aDur, 0.0, 1.0);
  float alive = step(0.0, aT0) * step(0.0001, 1.0 - t);
  vec3 pos = position + aVel * t * aDur;
  pos.y += -0.6 * t * t * aDur;
  vFade = alive * (1.0 - smoothstep(0.55, 1.0, t)) * smoothstep(0.0, 0.05, t);
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (aKind > 0.5 ? 6.5 : 3.2) * uPixelRatio * (4.6 / max(0.4, -mv.z)) * (0.4 + 0.6 * vFade);
}
`;

const sparkFrag = /* glsl */ `
varying float vFade;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float a = smoothstep(0.5, 0.08, length(d)) * vFade;
  if (a < 0.02) discard;
  vec3 col = mix(vec3(0.56, 0.91, 1.0), vec3(1.0), 0.3) * 1.6;
  gl_FragColor = vec4(col, a);
}
`;

function Sparks({
  paused,
  burstsRef,
}: {
  paused: React.MutableRefObject<boolean>;
  burstsRef: React.MutableRefObject<Burst[]>;
}) {
  const write = useRef(0);
  const geoRef = useRef<THREE.BufferGeometry>(null);

  const buffers = useMemo(() => {
    return {
      pos: new Float32Array(SPARKS * 3),
      vel: new Float32Array(SPARKS * 3),
      t0: new Float32Array(SPARKS).fill(-1),
      dur: new Float32Array(SPARKS).fill(1),
      kind: new Float32Array(SPARKS),
    };
  }, []);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(typeof window !== "undefined" ? window.devicePixelRatio : 1, 1.5) },
    }),
    [],
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    uniforms.uTime.value += dt;
    if (paused.current) {
      burstsRef.current.length = 0;
      return;
    }
    const g = geoRef.current;
    if (!g) return;
    const now = uniforms.uTime.value;
    let spawned = 0;
    for (const b of burstsRef.current) {
      const count = Math.min(30, 8 + Math.floor(b.mag * 26));
      const sgn = b.side === 0 ? -1 : 1;
      for (let i = 0; i < count && spawned < 90; i++, spawned++) {
        const w = write.current;
        write.current = (write.current + 1) % SPARKS;
        buffers.pos[w * 3] = sgn * (GAP + Math.random() * 0.55);
        buffers.pos[w * 3 + 1] = 0.15 + Math.random() * 1.15;
        buffers.pos[w * 3 + 2] = (Math.random() - 0.5) * 1.2;
        buffers.vel[w * 3] = -sgn * (0.55 + Math.random() * 0.95);
        buffers.vel[w * 3 + 1] = 0.45 + Math.random() * 1.15;
        buffers.vel[w * 3 + 2] = (Math.random() - 0.5) * 0.7;
        buffers.t0[w] = now;
        buffers.dur[w] = 0.6 + Math.random() * 0.7;
        buffers.kind[w] = Math.random() > 0.82 ? 1 : 0;
      }
    }
    burstsRef.current.length = 0;
    if (spawned > 0) {
      g.attributes.position.needsUpdate = true;
      (g.attributes.aVel as THREE.BufferAttribute).needsUpdate = true;
      (g.attributes.aT0 as THREE.BufferAttribute).needsUpdate = true;
      (g.attributes.aDur as THREE.BufferAttribute).needsUpdate = true;
      (g.attributes.aKind as THREE.BufferAttribute).needsUpdate = true;
    }
  });

  return (
    <points frustumCulled={false}>
      <bufferGeometry ref={geoRef}>
        <bufferAttribute attach="attributes-position" args={[buffers.pos, 3]} />
        <bufferAttribute attach="attributes-aVel" args={[buffers.vel, 3]} />
        <bufferAttribute attach="attributes-aT0" args={[buffers.t0, 1]} />
        <bufferAttribute attach="attributes-aDur" args={[buffers.dur, 1]} />
        <bufferAttribute attach="attributes-aKind" args={[buffers.kind, 1]} />
      </bufferGeometry>
      <shaderMaterial
        vertexShader={sparkVert}
        fragmentShader={sparkFrag}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

/* ── the spread beacon ──────────────────────────────────────────── */

function Beacon() {
  const pulse = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (pulse.current) {
      const t = clock.elapsedTime;
      const s = 1 + Math.sin(t * 2.1) * 0.12;
      pulse.current.scale.set(s, 1, s);
    }
  });
  return (
    <group>
      {/* vertical beam at the touch */}
      <mesh ref={pulse} position={[0, 0.85, 0.1]}>
        <boxGeometry args={[0.016, 1.7, 0.016]} />
        <meshBasicMaterial color={new THREE.Color("#8fe8ff").multiplyScalar(2.8)} toneMapped={false} />
      </mesh>
      {/* baseline of light running along the price axis */}
      <mesh position={[0, 0.002, 0]}>
        <boxGeometry args={[(GAP + XSPAN) * 2.05, 0.004, 0.022]} />
        <meshBasicMaterial
          color={new THREE.Color("#8fe8ff").multiplyScalar(0.9)}
          toneMapped={false}
          transparent
          opacity={0.6}
        />
      </mesh>
      <pointLight position={[0, 1.3, 1.6]} intensity={2.6} distance={7} color="#8fe8ff" />
    </group>
  );
}

/* ── phantom orders (the visitor's own) ─────────────────────────── */

function Phantoms({ tape }: { tape: Tape }) {
  const inst = useRef<THREE.InstancedMesh>(null);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const amber = useMemo(() => new THREE.Color("#ffb454").multiplyScalar(2.2), []);
  const filled = useMemo(() => new THREE.Color("#3fdc97").multiplyScalar(2.2), []);

  useFrame(({ clock }) => {
    const im = inst.current;
    if (!im) return;
    let n = 0;
    for (const p of tape.phantoms) {
      const loc = tape.locate(p.tick);
      if (!loc || n >= 8) continue;
      const sgn = loc.side === 0 ? -1 : 1;
      const h = Math.min(300, tape.depthAt(loc.side, loc.level)) * HS;
      const bob = Math.sin(clock.elapsedTime * 2.4 + p.id) * 0.05;
      m.makeTranslation(sgn * (GAP + levelX(loc.level + 0.5)), h + 0.22 + bob, 0);
      im.setMatrixAt(n, m);
      im.setColorAt(n, p.filled ? filled : amber);
      n++;
    }
    im.count = n;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={inst} args={[undefined, undefined, 8]} frustumCulled={false}>
      <octahedronGeometry args={[0.055]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

/* ── pointer interaction: hover depth, click to rest an order ───── */

function PickPlanes({
  tape,
  onHover,
  onPick,
}: {
  tape: Tape;
  onHover: (h: HoverInfo | null) => void;
  onPick: (side: Side, tick: number) => void;
}) {
  const resolve = (e: ThreeEvent<PointerEvent | MouseEvent>): { side: Side; level: number } | null => {
    // the book group is translated *and* rotated, so map the world-space hit
    // back into book space before inverting the price-axis compression
    const grp = e.object.parent;
    if (!grp) return null;
    const bx = grp.worldToLocal(e.point.clone()).x;
    const lx = Math.abs(bx) - GAP;
    if (lx < 0 || lx > XSPAN) return null;
    const level = Math.round(LEVELS * Math.pow(lx / XSPAN, 1 / XPOW) - 0.5);
    if (level < 0 || level >= LEVELS) return null;
    return { side: bx < 0 ? 0 : 1, level };
  };
  const toTick = (side: Side, level: number) =>
    side === 0 ? tape.bestBidTick() - level : tape.bestAskTick() + level;

  const planeProps = (side: Side) => ({
    position: [(side === 0 ? -1 : 1) * (GAP + XSPAN / 2), 1.2, 0] as [number, number, number],
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      const r = resolve(e);
      if (!r) return onHover(null);
      onHover({
        side: r.side,
        tick: toTick(r.side, r.level),
        depth: Math.round(tape.depthAt(r.side, r.level)),
        x: e.nativeEvent.clientX,
        y: e.nativeEvent.clientY,
      });
    },
    onPointerOut: () => onHover(null),
    onClick: (e: ThreeEvent<MouseEvent>) => {
      const r = resolve(e);
      if (r) onPick(r.side, toTick(r.side, r.level));
    },
  });

  return (
    <>
      {([0, 1] as Side[]).map((s) => (
        <mesh key={s} {...planeProps(s)}>
          <boxGeometry args={[XSPAN, 3, 2.6]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      ))}
    </>
  );
}

/* ── camera rig ─────────────────────────────────────────────────── */

function Rig() {
  const { camera, pointer } = useThree();
  useFrame(() => {
    // frontal on the book, aimed left of its center so the walls clear the copy
    const tx = LOOK + pointer.x * 0.45;
    const ty = 1.75 + pointer.y * 0.28;
    const tz = 7.1;
    const k = 0.035;
    camera.position.x += (tx - camera.position.x) * k;
    camera.position.y += (ty - camera.position.y) * k;
    camera.position.z += (tz - camera.position.z) * k;
    camera.lookAt(LOOK, 0.95, 0);
  });
  return null;
}

/* ── scene root ─────────────────────────────────────────────────── */

export default function TapeScene(props: TapeSceneProps) {
  // starts high; if sustained fps drops, Bloom and hi-dpi are shed for good
  const [effects, setEffects] = useState(props.quality === "high");
  const burstsRef = useRef<Burst[]>([]);
  return (
    <Canvas
      frameloop={props.active ? "always" : "never"}
      dpr={effects ? [1, 1.5] : 1}
      camera={{ position: [LOOK, 2.3, 7.4], fov: 42 }}
      gl={{ antialias: false, powerPreference: "high-performance" }}
      style={{ position: "absolute", inset: 0 }}
    >
      <PerformanceMonitor onDecline={() => setEffects(false)} />
      <color attach="background" args={["#060809"]} />
      <fog attach="fog" args={["#060809", 9, 19]} />
      <Rig />
      <group position={[GX, 0, 0]} rotation-y={-0.12}>
        <Book tape={props.tape} speedRef={props.speedRef} paused={props.paused} burstsRef={burstsRef} />
        <Sparks paused={props.paused} burstsRef={burstsRef} />
        <Beacon />
        <Phantoms tape={props.tape} />
        <PickPlanes tape={props.tape} onHover={props.onHover} onPick={props.onPick} />
      </group>
      <Grid
        position={[0, -0.015, 0]}
        args={[40, 40]}
        cellSize={0.5}
        cellThickness={0.4}
        cellColor="#10161b"
        sectionSize={2.5}
        sectionThickness={0.7}
        sectionColor="#182027"
        fadeDistance={15}
        fadeStrength={2.8}
        infiniteGrid
      />
      {effects && (
        <EffectComposer>
          <Bloom
            mipmapBlur
            intensity={0.7}
            luminanceThreshold={0.5}
            luminanceSmoothing={0.35}
            resolutionX={512}
            resolutionY={288}
          />
        </EffectComposer>
      )}
    </Canvas>
  );
}

export { tickToPrice };
