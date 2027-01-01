// Run with node --import tsx tools/circuit-data.ts before the Blender export.
import { circuit, routes } from "../src/shared";
import { tunnels } from "../src/conditions";
import { writeFileSync } from "node:fs";
writeFileSync(
  "/tmp/riot-lines.json",
  JSON.stringify(
    routes.map((name, i) => {
      const t = circuit(i);
      return {
        name,
        tunnel: tunnels[i],
        line: t.path.map((_, j) => {
          const p = t.pose(j),
            b = t.bounds(j);
          return [p.x, p.z, p.y, p.h, Math.max(9, -b.left, b.right)];
        }),
      };
    }),
  ),
);
