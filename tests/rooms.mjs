import { Client } from "colyseus.js";
import assert from "node:assert/strict";
const endpoint = "ws://localhost:2567";
const client = () => new Client(endpoint);
let rooms = [];
function bind(r) {
  rooms.push(r);
  r.onMessage("snap", (s) => {
    r.latest = s;
  });
  return r;
}
async function waitFor(fn, n = 1200) {
  while (!fn() && n--) await new Promise((r) => setTimeout(r, 50));
  assert(fn());
}
try {
  const host = bind(
    await client().create("grid", { track: 1, laps: 1, bots: 0 }),
  );
  const quick = bind(await client().joinOrCreate("grid", { quick: true }));
  const other = bind(await client().joinOrCreate("grid", { quick: true }));
  assert(quick.roomId !== host.roomId && other.roomId === quick.roomId);
  await quick.leave();
  await waitFor(() => other.latest?.host === other.sessionId);
  await other.leave();
  console.log("Public matchmaking and host transfer OK");
  const entrants = [host];
  for (let i = 1; i < 8; i++)
    entrants.push(
      bind(await client().joinById(host.roomId, { car: i, name: "Car " + i })),
    );
  entrants.forEach((r) => r.send("ready"));
  await waitFor(
    () =>
      host.latest?.drivers.length === 8 &&
      host.latest.drivers.every((p) => p.ready),
  );
  host.send("start");
  await waitFor(() => entrants.every((r) => r.latest?.phase === "grid"));
  entrants.forEach((r) => r.send("loaded"));
  await waitFor(() => host.latest?.phase === "race");
  entrants.forEach((r) => r.send("drive", { gas: 1 }));
  await waitFor(() => host.latest.drivers.every((p) => p.d > 110));
  let s = host.latest;
  assert.equal(s.drivers.filter((p) => p.slots.includes(0)).length, 1);
  assert.equal(s.drivers.filter((p) => p.slots.includes(2)).length, 1);
  console.log(
    "8 network clients. Two exclusive opening pickup owners",
    s.drivers.map((p) => p.slots),
  );
  await host.leave();
  await waitFor(() => entrants[1].latest.host === entrants[1].sessionId);
  await assert.rejects(client().joinById(host.roomId));
  console.log("In-race host transfer and late join rejection OK");
} finally {
  await Promise.all(
    rooms.filter((r) => r.connection.isOpen).map((r) => r.leave()),
  );
}
