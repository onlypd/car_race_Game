import { badge } from "./icons";
import { items, colors, clamp, type Driver } from "./shared";
import { settings } from "./config";

export const layouts = ["Auto", "Arrows", "Wheel", "Off"];
export function touchLayout() {
  return settings.touch === "Auto"
    ? navigator.maxTouchPoints > 0 || matchMedia("(pointer: coarse)").matches
      ? "Arrows"
      : "Off"
    : settings.touch;
}

export function touchControls(
  poll: () => void,
  send: (action: string, data?: unknown) => void,
) {
  const panel = document.createElement("nav");
  panel.className = "touchpad";
  panel.ariaLabel = "Driving controls";
  panel.innerHTML = `
 <button data-a="pause" aria-label="Race options"></button>
 <div class="steering">
 <button data-drive="left" aria-label="Left"></button>
 <button data-drive="right" aria-label="Right"></button>
 <button data-drive="wheel" aria-label="Drag left or right to steer"><span></span></button>
 </div>
 <div class="pedals"><button data-drive="brake">Brake</button><button data-drive="gas">Gas</button></div>
 <div class="utility"><button data-drive="rear">Look</button><button data-drive="reset">Reset</button></div>
 <button data-drive="drift">Drift</button>
 <div class="skill-buttons"><button data-drive="aim">↑ Front</button><button data-slot="0"></button><button data-slot="1"></button><button data-slot="2"></button></div>`;
  const wheel = panel.querySelector<HTMLElement>('[data-drive="wheel"]')!;
  const aim = panel.querySelector("button[data-drive=aim]")!;
  const slots = panel.querySelectorAll<HTMLButtonElement>("[data-slot]");
  const pointers = new Map<number, HTMLElement>();
  const down = (key: string) =>
    Array.from(pointers.values()).some((el) => el.dataset.drive === key);
  let turn = 0,
    origin = 0,
    range = 1,
    back = false;
  function rotate(value: number) {
    turn = Math.round(clamp(value) * 50) / 50;
    wheel.style.transform = "rotate(" + turn * 115 + "deg)";
  }
  function release(id: number) {
    const el = pointers.get(id);
    if (!el) return;
    pointers.delete(id);
    if (el === wheel) rotate(0);
    if (!down(el.dataset.drive!)) el.classList.remove("held");
  }
  function clear() {
    for (const id of pointers.keys()) release(id);
  }
  function direction(value: boolean) {
    back = value;
    aim.textContent = value ? "↓ Rear" : "↑ Front";
    aim.classList.toggle("held", value);
  }
  panel.oncontextmenu = (e) => e.preventDefault();
  panel.onpointerdown = (e) => {
    const el = (e.target as HTMLElement).closest("button");
    if (!el || el.dataset.a || el.disabled || e.button !== 0) return;
    e.preventDefault();
    const key = el.dataset.drive;
    if (key === "reset") return send("reset");
    if (key === "aim") return direction(!back);
    if (el.dataset.slot !== undefined) {
      const backward = back || down("rear");
      send("use", {
        slot: Number(el.dataset.slot),
        backward,
        forward: !backward,
      });
      return;
    }
    if (el === wheel) {
      if (down("wheel")) return;
      origin = e.clientX;
      range = wheel.getBoundingClientRect().width * 0.45;
    }
    el.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, el);
    el.classList.add("held");
    poll();
  };
  panel.onpointermove = (e) => {
    if (pointers.get(e.pointerId) !== wheel) return;
    rotate((e.clientX - origin) / range);
    poll();
  };
  panel.onpointerup =
    panel.onpointercancel =
    panel.onlostpointercapture =
      (e) => {
        if (!pointers.has(e.pointerId)) return;
        release(e.pointerId);
        poll();
      };
  return {
    clear,
    down,
    edit(host: HTMLElement, done: () => void) {
      clear();
      return editLayout(host, panel, touchLayout(), done);
    },
    get turn() {
      return turn || Number(down("right")) - Number(down("left"));
    },
    sync(hud: HTMLElement, p: Driver, enabled: boolean) {
      const layout = touchLayout();
      const active =
        enabled && (layout !== "Off" || navigator.maxTouchPoints > 0);
      panel.classList.toggle("optionsOnly", layout === "Off");
      hud.classList.toggle("mobile", active && layout !== "Off");
      if (!active || layout === "Off") clear();
      if (!active || layout === "Off") syncLayout(hud, panel, "Off");
      if (!active) {
        panel.remove();
        if (!hud.isConnected || p.finish) direction(false);
        return;
      }
      if (!panel.isConnected) hud.append(panel);
      panel.classList.toggle("wheel", layout === "Wheel");
      slots.forEach((button, i) => {
        const item = p.slots[i];
        if (button.dataset.item !== String(item)) {
          button.dataset.item = String(item);
          button.title = items[item] || "Empty";
          button.innerHTML =
            item < 0
              ? "Empty"
              : badge(item) +
                (["Vortex", "Meteor", "Drone"][item - 9] || items[item]);
          button.style.setProperty("--accent", colors[item] || "#aaa");
        }
        button.disabled = item < 0 || p.cd > 0;
      });
      syncLayout(hud, panel, layout);
    },
  };
}


// Store normalized centers, leaving untouched controls at their responsive defaults.
type Placement = { x: number; y: number; size: number; opacity: number };
type Layout = Record<string, Placement>;
const parts: Record<string, string> = {
  Left: '[data-drive="left"]',
  Right: '[data-drive="right"]',
  Wheel: '[data-drive="wheel"]',
  Gas: '[data-drive="gas"]',
  Brake: '[data-drive="brake"]',
  Drift: '[data-drive="drift"]',
  Look: '[data-drive="rear"]',
  Reset: '[data-drive="reset"]',
  Skills: ".skill-buttons",
  Map: ".radar",
  Speed: ".speed",
  Position: ".pos",
  Lap: ".lap",
  Effects: ".powers",
};
const orientation = () => innerWidth > innerHeight ? "Landscape" : "Portrait";
const keyFor = (mode: string) => "riot.hud.1." + mode + "." + orientation();
function read(key: string): Layout {
  try {
    return JSON.parse(localStorage.getItem(key) || "{}") || {};
  } catch {
    return {};
  }
}
function restore(el: HTMLElement) {
  el.style.removeProperty("translate");
  el.style.removeProperty("scale");
  el.style.removeProperty("opacity");
}
function place(el: HTMLElement, item: Placement, bounds: DOMRect) {
  const size = Math.min(item.size, (bounds.width - 8) / el.offsetWidth,
    (bounds.height - 8) / el.offsetHeight);
  const w = el.offsetWidth * size / 2 + 4;
  const h = el.offsetHeight * size / 2 + 4;
  const x = bounds.left + Math.min(bounds.width - w, Math.max(w, item.x * bounds.width));
  const y = bounds.top + Math.min(bounds.height - h, Math.max(h, item.y * bounds.height));
  // Individual transform properties preserve wheel rotation and the centered skill row.
  el.style.scale = String(size);
  el.style.opacity = String(item.opacity);
  el.style.translate = "none";
  const r = el.getBoundingClientRect();
  el.style.translate = (x - r.left - r.width / 2) + "px " + (y - r.top - r.height / 2) + "px";
}

let previous = "";
function syncLayout(root: HTMLElement, panel: HTMLElement, mode: string) {
  const signature = mode === "Off" ? "" : mode + ":" + innerWidth + ":" + innerHeight;
  if (signature === previous) return;
  previous = signature;
  const saved = signature ? read(keyFor(mode)) : {};
  const rect = panel.getBoundingClientRect();
  for (const [name, selector] of Object.entries(parts)) {
    const el = panel.querySelector<HTMLElement>(selector) || root.querySelector<HTMLElement>(selector);
    if (!el) continue;
    restore(el);
    if (saved[name] && el.offsetWidth) place(el, saved[name], rect);
  }
}

function editLayout(host: HTMLElement, template: HTMLElement, mode: string, done: () => void) {
  host.innerHTML = `
    <style>
      .hud-editor {position:fixed;inset:0;overflow:hidden;touch-action:none;user-select:none;
        background:linear-gradient(#07102170,#080f23ae),url(/view0.webp) center/cover}
      .hud-editor .hud {pointer-events:none}
      .hud-editor .touchpad {z-index:2}
      .hud-editor [data-piece] {pointer-events:auto;cursor:grab;outline:1px dashed #f5ffff99;outline-offset:2px}
      .hud-editor [data-piece].picked {outline:2px solid #d3ff46;z-index:5}
      .hud-editor .skill-buttons button {pointer-events:none}
      .hud-editor .hud-tools {position:absolute;z-index:10;left:50%;top:max(6px,env(safe-area-inset-top));
        transform:translateX(-50%);width:min(94%,550px);padding:10px 12px;border-radius:14px;
        background:#0b1122f5;border:1px solid #75869890;box-shadow:0 6px 25px #0008}
      .hud-editor .hud-tools.low {top:auto;bottom:max(6px,env(safe-area-inset-bottom))}
      .hud-tools > div {display:flex;align-items:center;gap:7px}
      .hud-tools output {font:700 15px var(--num);letter-spacing:.03em;flex:1}
      .hud-tools label {flex:1;min-width:0;color:#dee7f9;font:700 13px var(--num)}
      .hud-tools input[type=range] {display:block;width:100%;height:28px;min-height:0;margin:0;padding:0;accent-color:#d3ff46}
      .hud-tools button {min-width:0;min-height:36px;font:700 14px var(--num);padding:5px 9px;
        letter-spacing:.02em;border-radius:6px;background:#2a3549;flex:1}
      .hud-tools button[data-edit=save] {background:#d3ff46;color:#101620}
      .hud-tools button[data-edit=dock] {flex:none}
      .hud-tools button:hover {color:white;background:#495d79}
      .hud-tools .notice {font-size:12px;color:#ffab82}
      .hud-editor .hud-tools select {max-width:30%;padding:6px;border:1px solid #596980;border-radius:5px;background:#1e293c;color:white}
    </style>
    <div class="hud-editor mobile">
      <div class="hud">
        <div class="mirror"><b></b></div>
        <div class="pos"><strong>03</strong> / 8</div>
        <div class="lap"><span>LAP 1 / 3</span><div>00:32.14</div><small class="health" style="--hp:90%">90 HP</small></div>
        <div class="speed"><strong>218</strong> KM/H<small class="rpm">6100 RPM</small></div>
        <div class="radar"><svg viewBox="0 0 100 70"><path d="M14 50 Q0 22 27 15 L84 6 Q98 8 86 24 L44 43 Q40 70 14 50Z" fill="none" stroke="#fff" stroke-width="4"/><circle cx="44" cy="43" r="6" fill="#ff5024"/></svg></div>
        <div class="powers"><div class="nitro" style="--remaining:70%">Nitro<span>1.6 s</span></div><div class="guard" style="--remaining:45%">Shield<span>2.2 s</span></div></div>
      </div>
      <div class="hud-tools" role="dialog" aria-label="Customize mobile HUD">
        <div><output></output><select aria-label="Select HUD item"></select><button data-edit="dock">Move panel</button></div>
        <div><label>Size <b></b><input type="range" min="80" max="155" step="5"></label>
        <label>Opacity <b></b><input type="range" min="30" max="100" step="5"></label></div>
        <div><button data-edit="reset">Reset</button><button data-edit="cancel">Cancel</button><button data-edit="save">Save</button></div>
        <div class="notice" role="status"></div>
      </div>
    </div>`;
  const root = host.querySelector<HTMLElement>(".hud-editor")!;
  const panel = template.cloneNode(true) as HTMLElement;
  panel.className = mode === "Wheel" ? "touchpad wheel" : "touchpad";
  root.prepend(panel);
  panel.querySelectorAll("button").forEach((button) => {
    button.removeAttribute("style");
    button.classList.remove("held");
    button.disabled = false;
    if (button.dataset.slot != null) {
      const i = Number(button.dataset.slot);
      button.innerHTML = badge(i) + ["Surge","Aegis","Pulse"][i];
    }
    if (button.dataset.drive === "aim") button.textContent = "↑ Front";
  });
  const tools = root.querySelector<HTMLElement>(".hud-tools")!;
  const select = tools.querySelector("select")!;
  const output = tools.querySelector("output")!;
  const notice = tools.querySelector<HTMLElement>(".notice")!;
  const [size, opacity] = Array.from(tools.querySelectorAll("input"));
  const labels = tools.querySelectorAll("b");
  const nodes = new Map<string,HTMLElement>();
  const drafts = new Map<string,Layout>();
  let key = "", draft: Layout = {}, bounds = panel.getBoundingClientRect();
  let drag: {id:number; dx:number; dy:number} | undefined;
  function current() {
    const name = select.value;
    const r = nodes.get(name)!.getBoundingClientRect();
    return draft[name] ||= {
      x: (r.left + r.width/2 - bounds.left) / bounds.width,
      y: (r.top + r.height/2 - bounds.top) / bounds.height,
      size: 1, opacity: 1,
    };
  }
  function choose(name: string) {
    notice.textContent = "";
    select.value = name;
    for (const [id,node] of nodes) node.classList.toggle("picked", id === name);
    size.value = String((draft[name]?.size ?? 1)*100);
    opacity.value = String((draft[name]?.opacity ?? 1)*100);
    labels[0].textContent = size.value + "%";
    labels[1].textContent = opacity.value + "%";
  }
  function layout() {
    if (!root.isConnected) return;
    drag = undefined;
    key = keyFor(mode);
    draft = drafts.get(key) ?? read(key);
    drafts.set(key,draft);
    bounds = panel.getBoundingClientRect();
    for (const [name,node] of nodes) {
      restore(node);
      if (draft[name]) place(node,draft[name],bounds);
    }
    output.textContent = orientation() + " · Drag to move";
    choose(select.value || "Gas");
  }
  for (const [name,selector] of Object.entries(parts)) {
    const node = root.querySelector<HTMLElement>(selector)!;
    if (!node.offsetWidth) continue;
    nodes.set(name,node);
    node.dataset.piece = name;
    select.add(new Option(name,name));
    node.onpointerdown = (e) => {
      if (drag || e.button !== 0) return;
      e.preventDefault();
      choose(name);
      const rect = node.getBoundingClientRect();
      drag = {id:e.pointerId,dx:rect.left+rect.width/2-e.clientX,dy:rect.top+rect.height/2-e.clientY};
      node.setPointerCapture(e.pointerId);
    };
    node.onpointermove = (e) => {
      if (drag?.id !== e.pointerId) return;
      const item = current();
      item.x = (e.clientX+drag.dx-bounds.left)/bounds.width;
      item.y = (e.clientY+drag.dy-bounds.top)/bounds.height;
      place(node,item,bounds);
    };
    node.onlostpointercapture = (e) => { if (e.pointerId === drag?.id) drag = undefined; };
  }
  root.onclick = (e) => e.stopPropagation();
  root.oncontextmenu = (e) => e.preventDefault();
  select.onchange = () => choose(select.value);
  tools.oninput = (e) => {
    if (e.target !== size && e.target !== opacity) return;
    const item = current();
    item.size = Number(size.value)/100;
    item.opacity = Number(opacity.value)/100;
    place(nodes.get(select.value)!,item,bounds);
    choose(select.value);
  };
  tools.onclick = (e) => {
    const action = (e.target as HTMLElement).closest("button")?.dataset.edit;
    if (action === "dock") tools.classList.toggle("low");
    if (action === "cancel") done();
    if (action === "reset") {
      drafts.set(key,{});
      layout();
    }
    if (action === "save") {
      const controls = Array.from(panel.querySelectorAll<HTMLElement>(
        'button:not([data-slot]):not([data-drive="aim"]),.skill-buttons'
      )).filter(node => node.offsetWidth);
      for (let i=0;i<controls.length;i++) {
        const a = controls[i].getBoundingClientRect();
        for (const other of controls.slice(i+1)) {
          const b = other.getBoundingClientRect();
          const overlap = Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))
            * Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
          if (overlap > .25*Math.min(a.width*a.height,b.width*b.height)) {
            notice.textContent = "Separate " + (controls[i].dataset.piece || "Pause") +
              " and " + (other.dataset.piece || "Pause") + " before saving.";
            return;
          }
        }
      }
      try {
        localStorage.setItem(key,JSON.stringify(draft));
        previous = "";
        done();
      } catch { notice.textContent = "Cannot save. Enable browser storage and retry."; }
    }
  };
  select.value = "Gas";
  layout();
  const observer = new ResizeObserver(layout);
  observer.observe(root);
  return () => observer.disconnect();
}
