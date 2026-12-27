// Developer-only import. Never bundle this file or expose the token to Vite.
import { readFile, writeFile, mkdtemp, rm, stat } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));

const [command, query, title, profile, heading] = process.argv.slice(2);
const token = process.env.SKETCHFAB_TOKEN;
delete process.env.SKETCHFAB_TOKEN;
async function api(path) {
  const response = await fetch("https://api.sketchfab.com/v3/" + path, {
    redirect: "error",
    headers: token ? { Authorization: "Token " + token } : {},
  });
  if (!response.ok) throw Error("Sketchfab API returned " + response.status);
  return response.json();
}
if (command === "search" && query) {
  const data = await api("search?type=models&downloadable=true&categories=cars-vehicles&q=" + encodeURIComponent(query));
  for (const m of data.results) console.log(m.uid, m.name, m.license?.label, m.faceCount, m.viewerUrl);
} else if (command === "import") {
  if (!token) throw Error("Set SKETCHFAB_TOKEN in the private shell environment.");
  if (!/^[a-f0-9]{32}$/.test(query) || !/^[a-zA-Z0-9 .-]{2,42}$/.test(title ?? "") ||
      !["0","1","2","5"].includes(profile) || !["0","90","180","270"].includes(heading))
    throw Error("Expected model UID, plain display name, reference vehicle index and heading in degrees.");
  const model = await api("models/" + query);
  const license = model.license?.url;
  if (!model.isDownloadable || !/^https?:\/\/creativecommons\.org\/(licenses\/by\/4\.0|publicdomain\/zero\/1\.0)\/?$/.test(license))
    throw Error("Select a downloadable CC BY 4.0 or CC0 model.");
  const file = (await api("models/" + query + "/download")).glb;
  const limit = 32 * 1024 * 1024;
  if (!file || file.size > limit || new URL(file.url).protocol !== "https:")
    throw Error("Select a GLB under 32 MiB.");
  const tmp = await mkdtemp(join(tmpdir(), "apex-model-"));
  try {
    // No API authorization header is sent to the signed storage URL.
    const res = await fetch(file.url);
    if (!res.ok) throw Error("Model download failed.");
    const chunks = [];
    let size = 0;
    for await (const chunk of res.body) {
      if ((size += chunk.length) > limit) throw Error("Oversized model");
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);
    if (buffer.toString("ascii",0,4) !== "glTF" || buffer.readUInt32LE(8) !== size)
      throw Error("Invalid GLB");
    const meta = JSON.parse(buffer.toString("utf8",20,20+buffer.readUInt32LE(12)));
    if ([...(meta.buffers || []), ...(meta.images || [])].some(x => x.uri))
      throw Error("Only embedded GLB resources are supported");
    const src = join(tmp,"model.glb"), output = join(tmp,"prepared.glb");
    await writeFile(src,buffer);
    const length = [4.491,4.49,4.795,0,0,5.08][Number(profile)];
    execFileSync("blender", ["-b","--disable-autoexec","-P","tools/prepare-car.py","--",src,output,String(length),heading], {stdio:"inherit"});
    if ((await stat(output)).size > 16*1024*1024) throw Error("Reduce textures before import");
    const asset = "sf-" + query;
    const list = JSON.parse(await readFile("src/imported.json","utf8"));
    if (list.some(v => v.asset === asset)) throw Error("Already imported");
    list.push({name:title,asset,profile:Number(profile)});
    await writeFile("public/"+asset+".glb",await readFile(output),{flag:"wx"});
    await writeFile("public/CREDITS.txt", "\n"+title+" • "+model.name+" by "+model.user.displayName+"\n"+model.viewerUrl+"\n"+license+" • resized, aligned and simplified for Apex Riot.\n",{flag:"a"});
    await writeFile("src/imported.json",JSON.stringify(list,null,2)+"\n");
  } finally { await rm(tmp,{force:true,recursive:true}); }
} else throw Error('Use search "car name" or import UID "Car name" PROFILE HEADING');
