import { C, M, Mesh, Scene, StandardMaterial, TransformNode } from "./babylon";
import { cars } from "./vehicles";

// Fit both kits in the same local body coordinates as the imported wheel pivots.
export function aeroKit(s: Scene, parent: TransformNode, car: number) {
  const c = cars[car];
  const coupe = c.name === "911 Circuit RS";
  const suv = ["Fortuner Rally", "Interceptor Pursuit"].includes(c.name);
  if (!suv && !coupe && c.name !== "Ciaz Touring") return;
  const carbon = new StandardMaterial("carbon", s);
  carbon.diffuseColor = C.FromHexString("#131821");
  carbon.specularColor = C.FromHexString("#697284");
  const trim = new StandardMaterial("trim", s);
  trim.diffuseColor = C.FromHexString(c.color);
  const parts: Mesh[][] = [[], []];
  function panel(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    accent = false,
  ) {
    const m = M.CreateBox("aero", { width: w, height: h, depth: d }, s);
    parts[+accent].push(m);
    m.material = accent ? trim : carbon;
    m.position.set(x, y, z);
    m.isPickable = false;
    return m;
  }
  if (suv) {
    const h = car === 8 ? 1.87 : 1.82;
    for (const side of [-1, 1]) {
      panel(0.065, 0.075, 1.68, 0.59 * side, h, 0);
      panel(0.12, 0.09, 1.99, (c.halfWidth - 0.025) * side, 0.24, 0);
    }
    for (const z of [-0.72, 0.68]) panel(1.33, 0.075, 0.11, 0, h + 0.065, z);
    panel(1.27, 0.16, 0.16, 0, h + 0.18, 0.68);
    for (let j = 0; j < 6; j++)
      panel(0.155, 0.105, 0.035, (j - 2.5) * 0.21, h + 0.18, 0.772, true);
    trim.emissiveColor = C.FromHexString(car === 8 ? "#ffb447" : "#398fff");
  } else {
    const height = coupe ? 1.17 : 1.29;
    const back = coupe ? -1.91 : -1.95;
    panel(1.73, 0.048, 0.29, 0, height, back).rotation.x = 0.12;
    panel(1.68, 0.025, 0.055, 0, height + 0.037, back - 0.12, true);
    for (const side of [-1, 1]) {
      panel(
        0.044,
        0.41,
        0.09,
        side * 0.46,
        height - 0.2,
        back + 0.04,
      ).rotation.x = -0.24;
      panel(0.028, 0.153, 0.34, side * 0.86, height, back, true);
      panel(0.082, 0.079, 1.78, side * (c.halfWidth - 0.03), 0.145, 0);
      panel(0.082, 0.022, 1.7, side * (c.halfWidth - 0.025), 0.106, 0, true);
    }
    panel(1.58, 0.055, 0.32, 0, 0.15, c.halfLength - 0.12);
  }
  for (const group of parts) {
    const merged = Mesh.MergeMeshes(group);
    if (merged) merged.parent = parent;
  }
}
