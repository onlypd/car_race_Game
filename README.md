# Apex Riot

Desktop combat racer. Requires Node 22.12+ or Node 24, npm and a desktop browser with WebGL 2 and Ogg Vorbis support. Chrome or Edge recommended.

## Local play

Unzip, open a terminal at the package.json directory and run

```sh
npm ci
npm start
```

Open http://localhost:2567. The included dist/ is ready. Bot race and Solo practice run in the browser. Online rooms use the authoritative server, so keep the terminal open. No asset CDNs, paid accounts or external game services are needed. To rebuild from TypeScript run `npm run build` before starting. Use `npx tsc --noEmit` to type-check.

Press **Start engine**, pick Bot race, choose a car, enter a driver name, select a course and lap count, then Continue. Press **Ready up** and **Start race**. Practice has no opponents. For the shortest session set one lap. Bot race defaults to seven AI. Esc opens race options while the competition continues. On the results screen the host can open a rematch lobby with the same settings. Everyone readies again.

## New circuits and vehicles

Mumbai Switchback is a tight city course with tricolour gateways and chai stalls. Glacier Crown and Inferno Rift feature ice and lava, mountain roads and flying dragons. The eight original circuits have ramps and portrait billboards. Apricot Hill Raceway is the ninth circuit. Its 3.85 km path follows the uploaded road mesh, with banked road heights and separate left and right barriers sampled with `blender -b -P tools/apricot.py` and the original pit straight.

### Garage

|Vehicle and reference trim|Engine (cc)|Mass (kg)|0–100 km/h (s)|Top speed (km/h)|
|---|---:|---:|---:|---:|
|[Porsche 911 Carrera 4S](https://en.wikipedia.org/wiki/Porsche_911_(991)), 991 PDK|3800|1465|4.30|297|
|[Suzuki Ciaz](https://en.wikipedia.org/wiki/Suzuki_Ciaz), 1.5 petrol manual|1462|1050|5.87|235|
|[Fortuner](https://en.wikipedia.org/wiki/Toyota_Fortuner), 2.8 diesel automatic 4×4|2755|2135|5.72|245|
|F1 2022 Generic, V6 hybrid|1600|798|2.62|350|
|Bajra Turbo, fictional Overdrive|236|400|2.25|370|
|Ford Police Interceptor Utility 2020, EcoBoost|2956|2230|5.20|260|

The garage filters by Sports, Sedan, SUV, Formula and Special. The Ciaz, Fortuner and police SUV have arcade tuning. The rickshaw is the fastest vehicle. These are simulation settings. Trim weights and peak performance vary. The F1 and fictional rickshaw use representative specifications. Sprint times are measured in game from rest on a flat straight without boosts. See `src/vehicles.ts` for the braking, steering, roll, grip and slide tuning. Combat and boosts retain arcade physics.

See [model credits](public/CREDITS.txt). The original F1 GLB is distributed unchanged under CC BY-NC-ND 4.0 for noncommercial play only. To rebuild the sedan or SUV, run Blender with `-b --disable-autoexec -P tools/ciaz.py -- /path/to/original.glb` or use `tools/fortuner.py` with the Legender source. Use `tools/fleet.py` for the rickshaw.

## Drive

On phones and tablets, **Settings → Touch controls** defaults to Auto (arrows). Choose Wheel to drag sideways for proportional steering. Lifting your thumb centers the wheel. Hold Gas to accelerate, Brake to stop or reverse, and Drift while turning. Look shows the rear camera and Reset recovers your car.

Tap Front or Rear to set the firing direction, then tap any filled skill slot. Holding Look also fires behind you. Tap the pause icon to change settings during a race. Online races continue while the menu is open.


|Action|Keyboard|Standard gamepad|
|---|---|---|
|Steer|A / D or ← / →|Left stick|
|Accelerate / brake, then reverse|W / S|RT / LT|
|Drift|Space|A|
|Rear view|C|Y|
|Recover on course|R|B|
|Items|Q / E / F|LB / RB / X|
|Fire behind|Shift or C + Q / E / F|Y + LB / RB / X|
|Use first occupied slot|↑ forward or ↓ backward|Select slot directly|
|Options|Esc|Start|
|Menu|Arrow keys, Enter, Esc, mouse|D-pad, A, B|

Use the keyboard to enter names and join codes. Click the speaker to mute. Settings are local to the browser. For slower devices choose Low, or enable **Dynamic resolution**. It can reduce the internal render scale to 50% under sustained load. Your selected scale is the ceiling. Enable **FPS display** to see the current scale. **Camera shake** and **Particles** can be switched off independently. Custom appears after manual changes.

W applies throttle along your current heading. Use A or D to turn, then release to hold the new heading. Lift off or brake before tight bends. Tap Space as you turn to let the rear slide, then release and countersteer to recover grip. The chassis pitches under braking, rolls into slides and settles as the tyres regain grip. Night Freight has 7% less grip in the rain. Glacier Crown has 30% less grip on ice. Line up with the yellow chevrons to jump a ramp. Steering has no effect while airborne. Sideswipes and offset bumper strikes knock lighter cars farther sideways. Countersteer after a hit, or spend Repair to regain control sooner.

The impact readout shows the size of the velocity change (Δv) in km/h. The results strip shows your successful attacks, shield blocks, total distance drifting and strongest impact, including wall strikes. Damage effects are cosmetic. A hard hit costs speed and grip without permanently disabling the car.

Steer into bends early. Brake when a warning appears. Staying on the throttle without steering will send you into the outside barrier. Reset moves you back to a 25 m recovery mark. Reverse travel triggers the wrong-way message. Each lap requires all 20 gates. The HUD shows lap progress, standings, clock, map, slots and speed.

|Item|Use and counterplay|
|---|---|
|Surge|2.3 seconds of thrust. Save for exits.|
|Aegis|Block Pulse from either direction for 5 seconds. Wait for the blue field to expire before firing.|
|Pulse|Fire forward or backward. Pulse homes on a rival up to 200 m away, committing to its trajectory for the final 24 m. A red warning signals an approaching Pulse. A hit flashes the screen and stops the target for one second. A red dot and name in the mirror signal a rear lock. The first car in its path takes the hit, unless protected by Aegis.|
|Slick|Throw a purple pod behind you, or ahead using ↑. After 0.32 s it becomes a single-use trap for 9 s. Victims lose grip for 2.4 s. Hold C to watch it land.|
|Repair|Restore full health, recover grip, end stun and restore forward speed.|
|Slingshot|Arm for 10 s. Follow in a rival’s lane at a gap of 4–42 m. Fill the yellow meter with 0.8 s of drafting to launch a 3.4 s boost. Requires a rival.|
|Lightning|Three visible bolts strike one zone 200 m ahead or behind at 0.28 s intervals. After the third strike, the 3.4 m radius field stays active for 7 s. Any rival entering slows and experiences a screen fade for one second once per field. Steer around it or clear it on a ramp.|
|Vault|Leap over hazards and traffic. Wait for the tyres to touch down before jumping again.|
|Repulsor|Knock rivals within 22 m sideways in the selected direction. Aegis blocks the shock.|

Pickups respawn after 0.7 seconds. All three slots share a 0.6 second cooldown. On Metro take the right lane before the orange median at 4.24 km for a narrow boost route. The lanes merge at 4.53 km before the next gate.

## Host for friends

**Vercel.** Deploy the Vite build for local races. For online rooms, deploy the included `render.yaml` as a Render Blueprint and verify that `https://YOUR-SERVICE.onrender.com/health` returns `ok`. Set `VITE_SERVER=wss://YOUR-SERVICE.onrender.com` in the Vercel project (see `.env.example`) and redeploy. Note that Render free-tier instances sleep when idle and can take up to 90 seconds to wake up; the client automatically retries `/health` with a 90-second deadline and shows a server-starting prompt with a Retry option. You can also play all modes directly at the Render URL. A static site alone cannot host the persistent Colyseus process.

**Local Vite dev with backend.** Run `npm start` in one terminal (`http://localhost:2567`), or if running `npx vite` separately, copy `.env.example` to `.env.local` and set `VITE_SERVER=ws://localhost:2567`.

**One server, simplest deployment.** Use a Node web service that supports persistent WebSockets, for example a Render Web Service. Commit this directory including public/, package.json and package-lock.json to a private repository you control. Exclude node_modules, attachments and ZIPs. In Render create a Web Service from that repository, select Node, set build command `npm ci && npm run build`, start command `npm start`, health check path `/health`, one instance and Node 24. Leave VITE_SERVER and TEST_RATE unset. Allow the provider to set PORT. The process binds 0.0.0.0. Open the resulting HTTPS URL. A sleeping host may need a warm-up visit.

**Separate static host.** Run the same Node service above. Set `VITE_SERVER=wss://your-server.example` in the static hosting build environment. Build with `npm ci && npm run build`. Publish the contents of dist/ at the root of the static HTTPS domain. Keep the server running. If reverse proxying, route all requests including /matchmake, /health and WebSocket upgrade paths to Node and preserve the Host, Upgrade and Connection headers. Use TLS and allow long-lived connections. A static upload alone cannot run a race. Do not use a Cloud workspace preview for sharing with friends.

Each car starts with 100 HP. Impacts and attacks cost HP. Below 55 HP the engine smokes. Below 35 HP the rear diffuser hangs loose. At zero the car is wrecked for two seconds and returns with 60 HP. Use Repair to restore full health immediately.

The finish camera tracks a rolling lap after your time is recorded. Skip fast-forwards remaining local bots. Online, skip follows unfinished racers and Next driver cycles between them.

**Two networks.** Both drivers open the same deployed client URL, select Start engine and choose names and cars in their garages. Driver one selects Create room, sets laps, course and optional bots, and creates the room. Share the six-character code shown beside the copy icon. Driver two selects Join by code, chooses a car, types the code and clicks Join. Both click Ready up. The host clicks Start race. Quick join instead matches open public lobbies and creates one when needed. Host settings on a new public lobby default to Breakwater, 3 laps, no bots on a fresh visit.

The server accepts up to eight human seats. Bot fill is limited by remaining grid space. In-progress joins are rejected. A dropped connection has a 30-second reservation after disconnect detection. Leave the tab open to reconnect. Reloading loses its in-memory token. Intentional leaving transfers host to a connected human. Session state is memory-only. One server instance is required. Rooms are for friends, with no accounts, durable results or public moderation. Do not enable TEST_RATE on a public host.

## Source and checks

- src/shared.ts contains tuning, arc-length tracks, handling and AI line following.
- src/simulation.ts runs shared race rules and server.ts handles multiplayer transport. Two fixed 60 Hz steps per 30 Hz update, with 15 Hz race snapshots. Local games sample the fixed-step simulation between snapshots. For online play src/main.ts predicts the local car and advances remote cars to the same display time.
- src/combat.ts simulates projectiles and traps. src/effects.ts draws pickups, lights, tyres and impacts. Run `npm run physics` and `npm run laps` for offline checks.
- src/view.ts builds one Babylon scene per selected course. src/scenery.ts batches roadside decorations and animates wildlife. src/audio.ts handles Web Audio. tools/ contains the Blender authoring scripts with local staging paths, which are not needed for builds.
- See [verification](VERIFY.md) and [asset ledger](public/CREDITS.txt).

## Mouse and racing classes

Hold left mouse to accelerate, right mouse to brake or reverse. Drag sideways from the press point for analog steering. Release to centre. Middle click fires the first available power, Shift + middle click fires behind. Keyboard steering overrides mouse movement. Garage previews are capped at 30 fps. Adaptive resolution starts enabled on fine-pointer devices unless a saved setting overrides it.

Use the Class button in the garage to cycle Open, S, A and B. Open accepts any car. S includes F1 and Bajra Turbo, A includes Porsche, 911 Circuit RS and the police SUV, B includes Ciaz, Ciaz Touring and Fortuner. The two tuned variants use existing models with new aero kits. The server applies the host's class to bots and validates incoming players. Deploy the matching server with the client.

## Sketchfab car importer

Use Node 22+ and Blender 4.3 on a developer computer. Keep the API token in a private shell environment as SKETCHFAB_TOKEN. Never prefix it with VITE_ or commit a token. Search and review the results before importing. Check authorship and rights on the model page. Only downloadable CC0 or CC BY 4.0 embedded GLBs under 32 MiB are accepted.

```sh
node tools/sketchfab.mjs search "sports coupe"
node tools/sketchfab.mjs import MODEL_UID "Garage name" 0 180
```

The final two arguments are a reference profile (0 sports, 1 sedan, 2 SUV, 5 pursuit SUV) and rotation in Blender degrees (0, 90, 180 or 270 so the nose faces -Y). Imported cars inherit the reference physics and class. Review fit, orientation and materials in the garage, then run npm run check, npm run physics, npm run laps and npm run build. Generic imports have static wheels until separate pivots are authored. Include the model, src/imported.json and credits in the same commit.

## Race graphics

In Settings, choose High or Ultra for both **Dynamic sky** and **God rays**. Medium uses animated clouds without shafts. Low uses the static panorama. Switching off Dynamic sky also turns off God rays. Sun shafts sample the main camera's image on daylight tracks and Inferno Rift. They stay off at night and on Glacier Crown.

**Shadows** uses a car-following filtered shadow map (1024, 1536 or 2048 pixels on Medium, High or Ultra). The **Particles** switch controls tyre mist, rain spray, desert dust, snow and embers alongside combat effects. Nearby roadside meshes reuse GPU instance buffers. Cloud noise, particle sprites and water normals are generated on canvas at scene creation.

## Circuits and live events

The circuit screen shows the line, the green start marker and total race distance. The in-race map draws the completed part of the current lap in orange, with a heading arrow and live conditions. Nitro and Shield have independent countdown bars. The nine circuits use individual colour grades. A 70-second weather cycle follows the race clock and eases under cover. Weather and destruction are visual and leave the handling rules unchanged.

The eight original maps include a lit 220 m tunnel. Breakwater Run, Red Mesa Relay, Mumbai Switchback and Inferno Rift feature a giant ape and a horned, plated creature fighting around a collapsing tower near the first 390 m. Waterfalls appear on Breakwater, Red Mesa, Pinecrest, Mumbai and Glacier. Inferno has lava falls. Apricot Hill retains its imported geometry.

Run `node --import tsx tests/environment.ts` to check weather ranges, tunnel transitions and jump clearances.

## Blender circuit scenery

Each circuit loads one Blender pack from `public/circuits`. Gateways, landmarks, illuminated safety rails and markers are GPU-instanced from `src/circuits.json`. The road and collision data stay in `src/shared.ts`. High texture filtering selects the 2048 × 2048 pavement on the eight generated routes. Apricot Hill keeps its imported surface.

Rebuild from the project root with Blender 4.3 and the project dependencies installed.

```sh
node --import tsx tools/circuit-data.ts
blender -b -P tools/circuits.py
blender -b -P tools/asphalt.py
node --import tsx tests/circuits.ts
npm run build
```

The default editable output is the sibling folder `Blender-Tracks`. Set `RIOT_BLEND` to change this before rebuilding. Regeneration replaces those scenes. Each scene includes the linked scenery and a reference alignment ribbon. The runtime adds sky, race surface, existing terrain, cars, weather and effects. The clearance check samples exported vertices against the drivable corridor, including asymmetric shoulders and nearby hairpins.
