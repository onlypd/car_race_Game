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
      range = wheel.offsetWidth * 0.45;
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
    },
  };
}
