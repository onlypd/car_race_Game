import { cars, clamp, Driver, gapOnTrack, items, kick } from "./shared";

export type Bolt = {
  x: number;
  d: number;
  side: number;
  speed: number;
  owner: string;
  ttl: number;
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
  kind: "hit" | "block" | "fire" | "slick" | "repair" | "launch" | "collect";
  color: number;
};
export function say(p: Driver, event: string) {
  p.event = event;
  p.seq++;
}
export class Combat {
  bolts: Bolt[] = [];
  patches: Patch[] = [];
  bursts: Burst[] = [];
  emit(p: { x: number; d: number }, kind: Burst["kind"], color: number) {
    this.bursts.push({ x: p.x, d: p.d, kind, color });
  }
  use(p: Driver, i: number) {
    const n = p.slots[i];
    if (n < 0 || p.cd) return;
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
          d: p.d + 2,
          side: clamp(p.side * 0.38, -6, 6),
          speed: Math.max(0, p.v) + 165,
          owner: p.id,
          ttl: 110 / 165,
        });
        this.emit(p, "fire", n);
        break;
      case 3:
        // Throw backward relative to the moving car. Arm on landing.
        this.patches.push({
          x: p.x,
          d: p.d - 2,
          ttl: 9,
          owner: p.id,
          flight: 0.32,
          speed: p.v - 21,
        });
        break;
      case 4:
        p.stun = p.slip = p.hit = p.slide = p.rollRate = p.pitchRate = 0;
        p.side *= 0.25;
        p.v = Math.max(p.v, 48);
        p.heal = 1;
        this.emit(p, "repair", n);
        break;
      case 5:
        p.charge = 10;
    }
  }
  step(drivers: Driver[], length: number, dt: number) {
    this.bolts = this.bolts.filter((b) => {
      const owner = drivers.find((p) => p.id === b.owner)!;
      const step = Math.min(dt, b.ttl);
      const travel = step * b.speed;
      let victim: Driver | undefined,
        nearest = Infinity;
      // Sweep the bolt over this tick and resolve only the first bumper.
      for (const q of drivers) {
        if (!q.online || q.finish || q === owner) continue;
        const gap = gapOnTrack(q.d - b.d, length);
        if (gap < -2 || gap > travel + 2 || gap >= nearest) continue;
        if (Math.abs(q.x - b.x - b.side * clamp(gap / b.speed, 0, step)) > 1.65)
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
          q.stun = 0.85;
          const sign = q.x > b.x ? 1 : q.x < b.x ? -1 : q.x > 0 ? -1 : 1;
          const scale = 1450 / cars[q.car].mass;
          kick(q, sign * 10 * scale, -Math.min(Math.max(0, q.v), 8 * scale));
          say(q, "Pulse from " + owner.name);
          say(owner, "Hit " + q.name);
          this.emit(q, "hit", 2);
        }
        return false;
      }
      b.d += travel;
      b.x += b.side * step;
      b.ttl -= dt;
      if (b.ttl > 0 && Math.abs(b.x) < 9) return true;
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
          p.id === a.owner ||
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
