import { Effect } from "@babylonjs/core/Materials/effect";
import { PostProcess } from "@babylonjs/core/PostProcesses/postProcess";
import { FreeCamera, V } from "./babylon";
import { settings } from "./config";
import { Driver } from "./shared";

// Contrast and split tones share the speed pass, avoiding another render target.
const grades = [
  [1.06, 1.01, 0.94, 1.06],
  [0.87, 0.99, 1.12, 1.12],
  [1.12, 0.98, 0.84, 1.09],
  [0.97, 1.06, 0.99, 1.03],
  [1.03, 0.91, 1.14, 1.12],
  [1.08, 1.01, 0.86, 1.08],
  [0.87, 1.04, 1.12, 1.03],
  [1.13, 0.89, 0.81, 1.14],
  [1.02, 1.04, 1.01, 1.06],
];
Effect.ShadersStore["finishFragmentShader"] = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform vec3 gain;
uniform vec4 fx;
uniform vec4 light;
uniform float contrast;
void main(){
  vec2 p=vUV-.5;
  float r=length(p);
  vec3 col=texture2D(textureSampler,vUV).rgb;
  if(fx.x>.0){
    vec2 drift=p*r*fx.x;
    col=(col*2.+texture2D(textureSampler,vUV-drift).rgb+texture2D(textureSampler,vUV-drift*.48).rgb)*.25;
  }
  float l=dot(col,vec3(.2126,.7152,.0722));
  col=mix(col,vec3(l),light.x*.24);
  col=(col-.42)*contrast+.42;
  col*=mix(gain,vec3(1.),smoothstep(.65,1.,l));
  col+=vec3(.006,.012,.027)*(1.-l);
  col*=mix(vec3(1.),vec3(.79,.85,.92),light.x);
  col*=mix(vec3(1.),vec3(.67,.75,.83),light.y*(1.-smoothstep(.54,.96,l)));
  col+=vec3(.22,.14,.055)*light.z;
  float edge=smoothstep(.28,.66,r);
  if(fx.y>.0){
    float spoke=floor(atan(p.y,p.x)*103.);
    float seed=fract(sin(spoke)*453.91);
    float line=smoothstep(.81,1.,fract(r*2.1-fx.w*2.8+seed))*step(.69,seed);
    col+=vec3(1.,.48,.11)*edge*fx.y*(.09+line*.74);
  }
  if(fx.z>.0){
    float wave=pow(max(.0,cos(58.*r-fx.w*7.)),8.);
    col+=vec3(.13,.79,1.)*edge*fx.z*(.12+.24*wave);
  }
  gl_FragColor=vec4(col,1.);
}`;
export function grading(cam: FreeCamera, id: number) {
  const [r, g, b, contrast] = grades[id];
  const gain = new V(r, g, b);
  const pass = new PostProcess(
    "Circuit grade",
    "finish",
    ["gain", "contrast", "fx", "light"],
    null,
    1,
    cam,
  );
  let motion = 0,
    boost = 0,
    shield = 0,
    time = 0,
    storm = 0,
    cover = 0,
    impact = 0;
  pass.onApply = (e) => {
    e.setVector3("gain", gain);
    e.setFloat("contrast", contrast);
    e.setFloat4("fx", motion, boost, shield, time);
    e.setFloat4("light", storm, cover, impact, 0);
  };
  return (
    p: Driver,
    seconds: number,
    front: number,
    tunnel: number,
    shock: number,
  ) => {
    motion = settings.blur ? Math.abs(p.v) * 0.00055 : 0;
    boost = settings.particles ? Math.min(1, p.boost * 3) : 0;
    shield = Math.min(1, p.shield * 3);
    time = seconds;
    storm = front;
    cover = tunnel;
    impact = shock;
  };
}
