import { canInstall, install, instructions } from "./install";
import { conditions } from "./conditions";
import { touchControls, layouts, touchLayout } from "./touch";
import "@fontsource/archivo-black/latin-400.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-800-italic.css";
import { Client, Room } from "colyseus.js";
import {
  blank,
  lengths,
  gear,
  tach,
  gapOnTrack,
  roadSpeed,
  cars,
  circuit,
  colors,
  Driver,
  items,
  move,
  rank,
  racer,
  routes,
  Track,
  clamp,
  mod,
} from "./shared";
import { icon, badge } from "./icons";
import { settings as opt, quality, presets, save } from "./config";
import { type Burst, targetFor, incomingPulse } from "./combat";
import { effectsAudio, play, racing, unlock, sound, mix } from "./audio";
import "./style.css";
const $ = (s: string) => document.querySelector(s) as HTMLElement,
  main = $("main"),
  hud = $("aside"),
  overlay = $("section");
function resolveEndpoint(raw?: string) {
  const trimmed = (raw || "").trim();
  const fallback = location.origin.replace(/^http/, "ws").replace(/\/+$/, "");
  if (!trimmed) return fallback;
  const hasScheme = /^(https?|wss?):\/\//i.test(trimmed);
  const localHost = /^(localhost|127\.0\.0\.1)(:|\/|$)/i.test(trimmed);
  const candidate = hasScheme
    ? trimmed
    : `${localHost ? "ws" : "wss"}://${trimmed}`;
  try {
    const url = new URL(candidate);
    if (url.protocol === "http:") url.protocol = "ws:";
    else if (url.protocol === "https:") url.protocol = "wss:";
    if (
      location.protocol === "https:" &&
      url.protocol === "ws:" &&
      url.hostname !== "localhost" &&
      url.hostname !== "127.0.0.1"
    ) {
      url.protocol = "wss:";
    }
    url.pathname = url.pathname.replace(/\/+$/, "");
    return url.toString().replace(/\/+$/, "");
  } catch (err) {
    console.error("[multiplayer] Invalid VITE_SERVER URL:", raw, err);
    return fallback;
  }
}
const rawServerEnv = (import.meta.env.VITE_SERVER || "").trim();
const endpoint = resolveEndpoint(rawServerEnv);
const httpEndpoint = endpoint.replace(/^ws/, "http");
const client = new Client(endpoint);
import { LocalRoom } from "./simulation";
let room: Room | LocalRoom,
  state: any,
  track: Track,
  world: any,
  car = 0,
  course = 0,
  laps = 3,
  bots = 0,
  name =
    localStorage.driver?.replace(/[^a-zA-Z0-9 _-]/g, "").slice(0, 14) ||
    "Driver",
  mode = "",
  page = "",
  old = "",
  seq = 0;
let input = blank(),
  last = 0,
  received = 0,
  prev: any,
  loading = false,
  dialog = "",
  leaving = false,
  online = false,
  lastCode = "",
  connectToken = 0;
const keys = new Set<string>(),
  modes = [
    "Bot race",
    "Solo practice",
    "Create room",
    "Join by code",
    "Quick join",
  ];
const descriptions = [
  "Sunset  /  Coastal expressway",
  "Rain  /  Industrial port",
  "Late afternoon  /  Canyon",
  "Dawn  /  Alpine forest",
  "Blue hour  /  Downtown",
  "India  /  Tight hairpins",
  "Aurora  /  Ice • reduced grip",
  "Volcano  /  Lava fields",
  "Daylight  /  Technical circuit",
];

const send = (n: string, data?: any) => {
  if (room?.connection.isOpen) room.send(n, data);
};
const touch = touchControls(pollControls, send);
function button(label: string, action: string, i = "", style = "") {
  return (
    '<button class="' +
    style +
    '" data-a="' +
    action +
    '">' +
    (i ? icon(i) : "") +
    label +
    "</button>"
  );
}
const go = (label: string, a: string) =>
  button(label + icon("chevrons-right"), a, "", "primary");
const small = (a: string, i: string) =>
  '<button aria-label="' +
  a +
  '" class="small" data-a="' +
  a +
  '">' +
  icon(i) +
  "</button>";
const back = () => button("Back", "back", "arrow-left", "text");
const logo = '<div class="mark"><b></b><b></b><b></b></div>';
const tools = () =>
  '<div class="tools">' +
  (page === "title" && canInstall()
    ? button("↓ Install", "install", "", "install")
    : "") +
  small("audio", opt.master ? "volume-2" : "volume-x") +
  small("settings", "settings") +
  "</div>";
let stopGarage: (() => void) | undefined;
function show(html: string) {
  if (old === html) return;
  old = html;
  let a = (document.activeElement as HTMLElement)?.dataset.a;
  stopGarage?.();
  stopGarage = undefined;
  main.innerHTML = html;
  if (page === "garage") {
    const canvas = main.querySelector("canvas")!;
    // Rapidly scrolling through the roster should only create the final preview.
    const timer = setTimeout(
      () =>
        import("./garage").then(({ spin }) => {
          if (canvas.isConnected) stopGarage = spin(canvas, car);
        }),
      170,
    );
    stopGarage = () => clearTimeout(timer);
  }
  main.className = page;
  if (a)
    main
      .querySelector<HTMLElement>('[data-a="' + a + '"]')
      ?.focus({ preventScroll: true });
}
function shell(title: string, html: string) {
  show(
    "<header>" +
      logo +
      "<strong>APEX <em>RIOT</em></strong>" +
      tools() +
      "</header><article>" +
      (["garage", "select", "menu", "lobby"].includes(page)
        ? '<div class="eyebrow">' +
          (
            {
              menu: "01   /   Choose event",
              garage: "02   /   Choose machine",
              select: "03   /   Race setup",
              lobby: "04   /   Pre-race",
            } as Record<string, string>
          )[page] +
          "</div>"
        : "") +
      "<h2>" +
      title +
      "</h2>" +
      html +
      "</article><footer>" +
      (state ? button("Leave", "exit", "arrow-left", "text") : back()) +
      button("Controls", "help", "keyboard", "text") +
      (page === "lobby" || page === "menu"
        ? '<span class="playing">' + icon("disc-3") + " Overdrive</span>"
        : "") +
      "</footer>",
  );
}
function title() {
  page = "title";
  show(
    "<header>" +
      logo +
      "<label>Arcade combat racing</label>" +
      tools() +
      '</header><article><div class="eyebrow">World series &nbsp; / &nbsp; Combat racing</div><h1>APEX<br><em>RIOT</em><u></u></h1>' +
      go("Start engine", "menu") +
      '<div class="launchmeta">' +
      routes.length +
      " circuits <b>◆</b> " +
      cars.length +
      " machines <b>◆</b> 8 drivers</div>" +
      "</article><footer>" +
      button("Controls", "help", "gamepad-2", "text") +
      button("Credits", "credits", "disc-3", "text") +
      '<span class="status">' +
      (online ? "<b></b> Server online" : "Local play") +
      "</span></footer>",
  );
}
import {
  profile,
  award,
  locked,
  refresh,
  career,
  saveCareer,
  standings,
} from "./career";
refresh();
let receipt = "",
  camera = 0;
function menu() {
  page = "menu";
  shell(
    "Race hub",
    '<div class="stack event-grid">' +
      modes
        .map((n, i) =>
          button(
            `<span><b>${n}</b><small>${["You against the AI grid", "Learn the circuit", "Host a private race", "Enter a room code", "Find a public race"][i]}</small></span><strong>0${i + 1}</strong>` +
              icon("chevron-right"),
            "mode" + i,
            ["flag", "car-front", "plus", "key-round", "globe"][i],
          ),
        )
        .join("") +
      button(
        `<span><b>Career · LV ${1 + Math.floor(profile.xp / 500)}</b>
           <progress aria-label="Experience to next level" max="500" value="${profile.xp % 500}"></progress></span>
           <span class="wallet">${profile.coins.toLocaleString()} coins<small>${500 - profile.xp % 500} XP to level up</small></span>`,
        "career",
        "flag",
      ) +
      "</div>",
  );
}
const categories = ["All", ...new Set(cars.map((c) => c.category))];
let category = "All";
const divisions = ["Open", "S", "A", "B"];
let division = "Open";
function eligible(index: number) {
  const c = cars[index];
  return (
    (division === "Open" || c.division === division) &&
    (category === "All" || c.category === category)
  );
}
function garage() {
  page = "garage";
  let c = cars[car];
  const single = cars.filter((_, i) => eligible(i)).length === 1;
  shell(
    "Garage",
    '<canvas class="turntable" aria-label="Rotating vehicle preview"></canvas><div class="panel garagebox"><nav class="classes" aria-label="Vehicle category">' +
      `<button type="button" data-a="division" title="Cycle racing class" style="flex:1.5;color:#ff9468">Class ${division}</button>` +
      categories
        .map(
          (key, i) =>
            `<button ${key !== "All" && !cars.some((v) => v.category === key && (division === "Open" || v.division === division)) ? 'disabled style="opacity:.28"' : ""} data-a="class${i}" aria-pressed="${key === category}">${key}</button>`,
        )
        .join("") +
      '</nav><div class="row">' +
      (single ? "<span></span>" : small("prev", "chevron-left")) +
      "<div><label>" +
      "Class " +
      c.division +
      " · " +
      c.category +
      " · " +
      c.type +
      " &nbsp; / &nbsp; " +
      String(car + 1).padStart(2, "0") +
      "</label><h3>" +
      c.name +
      "</h3></div>" +
      (single ? "<span></span>" : small("next", "chevron-right")) +
      '</div><div class="stats">' +
      [
        "Speed|" + c.max + " km/h",
        "Engine|" + c.cc + " cc",
        "Power|" + c.kw + " kW",
        "Torque|" + (c.torque ? c.torque + " Nm" : "Hybrid"),
        "Mass|" + c.mass + " kg",
        "Grip|" + c.grip,
        "Brakes|" + c.brake + " m/s²",
        "Gears|" + c.gears,
        (c.max < 100 ? "0–40|" : "0–100|") + c.sprint + " s",
      ]
        .map((a, i) => {
          const metric = (v: typeof c) =>
            [v.max, v.cc, v.kw, v.torque ?? 0, v.mass, v.grip, v.brake, v.gears, 1 / v.sprint][i];
          const ratio = metric(c) / Math.max(...cars.map(metric));
          return `<div style="--stat:${Math.round(100 * ratio)}%">${a.split("|").join("<b>")}</b></div>`;
        })
        .join("") +
      '</div></div><div class="line"><input id="driver" aria-label="Driver name" maxlength="14" value="' +
      name +
      '">' +
      (locked(car)
        ? go("Unlock 600 / " + profile.coins, "unlockCar")
        : go("Select", "choose")) +
      "</div>",
  );
}
function adjust(label: string, n: number, key: string) {
  return (
    '<div class="row adjust"><label>' +
    label +
    "</label>" +
    small(key + "minus", "chevron-left") +
    "<strong>" +
    n +
    "</strong>" +
    small(key + "plus", "chevron-right") +
    "</div>"
  );
}
function select() {
  page = "select";
  const layout = circuit(course);
  shell(
    "Circuit",
    `<div class="trackcard" style="background-image:linear-gradient(0deg,#080c16fa,transparent 85%),url(/view${course}.webp)">
      <div class="plot">${mapPath(layout)}</svg></div>
      <label>RD &nbsp; 0${course + 1} &nbsp; / &nbsp; 0${routes.length}</label>
      <strong>${routes[course]}</strong>
      <span>${modes[+mode]} &nbsp; • &nbsp; ${((laps * layout.len) / 1000).toFixed(2)} km race</span>
    </div><div class="panel"><div class="row">` +
      small("prev", "chevron-left") +
      "<div><label>" +
      (lengths[course] / 1000).toFixed(2) +
      " km &nbsp; / &nbsp; " +
      descriptions[course] +
      "</label><h3>" +
      routes[course] +
      "</h3></div>" +
      small("next", "chevron-right") +
      "</div>" +
      '<nav class="circuits" aria-label="Choose circuit">' +
      routes.map((route, i) =>
        `<button type="button" data-a="route${i}" aria-label="${route}" title="${route}" aria-pressed="${course === i}">0${i + 1}</button>`
      ).join("") + "</nav>" +
      adjust("Laps", laps, "laps") +
      (mode === "1" ? "" : adjust("Bots", bots, "bots")) +
      "</div>" +
      go(mode === "2" ? "Create room" : "Continue", "host"),
  );
}
function codeEntry() {
  page = "code";
  shell(
    "Join room",
    '<div class="line"><input id="code" maxlength="6" placeholder="ROOM CODE">' +
      go("Join", "connect") +
      "</div>",
  );
  $("#code").focus();
}
async function join(code = "") {
  lastCode = code;
  const token = ++connectToken;
  const opts = {
    division,
    car,
    name,
    track: course,
    laps,
    bots,
    quick: mode === "4",
  };
  if (mode === "0" || mode === "1") {
    page = "wait";
    show("<h2>Connecting…</h2>");
    room = new LocalRoom(opts, snapshot);
    return;
  }
  page = "connecting";
  shell(
    "Connecting…",
    '<div class="panel"><p>Connecting to multiplayer server…</p></div><div class="line">' +
      button("Cancel", "back", "arrow-left") +
      "</div>",
  );
  if (!online) {
    const res = await waitForServer(token);
    if (token !== connectToken) return;
    if (!res.ok) {
      page = "error";
      shell(
        "Multiplayer offline",
        "<p>" +
          (res.fatal
            ? "This site needs a running multiplayer server. Bot race and solo practice are available now."
            : "The multiplayer server did not respond within 90 seconds. It may still be starting up.") +
          "</p><br>" +
          button("Retry", "retry", "refresh-cw", "primary") +
          go("Bot race", "mode0") +
          button("Solo practice", "mode1"),
      );
      return;
    }
  }
  try {
    const r = code
      ? await client.joinById(code, opts)
      : opts.quick
        ? await client.joinOrCreate("grid", opts)
        : await client.create("grid", opts);
    if (token !== connectToken) {
      r.leave().catch(() => {});
      return;
    }
    bind(r);
  } catch (err) {
    if (token !== connectToken) return;
    console.error("[multiplayer] Matchmaking failed:", {
      endpoint,
      code: code || "(new/quick)",
      error: err,
    });
    online = false;
    page = "error";
    shell(
      "Room unavailable",
      (/requires class [SAB]/i.test(String(err))
        ? "<p>This room requires class " +
          String(err).match(/requires class ([SAB])/i)![1] +
          ". Select that class in the garage.</p>"
        : "<p>Check the server and room code. Races lock once the grid forms.</p><br>") +
        button("Garage", "backToCars", "chevron-left") +
        button("Retry", "retry", "refresh-cw", "primary") +
        go("Bot race", "mode0"),
    );
  }
}
function bind(r: Room) {
  room = r;
  r.onMessage("snap", snapshot);
  r.onError((code, message) => {
    console.error("[multiplayer] Room error:", {
      roomId: r.roomId,
      code,
      message,
    });
  });
  r.onLeave(async (code) => {
    if (leaving) return;
    console.warn("[multiplayer] Disconnected from room:", {
      roomId: r.roomId,
      code,
    });
    if (state) $("#fps").textContent = "Reconnecting…";
    for (let i = 0; i < 15; i++)
      try {
        await new Promise((a) => setTimeout(a, 800));
        bind(await client.reconnect(r.reconnectionToken));
        if (world) send("loaded");
        return;
      } catch (err) {
        console.warn("[multiplayer] Reconnect attempt failed:", i + 1, err);
      }
    console.error("[multiplayer] Reconnection failed after 15 attempts");
    location.reload();
  });
}
function me(): Driver {
  return state.drivers.find((p: Driver) => p.id === room.sessionId);
}
const clock = (s: number) =>
  Math.floor(Math.max(0, s) / 60) +
  ":" +
  (Math.max(0, s) % 60).toFixed(2).padStart(5, "0");
function lobby(result = false) {
  page = result ? "results" : "lobby";
  let host = room.sessionId === state.host,
    ready = state.drivers.every((p: Driver) => p.ready && p.online);
  let rows = state.drivers
    .map(
      (p: Driver, i: number) =>
        '<div class="entry' + (p.id === room.sessionId ? " local-driver" : "") + '"><em>0' +
        (i + 1) +
        "</em><b>" +
        p.name +
        (p.id === state.host ? " ★" : "") +
        "</b><span>" +
        cars[p.car].name +
        "</span><strong>" +
        (result
          ? p.finish
            ? clock(p.finish)
            : "DNF"
          : !p.online
            ? "Offline"
            : p.ready
              ? "Ready"
              : "Waiting") +
        "</strong></div>",
    )
    .join("");
  shell(
    result ? "Results" : "Starting grid",
    (result && receipt ? "<strong>" + receipt + "</strong>" : "") +
      '<div class="panel"><div class="row"><label>' +
      "Class " +
      (state.division ?? "Open") +
      " / " +
      routes[state.track] +
      " / " +
      state.laps +
      " LAP" +
      (state.laps > 1 ? "S" : "") +
      " • " +
      state.bots +
      " BOTS</label>" +
      (room instanceof LocalRoom
        ? "<label>Local</label>"
        : button(room.roomId, "copy", "copy", "text")) +
      "</div>" +
      rows +
      (result
        ? `<div class="report"><b>${me().hits} hits</b><b>${me().blocks} blocks</b><b>${Math.round(me().driftMetres)} m drift</b><b>${Math.round(me().hardest * 3.6)} km/h peak Δv</b></div>`
        : "") +
      '</div><div class="line">' +
      (result
        ? button("Main menu", "exit")
        : button(me().ready ? "Unready" : "Ready up", "ready", "check")) +
      (host
        ? result
          ? go("Rematch", "start")
          : ready
            ? go("Start race", "start")
            : "<label>Waiting for ready</label>"
        : "<label>Waiting for host</label>") +
      "</div>",
  );
}
const pending: Burst[] = [];
let map = "",
  lastMsg = 0;
let finishAt = 0,
  skipped = false,
  watch = "",
  finalSnap: any;
function contenders(): Driver[] {
  return state.drivers.filter(
    (p: Driver) => p.online && !p.finish && p.id !== room.sessionId,
  );
}
function subject(): Driver {
  return state.drivers.find((p: Driver) => p.id === watch) || me();
}
async function snapshot(s: any) {
  if (s.phase === "lobby" || s.phase === "grid") {
    receipt = "";
    finishAt = 0;
    skipped = false;
    watch = "";
    finalSnap = null;
  }
  const driver = s.drivers.find((d: Driver) => d.id === room.sessionId);
  if (driver?.finish && !receipt)
    receipt = award(
      driver,
      [...s.drivers].sort(rank).indexOf(driver) + 1,
      s.drivers.length,
      !(room instanceof LocalRoom),
    );
  // Solo and the last multiplayer finisher can go directly to results.
  // Keep the race node order intact while the camera rolls.
  if (s.phase === "results" && page === "race" && world && !skipped) {
    finishAt ||= performance.now();
    if (performance.now() - finishAt < 5500) {
      finalSnap = s;
      watch = "";
      return;
    }
  }

  prev = state;
  state = s;
  received = performance.now();
  if (s.phase === "race" && me()?.finish) finishAt ||= received;
  if (s.phase === "race" && s.bursts?.length) {
    pending.push(...s.bursts);
    if (pending.length > 64) pending.splice(0, pending.length - 64);
    effectsAudio(s.bursts, me(), track.len);
  }
  if (s.phase === "lobby") {
    pending.length = 0;
    pred = undefined;
    pendingInputs.length = 0;
    frames.length = 0;
    $("#fps").textContent = "";
    if (world) {
      world.dispose();
      world = null;
    }
    touch.clear();
    hud.classList.remove("mobile");
    hud.innerHTML = "";
    lobby();
    return;
  }
  if (s.phase === "results") {
    pred = undefined;
    pendingInputs.length = 0;
    if (page !== "results") {
      racing(false);
      play("confirmation_001");
      touch.clear();
      hud.classList.remove("mobile");
      hud.innerHTML = "";
      popup("");
      lobby(true);
    } else lobby(true);
    return;
  }
  if (!world && !loading) {
    loading = true;
    page = "grid";
    show(
      "<div><label>Loading circuit</label><h2>" +
        routes[s.track] +
        "</h2></div>",
    );
    track = circuit(s.track);
    map = mapPath();
    seq = 0;
    try {
      world = await (
        await import("./view")
      ).view(track, s.drivers, room.sessionId);
    } catch (e) {
      console.error(e);
      show("<h2>Could not load WebGL</h2>" + button("Back", "exit"));
      return;
    }
    loading = false;
    page = "race";
    show("");
    racing(true);
    send("loaded");
  }
  if (s.phase === "race") reconcileLocal(s);
  if (me()?.seq !== seq) {
    seq = me().seq;
    lastMsg = received;
  }
}
function mapPath(layout = track) {
  let d = "";
  for (let i = 0; i < layout.len; i += 8) {
    const v = layout.pose(i);
    d += (i ? "L" : "M") + Math.round(v.x) + " " + Math.round(v.z);
  }
  const x = layout.path.map((v) => v.x),
    z = layout.path.map((v) => v.z);
  const x0 = Math.min(...x),
    z0 = Math.min(...z);
  const start = layout.pose(0);
  return `<svg viewBox="${x0 - 100} ${z0 - 100} ${Math.max(...x) - x0 + 200} ${Math.max(...z) - z0 + 200}">
    <path d="${d}Z" fill="none" stroke="#060c19" stroke-width="64" stroke-linejoin="round"/>
    <path d="${d}Z" fill="none" stroke="#f1f5ff" stroke-width="31" stroke-linejoin="round"/>
    <path class="progress" d="${d}Z" fill="none" stroke="#ff5724" stroke-width="34" stroke-linejoin="round" pathLength="1" stroke-dasharray=".332 1"/>
    <rect width="105" height="32" x="-52" y="-16" fill="#baff48" transform="translate(${start.x} ${start.z}) rotate(${(-start.h * 180) / Math.PI})"/>`;
}
function display(now: number) {
  let p = subject(),
    list: Driver[] = [...state.drivers].sort(rank),
    position = list.indexOf(p) + 1;
  let turn = track.bend(p.d + Math.max(32, p.v * 1.36));
  let msg =
    state.phase === "grid"
      ? "On grid"
      : state.time < 0
        ? Math.ceil(-state.time)
        : state.time < 1
          ? "GO!"
          : p.finish
            ? "Finished • " + clock(p.finish)
            : p.v < -2
              ? "Wrong way"
              : p.slip
                ? "Low grip"
                : now - lastMsg < 1400
                  ? p.event
                  : p.shield
                    ? "Pulse shield"
                    : p.charge
                      ? "Draft to launch"
                      : p.draft > 0.3
                        ? "Drafting"
                        : Math.abs(turn) > 0.009
                          ? turn > 0
                            ? "Brake   ››"
                            : "‹‹   Brake"
                          : "";
  const hasPulse = p.slots.includes(2);
  const behind = hasPulse && targetFor(p, state.drivers, track.len, -1);
  const ahead = hasPulse && targetFor(p, state.drivers, track.len, 1);
  let slots = p.slots
    .map(
      (n, i) =>
        '<div style="--c:' +
        (colors[n] || "#a4aab2") +
        '"><kbd>' +
        ["Q", "E", "F"][i] +
        "</kbd>" +
        (n >= 0 ? badge(n) + items[n] : "Empty") +
        "</div>",
    )
    .join("");
  if (!hud.firstElementChild) {
    hud.innerHTML = `<div class="hud"><div class="weather"></div><div class="dash"></div><div class="faint"></div><div class="pulse-flash"></div><div class="danger" role="alert">⚠ PULSE INCOMING</div>
 <div class="finishbar"><b></b><button data-a="skipfilm"></button></div>
      <div class="mirror"><b></b><span></span></div><div class="tow"><span></span><div></div></div>
      <div class="pos"><strong></strong> / ${list.length}<div class="board"></div></div>
      <div class="lap"><span></span><div></div><small class="health"></small></div>
      <div class="msg"></div>
      <div class="radar"><label></label>${map}${state.drivers.map(() => '<circle r="35" fill="#fff" stroke="#070d17" stroke-width="14"/>').join("")}<path class="pin" d="M0 86 L59 -55 L0 -32 L-59 -55 Z" fill="#ff5724" stroke="#111520" stroke-width="16"/></svg><small></small></div>
      <div class="powers"><div class="nitro"><b>» Nitro</b><span></span></div><div class="guard"><b>⛨ Shield</b><span></span></div></div>
      <div class="slots"></div>
      <div class="speed"><span></span><strong></strong> KM/H<small class="rpm"></small><div></div></div>
      <div class="statusbar"></div>
    </div>`;
  }
  const text = (sel: string, v: string) => {
    const el = $(sel);
    if (el.textContent !== v) el.textContent = v;
  };
  const html = (sel: string, v: string) => {
    const el = $(sel);
    if (el.dataset.content !== v) {
      el.innerHTML = v;
      el.dataset.content = v;
    }
  };
  touch.sync(hud, p, !finishAt && !dialog);
  const cinema = !!finishAt && !watch;
  $(".hud").classList.toggle("cinema", cinema);
  $(".finishbar").style.display = finishAt ? "flex" : "none";
  if (finishAt) {
    text(
      ".finishbar b",
      watch
        ? "Watching " + p.name
        : "Finish • " +
            clock(
              me().finish ||
                finalSnap?.drivers.find((q: Driver) => q.id === room.sessionId)
                  ?.finish ||
                state.time,
            ),
    );
    text(
      ".finishbar button",
      watch
        ? "Next driver"
        : skipped
          ? "Finishing…"
          : room instanceof LocalRoom || finalSnap
            ? "Skip"
            : "Skip & spectate",
    );
    $(".finishbar button").style.display =
      watch && contenders().length < 2 ? "none" : "";
  }
  $(".hud").classList.toggle("icepaint", profile.paint);
  $(".dash").style.setProperty("--steer", p.steer * 85 + "deg");
  $(".hud").classList.toggle("bonnet", !cinema && !rear && camera === 1);
  $(".hud").classList.toggle("cockpit", !cinema && !rear && camera === 2);
  const drone = state.hazards?.some(
    (h: any) => h.target === p.id && h.age < h.delay,
  );
  text(".danger", drone ? "⚠ DRONE LOCK" : "⚠ PULSE INCOMING");
  const hp = p.hp ?? 100;
  text(
    ".health",
    p.wreck ? "Wrecked • " + p.wreck.toFixed(1) + " s" : hp + " HP",
  );
  $(".health").style.setProperty("--hp", hp + "%");
  $(".health").style.color =
    hp < 35 ? "#ff624b" : hp < 60 ? "#ffc555" : "#5dfbaf";
  $(".hud").classList.toggle(
    "threat",
    !cinema && (drone || incomingPulse(p, state.bolts || [], track.len)),
  );
  $(".pulse-flash").style.opacity = String(
    cinema ? 0 : 0.93 * (p.pulseLock || 0) ** 3,
  );
  $(".faint").style.opacity = String(
    cinema ? 0 : 0.84 * Math.sin(Math.PI * (p.slow || 0)),
  );
  $(".hud").classList.toggle("fast", !!p.boost);
  $(".hud").classList.toggle("launched", !!p.tow);
  $(".mirror").classList.toggle("locked", !!behind);
  text(
    ".mirror span",
    behind
      ? "LOCK · " + behind.name
      : hasPulse
        ? touchLayout() === "Off"
          ? "SHIFT · REAR"
          : "REAR"
        : "",
  );
  text(
    ".tow span",
    p.charge && list.length === 1
      ? "Slingshot needs a rival • solo practice"
      : p.tow
        ? "Slingshot • Launch " + p.tow.toFixed(1) + " s"
        : p.charge
          ? "Follow a rival 4–42 m ahead  •  " +
            Math.min(100, Math.round(125 * p.draft)) +
            "%"
          : "",
  );
  $(".tow").hidden = !(p.charge || p.tow);
  $(".tow div").style.width =
    100 * Math.min(1, p.tow ? p.tow / 3.4 : p.draft / 0.8) + "%";
  const sky = conditions(state.track, state.time, p.d, track.len);
  $(".weather").classList.toggle("rain", opt.particles && sky.rain > 0.01);
  $(".weather").style.opacity = String(0.43 * sky.rain);
  text(".radar label", routes[state.track]);
  const fraction = p.finish ? 1 : p.d < 0 ? 0 : mod(p.d, track.len) / track.len;
  text(".radar small", sky.label + "  /  " + Math.floor(100 * fraction) + "%");
  $(".radar .progress").setAttribute("stroke-dasharray", fraction + " 1");
  const here = track.pose(p.d);
  $(".radar .pin").setAttribute(
    "transform",
    `translate(${here.x} ${here.z}) rotate(${(-(here.h + p.yaw) * 180) / Math.PI})`,
  );
  for (const [key, remaining, duration] of [
    ["nitro", p.boost, p.tow ? 3.4 : 2.3],
    ["guard", p.shield, 5],
  ] as const) {
    const meter = $(".powers ." + key);
    meter.hidden = !remaining || cinema;
    if (remaining) {
      meter.style.setProperty(
        "--remaining",
        Math.min(100, (remaining / duration) * 100) + "%",
      );
      text(".powers ." + key + " span", remaining.toFixed(1) + " s");
    }
  }
  $(".hud").classList.toggle("guarded", p.shield > 0 && !cinema);
  text(".pos strong", String(position).padStart(2, "0"));
  html(
    ".board",
    list
      .map(
        (q, i) =>
          `<div class="${p === q ? "you" : ""}">${i + 1} &nbsp; ${q.name}${q.finish ? " ✓" : ""}</div>`,
      )
      .join(""),
  );
  text(".lap span", `LAP   ${Math.min(state.laps, p.lap + 1)} / ${state.laps}`);
  text(".lap div", clock(p.finish || state.time));
  text(".msg", String(msg));
  hud.querySelectorAll(".radar circle").forEach((el, i) => {
    el.setAttribute("opacity", state.drivers[i].id === p.id ? "0" : "1");
    const q = track.pose(state.drivers[i].d);
    el.setAttribute("cx", q.x.toFixed(1));
    el.setAttribute("cy", q.z.toFixed(1));
  });
  html(".slots", slots);
  $(".slots").style.setProperty("--cd", (100 * p.cd) / 0.6 + "%");
  text(".speed strong", Math.round(Math.abs(p.v * 3.6)).toString());
  text(".rpm", tach(p) + " RPM");
  text(".speed span", p.v < 0 ? "R" : p.v < 0.5 ? "N" : String(gear(p)));
  $(".speed div").style.width =
    clamp((Math.abs(p.v) * 360) / cars[p.car].max, 1, 100) + "%";
  const status = p.pulseLock
    ? "Pulse locked · " + p.pulseLock.toFixed(1) + " s"
    : p.slow
      ? "Shocked · " + p.slow.toFixed(1) + " s"
      : p.air
        ? "Airborne · " + p.lift.toFixed(1) + " m"
        : p.hit
          ? `Impact · ${(p.impact * 3.6).toFixed(0)} km/h Δv`
          : p.slip
            ? `Slip · ${p.slip.toFixed(1)} s`
            : p.shield
              ? `Aegis · ${p.shield.toFixed(1)} s`
              : p.boost
                ? `${p.tow ? "Slingshot" : "Surge"} · ${p.boost.toFixed(1)} s`
                : p.charge
                  ? `Arm time · ${p.charge.toFixed(1)} s`
                  : hasPulse
                    ? (ahead ? "Lock · " + ahead.name + "   /   " : "") +
                      "Shift + item to fire back"
                    : p.drifting
                      ? `Drift · ${Math.round(p.driftMetres)} m`
                      : "";
  text(".statusbar", status);
  $(".statusbar").style.color = p.slow
    ? colors[6]
    : p.hit
      ? "#ff9473"
      : p.slip
        ? colors[3]
        : p.shield
          ? colors[1]
          : colors[0];
}
let stopHudEditor: (() => void) | undefined;
function popup(key: string) {
  stopHudEditor?.();
  stopHudEditor = undefined;
  dialog = key;
  touch.clear();
  if (!key) {
    overlay.innerHTML = "";
    return;
  }
  if (key === "hudEditor") {
    stopHudEditor = touch.edit(overlay, () => popup("settings"));
    return;
  }
  const line = (k: string, label: string, v: any) =>
    '<div class="row adjust"><label>' +
    label +
    "</label>" +
    small(k + "minus", "chevron-left") +
    "<strong>" +
    v +
    "</strong>" +
    small(k + "plus", "chevron-right") +
    "</div>";
  const slider = (k: "master" | "music" | "engine" | "effects") =>
    "<label>" +
    k +
    '<input aria-label="' +
    k +
    '" data-volume="' +
    k +
    '" type="range" min="0" max="100" value="' +
    Math.round(opt[k] * 100) +
    '"></label>';
  let body =
    key === "Career"
      ? career()
      : key === "settings"
        ? line("touch", "Touch controls", opt.touch) +
          (touchLayout() === "Off"
            ? '<small>Select Arrows or Wheel to customize your mobile HUD.</small>'
            : button("Customize HUD · " + touchLayout(), "hudEditor", "settings")) +
          '<div class="sliders">' +
          slider("master") +
          slider("music") +
          slider("engine") +
          slider("effects") +
          "</div>" +
          line("preset", "Graphics", presets[opt.preset]) +
          line("scale", "Render scale", Math.round(100 * opt.scale) + "%") +
          line("cap", "FPS cap", opt.cap) +
          '<div class="checks">' +
          [
            "shadows",
            "skyShader",
            "godRays",
            "reflections",
            "textures",
            "particles",
            "bloom",
            "blur",
            "shake",
            "nearMiss",
            "rumble",
            "fps",
            "adaptive",
            "fullscreen",
          ]
            .map((k) =>
              button(
                (
                  {
                    skyShader: "Dynamic sky",
                    godRays: "God rays",
                    blur: "Motion blur",
                    textures: "High texture filtering",
                    fps: "FPS display",
                    adaptive: "Dynamic resolution",
                    shake: "Camera shake",
                    nearMiss: "Local near-miss slow motion",
                    rumble: "Controller vibration",
                  } as any
                )[k] || k,
                "set" + k,
                (
                  k === "fullscreen"
                    ? document.fullscreenElement
                    : (opt as any)[k]
                )
                  ? "check"
                  : "plus",
              ),
            )
            .join("") +
          "</div>"
        : key === "help"
          ? '<div class="instructions">Touch · Choose Arrows or Wheel in Settings. Drag the wheel sideways. Hold Gas or Brake to drive or reverse. Tap Front / Rear to change aim, then tap a skill. Hold Look to aim behind.<br>Mouse · Hold left to accelerate or right to brake. Drag sideways to steer. Middle click fires, Shift fires behind.<br>WASD · Steer, throttle, brake & reverse<br>V · Camera &nbsp; Space · Drift &nbsp; C · Rear view &nbsp; R · Recover &nbsp; Q / E / F · Items<br>↑ / ↓ · First filled slot forward / backward · Shift + slot for rear<br>Gamepad · Left stick, RT / LT, A, Y, B, LB / RB / X • hold Y to fire back<br>Esc / Start · Options &nbsp; · &nbsp; Race continues online</div>' +
            items
              .map(
                (n, i) =>
                  '<p style="color:' +
                  colors[i] +
                  '">' +
                  badge(i) +
                  " " +
                  n +
                  " <span>" +
                  [
                    "Boost for 2.3 seconds",
                    "Block Pulse in either direction for 5 seconds",
                    "Homing • 200 m · 1 s flash and stop",
                    "Throw behind or ↑ ahead · lasts 9 s",
                    "Restore 100 HP, grip and speed",
                    "Follow 4–42 m behind for 0.8 s to launch",
                    "3 strikes at 200 m • 7 s field · 1 s slow and fade",
                    "Vault over hazards and traffic",
                    "Scatter rivals within 22 m",
                    "Gravity well at 65 m · pulls for 4 s",
                    "Five staggered impacts · dodge the rings",
                    "Locks within 200 m · dodge at the last moment",
                  ][i] +
                  "</span></p>",
              )
              .join("")
          : key === "credits"
            ? '<p>F1 2022 Generic • TheoDevF1 (CC BY-NC-ND 4.0, unchanged)<br>Fortuner • David_Holiday and Suzuki Ciaz • BHP3D (CC BY 4.0, adapted)<br>Porsche 911 Carrera 4S • Lionsharp Studios (CC BY-SA 4.0), adapted for Apex Riot</p><p>Models • Quaternius & Kenney</p><p>Photography & asphalt • Poly Haven</p><p>Lobby • Overdrive, made with Sound</p><p>Race • Rival Racers<br><a href="https://www.facebook.com/BogartVGM/" target="_blank">Bogart VGM</a> • CC BY 4.0</p><p>Engine • qubodup (Iwan Gabovitch), CC BY 3.0<br>Effects • Trigger Rally & Kenney</p><p>Lucide icons • Barlow & Archivo Black</p><a href="/CREDITS.txt" target="_blank">Full sources and licenses ↗</a>'
            : go("Resume", "close") +
              button(
                "View · " + ["Chase", "Bonnet", "Cockpit"][camera] + " (V)",
                "camera",
              ) +
              button("Settings", "settings", "settings") +
              button("Controls", "help", "keyboard") +
              button("Leave race", "exit", "arrow-left");
  if (key === "Install Apex Riot") body = instructions;
  const a = (document.activeElement as HTMLElement)?.dataset.a;
  overlay.innerHTML =
    '<div class="modal panel" role="dialog" aria-labelledby="modal-title"><h3 id="modal-title">' +
    (key === "help" ? "Controls" : key === "pause" ? "Race options" : key) +
    "</h3>" +
    body +
    button("Close", "close", "arrow-left", "text") +
    "</div>";
  if (a) overlay.querySelector<HTMLElement>('[data-a="' + a + '"]')?.focus();
}
function update() {
  save();
  mix();
  world?.configure();
  popup("settings");
}
document.oninput = (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === "driver") {
    name = el.value.replace(/[^a-zA-Z0-9 _-]/g, "").slice(0, 14);
    localStorage.driver = name;
  }
  if (el.dataset.volume) {
    (opt as any)[el.dataset.volume] = +el.value / 100;
    save();
    mix();
  }
};
function act(a: string) {
  if (page === "select" && /^route[0-9]+$/.test(a)) {
    course = Number(a.slice(5));
    select();
    return;
  }
  if (a === "install") {
    void install(() => popup("Install Apex Riot"));
    return;
  }
  if (a === "paint" && profile.xp >= 500) {
    profile.paint = !profile.paint;
    saveCareer();
    a = "career";
  }
  if (a === "career") {
    popup("Career");
    void standings(httpEndpoint);
    return;
  }
  if (a === "camera") {
    camera = (camera + 1) % 3;
    popup("");
    return;
  }
  if (a === "skipfilm" && finishAt) {
    if (finalSnap) {
      skipped = true;
      void snapshot(finalSnap);
      return;
    }
    if (room instanceof LocalRoom) {
      if (!skipped) room.skipBots();
    } else {
      const choices = contenders();
      watch =
        choices[(choices.findIndex((p) => p.id === watch) + 1) % choices.length]
          ?.id || "";
    }
    skipped = true;
    return;
  }
  unlock();
  play();
  let dir = a.endsWith("minus") || a === "prev" ? -1 : 1;
  if (a === "exit") {
    leaving = true;
    room?.leave();
    location.reload();
    return;
  }
  if (a === "audio") {
    opt.master = opt.master ? 0 : 0.74;
    mix();
    save();
    $(".tools").outerHTML = tools();
    return;
  }
  if (["credits", "help", "settings", "pause"].includes(a)) {
    popup(a);
    return;
  }
  if (a === "close") {
    popup("");
    return;
  }
  if (dialog === "settings" && a === "hudEditor") return popup("hudEditor");
  if (dialog === "settings") {
    if (a.startsWith("touch"))
      opt.touch =
        layouts[mod(layouts.indexOf(opt.touch) + dir, layouts.length)];
    if (a === "setfullscreen") {
      (document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
      ).then(update);
      return;
    }
    if (a.startsWith("set")) {
      let k = a.slice(3);
      (opt as any)[k] = !(opt as any)[k];
      if (k === "godRays" && opt.godRays) opt.skyShader = true;
      if (k === "skyShader" && !opt.skyShader) opt.godRays = false;
      if (!["shake", "nearMiss", "rumble", "fps", "adaptive"].includes(k))
        opt.preset = 4;
    }
    if (a.startsWith("scale")) {
      opt.scale = clamp(
        Math.round((opt.scale + 0.05 * dir) * 20) / 20,
        0.5,
        1.5,
      );
      opt.preset = 4;
    }
    if (a.startsWith("preset"))
      Object.assign(
        opt,
        quality(mod((opt.preset === 4 ? 1 : opt.preset) + dir, 4)),
      );
    if (a.startsWith("cap")) opt.cap = clamp(opt.cap + 30 * dir, 30, 240);
    update();
    return;
  }
  if (a === "backToCars") {
    garage();
    return;
  }
  if (a === "back") {
    connectToken++;
    if (page === "menu") title();
    else if (page === "select" || page === "code") garage();
    else menu();
  }
  if (a === "menu") {
    play("rev", 0, 1, 0.32);
    menu();
  }
  if (page === "garage" && a === "division") {
    division = divisions[(divisions.indexOf(division) + 1) % divisions.length];
    category = "All";
    if (!eligible(car)) car = cars.findIndex((_, i) => eligible(i));
    garage();
    return;
  }
  if (a.startsWith("mode")) {
    connectToken++;
    mode = a[4];
    bots = mode === "0" ? 7 : 0;
    garage();
  }
  if (page === "garage" && a.startsWith("class")) {
    category = categories[Number(a.slice(5))];
    if (category !== "All" && cars[car].category !== category)
      car = cars.findIndex((_, i) => eligible(i));
    garage();
    return;
  }
  if (a === "unlockCar" && locked(car)) {
    if (profile.coins < 600) {
      act("career");
      return;
    }
    profile.coins -= 600;
    profile.unlocked.push(car);
    saveCareer();
    garage();
    return;
  }
  if (a === "choose" && !locked(car)) {
    name = name || "Driver";
    if (mode === "3") codeEntry();
    else if (mode === "4") join();
    else select();
  }
  if (a === "prev" || a === "next") {
    if (page === "garage") {
      do {
        car = mod(car + dir, cars.length);
      } while (!eligible(car));
      garage();
    } else {
      course = mod(course + dir, routes.length);
      select();
    }
  }
  if (a.startsWith("laps")) {
    laps = clamp(laps + dir, 1, 10);
    select();
  }
  if (a.startsWith("bots")) {
    bots = clamp(bots + dir, mode === "0" ? 1 : 0, 7);
    select();
  }
  if (a === "host") join();
  if (a === "retry") join(lastCode);
  if (a === "connect") {
    let code = ($("#code") as HTMLInputElement).value.trim().toUpperCase();
    if (code) join(code);
  }
  if (a === "copy")
    navigator.clipboard?.writeText(room.roomId).then(() => {
      $("[data-a=copy]").textContent = "Copied";
      old = "";
    });
  if (a === "ready" || a === "start") send(a);
}
document.onclick = (e) => {
  let a = (e.target as HTMLElement).closest("button")?.dataset.a;
  if (a) act(a);
};
function nav(k: string) {
  if (
    !dialog &&
    page === "title" &&
    k === "Enter" &&
    document.activeElement === document.body
  ) {
    act("menu");
    return;
  }

  if (k === "Escape") {
    if (dialog) act("close");
    else if (page === "race") act("pause");
    else if (!state && page !== "title") act("back");
    return;
  }
  const root = dialog ? overlay : main;
  const buttons = Array.from(
    root.querySelectorAll<HTMLElement>("button,input"),
  );
  let i = buttons.indexOf(document.activeElement as HTMLElement);
  if (k === "Enter") {
    const focus =
      i >= 0 && buttons[i].tagName === "BUTTON"
        ? buttons[i]
        : root.querySelector<HTMLElement>(
            ".primary,[data-a=ready],.stack button,[data-a=close]",
          ) || buttons[0];
    focus?.click();
    return;
  }
  if (
    !dialog &&
    ["garage", "select"].includes(page) &&
    ["ArrowLeft", "ArrowRight"].includes(k) &&
    !buttons[i]?.dataset.a?.match(/(laps|bots)/)
  ) {
    act(k === "ArrowLeft" ? "prev" : "next");
    return;
  }
  if (
    dialog === "settings" &&
    buttons[i] instanceof HTMLInputElement &&
    ["ArrowLeft", "ArrowRight"].includes(k)
  ) {
    const el = buttons[i] as HTMLInputElement;
    el.value = String(+el.value + (k === "ArrowRight" ? 5 : -5));
    el.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }
  if (buttons.length)
    buttons[
      mod(
        i + (["ArrowDown", "ArrowRight"].includes(k) ? 1 : -1),
        buttons.length,
      )
    ].focus();
}
// Send directional changes at the key event. A quick reversal can
// otherwise land entirely between two gamepad/network polls.
const driveKey = (code: string) =>
  /^(Key[WASDC]|Arrow(Left|Right|Up|Down)|Space)$/.test(code);
addEventListener("keydown", (e) => {
  if (e.code === "KeyV" && !e.repeat && page === "race" && !dialog)
    camera = (camera + 1) % 3;
  if (dialog === "hudEditor") {
    if (e.key === "Escape") popup("settings");
    return;
  }
  keys.add(e.code);
  if (e.repeat) return;
  if (
    e.target instanceof HTMLInputElement &&
    e.key !== "Enter" &&
    e.key !== "Escape" &&
    e.target.type !== "range"
  )
    return;
  if (page !== "race" || dialog || e.key === "Escape") {
    if (e.key.startsWith("Arrow") || ["Escape", "Enter"].includes(e.key)) {
      e.preventDefault();
      nav(e.key);
    }
    return;
  }
  if (driveKey(e.code)) pollControls();
  if (e.code === "ArrowUp" || e.code === "ArrowDown") {
    e.preventDefault();
    const slot = me()?.slots.findIndex((n) => n >= 0) ?? -1;
    if (slot >= 0)
      send("use", {
        slot,
        forward: e.code === "ArrowUp",
        backward: e.code === "ArrowDown",
      });
  }
  if (["KeyQ", "KeyE", "KeyF"].includes(e.code))
    send("use", {
      slot: ["KeyQ", "KeyE", "KeyF"].indexOf(e.code),
      backward: e.shiftKey || keys.has("KeyC"),
    });
  if (e.code === "KeyR") send("reset");
});
addEventListener("keyup", (e) => {
  keys.delete(e.code);
  if (page === "race" && !dialog && driveKey(e.code)) pollControls();
});
// Mouse driving is active only during a drag on the race surface.
const mouse = { buttons: 0, origin: 0, turn: 0 };
function clearMouse() {
  mouse.buttons = mouse.turn = 0;
}
function canDrive(e: MouseEvent) {
  return (
    page === "race" &&
    state?.phase === "race" &&
    !dialog &&
    !me()?.finish &&
    !(e.target as Element)?.closest?.(
      "button,input,a,select,[data-a],[data-drive],[data-slot]",
    )
  );
}
addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "mouse" || !canDrive(e)) return;
  if (e.button === 1) {
    e.preventDefault();
    const slot = me()?.slots.findIndex((n) => n >= 0) ?? -1;
    if (slot >= 0)
      send("use", { slot, backward: e.shiftKey || keys.has("KeyC") });
    return;
  }
  if (!(e.buttons & 3)) return;
  mouse.origin = e.clientX;
  mouse.buttons = e.buttons & 3;
  mouse.turn = 0;
  (e.target as Element).setPointerCapture?.(e.pointerId);
  pollControls();
});
addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse" || !mouse.buttons) return;
  mouse.buttons = e.buttons & 3;
  if (!mouse.buttons || dialog || page !== "race" || state?.phase !== "race")
    return clearMouse();
  const delta = e.clientX - mouse.origin;
  const range = clamp(innerWidth * 0.12, 76, 210);
  const amount = clamp((Math.abs(delta) - 5) / range, 0, 1);
  mouse.turn = (Math.sign(delta) * Math.round(64 * amount ** 1.35)) / 64;
});
function releaseMouse(e: PointerEvent) {
  if (e.pointerType !== "mouse" || !mouse.buttons) return;
  clearMouse();
  pollControls();
}
addEventListener("pointerup", releaseMouse);
addEventListener("pointercancel", releaseMouse);
addEventListener("contextmenu", (e) => {
  if (canDrive(e)) e.preventDefault();
});
onblur = () => {
  clearMouse();
  keys.clear();
  touch.clear();
  if (page === "race") pollControls();
};
let held: boolean[] = [],
  rear = false,
  driveSeq = 0,
  lastDriveSent = 0,
  lastSentInput = blank();
const pendingInputs: { seq: number; time: number; input: typeof input }[] = [];
function stepMove(d: Driver, inp: typeof input, duration: number) {
  let rem = Math.max(0, duration);
  while (rem > 1e-4) {
    const step = Math.min(1 / 60, rem);
    move(d, inp, track, step);
    rem -= step;
  }
}
function reconcileLocal(s: any) {
  if (room instanceof LocalRoom || !track) return;
  const p: Driver | undefined = s.drivers.find(
    (d: Driver) => d.id === room.sessionId,
  );
  if (!p) return;
  const ack = s.acks?.[room.sessionId] ?? 0;
  while (pendingInputs.length && pendingInputs[0].seq <= ack)
    pendingInputs.shift();
  const now = performance.now();
  const reconciled: Driver = { ...p, slots: [...p.slots] };
  const maxReplay = 0.6;
  let totalReplay = 0;
  for (let i = 0; i < pendingInputs.length; i++) {
    const cur = pendingInputs[i];
    const nextTime =
      i + 1 < pendingInputs.length ? pendingInputs[i + 1].time : now;
    const span = clamp(
      (nextTime - cur.time) / 1000,
      0,
      maxReplay - totalReplay,
    );
    totalReplay += span;
    if (span > 0) stepMove(reconciled, cur.input, span);
    if (totalReplay >= maxReplay) break;
  }
  if (
    !pred ||
    p.finish ||
    !!pred.pulseLock !== !!p.pulseLock ||
    !!pred.wreck !== !!p.wreck ||
    pred.contacts !== p.contacts ||
    pred.reset !== p.reset ||
    Math.abs(reconciled.d - pred.d) > 12
  ) {
    pred = reconciled;
    return;
  }
  pred.slots = [...p.slots];
  pred.cd = p.cd;
  pred.lap = p.lap;
  pred.gate = p.gate;
  pred.finish = p.finish;
  pred.boost = p.boost;
  pred.shield = p.shield;
  pred.stun = p.stun;
  pred.slow = p.slow;
  pred.hp = p.hp;
  pred.wreck = p.wreck;
  pred.pulseLock = p.pulseLock;
  if (pred.air !== p.air) {
    pred.air = p.air;
    pred.vy = p.vy;
    pred.lift = p.lift;
  }
  pred.slip = p.slip;
  pred.rail = reconciled.rail;
  pred.tow = p.tow;
  pred.heal = p.heal;
  pred.reset = p.reset;
  pred.charge = p.charge;
  pred.draft = p.draft;
  pred.hits = p.hits;
  pred.blocks = p.blocks;
  pred.contacts = p.contacts;
  pred.online = p.online;
  pred.uses = p.uses;
  const blend = 0.25;
  if (Math.abs(reconciled.d - pred.d) > 0.05)
    pred.d += (reconciled.d - pred.d) * blend;
  if (Math.abs(reconciled.x - pred.x) > 0.02)
    pred.x += (reconciled.x - pred.x) * blend;
  pred.v += (reconciled.v - pred.v) * blend;
  pred.side += (reconciled.side - pred.side) * blend;
  pred.yaw += (reconciled.yaw - pred.yaw) * blend;
  pred.travel += (reconciled.travel - pred.travel) * blend;
}
function pollControls() {
  let pad = navigator.getGamepads?.()?.[0],
    pressed = (i: number) => !!pad?.buttons[i]?.pressed,
    edge = (i: number) => pressed(i) && !held[i];
  if (state?.phase !== "race" || dialog) clearMouse();
  if (page === "race" && !dialog) {
    if (edge(4)) send("use", { slot: 0, backward: pressed(3) });
    if (edge(5)) send("use", { slot: 1, backward: pressed(3) });
    if (edge(2)) send("use", { slot: 2, backward: pressed(3) });
    if (edge(1)) send("reset");
    if (edge(9)) nav("Escape");
    let key = (a: string, b: string) => +(keys.has(a) || keys.has(b)),
      axis = pad?.axes[0] || 0;
    rear = touch.down("rear") || keys.has("KeyC") || pressed(3);
    input = {
      turn:
        touch.turn ||
        key("KeyD", "ArrowRight") - key("KeyA", "ArrowLeft") ||
        mouse.turn ||
        (Math.abs(axis) > 0.13 ? axis : 0),
      gas: Math.max(
        +(mouse.buttons === 1),
        +touch.down("gas"),
        pad?.buttons[7]?.value || 0,
        +keys.has("KeyW"),
      ),
      brake: Math.max(
        +!!(mouse.buttons & 2),
        +touch.down("brake"),
        pad?.buttons[6]?.value || 0,
        +keys.has("KeyS"),
      ),
      drift: touch.down("drift") || keys.has("Space") || pressed(0),
    };
  } else {
    clearMouse();
    input = blank();
    [0, 1, 12, 13, 14, 15].forEach((j, i) => {
      if (edge(j))
        nav(
          [
            "Enter",
            "Escape",
            "ArrowUp",
            "ArrowDown",
            "ArrowLeft",
            "ArrowRight",
          ][i],
        );
    });
  }
  held = pad?.buttons.map((b) => b.pressed) || [];
  if (state?.phase === "race") {
    const now = performance.now();
    const changed =
      input.turn !== lastSentInput.turn ||
      input.gas !== lastSentInput.gas ||
      input.brake !== lastSentInput.brake ||
      input.drift !== lastSentInput.drift;
    if (changed || now - lastDriveSent >= 100) {
      lastDriveSent = now;
      lastSentInput = { ...input };
      const seq = ++driveSeq;
      send("drive", { ...input, seq });
      if (!(room instanceof LocalRoom)) {
        pendingInputs.push({ seq, time: now, input: { ...input } });
        if (pendingInputs.length > 120)
          pendingInputs.splice(0, pendingInputs.length - 120);
      }
    }
  }
}
setInterval(pollControls, 33);
let lastHUD = 0,
  frames: number[] = [],
  pred: Driver | undefined;
let nextPass = 0,
  nextRumble = 0;
function frame(now: number) {
  requestAnimationFrame(frame);
  if (
    document.hidden ||
    !world ||
    page !== "race" ||
    now - last < 1000 / opt.cap - 0.6
  )
    return;
  let dt = Math.min(0.1, (now - last) / 1000);
  world.frameTime(now - last);
  frames.push(now - last);
  if (frames.length > 200) frames.shift();
  last = now;
  let age = clamp((now - received) / 1000, 0, 0.12);
  const local =
    room instanceof LocalRoom && state.phase === "race"
      ? room.sample(performance.now())
      : null;
  const drivers = (local?.drivers ?? state.drivers).map(
    (p: Driver, i: number) => {
      let q = { ...p },
        a = prev?.drivers[i];
      if (state.phase === "race" && !p.finish) {
        if (local) {
          q.d += roadSpeed(p, track) * local.age;
          const walls = track.bounds(q.d);
          q.x = clamp(q.x + p.side * local.age, walls.left, walls.right);
        } else if (p.id === room.sessionId) {
          if (!pred) pred = { ...p, slots: [...p.slots] };
          stepMove(pred, input, dt);
          q = { ...pred };
        } else if (a) {
          // Advance both cars to the same render time. Rendering rivals a
          // snapshot behind would put their bumpers ~5 m behind at 270 km/h.
          const travel = (r: Driver) => roadSpeed(r, track);
          const elapsed = state.time - prev.time;
          const w =
            p.contacts === a.contacts &&
            elapsed > 0 &&
            elapsed < 0.35 &&
            Math.abs(p.d - a.d) < 15
              ? 1 - clamp(age / Math.max(0.05, elapsed), 0, 1)
              : 0;
          q.d =
            p.d +
            travel(p) * age +
            clamp(a.d + travel(a) * elapsed - p.d, -0.6, 0.6) * w;
          q.x = clamp(
            p.x +
              p.side * age +
              clamp(a.x + a.side * elapsed - p.x, -0.25, 0.25) * w,
            -8,
            8,
          );
          q.roll = p.roll + (a.roll - p.roll) * w;
          q.pitch = p.pitch + (a.pitch - p.pitch) * w;
        }
      }
      return q;
    },
  );
  if (import.meta.env.VITE_TEST)
    (window as any).race.trace?.push(
      drivers.find((p: Driver) => p.id === room.sessionId).d,
    );
  const pilot = drivers.find((p: Driver) => p.id === room.sessionId);
  if (pilot && !pilot.finish && state.phase === "race") {
    if (pilot.hit > 0.31 && opt.rumble && now > nextRumble) {
      nextRumble = now + 450;
      navigator
        .getGamepads?.()?.[0]
        ?.vibrationActuator?.playEffect?.("dual-rumble", {
          duration: 150,
          strongMagnitude: clamp(pilot.impact / 20, 0, 1),
          weakMagnitude: 0.45,
        })
        .catch(() => {});
    }
    if (
      opt.nearMiss &&
      room instanceof LocalRoom &&
      now > nextPass &&
      pilot.v > 32 &&
      !pilot.hit &&
      drivers.some((q: Driver) => {
        const clearance =
          Math.abs(q.x - pilot.x) -
          cars[q.car].halfWidth -
          cars[pilot.car].halfWidth;
        return (
          q.online &&
          !q.finish &&
          pilot.v > q.v + 7 &&
          clearance > 0.1 &&
          clearance < 0.8 &&
          Math.abs(gapOnTrack(q.d - pilot.d, track.len)) < 2
        );
      })
    ) {
      room.slowUntil = now + 480;
      nextPass = now + 5500;
    }
  }
  const elapsed = Math.max(0.001, (now - finishAt) / 1000);
  if (
    finishAt &&
    !finalSnap &&
    !(room instanceof LocalRoom) &&
    (skipped || elapsed >= 5.5)
  ) {
    const choices = contenders();
    if (!choices.some((p) => p.id === watch)) watch = choices[0]?.id || "";
  }
  const cinema = finishAt && !watch ? elapsed : 0;
  if (cinema) {
    const hero = drivers.find((p: Driver) => p.id === room.sessionId);
    // Visual lap only. Do not move the scored car or collide with racers.
    Object.assign(hero, {
      d: track.len * state.laps + elapsed * 32,
      x: hero.x * Math.exp(-elapsed * 2),
      v: 32,
      side: 0,
      yaw: 0,
      travel: 0,
      air: false,
      lift: 0,
      roll: 0,
      pitch: 0,
      braking: false,
      slots: [],
      boost: 0,
      tow: 0,
      shield: 0,
      hit: 0,
    });
  }
  world.render(
    {
      ...state,
      ...local,
      drivers,
      camera,
      focus: watch,
      cinema,
      bursts: pending,
    },
    dt,
    rear,
    local?.age ?? age,
  );
  pending.length = 0;
  if (now - lastHUD > 48) {
    lastHUD = now;
    display(now);
    sound(
      cinema ? drivers.find((q: Driver) => q.id === room.sessionId) : subject(),
      state.drivers,
      state.time,
      track.len,
    );
    $("#fps").textContent = opt.fps
      ? Math.round(
          1000 /
            (frames.slice(-20).reduce((a, b) => a + b, 0) /
              Math.min(20, frames.length)),
        ) +
        " FPS" +
        (opt.adaptive ? " · " + Math.round(world.scale() * 100) + "%" : "")
      : "";
  }
}
async function preview(
  i: number,
  carId = i,
  distance?: number,
  garage = false,
) {
  const { view } = await import("./view");
  world?.dispose();
  let t = circuit(i % routes.length),
    p = racer("a", "Me", carId % cars.length, 0);
  p.d = distance ?? [35, 30, 1380, 300, 4090, 10, 20, 20, 0][i % routes.length];
  p.x = 0;
  let w = await view(t, [p], "a");
  main.style.display = "none";
  for (let i = 0; i < 4; i++) {
    await w.ready();
    w.render({ garage, drivers: [p], drops: [], patches: [] }, 0.033, false);
  }
  (window as any).prevWorld?.dispose();
  (window as any).prevWorld = w;
}
if (import.meta.env.VITE_TEST)
  (window as any).race = {
    preview,
    frames,
    get: () => state,
    current: () =>
      room instanceof LocalRoom
        ? room.sample(performance.now())?.drivers[0]
        : me(),
    code: () => room?.roomId,
    connect: (n: string, c: number, k: string, b = 0) => {
      name = n;
      car = c;
      laps = 1;
      bots = b;
      join(k);
    },
    drop: () => {
      if (room instanceof Room) room.connection.close(4001);
    },
  };
title();
requestAnimationFrame(frame);
const SERVER_DEADLINE_MS = 90_000;
type HealthStatus = { ok: boolean; fatal: boolean; reason?: string };
async function probeServer(timeoutMs = 8000): Promise<HealthStatus> {
  if (!rawServerEnv && location.hostname.endsWith(".vercel.app")) {
    console.warn(
      "[multiplayer] VITE_SERVER is not configured for this Vercel deployment.",
    );
    return { ok: false, fatal: true, reason: "VITE_SERVER is not configured" };
  }
  const healthUrl = httpEndpoint + "/health";
  try {
    const r = await fetch(healthUrl, {
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = r.ok ? (await r.text()).trim() : "";
    if (r.ok && text === "ok") {
      online = true;
      return { ok: true, fatal: false };
    }
    online = false;
    const fatal = r.status === 404 || r.status === 405 || r.status === 410;
    console.warn("[multiplayer] Health check failed:", {
      healthUrl,
      status: r.status,
      fatal,
    });
    return { ok: false, fatal, reason: `HTTP ${r.status}` };
  } catch (err) {
    online = false;
    const reason = err instanceof Error ? err.message : String(err);
    console.warn("[multiplayer] Health check error:", { healthUrl, reason });
    return { ok: false, fatal: false, reason };
  }
}
async function waitForServer(
  token: number,
  deadlineMs = SERVER_DEADLINE_MS,
): Promise<HealthStatus> {
  const started = performance.now();
  const delays = [1500, 2500, 4000, 5000];
  let attempt = 0;
  while (token === connectToken) {
    const remaining = deadlineMs - (performance.now() - started);
    if (remaining <= 0) {
      console.error(
        "[multiplayer] Server did not become ready within 90s deadline:",
        httpEndpoint,
      );
      return { ok: false, fatal: false, reason: "90s deadline exceeded" };
    }
    attempt++;
    if (attempt > 1) {
      const secs = Math.max(1, Math.ceil(remaining / 1000));
      page = "connecting";
      shell(
        "Server starting…",
        `<div class="panel"><p>Waking up the multiplayer server (cold starts can take up to 90 seconds). Attempt ${attempt} · ${secs}s remaining.</p></div><div class="line">` +
          button("Cancel", "back", "arrow-left") +
          button("Bot race", "mode0", "flag") +
          "</div>",
      );
    }
    const res = await probeServer(Math.min(10_000, remaining));
    if (token !== connectToken)
      return { ok: false, fatal: true, reason: "Cancelled" };
    if (res.ok || res.fatal) return res;
    const after = deadlineMs - (performance.now() - started);
    if (after <= 0) {
      console.error(
        "[multiplayer] Server did not become ready within 90s deadline:",
        httpEndpoint,
      );
      return { ok: false, fatal: false, reason: "90s deadline exceeded" };
    }
    const waitMs = Math.min(
      delays[Math.min(attempt - 1, delays.length - 1)],
      after,
    );
    await new Promise((r) => setTimeout(r, waitMs));
  }
  return { ok: false, fatal: true, reason: "Cancelled" };
}
async function checkServer() {
  return (await probeServer(8000)).ok;
}
checkServer().then(() => {
  if (page === "title") title();
});
