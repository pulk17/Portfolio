/**
 * The replay core behind THE TAPE.
 *
 * A deterministic limit-order-book flow generator: seeded RNG, Hawkes-style
 * self-exciting arrival intensity (bursts cluster like real tape), a drifting
 * mid with momentum, and add/cancel/execute events maintained against a real
 * depth ladder. Same seed → same tape, every visit.
 *
 * This module is engine-agnostic on purpose: `Tape` exposes the exact surface
 * a WASM-compiled PitchFork core would — swap `step()`'s internals for engine
 * calls and the scene never knows the difference.
 */

export type Side = 0 | 1; // 0 = bid, 1 = ask

export interface MarketEvent {
  type: "add" | "cancel" | "exec";
  side: Side;
  /** price in integer ticks */
  tick: number;
  qty: number;
  /** sim-time of the event, ms */
  t: number;
}

export interface PhantomOrder {
  id: number;
  side: Side;
  tick: number;
  qty: number;
  placedAt: number;
  filled: boolean;
  filledAt?: number;
}

/** deterministic 32-bit RNG */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const LEVELS = 48; // depth window per side, in ticks from best

export class Tape {
  private rng: () => number;
  /** depth per side, indexed by distance-from-best (0 = best) */
  bidDepth = new Float32Array(LEVELS);
  askDepth = new Float32Array(LEVELS);
  /** mid price in ticks (fractional while drifting) */
  mid: number;
  /** half-spread in ticks */
  halfSpread = 1;

  simTime = 0; // ms of simulated session
  totalMsgs = 0;
  totalExecs = 0;
  totalVolume = 0;

  /** exponentially-decayed message rate, msgs per sim-second */
  msgRate = 0;

  private intensity = 1; // Hawkes excitation
  private momentum = 0;
  private phantomSeq = 0;
  phantoms: PhantomOrder[] = [];

  /** equilibrium depth per level — the book mean-reverts here so it can't blow up */
  private baseline = new Float32Array(LEVELS);

  constructor(seed = 0x17c0ffee, startMid = 18242) {
    this.rng = mulberry32(seed);
    this.mid = startMid;
    // pre-seed a plausible resting book: heavier away from touch
    for (let i = 0; i < LEVELS; i++) {
      this.baseline[i] = 40 + 90 * (1 - Math.exp(-i / 14));
      this.bidDepth[i] = this.baseline[i] * (0.6 + 0.8 * this.rng());
      this.askDepth[i] = this.baseline[i] * (0.6 + 0.8 * this.rng());
    }
  }

  bestBidTick() {
    return Math.round(this.mid - this.halfSpread);
  }
  bestAskTick() {
    return Math.round(this.mid + this.halfSpread);
  }

  /** depth at a distance-from-best index */
  depthAt(side: Side, level: number) {
    if (level < 0 || level >= LEVELS) return 0;
    return side === 0 ? this.bidDepth[level] : this.askDepth[level];
  }

  /** convert an absolute tick to (side, level) if inside the window */
  locate(tick: number): { side: Side; level: number } | null {
    const bb = this.bestBidTick();
    const ba = this.bestAskTick();
    if (tick <= bb && bb - tick < LEVELS) return { side: 0, level: bb - tick };
    if (tick >= ba && tick - ba < LEVELS) return { side: 1, level: tick - ba };
    return null;
  }

  injectPhantom(side: Side, tick: number, qty = 100): PhantomOrder {
    const order: PhantomOrder = {
      id: ++this.phantomSeq,
      side,
      tick,
      qty,
      placedAt: this.simTime,
      filled: false,
    };
    this.phantoms.push(order);
    if (this.phantoms.length > 8) this.phantoms.shift();
    return order;
  }

  /**
   * Advance the simulation by `simMs` of session time.
   * Returns the events emitted (capped so a huge throttle jump can't
   * allocate unboundedly — beyond the cap the book still updates statistically).
   */
  step(simMs: number): MarketEvent[] {
    const events: MarketEvent[] = [];
    const CAP = 220; // max discrete events surfaced per frame

    // baseline ~45 msgs/sec, excited up to several hundred
    let expected = (simMs / 1000) * 45 * this.intensity;
    let n = 0;
    // Poisson-ish draw, clamped
    while (expected > 0 && n < 4000) {
      if (this.rng() < Math.min(1, expected)) n++;
      expected -= 1;
    }

    for (let i = 0; i < n; i++) {
      const ev = this.emitOne(simMs / Math.max(n, 1));
      if (events.length < CAP && ev) events.push(ev);
    }

    // Hawkes decay + occasional burst kick
    this.intensity += -0.8 * (this.intensity - 1) * (simMs / 1000);
    if (this.rng() < 0.012 * (simMs / 16)) {
      this.intensity = Math.min(9, this.intensity + 2.2 + 3 * this.rng());
      this.momentum = (this.rng() - 0.5) * 2.4;
    }

    // mid drift: momentum + noise, mean-reverting momentum
    this.momentum *= Math.exp(-simMs / 2600);
    const drift =
      this.momentum * (simMs / 1000) + (this.rng() - 0.5) * 0.16 * Math.sqrt(simMs / 16);
    if (Math.abs(drift) > 0.001) this.shiftMid(drift);

    // mean-revert toward the baseline and hard-cap: adds outnumber cancels in
    // the generator, so without this the book inflates without bound
    const relax = Math.min(0.5, (simMs / 1000) * 0.45);
    for (let i = 0; i < LEVELS; i++) {
      this.bidDepth[i] += (this.baseline[i] - this.bidDepth[i]) * relax;
      this.askDepth[i] += (this.baseline[i] - this.askDepth[i]) * relax;
      if (this.bidDepth[i] > 300) this.bidDepth[i] = 300;
      if (this.askDepth[i] > 300) this.askDepth[i] = 300;
    }

    this.simTime += simMs;
    const inst = (n / Math.max(simMs, 0.01)) * 1000;
    this.msgRate += (inst - this.msgRate) * Math.min(1, simMs / 900);

    this.checkPhantoms(events);
    return events;
  }

  private emitOne(dt: number): MarketEvent | null {
    this.totalMsgs++;
    const r = this.rng();
    const side: Side = this.rng() < 0.5 + this.momentum * 0.12 ? 0 : 1;
    const depth = side === 0 ? this.bidDepth : this.askDepth;
    this.simTime += dt * 0.0001; // sub-jitter for ordering

    if (r < 0.58) {
      // ADD — levels near touch preferred
      const level = Math.min(LEVELS - 1, Math.floor(-Math.log(1 - this.rng()) * 9));
      const qty = 20 + Math.floor(this.rng() * 180);
      depth[level] += qty;
      return { type: "add", side, tick: this.levelToTick(side, level), qty, t: this.simTime };
    } else if (r < 0.86) {
      // CANCEL — proportional to resting depth
      const level = Math.min(LEVELS - 1, Math.floor(this.rng() * LEVELS));
      const avail = depth[level];
      if (avail < 5) return null;
      const qty = Math.min(avail, 15 + Math.floor(this.rng() * 120));
      depth[level] = Math.max(0, avail - qty);
      return { type: "cancel", side, tick: this.levelToTick(side, level), qty, t: this.simTime };
    } else {
      // EXEC — aggressor hits the touch of `side`
      const qty = 30 + Math.floor(this.rng() * 260 * this.intensity * 0.4);
      const taken = Math.min(depth[0], qty);
      depth[0] = Math.max(0, depth[0] - qty);
      this.totalExecs++;
      this.totalVolume += taken;
      // eaten touch → price impact
      if (depth[0] < 8) {
        this.shiftMid(side === 0 ? -0.6 : 0.6);
        this.intensity = Math.min(9, this.intensity + 0.5);
      }
      return { type: "exec", side, tick: this.levelToTick(side, 0), qty: taken || qty, t: this.simTime };
    }
  }

  private levelToTick(side: Side, level: number) {
    return side === 0 ? this.bestBidTick() - level : this.bestAskTick() + level;
  }

  /** move mid by `dTicks`, rolling the depth arrays so levels stay anchored to best */
  private shiftMid(dTicks: number) {
    const before = Math.round(this.mid);
    this.mid += dTicks;
    const after = Math.round(this.mid);
    let shift = after - before;
    while (shift > 0) {
      // price up: asks roll toward viewer, bids get new far level
      rollUp(this.askDepth);
      rollDown(this.bidDepth, this.seedQty());
      shift--;
    }
    while (shift < 0) {
      rollUp(this.bidDepth);
      rollDown(this.askDepth, this.seedQty());
      shift++;
    }
  }

  private seedQty() {
    return 30 + 110 * this.rng();
  }

  private checkPhantoms(events: MarketEvent[]) {
    for (const p of this.phantoms) {
      if (p.filled) continue;
      // a phantom fills when price trades through its tick
      const crossed = p.side === 0 ? this.bestBidTick() < p.tick : this.bestAskTick() > p.tick;
      const executedAt = events.some((e) => e.type === "exec" && Math.abs(e.tick - p.tick) <= 1);
      if (crossed || executedAt) {
        p.filled = true;
        p.filledAt = this.simTime;
      }
    }
  }
}

function rollUp(a: Float32Array) {
  for (let i = 0; i < a.length - 1; i++) a[i] = a[i + 1];
  a[a.length - 1] = a[a.length - 2] * 0.9;
}
function rollDown(a: Float32Array, seed: number) {
  for (let i = a.length - 1; i > 0; i--) a[i] = a[i - 1];
  a[0] = Math.max(6, a[0] * 0.25 + seed * 0.3);
}

/** format a tick as a dollar price (tick = 1¢, so 18242 → $182.42) */
export function tickToPrice(tick: number) {
  return (tick / 100).toFixed(2);
}
