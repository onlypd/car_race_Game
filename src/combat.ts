import { damage, cars, clamp, Driver, gapOnTrack, items, kick } from "./shared";

export type Bolt = {
  x: number;
  d: number;
  side: number;
  speed: number;
  owner: string;
  ttl: number;
  direction: number;
  target?: string;
  eligible?: string[];
};
export type Patch = {
  x: number;
  d: number;
  ttl: number;
  owner: string;
  flight: number;
  speed: number;
};
export type Burst = {
  x: number;
  d: number;
  kind:
    | "strike"
    | "hit"
    | "block"
    | "fire"
    | "slick"
    | "repair"
    | "launch"
    | "collect";
  color: number;
};
export function say(p: Driver, event: string) {
  p.event = event;
  p.seq++;
}
export type Storm = {
  d: number;
  x: number;
  owner: string;
  age: number;
  strikes: number;
  affected: string[];
};
export const pulseRange = 200;
export const lightningTiming = {
  interval: 0.28,
  count: 3,
  field: 7,
  range: 200,
};
export function targetFor(
  p: Driver,
  drivers: Driver[],
  length: number,
  dir: number,
) {
  let best: Driver | undefined,
    score = Infinity;
  for (const q of drivers) {
    const d = gapOnTrack(q.d - p.d, length) * dir;
    if (
      q.id === p.id ||
      q.finish ||
      !q.online ||
      d <= 0 ||
      d > pulseRange ||
      q.lift > 1.5
    )
      continue;
    const dx = Math.abs(q.x - p.x);
    if (q.wreck) continue;
    if (Math.hypot(dx, d) < score) {
      best = q;
      score = Math.hypot(dx, d);
    }
  }
  return best;
}
// Warn locked targets and drivers about to intercept a shot in either direction.
export function incomingPulse(p: Driver, bolts: Bolt[], length: number) {
  if (p.finish || p.wreck || p.shield || p.lift > 1.5) return false;
  return bolts.some((b) => {
    if (b.owner === p.id || !b.eligible?.includes(p.id)) return false;
    const gap = gapOnTrack(p.d - b.d, length) * b.direction;
    const closing = (b.speed - p.v) * b.direction;
    if (gap < 0 || closing <= 0) return false;
    const eta = gap / closing;
    if (eta > Math.min(0.85, b.ttl)) return false;
    return (
      (b.target === p.id && gap > 24) ||
      Math.abs(p.x - b.x + (p.side - b.side) * eta) <= 1.65
    );
  });
}
export class Combat {
  storms: Storm[] = [];
  bolts: Bolt[] = [];
  patches: Patch[] = [];
  bursts: Burst[] = [];
  emit(p: { x: number; d: number }, kind: Burst["kind"], color: number) {
    this.bursts.push({ x: p.x, d: p.d, kind, color });
  }
  use(
    p: Driver,
    i: number,
    backward = false,
    drivers: Driver[] = [],
    length = 1,
    forward = false,
  ) {
    const n = p.slots[i];
    if (
      ((p.wreck || p.pulseLock) && n !== 4) ||
      n == null ||
      n < 0 ||
      p.cd ||
      (n === 7 && p.air)
    )
      return;
    p.slots[i] = -1;
    p.cd = 0.6;
    p.uses++;
    say(p, items[n]);
    switch (n) {
      case 0:
        p.boost = 2.3;
        p.tow = 0;
        this.emit(p, "launch", n);
        break;
      case 1:
        p.shield = 5;
        this.emit(p, "launch", n);
        break;
      case 2:
        this.bolts.push({
          x: p.x,
          d: p.d + (backward ? -2 : 2),
          direction: backward ? -1 : 1,
          side: clamp(p.side * 0.38, -6, 6),
          speed: p.v + (backward ? -160 : 160),
          owner: p.id,
          ttl: pulseRange / 160,
        });
        this.emit(p, "fire", n);
        break;
      case 3:
        // Throw relative to the moving car. Arm on landing.
        this.patches.push({
          x: p.x,
          d: p.d + (forward ? 2 : -2),
          ttl: 9,
          owner: p.id,
          flight: 0.32,
          speed: p.v + (forward ? 42 : -21),
        });
        break;
      case 4:
        p.hp = 100;
        p.roll = p.pitch = 0;
        p.wreck = p.pulseLock = 0;
        p.slow =
          p.stun =
          p.slip =
          p.hit =
          p.slide =
          p.rollRate =
          p.pitchRate =
            0;
        p.side *= 0.25;
        p.v = Math.max(p.v, 48);
        p.heal = 1;
        this.emit(p, "repair", n);
        break;
      case 5:
        p.charge = 10;
        break;
      case 7:
        p.air = true;
        p.vy = 12;
        p.jumps++;
        this.emit(p, "launch", 7);
        break;
      case 8:
        this.emit(p, "launch", 8);
        for (const q of drivers) {
          const gap = gapOnTrack(q.d - p.d, length) * (backward ? -1 : 1);
          if (
            q === p ||
            q.pulseLock ||
            !q.online ||
            q.finish ||
            q.wreck ||
            gap < 0 ||
            Math.hypot(gap, q.x - p.x) > 22 ||
            q.lift > 2
          )
            continue;
          if (q.shield) {
            q.blocks++;
            this.emit(q, "block", 1);
            continue;
          }
          kick(q, (q.x >= p.x ? 1 : -1) * 13, -Math.min(12, Math.max(0, q.v)));
          q.stun = 0.48;
          p.hits++;
          say(q, "Repulsor from " + p.name);
          this.emit(q, "hit", 8);
        }
        break;
      case 6:
        this.storms.push({
          x: p.x,
          d: p.d + (backward ? -1 : 1) * lightningTiming.range,
          owner: p.id,
          age: 0,
          strikes: 0,
          affected: [],
        });
        break;
    }
  }
  step(
    drivers: Driver[],
    length: number,
    dt: number,
    track?: import("./shared").Track,
  ) {
    for (const p of drivers)
      for (const key of ["slow", "pulseLock"] as const)
        p[key] = Math.max(0, p[key] - dt - 1e-12);
    this.storms = this.storms.filter((a) => {
      a.age += dt;
      while (
        a.strikes < lightningTiming.count &&
        a.age >= a.strikes * lightningTiming.interval
      ) {
        this.emit(a, "strike", 6);
        a.strikes++;
      }
      if (
        a.age >=
        lightningTiming.field +
          (lightningTiming.count - 1) * lightningTiming.interval
      )
        return false;
      if (a.strikes === lightningTiming.count)
        for (const q of drivers) {
          if (
            !q.online ||
            q.finish ||
            q.id === a.owner ||
            q.wreck ||
            a.affected.includes(q.id) ||
            q.lift > 1.25
          )
            continue;
          if (Math.hypot(q.x - a.x, gapOnTrack(q.d - a.d, length)) > 3.4)
            continue;
          a.affected.push(q.id);
          damage(q, 32);
          q.slow = 1;
          q.v *= 0.62;
          say(q, "Electrified");
          this.emit(q, "hit", 6);
          const owner = drivers.find((p) => p.id === a.owner);
          if (owner && owner !== q) {
            owner.hits++;
            say(owner, "Shocked " + q.name);
          }
        }
      return true;
    });
    this.bolts = this.bolts.filter((b) => {
      const owner = drivers.find((p) => p.id === b.owner)!;
      const step = Math.min(dt, b.ttl);
      if (!b.eligible) {
        // Restrict both homing and interception to cars in launch range.
        // Forward shots inherit speed, so TTL alone would let a fast car
        // hit a stationary rival well beyond the indicated range.
        b.eligible = drivers
          .filter((q) => {
            const d = gapOnTrack(q.d - owner.d, length) * b.direction;
            return q.online && !q.finish && d > 0 && d <= pulseRange;
          })
          .map((q) => q.id);
        const lock = targetFor(owner, drivers, length, b.direction);
        b.target = lock?.id;
      }
      const target = drivers.find(
        (q) => q.id === b.target && q.online && !q.finish,
      );
      if (target) {
        const distance = gapOnTrack(target.d - b.d, length) * b.direction;
        // Track progress can exceed wheel speed on the inside of a bend.
        // Recover lost ground without extending the launch radius or lifetime.
        const closing = clamp(
          distance / Math.max(step, b.ttl - 0.05),
          160,
          230,
        );
        b.speed = target.v + closing * b.direction;
        const eta = clamp(distance / closing, step, 0.22);
        // Aim within the rails and keep the final 24 m dodgeable.
        if (distance > 24 || b.ttl === pulseRange / 160) {
          const walls = track?.bounds(target.d);
          const intercept = clamp(
            target.x + target.side * eta,
            walls?.left ?? -8,
            walls?.right ?? 8,
          );
          b.side = clamp((intercept - b.x) / eta, -48, 48);
        }
      }
      const travel = step * b.speed * b.direction;
      let victim: Driver | undefined,
        nearest = Infinity;
      // Sweep the bolt over this tick and resolve only the first bumper.
      for (const q of drivers) {
        if (
          !q.online ||
          q.finish ||
          q.wreck ||
          q === owner ||
          !b.eligible.includes(q.id)
        )
          continue;
        const gap = gapOnTrack(q.d - b.d, length) * b.direction;
        if (q.lift > 1.5 || gap < -2 || gap > travel + 2 || gap >= nearest)
          continue;
        if (
          Math.abs(
            q.x - b.x - b.side * clamp(gap / Math.abs(b.speed), 0, step),
          ) > 1.65
        )
          continue;
        victim = q;
        nearest = gap;
      }
      if (victim) {
        const q = victim;
        if (q.shield) {
          q.blocks++;
          say(q, "Blocked " + owner.name);
          say(owner, q.name + " blocked");
          this.emit(q, "block", 1);
        } else {
          owner.hits++;
          const sign = q.x > b.x ? 1 : q.x < b.x ? -1 : q.x > 0 ? -1 : 1;
          const scale = 1450 / cars[q.car].mass;
          kick(q, sign * 10 * scale, -Math.min(Math.max(0, q.v), 8 * scale));
          q.pulseLock = 1;
          q.v = q.side = q.travel = q.throttle = 0;
          say(q, "Pulse from " + owner.name);
          say(owner, "Hit " + q.name);
          this.emit(q, "hit", 2);
        }
        return false;
      }
      b.d += travel * b.direction;
      b.x += b.side * step;
      b.ttl -= dt;
      const bounds = track?.bounds(b.d);
      if (
        b.ttl > 0 &&
        b.x > (bounds?.left ?? -8) - 1 &&
        b.x < (bounds?.right ?? 8) + 1
      )
        return true;
      this.emit(b, "hit", 2);
      say(owner, "Pulse missed");
      return false;
    });
    this.patches = this.patches.filter((a) => {
      if (a.flight > 0) {
        a.d += a.speed * Math.min(a.flight, dt);
        a.flight = Math.max(0, a.flight - dt);
        if (a.flight) return true;
        this.emit(a, "slick", 3);
      }
      if ((a.ttl -= dt) <= 0) return false;
      for (const p of drivers) {
        if (
          !p.online ||
          p.finish ||
          p.wreck ||
          p.pulseLock ||
          p.id === a.owner ||
          p.lift > 1 ||
          Math.abs(p.x - a.x) >= 2.3 ||
          Math.abs(gapOnTrack(p.d - a.d, length)) >= 3
        )
          continue;
        p.slip = 2.4;
        kick(p, (p.x > a.x ? 1 : -1) * 8, 0);
        this.emit(p, "hit", 3);
        say(p, "Traction lost");
        const owner = drivers.find((q) => q.id === a.owner)!;
        owner.hits++;
        say(owner, "Slick hit " + p.name);
        return false;
      }
      return true;
    });
  }
}
