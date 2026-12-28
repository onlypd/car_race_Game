import assert from "node:assert/strict";
import {circuit, routes} from "../src/shared";
import {conditions,tunnels} from "../src/conditions";

for(const id of routes.keys()){
  const t=circuit(id);
  const start=tunnels[id];
  let min=1,max=0;
  for(let time=0;time<70;time++){
    const weather=conditions(id,time,100,t.len);
    min=Math.min(min,weather.front);
    max=Math.max(max,weather.front);
    assert(weather.rain>=0 && weather.rain<=1);
    assert.deepEqual(weather,conditions(id,time,t.len+100,t.len));
    if(!start) continue;
    const inside=conditions(id,time,start+110,t.len);
    assert.equal(inside.tunnel,1);
    assert.equal(inside.rain,0);
    assert.equal(conditions(id,time,start+221,t.len).tunnel,0);
  }
  assert(min===0 && max===1);
  if(start) assert(t.ramps.every(r=>r.d<start-150 || r.d>start+220));
}
console.log("Weather cycles, tunnel transitions and ramp clearance passed");
