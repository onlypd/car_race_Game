# Build and validation notes

## Circuit sourcing and lap checks

Each course uses the same downloaded Poly Haven Asphalt 02 surface (road.webp). The road mesh, safety barriers, markings, signs, lighting rigs and structural pieces are original geometry. Kenney City Kit Roads straight sections were inspected during sourcing. Curved roads here are generated from the shared centerlines. Exact author, file and source references are in [the asset ledger](public/CREDITS.txt). Preview images in public/view0.webp through view7.webp follow table order.

|Circuit|Measured 3D path|One lap|Sky / additional downloaded GLBs (file stems)|
|---|---:|---:|---|
|Breakwater Run|5,499.99 m|78.52 s|sky0 • ship-ocean-liner, tree_palmDetailedTall, building-d, building-k|
|Night Freight|4,999.98 m|84.95 s|sky1 • cargo-pile-a, building-d, ship-ocean-liner|
|Red Mesa Relay|6,999.99 m|101.70 s|sky2 • rock_largeA, cactus_tall|
|Pinecrest Pass|5,999.98 m|97.42 s|sky3 • tree_pineTallA_detailed, rock_largeA|
|Metro Afterhours|6,499.99 m|95.78 s|sky4 • building-a, building-k, building-d|
|Mumbai Switchback|4,899.97 m|92.70 s|sky0 • building-a, building-k, building-d, tree_palmDetailedTall|
|Glacier Crown|5,799.99 m|86.47 s|sky6 • tree_pineTallA_detailed, rock_largeA|
|Inferno Rift|5,299.99 m|82.10 s|sky7 • rock_largeA|

Run `npm run laps` for the measurements. These are automated standing starts with Kestrel S at 60 simulation steps per second, no combat, using the racing line pilot. Measurements sum the 3D segments including the start-line join. The test also runs the other eleven vehicles. All 96 car and circuit combinations finished with no impacts above the 1.6 m/s contact threshold. Road progress is a continuous distance with bounded lateral displacement. There is no free traversal between nearby sections. Visual review covered chase views of the vehicles and selected sections of all eight courses. This is not a full human sightline audit of every corner or the alternate lane. Some scenery has simple geometry and may overlap on inside bends.

## Impact and item checks

Run `npm run physics` without a server. A Baron V8 (1,820 kg) hitting a Vector LX (1,130 kg) at 10 m/s of relative lateral speed sent the Vector sideways at 7.65 m/s. It reached 5.15° of roll and moved 1.23 m laterally over two seconds. Both started at 45 m/s forward speed. At the same forward speed a 3 m/s approach to a wall left 44.26 m/s of forward speed, while a 15 m/s approach left 35.12 m/s.

The outside-rail test starts at 68 m/s with steering initially pointed at the wall. All 12 vehicles must pull at least 0.5 m clear within half a second on both of the tightest left and right turns on four circuits. The suite also checks glancing and head-on contact, lap wrap, momentum before speed caps, the absence of repeated impulses during separation, prediction substeps, a first-target Pulse hit, dodge, shield, cooldown, single-use Slick and Repair. The simulation uses rounded 2 × 4.25 m collision proxies, speed caps and damped springs. These are arcade tuning measurements. Fragments are visual only.

A 0.5 s throttle-only run starting at 40 m/s through a Breakwater bend moved 2.05 m off the centreline while deviating 0.86 mm from the initial world heading line. Ten alternating 150 ms steering inputs starting at 100 km/h produced no reverse step in any of the 12 vehicles. Standing starts to 100 km/h took 2.50 s for Kestrel S and 1.55 s for Bajra Turbo. The ramp test peaked at 2.76 m over the deck. Item tests include two-direction moving targets and out-of-range misses, three Lightning strikes, late entry, slow duration, 42-tick pickup respawn and the draft threshold for Slingshot.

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
