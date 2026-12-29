import { Room, Server, Client } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import express from "express";
import compression from "compression";
import { createServer } from "node:http";
import { Simulation } from "./src/simulation";
import { rank } from "./src/shared";
const scores = new Map<string, number>();
class Grid extends Room {
  maxClients = 8;
  game!: Simulation;
  onCreate(o: any) {
    this.roomId = Array.from(
      { length: 6 },
      () => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 31)],
    ).join("");
    if (!o.quick) this.setPrivate(true);
    const game = (this.game = new Simulation(o));
    for (const [key, handle] of Object.entries(game.commands)) {
      this.onMessage(key, (client, data) => {
        const phase = game.phase;
        handle(client, data);
        if (phase !== game.phase) {
          if (game.phase === "grid") this.lock();
          if (game.phase === "lobby") this.unlock();
        }
      });
    }
    let scored = -1;
    this.setSimulationInterval(() => {
      const rate = Number(process.env.TEST_RATE);
      const snap = game.advance(
        game.phase === "race" && Number.isInteger(rate)
          ? Math.max(1, Math.min(20, rate))
          : 1,
      );
      if (snap?.phase === "results" && scored !== snap.round) {
        scored = snap.round;
        if (snap.drivers.filter((d) => !d.bot).length > 1) {
          [...snap.drivers].sort(rank).forEach((d, i) => {
            if (
              !d.bot &&
              d.finish &&
              (scores.size < 5000 || scores.has(d.name))
            )
              scores.set(
                d.name,
                (scores.get(d.name) || 0) + [25, 18, 15, 12, 10, 8, 6, 4][i],
              );
          });
        }
      }
      if (snap) this.broadcast("snap", snap);
    }, 1000 / 30);
  }
  onJoin(c: Client, o: any) {
    this.game.onJoin(c, o);
  }
  async onLeave(c: Client, consented: boolean) {
    let p = this.game.get(c);
    if (!p) return;
    p.online = false;
    this.game.inputs.delete(p.id);
    if (!consented)
      try {
        await this.allowReconnection(c, 30);
        p.online = true;
        return;
      } catch {}
    p.retired = true;
    if (this.game.phase === "lobby" || this.game.phase === "results")
      this.game.drivers = this.game.drivers.filter((q) => q !== p);
    if (this.game.host === p.id)
      this.game.host =
        this.game.drivers.find((q) => q.online && !q.bot)?.id || "";
  }
}
const app = express();
app.get("/standings", (_, r) => {
  r.header("Access-Control-Allow-Origin", "*")
    .header("Cache-Control", "no-store")
    .json([...scores].sort((a, b) => b[1] - a[1]));
});
app.options("/health", (_, r) => {
  r.header("Access-Control-Allow-Origin", "*")
    .header("Access-Control-Allow-Methods", "GET, OPTIONS")
    .sendStatus(204);
});
app.get("/health", (_, r) => {
  r.header("Access-Control-Allow-Origin", "*")
    .header("Cache-Control", "no-store")
    .send("ok");
});
app.use(compression(), express.static("dist"));
const port = Number(process.env.PORT) || 2567;
const server = new Server({
  transport: new WebSocketTransport({
    pingInterval: 6000,
    pingMaxRetries: 8,
    server: createServer(app),
  }),
});
server.define("grid", Grid).filterBy(["division"]);
server.listen(port, "0.0.0.0").then(() => {
  console.log(`[server] Apex Riot listening on 0.0.0.0:${port}`);
});
