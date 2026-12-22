# Build and validation notes

## Circuit sourcing and lap checks

Each course uses the same downloaded Poly Haven Asphalt 02 surface (road.webp). The road mesh, safety barriers, markings, signs, lighting rigs and structural pieces are original geometry. Kenney City Kit Roads straight sections were inspected during sourcing. Curved roads here are generated from the shared centerlines. Exact author, file and source references are in [the asset ledger](public/CREDITS.txt). Preview images in public/view0.webp through view4.webp follow table order.

|Circuit|Measured 3D path|One lap|Sky / additional downloaded GLBs (file stems)|
|---|---:|---:|---|
|Breakwater Run|5,499.99 m|76.37 s|sky0 • ship-ocean-liner, tree_palmDetailedTall, building-d, building-k|
|Night Freight|4,999.98 m|78.53 s|sky1 • cargo-pile-a, building-d, ship-ocean-liner|
|Red Mesa Relay|6,999.99 m|98.90 s|sky2 • rock_largeA, cactus_tall|
|Pinecrest Pass|5,999.98 m|93.37 s|sky3 • tree_pineTallA_detailed, rock_largeA|
|Metro Afterhours|6,499.99 m|91.17 s|sky4 • building-a, building-k, building-d|

Run `npm run laps` for the measurements. These are automated standing starts with Kestrel S at 30 simulation steps per second, no combat, using the racing line pilot. Measurements sum the 3D segments including the start-line join. All five pilots reached the line with zero barrier hits. Road progress is a continuous distance with bounded lateral displacement. There is no free traversal between nearby sections. Visual review covered chase views of the eight cars and selected sections of all five courses. This is not a full human sightline audit of every corner or the alternate lane. Some scenery has simple geometry and may overlap on inside bends.

## Browser and room tests

Test-only API is gated by VITE_TEST at build time. Set that variable only for a local test build. The API exposes `window.race.get()` for the most recent server snapshot (drivers, d in metres, x, gate, lap, slots, uses, finish in seconds, drops, patches and phase), plus code(), connect(), drop(), frames and preview(). It grants no movement or progress permissions on the server.

Use Linux Chromium at /usr/bin/chromium or set CHROME in tests/race.mjs. Tests launch headless Chromium in this isolated container. On a trusted workstation with a configured Chromium sandbox remove the no-sandbox flag. Do not point tests at arbitrary sites.

```sh
npm ci
npm run check
VITE_TEST=1 npm run build
TEST_RATE=7 npm start
# second terminal
REJOIN=1 ROUNDS=2 npm test
# stop accelerated server and restart with npm start
node tests/rooms.mjs
node tests/menu.mjs
node tests/views.mjs 01234567
node tests/profile.mjs
# restore ordinary client
npm run build
```

- Playwright controlled two separate Chromium contexts. Both joined the same private code, selected different cars, readied, received the grid, drove using W and observed the first boost claim. Q consumed one item. The second client dropped and rejoined with progress and inventory preserved. Both clients agreed on the complete final driver arrays with 20 gates, one lap each and identical finish order in both rounds. First order was Test0, Test1. Rematch in the same room reversed that order. Test time was accelerated by batching seven 1/30-second simulation steps per server interval. To avoid overwhelming the software GPU, the repeat test used a 512 × 320 viewport, 50% scale and a test-only 2 FPS limit. These are protocol checks, not driving times. Earlier attempts at higher browser load timed out.
- Eight network clients, zero humans and zero bots connected via colyseus.js on Night Freight. The opening left and right items each had one owner despite the pack passing simultaneously. Public matchmaking was isolated from a private room. Lobby and race host transfer and refusal of a late join passed. This check stops after the opening pickups.
- A separate eight-racer browser run used zero humans, one Playwright-controlled client and seven server bots. The menu check used keyboard Enter, mouse buttons, solo practice, lap selection, W and Escape. It changed shadows and motion blur in race options and returned to the running race. No physical controller, NAT crossing or public deployment was tested.
- The uninstrumented production client was also tested using tests/release.mjs against a local TEST_RATE=6 server. Two Chromium contexts went through the real menu, entered different names and cars, created and joined by code, readied, started, held W and returned identical results. Vector LX finished at 2:31.32, Kestrel S at 2:46.36 on the accelerated race clock. Diagnostic API absence was asserted.
- These are development and release-candidate checks. Test runs span multiple revisions. A fresh release build omits the diagnostic API.

## Performance

The instrumented Vite production build ran on an Intel Xeon Platinum 8573C cloud VM limited to two CPU cores. Chromium reported ANGLE Vulkan SwiftShader (software). Medium, 1920 × 1080 viewport, 85% render scale (1632 × 918), 60 FPS cap. Breakwater Run, full starting grid. First 25 rendered intervals after the first frame, including startup and field dispersal, median **0.79 FPS**, 95th percentile **5,649.7 ms**. Short smoke sample. Software rendering on this VM is unsuitable for normal play. The Dell G3 i5-10300H / GTX 1650 Ti 4 GB 1080p Medium 60 FPS goal is unmeasured.

Chromium Resource Timing encoded response body totals on localhost were **786,934 bytes** through the title and **11,535,544 additional bytes** through the selected Breakwater race, including both music downloads, UI, dynamic code, course and all eight cars. These measurements precede the extra short rev and skid audio samples and final visual tweaks. No WebSocket bytes are included.

Rendering uses shared buffers for repeated scenery, distance-based culling, cached local WebP textures and pooled visual effects. Shadows are contact discs, reflections use a sky map, and quality changes adjust texture sampling. There are no separate decimated mesh LODs. Vehicle art is low-poly with reflective finishes. Handling is track-relative. Collision uses server proxies for walls, route median, cars and hazards. Scenery is decorative. A single route cam has a damped lateral offset, speed zoom and rear view. Audio uses real samples with pitch and gain variation. Six power-ups are functional, but competitive balance and wide-area latency need human playtesting.

## Tool availability

The requested Blender, Babylon.js and Playwright MCP servers were absent. No separate web-search MCP was present. Used local Blender 4.3.2 in background mode, Babylon.js runtime, Playwright with system Chromium, HTTP downloads and public GitHub / Poly Haven APIs, ffmpeg, ImageMagick and 7-Zip for asset preparation. No reference screenshot was delivered with the text, so the chase view was composed from the written requirements.

Optional setup for a new session on Linux with writable Codex configuration, Node 24, Git, Chromium, Blender and uv installed. The following are setup instructions, not installed integrations. Review third-party servers before enabling them. In a managed Cloud workspace add these commands to the environment or host MCP configuration and start a fresh session. The current session does not hot-load local MCP entries.

```sh
# Blender running locally with the addon
uvx mcp-for-blender install-addon
codex mcp add blender -- uvx mcp-for-blender
# Open Blender. N panel > MCP for Blender > Start MCP Server if needed.
# Playwright
codex mcp add playwright -- npx -y @playwright/mcp@latest --headless --executable-path /usr/bin/chromium
# A third-party Babylon bridge and its own example browser scene
git clone https://github.com/davidvanstory/babylonjs-mcp.git /workspace/babylonjs-mcp
cd /workspace/babylonjs-mcp
npm install
npm run build
codex mcp add babylon -- node /workspace/babylonjs-mcp/dist/mcp-stdio-server.js
npm run dev
```

That bridge uses port 8080 for its socket. Open its example at localhost:3000 separately from the game. It documents basic scene commands only. It does not automatically attach to this game or provide a full material editor. For browser-based asset search the Playwright connection can navigate public libraries directly. The Blender setup source is https://github.com/ahujasid/blender-mcp. Reopen the client and check the MCP tool inventory before relying on any of these.
