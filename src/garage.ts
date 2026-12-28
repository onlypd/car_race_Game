import {
  Engine,
  Scene,
  V,
  C,
  Color4,
  FreeCamera,
  DirectionalLight,
  HemisphericLight,
  M,
  StandardMaterial,
  PBRMaterial,
  ImportMeshAsync,
  Texture,
  TransformNode,
} from "./babylon";
import { aeroKit } from "./aero";
import { cars } from "./shared";
import { rickshawBadge } from "./scenery";

export function spin(canvas: HTMLCanvasElement, id: number) {
  const engine = new Engine(canvas, true, { alpha: true });
  engine.getCaps().parallelShaderCompile = undefined;
  const s = new Scene(engine);
  s.clearColor = new Color4(0, 0, 0, 0);
  const camera = new FreeCamera("studio", new V(0, 2.75, -7.8), s);
  camera.setTarget(new V(0, cars[id].tall ? 1 : 0.74, 0));
  camera.fov = cars[id].halfLength > 2.6 ? 0.82 : 0.68;
  const mat = (hex: string, light = 0) => {
    const m = new StandardMaterial(hex, s);
    m.diffuseColor = C.FromHexString(hex);
    m.emissiveColor = m.diffuseColor.scale(light);
    return m;
  };
  const env = new Texture("/sky4.webp", s, false, false);
  env.coordinatesMode = Texture.FIXED_EQUIRECTANGULAR_MODE;
  s.environmentTexture = env;
  new HemisphericLight("fill", V.Up(), s).intensity = 1.1;
  new DirectionalLight("key", new V(0.4, -1, 0.3), s).intensity = 1.9;
  const rim = new DirectionalLight("rim", new V(-1, -0.34, -1), s);
  rim.diffuse = C.FromHexString("#89dcff");
  rim.intensity = 3;
  const disk = M.CreateCylinder(
    "stage",
    { height: 0.16, diameter: 5.9, tessellation: 128 },
    s,
  );
  disk.position.y = -0.09;
  disk.material = mat("#171c29");
  const ring = M.CreateTorus(
    "rim",
    { diameter: 5.76, thickness: 0.032, tessellation: 144 },
    s,
  );
  ring.material = mat("#ff5c27", 1.3);
  const root = new TransformNode("turntable", s);
  const shadow = M.CreateCylinder(
    "shade",
    { diameter: 2.48, height: 0.008, tessellation: 80 },
    s,
  );
  shadow.parent = root;
  shadow.scaling.z = 1.88;
  shadow.material = mat("#04050a");
  let dead = false;
  const resize = new ResizeObserver(() => engine.resize());
  resize.observe(canvas);
  const loading = ImportMeshAsync("/" + cars[id].asset + ".glb", s)
    .then((model) => {
      if (dead) return;
      if (cars[id].asset === "f1-2022")
        model.meshes[0].scaling.scaleInPlace(5.63 / 7.463);
      model.meshes[0].parent = root;
      aeroKit(s, root, id);
      if (cars[id].asset === "car8") rickshawBadge(s, root, mat);
      for (const a of model.meshes) {
        const m = a.material;
        if (!(m instanceof PBRMaterial)) continue;
        if (m.name.startsWith("paint")) {
          m.albedoColor = C.FromHexString(cars[id].color).toLinearSpace();
          m.metallic = 0.56;
          m.roughness = 0.19;
        }
        if (m.name.includes("Window")) {
          m.albedoColor = C.FromHexString("#10141e");
          m.metallic = 0.75;
          m.roughness = 0.14;
        }
        if (/Tail|Brake/.test(m.name)) m.emissiveColor = new C(1, 0.01, 0.01);
      }
      root.rotation.y = 0.73;
      let last = performance.now();
      engine.runRenderLoop(() => {
        const now = performance.now();
        if (document.hidden || now - last < 1000 / 30 - 0.6) return;
        root.rotation.y += Math.min(80, now - last) * 0.0004;
        last = now;
        s.render();
      });
    })
    .catch((e) => {
      if (!dead) {
        console.error(e);
        if (cars[id].asset !== "f1-2022")
          canvas.style.background =
            "center / contain no-repeat url(/" + cars[id].asset + ".webp)";
      }
    });
  return () => {
    dead = true;
    resize.disconnect();
    engine.stopRenderLoop();
    // The GLB resolves before Babylon finishes decoding its lighting LUT.
    // Keep this scene alive for the decode callback on fast garage switches.
    void loading.then(async () => {
      await s.whenReadyAsync();
      engine.dispose();
    });
  };
}
