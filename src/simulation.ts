import { Combat, say } from "./combat";
import {
  blank,
  cars,
  routes,
  collide,
  gapOnTrack,
  circuit,
  clamp,
  Driver,
  Input,
  items,
  mod,
  move,
  pilot,
  racer,
  rank,
  Track,
} from "./shared";
const integer = (x: any, max: number, min = 0) =>
  Number.isInteger(x) ? clamp(x, min, max) : min;
type Player = { sessionId: string };
export class Simulation {
  track!: Track;
  host = "";
  phase = "lobby";
  laps = 3;
  bots = 0;
  readonly division: string;
  private readonly eligible: number[];
  time = 0;
  drivers: Driver[] = [];
  inputs = new Map<string, Input>();
  drops: number[] = [];
  combat = new Combat();
  round = 0;
  clockTick = 0;
  acks: Record<string, number> = Object.create(null);
  readonly commands: Record<string, (c: Player, i?: any) => void> =
    Object.create(null);
  constructor(o: any) {
    this.division = ["S", "A", "B"].includes(o.division) ? o.division : "Open";
    this.eligible = cars.flatMap((c, i) =>
      this.division === "Open" || c.division === this.division ? [i] : [],
    );
    this.track = circuit(integer(o.track, routes.length - 1));
    this.laps = integer(o.laps, 10, 1);
    this.bots = integer(o.bots, 7);
    this.onMessage("ready", (c) => {
      let p = this.get(c);
      if (this.phase === "lobby" && p) p.ready = !p.ready;
    });
    this.onMessage("start", (c) => {
      if (this.host !== c.sessionId) return;
      if (this.phase === "results") {
        this.drivers = this.drivers
          .filter((p) => !p.bot && p.online)
          .map((p, i) => racer(p.id, p.name, p.car, i));
        this.phase = "lobby";
        this.time = 0;

        return;
      }
      if (
        this.phase !== "lobby" ||
        !this.drivers.every((p) => p.ready && p.online)
      )
        return;

      this.round++;
      this.drivers = this.drivers.map((p, i) => ({
        ...racer(p.id, p.name, p.car, i),
        ready: true,
      }));
      for (let i = 0; i < this.bots && this.drivers.length < 8; i++)
        this.drivers.push(
          racer(
            "bot" + i,
            ["Aya", "Knox", "Mako", "Rex", "Sol", "Echo", "Pax"][i],
            this.eligible[(i + 1 + this.track.id) % this.eligible.length],
            this.drivers.length,
            true,
          ),
        );
      this.drops = this.track.drops.map(() => 0);
      this.combat = new Combat();
      this.inputs.clear();
      this.acks = Object.create(null);
      this.phase = "grid";
      this.time = -3;
    });
    this.onMessage("loaded", (c) => {
      let p = this.get(c);
      if (p) p.loaded = true;
    });
    this.onMessage("drive", (c, i) => {
      if (!i || this.phase !== "race") return;
      const axis = (v: any, min = 0) =>
        Number.isFinite(v) ? clamp(v, min, 1) : 0;
      this.inputs.set(c.sessionId, {
        turn: axis(i.turn, -1),
        gas: axis(i.gas),
        brake: axis(i.brake),
        drift: !!i.drift,
      });
      if (Number.isInteger(i.seq)) this.acks[c.sessionId] = i.seq;
    });
    this.onMessage("use", (c, command) => {
      const i = command?.slot ?? command;
      let p = this.get(c);
      if (
        p &&
        this.phase === "race" &&
        !p.finish &&
        (i === 0 || i === 1 || i === 2)
      )
        this.combat.use(
          p,
          i,
          command?.backward === true,
          this.drivers,
          this.track.len,
          command?.forward === true,
        );
    });
    this.onMessage("reset", (c) => {
      let p = this.get(c);
      if (
        p &&
        !p.wreck &&
        !p.pulseLock &&
        !p.reset &&
        !p.finish &&
        this.phase === "race"
      ) {
        p.d = Math.floor(p.d / 25) * 25;
        p.x =
          p.side =
          p.v =
          p.roll =
          p.pitch =
          p.heave =
          p.heaveRate =
          p.rollRate =
          p.pitchRate =
          p.slide =
          p.hit =
            0;
        p.yaw =
          p.travel =
          p.throttle =
          p.steer =
          p.vy =
          p.lift =
          p.stun =
          p.slip =
          p.boost =
          p.tow =
            0;
        p.air = false;
        p.rail = 0;
        p.reset = 2;
      }
    });
  }
  private onMessage(name: string, fn: (c: Player, data: any) => void) {
    this.commands[name] = fn;
  }
  advance(speed = 1) {
    for (let i = 0; i < speed * 2; i++) this.tick(1 / 60);
    if (
      ++this.clockTick %
        (this.phase === "lobby" || this.phase === "results" ? 6 : 2) ===
      0
    )
      return {
        phase: this.phase,
        host: this.host,
        laps: this.laps,
        bots: this.bots,
        division: this.division,
        track: this.track.id,
        time: this.time,
        drivers: this.drivers,
        drops: this.drops,
        hazards: this.combat.hazards,
        storms: this.combat.storms,
        patches: this.combat.patches,
        bolts: this.combat.bolts,
        bursts: this.combat.bursts.splice(0),
        round: this.round,
        acks: this.acks,
      };
  }
  get(c: Player) {
    return this.drivers.find((p) => p.id === c.sessionId);
  }
  onJoin(c: Player, o: any) {
    if (this.phase !== "lobby" || this.drivers.length >= 8)
      throw Error("Race underway");
    if (this.division !== "Open" && !this.eligible.includes(o.car))
      throw Error("Room requires class " + this.division);
    if (!this.host) this.host = c.sessionId;
    this.drivers.push(
      racer(
        c.sessionId,
        String(o.name || "Driver")
          .replace(/[^a-zA-Z0-9 _-]/g, "")
          .slice(0, 14) || "Driver",
        integer(o.car, cars.length - 1),
        this.drivers.length,
      ),
    );
  }
  tick(dt: number) {
    if (
      this.phase === "grid" &&
      this.drivers.every((p) => p.loaded || p.retired)
    )
      this.phase = "countdown";
    if (!["countdown", "race"].includes(this.phase)) return;
    this.time += dt;
    if (this.time < 0) return;
    this.phase = "race";
    const t = this.track;
    this.combat.step(this.drivers, t.len, dt, t);
    for (let i = 0; i < this.drops.length; i++)
      this.drops[i] = this.drops[i] <= dt + 1e-8 ? 0 : this.drops[i] - dt;
    for (const p of this.drivers) {
      if (p.finish || !p.online) continue;
      for (const key of [
        "boost",
        "shield",
        "stun",
        "slip",
        "tow",
        "heal",
        "cd",
        "reset",
        "charge",
      ] as const)
        p[key] = Math.max(0, p[key] - dt);
      if (p.wreck) {
        p.wreck = Math.max(0, p.wreck - dt - 1e-12);
        if (!p.wreck) {
          p.hp = 60;
          p.roll =
            p.rollRate =
            p.pitchRate =
            p.heave =
            p.heaveRate =
            p.slide =
            p.hit =
            p.yaw =
            p.travel =
              0;
          p.shield = 2;
          this.combat.emit(p, "repair", 4);
        }
        continue;
      }
      if (p.pulseLock) continue;
      const lane = ((Number(p.id.slice(3)) % 3) - 1) * 4;
      let ai = p.bot ? pilot(p, t, lane) : null;
      let wake = false;
      for (const q of this.drivers) {
        if (q === p || q.finish || !q.online) continue;
        let gap = gapOnTrack(q.d - p.d, t.len),
          dx = q.x - p.x;
        if (gap > 4 && gap < 42 && Math.abs(dx) < 2.5) {
          wake = true;
          if (ai && gap < 16) ai.turn = dx > 0 ? -0.75 : 0.75;
        }
      }
      p.draft = clamp(p.draft + (wake ? dt : -dt * 2), 0, 1.5);
      if (p.charge && p.draft > 0.8) {
        p.boost = p.tow = 3.4;
        this.combat.emit(p, "launch", 5);
        p.charge = 0;
        say(p, "Slingshot fired");
      }
      if (ai && p.slots[0] >= 0 && !p.cd && p.d % 60 < 4)
        this.combat.use(p, 0, false, this.drivers, t.len);
      move(p, ai || this.inputs.get(p.id) || blank(), t, dt);
    }
    // Run each pair once after all cars have moved to the same instant.
    for (let i = 0; i < this.drivers.length; i++) {
      const p = this.drivers[i];
      if (p.finish || !p.online) continue;
      for (let j = i + 1; j < this.drivers.length; j++) {
        const q = this.drivers[j];
        if (q.online && !q.finish) collide(p, q, t.len, t);
      }
    }
    for (const p of this.drivers) {
      if (p.finish || !p.online) continue;
      if (p.wreck) continue;
      let slot = p.slots.indexOf(-1);
      if (slot >= 0 && p.lift < 2.5)
        t.drops.some((a, i) => {
          if (
            !this.drops[i] &&
            Math.abs(mod(p.d, t.len) - a.d) < 2.5 &&
            Math.abs(p.x - a.x) < 1.85
          ) {
            p.slots[slot] = a.item;
            this.drops[i] = 0.7;
            this.combat.emit(p, "collect", a.item);
            say(p, "+ " + items[a.item]);
            return true;
          }
          return false;
        });
      if (p.d >= ((p.gate + 1) * t.len) / 20) {
        p.gate++;
        p.lap = Math.floor(p.gate / 20);
        if (p.lap === this.laps) {
          p.finish = this.time - (p.d - this.laps * t.len) / Math.max(p.v, 1);
          p.v = 0;
        }
      }
    }
    if (
      this.drivers.every((p) => p.finish || p.retired) &&
      this.drivers.some((p) => p.finish)
    ) {
      this.phase = "results";
      this.drivers.sort(rank);
    }
  }
}

// Local games share the authoritative rules and snapshot cadence. Copy
// snapshots so prediction cannot mutate the simulation or previous frame.
export class LocalRoom {
  sessionId = "local";
  roomId = "";
  connection = { isOpen: true };
  private game: Simulation;
  private timer: number;
  private last = performance.now();
  private remainder = 0;
  // Render from the local fixed-step simulation between HUD snapshots.
  sample(now: number) {
    this.advanceTo(now);
    if (this.game.phase !== "race") return null;
    const {
      drivers,
      drops,
      combat: { bolts, patches, storms, hazards },
    } = this.game;
    return {
      drivers,
      drops,
      bolts,
      patches,
      storms,
      hazards,
      age: this.remainder,
    };
  }
  skipBots() {
    if (!this.game.get(this)?.finish) return;
    const batch = () => {
      if (!this.connection.isOpen || this.game.phase !== "race") return;
      for (let i = 0; i < 240 && this.game.phase === "race"; i++)
        this.game.tick(1 / 60);
      this.game.combat.bursts.length = 0;
      if (this.game.phase === "race") window.setTimeout(batch, 0);
    };
    batch();
  }
  slowUntil = 0;
  private advanceTo(now: number) {
    if (now <= this.last) return;
    this.remainder +=
      (now < this.slowUntil ? 0.55 : 1) *
      Math.min(0.25, (now - this.last) * 0.001);
    this.last = now;
    while (this.remainder >= 1 / 60) {
      this.game.tick(1 / 60);
      this.remainder -= 1 / 60;
    }
  }
  constructor(
    opts: {
      name: string;
      car: number;
      track: number;
      laps: number;
      bots: number;
    },
    receive: (s: any) => void,
  ) {
    this.game = new Simulation(opts);
    this.game.onJoin(this, opts);
    this.timer = window.setInterval(() => {
      this.advanceTo(performance.now());
      const snap = this.game.advance(0);
      if (snap) receive(structuredClone(snap));
    }, 1000 / 30);
  }
  send(key: string, data?: unknown) {
    this.advanceTo(performance.now());
    this.game.commands[key]?.(this, data);
  }
  leave() {
    this.connection.isOpen = false;
    clearInterval(this.timer);
  }
}
