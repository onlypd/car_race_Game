import { C, M, Mesh, Scene, StandardMaterial, TransformNode } from "./babylon";
import { cars } from "./vehicles";

// Fit both kits in the same local body coordinates as the imported wheel pivots.
export function aeroKit(s: Scene, parent: TransformNode, car: number) {
  const c = cars[car];
  const coupe = c.name === "911 Circuit RS";
  if (!coupe && c.name !== "Ciaz Touring") return;
  const carbon = new StandardMaterial("carbon", s);
  carbon.diffuseColor = C.FromHexString("#131821");
  carbon.specularColor = C.FromHexString("#697284");
  const trim = new StandardMaterial("trim", s);
  trim.diffuseColor = C.FromHexString(c.color);
  const parts: Mesh[][] = [[], []];
  function panel(w:number,h:number,d:number,x:number,y:number,z:number,accent=false) {
    const m = M.CreateBox("aero", {width:w,height:h,depth:d}, s);
    parts[+accent].push(m);
    m.material = accent ? trim : carbon;
    m.position.set(x,y,z);
    m.isPickable = false;
    return m;
  }
  const height = coupe ? 1.17 : 1.29;
  const back = coupe ? -1.91 : -1.95;
  panel(1.73,.048,.29,0,height,back).rotation.x = .12;
  panel(1.68,.025,.055,0,height+.037,back-.12,true);
  for(const side of [-1,1]) {
    panel(.044,.41,.09,side*.46,height-.2,back+.04).rotation.x = -.24;
    panel(.028,.153,.34,side*.86,height,back,true);
    panel(.082,.079,1.78,side*(c.halfWidth-.03),.145,0);
    panel(.082,.022,1.7,side*(c.halfWidth-.025),.106,0,true);
  }
  panel(1.58,.055,.32,0,.15,c.halfLength-.12);
  for (const group of parts) {
    const merged = Mesh.MergeMeshes(group);
    if (merged) merged.parent = parent;
  }
}
