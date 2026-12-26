# Build and validation notes

## Circuit sourcing and lap checks

Each original course uses the same downloaded Poly Haven Asphalt 02 surface (road.webp). The road mesh, safety barriers, markings, signs, lighting rigs and structural pieces are original geometry. Kenney City Kit Roads straight sections were inspected during sourcing. Curved roads here are generated from the shared centerlines. Exact author, file and source references are in [the asset ledger](public/CREDITS.txt). Preview images in public/view0.webp through view7.webp follow table order.

|Circuit|Measured 3D path|One lap|Sky / additional downloaded GLBs (file stems)|
|---|---:|---:|---|
|Breakwater Run|5,499.99 m|87.92 s|sky0 • ship-ocean-liner, tree_palmDetailedTall, building-d, building-k|
|Night Freight|4,999.98 m|94.55 s|sky1 • cargo-pile-a, building-d, ship-ocean-liner|
|Red Mesa Relay|6,999.99 m|113.88 s|sky2 • rock_largeA, cactus_tall|
|Pinecrest Pass|5,999.98 m|113.58 s|sky3 • tree_pineTallA_detailed, rock_largeA|
|Metro Afterhours|6,499.99 m|104.28 s|sky4 • building-a, building-k, building-d|
|Mumbai Switchback|4,899.97 m|100.53 s|sky0 • building-a, building-k, building-d, tree_palmDetailedTall|
|Glacier Crown|5,799.99 m|95.12 s|sky6 • tree_pineTallA_detailed, rock_largeA|
|Inferno Rift|5,299.99 m|94.22 s|sky7 • rock_largeA|
|Apricot Hill Raceway|3,848.99 m|87.10 s|sky0 • apricot (embedded road and scenery)|

Run `npm run laps` for standing starts at 60 Hz with the racing line pilot and combat disabled. The table shows the Porsche. The test requires all five vehicles to complete all nine tracks without wall contacts.

## Impact and item checks

Run `npm run physics` for vehicle impacts, rail recovery, alternating steering, standing starts and combat. Sprint times must match the garage within 0.02 seconds.

## Browser and room tests

The eight-track build was checked in Chromium. The Mumbai input test ran Bajra Turbo with the rear camera active and traced each rendered distance during ten W+A and W+D changes. No frame moved backward. The seven-item render test ran with bloom enabled. Two network clients raced through a disconnect and rejoin on a local accelerated server and agreed on the final results. With the production build, eight clients also passed the room test at normal speed. The static test returned a 404 for health checks and verified both local modes could drive without making matchmaking requests.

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
node tests/handling.mjs
node tests/static.mjs
node tests/views.mjs 01234567
node tests/profile.mjs
node --import tsx tests/effects.ts
# restore ordinary client
npm run build
```

- Playwright controlled two separate Chromium contexts. Both joined the same private code, selected different cars, readied, received the grid, drove using W and observed the first boost claim. Q consumed one item. The second client dropped and rejoined with progress and inventory preserved. Both clients agreed on the complete final driver arrays with 20 gates, one lap each and identical finish order in both rounds. Test0 finished first in both rounds. Test time was accelerated by batching fourteen 1/60-second simulation steps per server interval. To avoid overwhelming the software GPU, the repeat test used a 512 × 320 viewport, 50% scale and a test-only 2 FPS limit. These are protocol checks, not driving times. Earlier attempts at higher browser load timed out.
- Eight network clients, zero humans and zero bots connected via colyseus.js on Night Freight. The opening left and right items each had one owner despite the pack passing simultaneously. Public matchmaking was isolated from a private room. Lobby and race host transfer and refusal of a late join passed. This check stops after the opening pickups.
- A separate eight-racer browser run used zero humans, one Playwright-controlled client and seven server bots. The menu check used keyboard Enter, mouse buttons, solo practice, lap selection, W and Escape. It changed shadows and motion blur in race options and returned to the running race. No physical controller, NAT crossing or public deployment was tested.
- The uninstrumented production client was also tested using tests/release.mjs against a local TEST_RATE=6 server. Two Chromium contexts went through the real menu, entered different names and cars, created and joined by code, readied, started, held W and returned identical results. Diagnostic API absence was asserted.
- The effects test renders all nine items with bloom, checks for browser errors and exercises dynamic resolution with synthetic frame intervals. Set CAPTURES to an existing directory to save screenshots.
- These are development and release-candidate checks. Test runs span multiple revisions. A fresh release build omits the diagnostic API.

## Earlier performance measurements

These figures predate the rear camera and new scenery. Chromium ran the instrumented production build with ANGLE Vulkan SwiftShader on the same two-core Cloud environment before and after the changes. The sample uses the first 25 frame intervals after the first frame on Breakwater Run with seven bots, Medium, 1920 × 1080 viewport, 85% internal scale and a 60 FPS cap. Dynamic resolution was off. The updated Medium preset also skips multisample anti-aliasing on engine creation.

|Measurement|Original cef2a39|Updated|
|---|---:|---:|
|Median frame interval|933.4 ms|716.6 ms|
|95th percentile|1,216.6 ms|1,083.3 ms|
|Through title|787,091 bytes|330,389 bytes|
|Additional loading through race start|11,480,219 bytes|9,251,861 bytes|

These short samples include startup and different positions as the field disperses. Encoded resource sizes exclude WebSocket traffic. The software renderer remains too slow for real-time play. Hardware GPU performance, internet latency, controller feel and competitive balance need playtesting.

Rendering uses shared buffers for repeated scenery, distance-based culling, cached local WebP textures and pooled visual effects. Shadows use soft contact gradients, reflections use a sky map, and quality changes adjust texture sampling. There are no separate decimated mesh LODs. Vehicle art is low-poly with reflective finishes. Handling is track-relative. Collision uses server proxies for walls, route median, cars and hazards. Scenery is decorative. A single route cam has a damped lateral offset, speed zoom and rear view. Audio uses real samples with pitch and gain variation. Six power-ups are functional, but competitive balance and wide-area latency need human playtesting.

## Original setup notes

The original build used the following setup. The requested Blender, Babylon.js and Playwright MCP servers were absent. No separate web-search MCP was present. Used local Blender 4.3.2 in background mode, Babylon.js runtime, Playwright with system Chromium, HTTP downloads and public GitHub / Poly Haven APIs, ffmpeg, ImageMagick and 7-Zip for asset preparation. No reference screenshot was delivered with the text, so the chase view was composed from the written requirements.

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
