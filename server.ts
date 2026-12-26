import { Combat, say } from "./src/combat";
import { Room, Server, Client } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import express from "express";
import compression from "compression";
import { createServer } from "node:http";
import {
  blank,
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
} from "./src/shared";
const integer = (x: any, max: number, min = 0) =>
  Number.isInteger(x) ? clamp(x, min, max) : min;
class Grid extends Room {
  maxClients = 8;
  track!: Track;
  host = "";
  phase = "lobby";
  laps = 3;
  bots = 0;
  time = 0;
  drivers: Driver[] = [];
  inputs = new Map<string, Input>();
  drops: number[] = [];
  combat = new Combat();
  round = 0;
  clockTick = 0;
  onCreate(o: any) {
    this.roomId = Array.from(
      { length: 6 },
      () => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 31)],
    ).join("");
    this.track = circuit(integer(o.track, 4));
    this.laps = integer(o.laps, 10, 1);
    this.bots = integer(o.bots, 7);
    if (!o.quick) this.setPrivate(true);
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
        this.unlock();
        return;
      }
      if (
        this.phase !== "lobby" ||
        !this.drivers.every((p) => p.ready && p.online)
      )
        return;
      this.lock();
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
            (i + 1) % 8,
            this.drivers.length,
            true,
          ),
        );
      this.drops = this.track.drops.map(() => 0);
      this.combat = new Combat();
      this.inputs.clear();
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
    });
    this.onMessage("use", (c, i) => {
      let p = this.get(c);
      if (p && this.phase === "race" && !p.finish && (i === 0 || i === 1))
        this.combat.use(p, i);
    });
    this.onMessage("reset", (c) => {
      let p = this.get(c);
      if (p && !p.reset && !p.finish && this.phase === "race") {
        p.d = Math.floor(p.d / 25) * 25;
        p.x =
          p.side =
          p.v =
          p.roll =
          p.pitch =
          p.rollRate =
          p.pitchRate =
          p.slide =
          p.hit =
            0;
        p.stun = p.slip = p.boost = p.tow = 0;
        p.reset = 2;
      }
    });
    this.setSimulationInterval(() => {
      const speed =
        this.phase === "race"
          ? integer(Number(process.env.TEST_RATE), 20, 1)
          : 1;
      for (let i = 0; i < speed * 2; i++) this.tick(1 / 60);
      if (
        ++this.clockTick %
          (this.phase === "lobby" || this.phase === "results" ? 6 : 2) ===
        0
      )
        this.broadcast("snap", {
          phase: this.phase,
          host: this.host,
          laps: this.laps,
          bots: this.bots,
          track: this.track.id,
          time: this.time,
          drivers: this.drivers,
          drops: this.drops,
          patches: this.combat.patches,
          bolts: this.combat.bolts,
          bursts: this.combat.bursts.splice(0),
          round: this.round,
        });
    }, 1000 / 30);
  }
  get(c: Client) {
    return this.drivers.find((p) => p.id === c.sessionId);
  }
  onJoin(c: Client, o: any) {
    if (this.phase !== "lobby" || this.drivers.length >= 8)
      throw Error("Race underway");
    if (!this.host) this.host = c.sessionId;
    this.drivers.push(
      racer(
        c.sessionId,
        String(o.name || "Driver")
          .replace(/[^a-zA-Z0-9 _-]/g, "")
          .slice(0, 14) || "Driver",
        integer(o.car, 7),
        this.drivers.length,
      ),
    );
  }
  async onLeave(c: Client, consented: boolean) {
    let p = this.get(c);
    if (!p) return;
    p.online = false;
    this.inputs.delete(p.id);
    if (!consented)
      try {
        await this.allowReconnection(c, 30);
        p.online = true;
        return;
      } catch {}
    p.retired = true;
    if (this.phase === "lobby" || this.phase === "results")
      this.drivers = this.drivers.filter((q) => q !== p);
    if (this.host === p.id)
      this.host = this.drivers.find((q) => q.online && !q.bot)?.id || "";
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
    this.combat.step(this.drivers, t.len, dt);
    for (let i = 0; i < this.drops.length; i++)
      this.drops[i] = Math.max(0, this.drops[i] - dt);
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
      if (ai && p.slots[0] >= 0 && !p.cd && p.d % 60 < 4) this.combat.use(p, 0);
      move(p, ai || this.inputs.get(p.id) || blank(), t, dt);
    }
    // Run each pair once after all cars have moved to the same instant.
    for (let i = 0; i < this.drivers.length; i++) {
      const p = this.drivers[i];
      if (p.finish || !p.online) continue;
      for (let j = i + 1; j < this.drivers.length; j++) {
        const q = this.drivers[j];
        if (q.online && !q.finish) collide(p, q, t.len);
      }
    }
    for (const p of this.drivers) {
      if (p.finish || !p.online) continue;
      let slot = p.slots.indexOf(-1);
      if (slot >= 0)
        t.drops.some((a, i) => {
          if (
            !this.drops[i] &&
            Math.abs(mod(p.d, t.len) - a.d) < 2.5 &&
            Math.abs(p.x - a.x) < 1.85
          ) {
            p.slots[slot] = a.item;
            this.drops[i] = 4;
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
const app = express();
app.get("/health", (_, r) => {
  r.header("Access-Control-Allow-Origin", "*").send("ok");
});
app.use(compression(), express.static("dist"));
const server = new Server({
  transport: new WebSocketTransport({
    pingInterval: 6000,
    pingMaxRetries: 8,
    server: createServer(app),
  }),
});
server.define("grid", Grid);
server.listen(Number(process.env.PORT) || 2567, "0.0.0.0");
