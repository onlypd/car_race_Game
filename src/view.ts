import { icons } from "./icons";
import { GlowLayer } from "@babylonjs/core/Layers/glowLayer";
import { Effect } from "@babylonjs/core/Materials/effect";
import { PostProcess } from "@babylonjs/core/PostProcesses/postProcess";
import { settings as opt } from "./config";
import {
  Engine,
  Scene,
  FreeCamera,
  V,
  C,
  Color4,
  StandardMaterial,
  PBRMaterial,
  Texture,
  M,
  Mesh,
  VertexData,
  HemisphericLight,
  DirectionalLight,
  TransformNode,
  ImportMeshAsync,
  Quaternion,
  Matrix,
  DynamicTexture,
} from "./babylon";
import { Track, cars, colors, Driver, mod, clamp } from "./shared";
const col = (s: string) => C.FromHexString(s);
let engine: Engine;
export async function view(t: Track, drivers: Driver[], id: string) {
  const canvas = document.querySelector("canvas")!;
  if (!engine) {
    engine = new Engine(canvas, true);
    onresize = () => engine.resize();
  }
  const s = new Scene(engine),
    cam = new FreeCamera("eye", V.Zero(), s);
  cam.minZ = 0.13;
  cam.maxZ = 2800;
  cam.fov = 0.87;
  const sky = new Texture("/sky" + t.id + ".webp", s, false, false);
  const env = sky.clone()!;
  env.coordinatesMode = Texture.FIXED_EQUIRECTANGULAR_MODE;
  s.environmentTexture = env;
  const dome = M.CreateSphere(
    "sky",
    { diameter: 2200, sideOrientation: Mesh.BACKSIDE, segments: 32 },
    s,
  );
  dome.infiniteDistance = true;
  dome.applyFog = false;
  function mat(color: string, em = 0) {
    let a = new StandardMaterial(color, s);
    a.diffuseColor = col(color);
    a.specularColor = C.Black();
    a.emissiveColor = col(color).scale(em);
    a.backFaceCulling = false;
    return a;
  }
  let skyM = mat("#000000");
  skyM.emissiveTexture = sky;
  skyM.disableLighting = true;
  dome.material = skyM;
  let hemi = new HemisphericLight("ambient", V.Up(), s);
  hemi.intensity = 0.94;
  hemi.groundColor = col("#88819a");
  let sun = new DirectionalLight("sun", new V(-0.5, -0.6, 0.7), s);
  sun.intensity = 1.65;
  sun.diffuse = col("#ffdfc1");
  s.fogMode = Scene.FOGMODE_LINEAR;
  s.fogStart = 110;
  s.fogEnd = 600;
  s.fogColor = col("#efd1be");
  function xyz(d: number, x = 0, y = 0) {
    let p = t.pose(d, x);
    return new V(p.x, p.y + y, p.z);
  }
  function strip(
    a: number,
    b: number,
    h: number,
    j: number,
    m: StandardMaterial,
    step = 4,
    gap = 0,
    start = 0,
    end = t.len,
  ) {
    const positions: number[] = [],
      indices: number[] = [],
      uvs: number[] = [];
    for (let d = start; d < end; d += step + gap) {
      let off = positions.length / 3;
      for (let z of [d, Math.min(d + step, end)]) {
        positions.push(...xyz(z, a, h).asArray(), ...xyz(z, b, j).asArray());
        uvs.push(0, z / 10, Math.max(0.1, Math.abs(b - a) / 10), z / 10);
      }
      indices.push(off, off + 2, off + 1, off + 1, off + 2, off + 3);
    }
    let mesh = new Mesh("course", s),
      data = new VertexData(),
      normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    if (normals[1] < 0) normals = normals.map((n) => -n);
    data.positions = positions;
    data.indices = indices;
    data.normals = normals;
    data.uvs = uvs;
    data.applyToMesh(mesh);
    mesh.material = m;
    mesh.freezeWorldMatrix();
  }
  const road = mat("#9996a6");
  road.diffuseTexture = new Texture("/road.webp", s);
  road.specularColor = col("#504356");
  road.specularPower = 26;
  strip(-10, 10, 0, 0, road);
  const white = mat("#e4e5ef", 0.25),
    orange = mat("#ff471e", 0.45),
    steel = mat("#343542"),
    wall = mat("#97929a");
  for (let side of [-1, 1]) {
    strip(9.15 * side, 9.15 * side, -0.25, 1.07, wall);
    strip(9.12 * side, 9.12 * side, 0.21, 0.58, steel);
    strip(9.1 * side, 9.1 * side, 0.76, 1.05, orange, 5, 5);
    strip(9.12 * side, 9.6 * side, 1.07, 1.07, steel);
    strip(side * 8.2, side * 8.4, 0.035, 0.035, white);
    strip(side * 3.05, side * 3.18, 0.03, 0.03, white, 4, 7);
  }
  const water = M.CreateGround("sea", { width: 5000, height: 5000 }, s);
  water.material = mat("#3c697a");
  const night = t.id === 1 || t.id === 4;
  const mist = ["#ffccac", "#475580", "#ffb982", "#bbccdf", "#a895ac"][t.id];
  s.fogColor = col(mist);
  s.fogStart = 85;
  s.fogEnd = [730, 410, 590, 420, 430][t.id];
  sun.diffuse = col(
    ["#ffb985", "#8497ee", "#ffca93", "#e6f2ff", "#e09fff"][t.id],
  );
  sun.intensity = night ? 0.66 : 1.28;
  hemi.intensity = night ? 0.52 : 0.84;
  const neon = mat(night ? "#53eaff" : "#ffd986", 1.8);
  const packs = [
    ["ship-ocean-liner", "tree_palmDetailedTall", "building-d", "building-k"],
    ["cargo-pile-a", "building-d", "ship-ocean-liner"],
    ["rock_largeA", "cactus_tall"],
    ["tree_pineTallA_detailed", "rock_largeA"],
    ["building-a", "building-k", "building-d"],
  ];
  const shapes = new Map<string, Matrix[]>();
  let seed = t.id + 27;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function place(
    key: string,
    d: number,
    x: number,
    y: number,
    w: number,
    h = w,
    l = w,
    r = 0,
  ) {
    let list = shapes.get(key);
    if (!list) {
      list = [];
      shapes.set(key, list);
    }
    list.push(
      Matrix.Compose(
        new V(w, h, l),
        Quaternion.RotationYawPitchRoll(t.pose(d).h + r, 0, 0),
        xyz(d, x, y),
      ),
    );
  }
  const block = (
    key: string,
    d: number,
    x: number,
    y: number,
    w: number,
    h: number,
    l: number,
    r = 0,
  ) => place(key, d, x, y, w, h, l, r);
  function sign(
    label: string,
    d: number,
    x: number,
    y: number,
    width: number,
    height: number,
    bg = "#151824",
    fg = "#f6ff42",
  ) {
    const tex = new DynamicTexture(
      label,
      { width: 1024, height: 128 },
      s,
      true,
    );
    tex.drawText(label, null, 96, "italic 900 88px sans-serif", fg, bg, true);
    let m = mat("#000000");
    m.emissiveTexture = tex;
    m.disableLighting = true;
    const panel = M.CreatePlane(
      label,
      { width, height, sideOrientation: Mesh.DOUBLESIDE },
      s,
    );
    panel.position = xyz(d, x, y);
    panel.rotation.y = t.pose(d).h;
    panel.material = m;
  }
  const labels = [
    "FERRY  /  TERMINAL",
    "FREIGHT   08",
    "MESA   /   701",
    "PINECREST   DAM",
    "CENTRAL   STATION",
  ];
  sign("A P E X    / /    R I O T", 0, 0, 6.3, 20, 2.3);
  sign(labels[t.id], 112, -14, 5, 11, 1.45);
  for (const side of [-1, 1]) {
    block("steel", 0, 9.8 * side, 3, 0.6, 7.2, 0.65);
    block("light", -0.35, 9.8 * side, 3, 0.22, 6, 0.1);
    for (let d = 12; d < t.len; d += night ? 34 : 58) {
      let x = side * 9.8;
      if (t.id !== 2 || d % 116 === 12) {
        block("steel", d, x, 4, 0.14, 8, 0.14);
        block("steel", d, x - side * 1.25, 8, 2.65, 0.16, 0.17);
        block("light", d, x - side * 2, 7.87, 1.6, 0.09, 0.23);
        if (night) {
          block("light", d, x - side * 0.09, 4, 0.06, 4, 0.08);
          block("light", d, x - side * 2, 0.038, 0.16, 0.02, 2.4);
        }
      }
    }
    for (let d = 20; d < t.len; d += 10) {
      let k = t.bend(d + 20);
      if (k * side < -0.0043) {
        block("steel", d, side * 9.35, 1.86, 0.24, 1.55, 2.1);
        for (let j = 0; j < 2; j++)
          block("orange", d + j * 0.82, side * 9.17, 1.89, 0.12, 1.22, 0.32);
      }
      block("light", d, side * 9.06, 0.66, 0.06, 0.099, 0.34);
    }
  }
  for (let d = 0; d < t.len; d += 12) {
    let u = d / t.len;
    if (t.id === 0) {
      if (d === 60 || d === 312 || d === 5040)
        place("ship-ocean-liner", d, 58, -4, 35);
      if (d % 48 === 0 && u < 0.11) place("building-d", d, -37, -3, 19);
      if (u < 0.105 || u > 0.37) {
        if (d % 24 === 0)
          place("tree_palmDetailedTall", d, -13, -1, 8 + rnd() * 7);
        if (d % 60 === 0)
          place("building-k", d, -68 - rnd() * 33, -10, 32 + rnd() * 57);
        if (u > 0.58 && u < 0.88 && d % 24 === 0)
          place("tree_palmDetailedTall", d, 14, -1, 11);
      } else if (d % 120 === 0) {
        for (let h of [-1, 1]) {
          block("wall", d, h * 11, 4, 1.7, 58, 2);
          block("light", d, h * 11, 33.1, 1.7, 0.25, 2.1);
          for (let j = 1; j < 6; j++)
            for (let f of [-1, 1]) {
              const rope = M.CreateCylinder(
                "stay",
                {
                  height: Math.hypot(j * 10, 27),
                  diameter: 0.13,
                  tessellation: 5,
                },
                s,
              );
              rope.material = white;
              rope.position = xyz(d + 5 * f * j, h * 11, 14);
              rope.rotation.y = t.pose(d).h;
              rope.rotation.x = -Math.atan2(f * j * 10, 27);
            }
        }
      }
    } else if (t.id === 1) {
      for (let h of [-1, 1]) {
        if ((Math.floor(d / 360) + h) % 3 === 0) {
          if (d % 48 === 0) place("building-d", d, h * 38, -1, 19);
        } else if (d % 24 === 0)
          place("cargo-pile-a", d, h * 22, 0, 6 + rnd() * 4);
      }
      if (d % 240 === 0) {
        block("orange", d, 30, 13, 2, 27, 2);
        block("orange", d, 22, 27, 49, 1.3, 1.3);
        block("light", d, 22, 26.27, 49, 0.15, 0.15);
        block("steel", d, 4, 22, 0.16, 9, 0.16);
        place("ship-ocean-liner", d, 86, -4, 26);
      }
    } else if (t.id === 2) {
      for (let h of [-1, 1]) {
        let size = 9 + rnd() * 14;
        if (h === -1 || u < 0.21 || u > 0.43)
          place(
            "rock_largeA",
            d,
            h * (23 + size),
            -6,
            size * 0.44,
            size * (0.8 + rnd() * 2),
            size * 0.44,
            rnd() * 3,
          );
        if (rnd() < 0.45) place("cactus_tall", d, h * 13, -0.35, 2 + rnd() * 3);
      }
      if (d >= 1740 && d < 2052) block("rock", d, 0, 11, 32, 10, 14);
    } else if (t.id === 3) {
      if (u < 0.4 || u > 0.49) {
        for (let h of [-1, 1]) {
          for (let j = 0; j < 3; j++)
            place(
              "tree_pineTallA_detailed",
              d + rnd() * 11,
              h * (14 + j * 13 + rnd() * 7),
              -2,
              10 + rnd() * 17,
            );
          if (d % 24 === 0) place("rock_largeA", d, h * 29, -4, 6);
        }
      } else {
        block("wall", d, 0, -52, 19, 104, 14);
        if (d % 72 === 0) block("wall", d, 13, 1, 6, 12, 10);
      }
    } else {
      if (u > 0.302 && u < 0.379) block("steel", d, 0, 8, 34, 2, 14);
      for (let h of [-1, 1])
        if (d % 36 === 0)
          place(
            rnd() < 0.5 ? "building-a" : "building-k",
            d,
            h * (44 + rnd() * 17),
            -3,
            32,
            40 + rnd() * 96,
            32,
          );
      if (u > 0.6 && u < 0.72) {
        block("steel", d, -5, 10, 14, 1, 14);
        block("light", d, 0, 9.43, 0.28, 0.05, 14);
      }
    }
  }
  const ground = mat(
    ["#61626c", "#3e4156", "#bb7048", "#46593d", "#333346"][t.id],
  );
  if (t.id === 0) {
    strip(-130, -9, -1, -0.3, ground, 4, 0, 0, 600);
    strip(-130, -9, -1, -0.3, ground, 4, 0, 2050, t.len);
  } else if (t.id === 3) {
    strip(-37, 37, -1, -1, ground, 4, 0, 0, 2400);
    strip(-37, 37, -1, -1, ground, 4, 0, 2940, t.len);
  } else strip(-42, 42, -1, -1, ground);
  if (t.id === 2) {
    sign("BRAKE   /   150 M", 2520, 0, 6, 17, 2, "#b42714", "#ffffff");
    for (let h of [-1, 1])
      strip(h * 10, h * 10, -1, 7, steel, 4, 0, 1734, 2052);
  }
  if (t.id === 4) {
    sign("CENTRAL   /   EXPRESS   >>>", 4180, 0, 6.5, 18, 2);
    strip(2, 2, 0, 1.2, orange, 3, 0, 4240, 4530);
    strip(1.9, 2.1, 1.2, 1.2, white, 3, 0, 4240, 4530);
    strip(3, 8, 0.031, 0.031, neon, 1, 6, 4240, 4260);
  }
  for (let i = 1; i < 20; i++)
    for (let h of [-1, 1])
      block("light", (t.len * i) / 20, h * 9.08, 2, 0.17, 3, 0.18);
  const sectors: { m: Mesh; list: Matrix[] }[] = [];
  function instances(m: Mesh, list: Matrix[]) {
    sectors.push({ m, list });
    m.alwaysSelectAsActiveMesh = true;
  }
  for (let [name, m] of Object.entries({
    steel,
    orange,
    wall,
    light: neon,
    rock: mat("#a95331"),
  })) {
    const list = shapes.get(name);
    if (!list) continue;
    let box = M.CreateBox(name, {}, s);
    box.material = m;
    instances(box, list);
  }
  await Promise.all(
    packs[t.id].map(async (key) => {
      let list = shapes.get(key);
      if (!list) return;
      const model = await ImportMeshAsync("/" + key + ".glb", s);
      const root = model.meshes[0],
        { min, max } = root.getHierarchyBoundingVectors(true);
      let scale = 1 / Math.max(0.01, max.y - min.y);
      for (let child of model.meshes) {
        if (!(child instanceof Mesh) || !child.getTotalVertices()) continue;
        const m = child.material as PBRMaterial;
        if (m) {
          m.metallic = 0;
          m.roughness = 0.95;
          m.backFaceCulling = false;
          m.environmentIntensity = 0.35;
          if (t.id === 2 && key === "rock_largeA")
            m.albedoColor = col("#b6552c");
          if (night) m.emissiveColor = new C(0.021, 0.028, 0.06);
        }
        let offset = child
          .computeWorldMatrix(true)
          .clone()
          .multiply(Matrix.Translation(0, -min.y, 0))
          .multiply(Matrix.Scaling(scale, scale, scale));
        if (m && key.startsWith("tree") && m.albedoColor.g > m.albedoColor.r)
          m.albedoColor = col("#123e2b");
        child.parent = null;
        child.position.setAll(0);
        child.rotationQuaternion = Quaternion.Identity();
        child.scaling.setAll(1);
        instances(
          child,
          list.map((a) => offset.multiply(a)),
        );
      }
    }),
  );
  for (let i = 0; i < 32; i++)
    strip(
      i * 0.56 - 9,
      i * 0.56 - 8.44,
      0.05,
      0.05,
      i % 2 ? white : steel,
      0.55,
      0,
      0,
      0.55,
    );
  const nodes = await Promise.all(
    drivers.map(async (p) => {
      let root = new TransformNode(p.id, s);
      const model = await ImportMeshAsync("/car" + p.car + ".glb", s);
      model.meshes[0].parent = root;
      let brakes: PBRMaterial[] = [];
      for (const mesh of model.meshes) {
        let m = mesh.material;
        if (m instanceof PBRMaterial) {
          m.environmentIntensity = 0.69;
          if (m.name === "BlueLights" || m.name === "WhiteLights") {
            m.albedoColor = col("#111111");
            m.emissiveColor = C.Black();
          }
          if (m.name.startsWith("paint")) {
            m.albedoColor = col(cars[p.car].color).toLinearSpace();
            m.metallic = 0.58;
            m.roughness = 0.22;
          }
          if (m.name.includes("Window")) {
            m.albedoColor = col("#090e18");
            m.metallic = 0.8;
            m.roughness = 0.12;
          }
          if (/Tail|Brake/.test(m.name)) brakes.push(m);
          if (m.name === "Headlights") m.emissiveColor = new C(1, 1, 1);
        }
      }
      let shadow = M.CreateDisc("shadow", { radius: 1.13 }, s);
      shadow.rotation.x = Math.PI / 2;
      shadow.scaling.y = 1.96;
      shadow.parent = root;
      shadow.position.y = 0.055;
      let m = mat("#050614");
      m.alpha = 0.46;
      shadow.material = m;
      const wheels = model.transformNodes
        .concat(model.meshes)
        .filter(
          (m) => m.name.startsWith("wheel") && !m.name.includes("primitive"),
        );
      let tag = M.CreatePlane("tag", { width: 3, height: 0.63 }, s);
      tag.parent = root;
      tag.billboardMode = Mesh.BILLBOARDMODE_ALL;
      tag.position.y = 2.5;
      let label = new DynamicTexture(
        "rival",
        { width: 384, height: 80 },
        s,
        true,
      );
      label.drawText(
        p.name,
        null,
        56,
        "bold 43px sans-serif",
        "#ffffff",
        "#131728",
        true,
      );
      const badge = mat("#000000");
      badge.disableLighting = true;
      badge.emissiveTexture = label;
      tag.material = badge;
      return { tag, root, brakes, wheels, shadow };
    }),
  );
  const signs = colors.map((color, i) => {
    const tex = new DynamicTexture("power", 128, s, false);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    const img = new Image();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(64, 1);
    ctx.lineTo(127, 64);
    ctx.lineTo(64, 127);
    ctx.lineTo(1, 64);
    ctx.closePath();
    ctx.fill();
    tex.update();
    img.onload = () => {
      ctx.drawImage(img, 33, 33, 62, 62);
      tex.update();
    };
    img.src = "/i/" + icons[i] + ".svg";
    tex.hasAlpha = true;
    let m = mat("#000000");
    m.disableLighting = true;
    m.emissiveTexture = tex;
    m.opacityTexture = tex;
    return m;
  });
  const drops = t.drops.map((a) => {
    const mesh = M.CreatePlane("pickup", { size: 2.12 }, s);
    mesh.position = xyz(a.d, a.x, 1.43);
    mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
    mesh.material = signs[a.item];
    const glow = M.CreatePolyhedron("core", { type: 1, size: 0.94 }, s);
    glow.scaling.z = 0.32;
    glow.parent = mesh;
    glow.position.z = 0.42;
    glow.material = mat(colors[a.item], 0.8);
    return mesh;
  });
  let lastCull = -999,
    ready = false,
    follow = 0;
  const lights = new GlowLayer("bloom", s, { mainTextureRatio: 0.4 });
  lights.intensity = 0.33;
  lights.isEnabled = opt.bloom;
  Effect.ShadersStore["rushFragmentShader"] =
    "precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; uniform float speed; void main(){vec2 d=vUV-vec2(.5);vec2 off=d*speed*dot(d,d);gl_FragColor=(texture2D(textureSampler,vUV)+texture2D(textureSampler,vUV-off)+texture2D(textureSampler,vUV-off*2.0))/3.0;}";
  let speed = 0,
    blur: PostProcess | undefined;
  const reflect = sky.clone()!;
  reflect.coordinatesMode = Texture.FIXED_EQUIRECTANGULAR_MODE;
  reflect.level = night ? 0.19 : 0.075;
  const paint = s.materials.filter(
    (m) => m instanceof PBRMaterial,
  ) as PBRMaterial[];
  function configure() {
    engine.setHardwareScalingLevel(1 / opt.scale);
    lights.isEnabled = opt.bloom;
    nodes.forEach((n) => n.shadow.setEnabled(opt.shadows));
    for (let m of paint) m.environmentIntensity = opt.reflections ? 0.78 : 0;
    road.reflectionTexture = opt.reflections ? reflect : null;
    road.diffuseTexture!.updateSamplingMode(
      opt.textures
        ? Texture.TRILINEAR_SAMPLINGMODE
        : Texture.NEAREST_SAMPLINGMODE,
    );
    road.diffuseTexture!.anisotropicFilteringLevel = opt.textures ? 8 : 1;
    if (opt.blur && !blur) {
      blur = new PostProcess("rush", "rush", ["speed"], null, 1, cam);
      blur.onApply = (e) => e.setFloat("speed", speed);
    } else if (!opt.blur && blur) {
      blur.dispose();
      blur = undefined;
    }
  }
  configure();
  const beams = nodes.map((n) => {
    let beam = M.CreateCylinder(
      "pulse",
      { height: 65, diameter: 0.13, tessellation: 5 },
      s,
    );
    beam.rotation.x = Math.PI / 2;
    beam.position.z = 34;
    beam.position.y = 0.8;
    beam.parent = n.root;
    beam.material = mat("#ff2545", 2.5);
    return { beam, seq: 0, ttl: 0 };
  });
  const oil = Array.from({ length: 16 }, () => {
    let m = M.CreateDisc("slick", { radius: 2.35 }, s);
    m.rotation.x = Math.PI / 2;
    m.material = mat("#52167d", 0.4);
    return m;
  });
  const shields = nodes.map((n) => {
    let f = M.CreateSphere(
      "aegis",
      { diameter: 4.7, segments: 8, slice: 0.5 },
      s,
    );
    f.parent = n.root;
    f.rotation.x = -Math.PI / 2;
    f.position.z = -0.55;
    let m = mat("#3ad9ff", 1);
    m.alpha = 0.32;
    f.material = m;
    let jet = M.CreateCylinder(
      "jet",
      { height: 2, diameterTop: 0.03, diameterBottom: 0.41, tessellation: 8 },
      s,
    );
    jet.parent = n.root;
    jet.position.set(0.5, 0.33, -2.89);
    jet.rotation.x = -Math.PI / 2;
    jet.material = neon;
    return { f, jet };
  });
  await s.whenReadyAsync();
  return {
    ready: () => s.whenReadyAsync(),
    configure,
    dispose: () => s.dispose(),
    render: (state: any, dt: number, rear: boolean) => {
      let me: Driver = state.drivers.find((p: Driver) => p.id === id);
      state.drivers.forEach((p: Driver, i: number) => {
        let { root, brakes, wheels, tag } = nodes[i];
        tag.setEnabled(p.id !== id && Math.abs(me.d - p.d) < 62 && p.online);
        root.setEnabled(
          p.id === id || (p.online && Math.abs(me.d - p.d) < 225),
        );
        let pos = xyz(p.d, p.x);
        root.position = pos;
        let h = t.pose(p.d).h;
        root.rotation.set(
          -Math.atan2(xyz(p.d + 2).y - xyz(p.d - 2).y, 4),
          h + p.side * (p.drifting ? 0.031 : 0.012),
          -p.side * 0.003,
        );
        for (let m of brakes)
          m.emissiveColor = new C(p.braking ? 6 : 1, 0.01, 0.01);
        for (let w of wheels) {
          w.rotationQuaternion = null;
          w.rotation.x = p.d * 3;
        }
      });
      drops.forEach((m, i) => {
        let delta = mod(t.drops[i].d - me.d + t.len / 2, t.len) - t.len / 2;
        m.setEnabled(!state.drops[i] && Math.abs(delta) < 260);
        if (m.isEnabled())
          m.position.y =
            t.pose(t.drops[i].d).y +
            1.48 +
            0.13 * Math.sin(performance.now() * 0.004 + i);
      });
      if (!ready) follow = me.x;
      follow += (me.x - follow) * (1 - Math.exp(-dt * 10));
      const sign = rear ? -1 : 1,
        p = xyz(me.d - sign * 7.45, follow * 0.65 + me.x * 0.35, 2.46);
      cam.position = p;
      const target = xyz(me.d + sign * 17, me.x * 0.78, 0.42);
      cam.setTarget(target);
      cam.fov +=
        (0.82 + me.v * 0.0014 + (me.boost ? 0.09 : 0) - cam.fov) *
        Math.min(1, dt * 6);
      speed = me.v * 0.00055;
      beams.forEach((b, i) => {
        let p = state.drivers[i];
        if (p.seq !== b.seq && /^(Hit |Pulse missed|.+ blocked)/.test(p.event))
          b.ttl = 0.22;
        b.seq = p.seq;
        b.ttl -= dt;
        b.beam.setEnabled(b.ttl > 0);
      });
      if (opt.shake && me.hit)
        cam.position.y += Math.sin(performance.now() * 0.105) * me.hit * 0.21;
      oil.forEach((m, i) => {
        let a = state.patches[i];
        m.setEnabled(!!a);
        if (a) m.position = xyz(a.d, a.x, 0.08);
      });
      shields.forEach(({ f, jet }, i) => {
        f.setEnabled(state.drivers[i].shield > 0);
        jet.setEnabled(state.drivers[i].boost > 0);
      });
      if (Math.abs(me.d - lastCull) > 48) {
        lastCull = me.d;
        for (const { m, list } of sectors) {
          const a = list.filter((a) => {
            let u = a.m;
            return (u[12] - p.x) ** 2 + (u[14] - p.z) ** 2 < 325 ** 2;
          });
          m.setEnabled(a.length > 0);
          if (a.length)
            m.thinInstanceSetBuffer(
              "matrix",
              Float32Array.from(a.flatMap((v) => Array.from(v.m))),
              16,
            );
        }
      }
      ready = true;
      s.render();
    },
  };
}
