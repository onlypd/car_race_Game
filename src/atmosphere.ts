import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Effect } from "@babylonjs/core/Materials/effect";
import { PostProcess } from "@babylonjs/core/PostProcesses/postProcess";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import {
  C,
  Color4,
  DynamicTexture,
  FreeCamera,
  Mesh,
  Scene,
  Texture,
  V,
} from "./babylon";
import { settings as opt } from "./config";
import type { Driver } from "./shared";

// Use the panorama for distant detail and project a second, moving cloud layer
// onto the dome. Both cameras see the same world-space sky.
Effect.ShadersStore["apexSkyVertexShader"] = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec3 ray;
varying vec2 tex;
void main(){
  tex = uv;
  ray = position;
  gl_Position = worldViewProjection * vec4(position,1.);
}`;
Effect.ShadersStore["apexSkyFragmentShader"] = `
precision highp float;
varying vec3 ray;
varying vec2 tex;
uniform sampler2D panorama;
uniform sampler2D cloudNoise;
uniform vec3 solar;
uniform vec3 tint;
uniform vec3 haze;
uniform float solarPower;
uniform float time;
void main(){
  vec3 v = normalize(ray);
  vec3 color = texture2D(panorama, tex).rgb;
  float altitude = max(v.y, 0.);
  vec2 plane = v.xz / (altitude + .17) * .31;
  float noise = texture2D(cloudNoise, plane + time * vec2(.002,.001)).r;
  float density = smoothstep(.46,.72,noise) * smoothstep(.01,.24,altitude);
  float facing = max(0., dot(v,solar));
  float horizon = exp(-12.*abs(v.y));
  color = mix(color, haze, horizon * .46);
  color = mix(color, mix(haze,tint,.25), density * .29);
  float glow = .17 * pow(facing,16.) + .44 * pow(facing,310.);
  float disk = 1. - smoothstep(.013,.018,length(v-solar));
  // Accumulate sun, clouds and sky in linear HDR radiance before display mapping.
  vec3 radiance=pow(max(color,vec3(0.)),vec3(2.2));
  float wisps=texture2D(cloudNoise,plane*3.7-time*vec2(.003,.0008)).r;
  radiance*=1.-density*.22*wisps;
  radiance+=tint*solarPower*(glow*2.1+disk*22.+pow(facing,88.)*wisps*.44)*(1.-.64*density);
  color=pow(radiance/(.83+.44*radiance),vec3(1./2.2));
  gl_FragColor = vec4(color,1.);
}`;

// Gather bright samples towards the projected sun. Silhouettes interrupt
// the sample chain. No second scene render or full-resolution depth pass.
Effect.ShadersStore["apexRaysFragmentShader"] = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform vec2 source;
uniform float strength;
uniform float aspect;
uniform vec3 tint;
void main(){
  vec4 pixel = texture2D(textureSampler,vUV);
  vec2 delta = source - vUV;
  float dist = length(delta * vec2(aspect,1.));
  float fade = strength * (1. - smoothstep(.07,.67,dist));
  if(fade > .001) {
    float light = 0.;
    vec2 uv = vUV;
    float weight = 1.;
    for(int i=0;i<16;i++){
      uv += delta * .061;
      vec3 s = texture2D(textureSampler,uv).rgb;
      float luma = dot(s,vec3(.299,.587,.114));
      light += smoothstep(.67,.99,luma) * weight;
      weight *= .958;
    }
    pixel.rgb += light * .018 * fade * tint * (1. - pixel.rgb);
  }
  gl_FragColor = pixel;
}`;

function noiseCanvas(scene: Scene) {
  const texture = new DynamicTexture("wind", 256, scene, true);
  const ctx = texture.getContext() as CanvasRenderingContext2D;
  const image = ctx.createImageData(256, 256);
  let seed = 7643;
  const field = new Float32Array(256 * 256);
  // Periodic lattice noise avoids visible seams at the wrap boundary.
  for (let size = 4; size <= 64; size *= 2) {
    const grid = Float32Array.from({ length: size * size }, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    });
    const sample = (x: number, y: number) =>
      grid[(y % size) * size + (x % size)];
    const smooth = (u: number) => u * u * (3 - 2 * u);
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        const u = (x * size) / 256,
          v = (y * size) / 256,
          a = Math.floor(u),
          b = Math.floor(v);
        const h = smooth(u - a),
          k = smooth(v - b);
        const row = (j: number) =>
          sample(a, j) * (1 - h) + sample(a + 1, j) * h;
        field[y * 256 + x] += ((1 - k) * row(b) + k * row(b + 1)) * (2 / size);
      }
  }
  for (let i = 0; i < field.length; i++) {
    image.data[4 * i] =
      image.data[4 * i + 1] =
      image.data[4 * i + 2] =
        field[i] * 255;
    image.data[4 * i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE;
  texture.update(false);
  return texture;
}

export function atmosphere(
  s: Scene,
  camera: FreeCamera,
  dome: Mesh,
  panorama: Texture,
  id: number,
) {
  const night = id === 1 || id === 4 || id === 6;
  const solar = new V(0.29, id === 3 ? 0.16 : 0.24, 1).normalize();
  const tint = C.FromHexString(
    id === 7 ? "#ff703e" : id === 8 ? "#fff5dc" : "#ffce91",
  );
  const sky = new ShaderMaterial("sky shader", s, "apexSky", {
    attributes: ["position", "uv"],
    uniforms: [
      "worldViewProjection",
      "time",
      "solar",
      "solarPower",
      "tint",
      "haze",
    ],
    samplers: ["panorama", "cloudNoise"],
  });
  sky.backFaceCulling = false;
  sky.setTexture("panorama", panorama);
  sky.setTexture("cloudNoise", noiseCanvas(s));
  sky.setVector3("solar", solar);
  sky.setColor3("tint", tint);
  sky.setColor3("haze", s.fogColor);
  sky.setFloat("solarPower", night ? 0 : 1);
  sky.setFloat("time", 0);
  const original = dome.material;
  const oldSun = s.getMeshByName("sun");
  const showSun = oldSun?.isEnabled() ?? false;
  let rays: PostProcess | undefined;
  function configure() {
    oldSun?.setEnabled(showSun && !opt.skyShader);
    dome.material = opt.skyShader ? sky : original;
    if (opt.godRays && opt.skyShader && !night) {
      if (rays) return;
      const pass = (rays = new PostProcess(
        "Sun shafts",
        "apexRays",
        ["source", "strength", "aspect", "tint"],
        null,
        1,
        camera,
      ));
      pass.onApply = (effect) => {
        const world = camera.position.add(solar.scale(800));
        const point = V.TransformCoordinates(
          world,
          camera.getTransformationMatrix(),
        );
        const margin = 1 - Math.max(Math.abs(point.x), Math.abs(point.y));
        const forward = V.TransformNormal(solar, camera.getViewMatrix()).z;
        effect.setFloat2("source", point.x * 0.5 + 0.5, point.y * 0.5 + 0.5);
        effect.setFloat("aspect", s.getEngine().getAspectRatio(camera));
        effect.setColor3("tint", tint);
        effect.setFloat(
          "strength",
          forward > 0 ? Math.min(1, Math.max(0, margin * 6)) : 0,
        );
      };
    } else if (rays) {
      rays.dispose(camera);
      rays = undefined;
    }
  }
  return {
    configure,
    update: (seconds: number, front: number) => {
      sky.setFloat("time", seconds);
      sky.setFloat("solarPower", night ? 0 : 1 - front * 0.9);
    },
  };
}

// Local weather and wheel spray share a soft, premultiplied-looking sprite.
// One bounded emitter follows the current player or spectator target.
export function raceParticles(s: Scene, id: number) {
  const sprite = new DynamicTexture("mist sprite", 64, s, true);
  const ctx = sprite.getContext();
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "#fff");
  g.addColorStop(0.32, "rgba(255,255,255,.65)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  sprite.hasAlpha = true;
  sprite.update();
  const snowy = id === 6,
    fire = id === 7,
    wet = id === 1,
    desert = id === 2;
  const spray = new ParticleSystem("tyre wake", 384, s);
  spray.particleTexture = sprite;
  spray.layerMask = 1;
  spray.blendMode = ParticleSystem.BLENDMODE_STANDARD;
  spray.color1 = desert
    ? new Color4(0.89, 0.58, 0.3, 0.48)
    : new Color4(0.86, 0.91, 1, 0.48);
  spray.color2 = new Color4(0.52, 0.57, 0.63, 0.28);
  spray.colorDead = new Color4(0.48, 0.5, 0.55, 0);
  spray.minLifeTime = 0.18;
  spray.maxLifeTime = wet ? 0.46 : 0.78;
  spray.minSize = 0.15;
  spray.maxSize = 0.46;
  spray.addSizeGradient(0, 0.38);
  spray.addSizeGradient(1, 1.35);
  spray.gravity = new V(0, wet ? -7 : 1.2, 0);
  spray.direction1 = new V(-1.3, 0.3, -1.3);
  spray.direction2 = new V(1.3, wet ? 3.7 : 1.7, 1.3);
  spray.updateSpeed = 0.016;
  const origin = new V();
  spray.emitter = origin;
  spray.minEmitBox = new V(-0.55, 0, -0.55);
  spray.maxEmitBox = new V(0.55, 0.07, 0.55);
  spray.emitRate = 0;
  let weather: ParticleSystem | undefined;
  const field = new V();
  if (snowy || fire) {
    const w = (weather = new ParticleSystem("windborne", 850, s));
    w.layerMask = 1;
    w.emitter = field;
    w.particleTexture = sprite;
    w.minEmitBox = new V(-26, fire ? -1 : 1, -26);
    w.maxEmitBox = new V(26, fire ? 3 : 11, 26);
    w.direction1 = new V(-1, fire ? 1 : -4, -0.5);
    w.direction2 = new V(2, fire ? 5 : -1, 1);
    w.minLifeTime = 0.6;
    w.maxLifeTime = 1.7;
    w.minSize = 0.035;
    w.maxSize = fire ? 0.105 : 0.14;
    w.color1 = fire
      ? new Color4(1, 0.51, 0.07, 1)
      : new Color4(0.84, 0.93, 1, 0.85);
    w.color2 = fire
      ? new Color4(1, 0.18, 0.02, 0.9)
      : new Color4(1, 1, 1, 0.68);
    w.colorDead = new Color4(1, 1, 1, 0);
    w.updateSpeed = 0.016;
  }
  // Deform each sprite as its velocity decays, without spawning more particles.
  function stretch(system: ParticleSystem, amount: number) {
    const integrate = system.updateFunction.bind(system);
    system.updateFunction = (particles) => {
      integrate(particles);
      for (const p of particles) {
        const age = p.age / p.lifeTime,
          elongation = Math.min(2.9, amount * p.direction.length()) * (1 - age);
        p.scale.x = (1 + 0.5 * age) / (1 + 0.35 * elongation);
        p.scale.y = 1 + elongation;
        p.angle =
          Math.atan2(-p.direction.x, Math.abs(p.direction.y) + 0.05) +
          age * 0.38;
      }
    };
  }
  stretch(spray, 0.45);
  if (weather) stretch(weather, fire ? 0.58 : 0.12);
  let running = false;
  return (
    p: Driver,
    pos: V,
    h: number,
    length: number,
    rain: number,
    front: number,
    cover: number,
  ) => {
    if (!opt.particles) {
      if (running) {
        spray.stop();
        spray.reset();
        weather?.stop();
        weather?.reset();
        running = false;
      }
      return;
    }
    const quality = opt.preset === 3 ? 1 : opt.preset === 1 ? 0.46 : 0.72;
    origin.set(
      pos.x - Math.sin(h) * length,
      pos.y + 0.18,
      pos.z - Math.cos(h) * length,
    );
    const speed = Math.abs(p.v);
    const slide = p.side * 0.17;
    spray.direction1.x = -1.3 - slide * Math.cos(h);
    spray.direction2.x = 1.3 - slide * Math.cos(h);
    spray.direction1.z = -1.3 + slide * Math.sin(h);
    spray.direction2.z = 1.3 + slide * Math.sin(h);
    spray.direction2.y = 1.5 + rain * 2 + Math.min(1.8, speed / 50);
    spray.emitRate =
      p.air || speed < 6
        ? 0
        : quality *
          Math.min(
            245,
            (p.drifting ? 145 : 0) +
              (rain > 0
                ? speed * 1.65 * rain
                : desert
                  ? speed * (0.55 + front)
                  : 0) +
              Math.max(0, Math.abs(p.side) - 4) * 5,
          );
    field.set(pos.x + Math.sin(h) * 18, pos.y, pos.z + Math.cos(h) * 18);
    if (weather) weather.emitRate = quality * (150 + front * 415) * (1 - cover);
    if (!running) {
      spray.start();
      weather?.start();
      running = true;
    }
  };
}
