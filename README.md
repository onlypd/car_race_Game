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

The garage has 13 vehicles. Bajra Turbo is a lightweight three-wheel auto with the strongest launch. Veloce V12, M Touring and Carrera Club have distinct bodywork, trim, gearing and handling. Mumbai Switchback is a tight city course with tricolour gateways and chai stalls. Glacier Crown and Inferno Rift feature ice and lava, mountain roads and flying dragons. All eight circuits have ramps and portrait billboards.

### Vehicle weights

Slot 13 is the Porsche 911 Carrera 4S by [Lionsharp Studios](https://sketchfab.com/3d-models/d01b254483794de3819786d93e0e1ebf), adapted from the supplied Blender archive under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Its in-game settings use 1,465 kg and 297 km/h for the 991-generation AWD coupe. See public/CREDITS.txt and tools/porsche.py for adaptation details.

The other 11 cars are original Blender designs. Their in-game masses use published curb weights of comparable production vehicles. Where a reference lists a range, the table identifies the chosen end. These are gameplay references, not measurements of the fictional cars. Engine performance and grip remain arcade tuning. Bajra Turbo keeps its existing model and 920 kg game setting.

|Car|Mass (kg)|Reference|
|---|---:|---|
|Kestrel S|1,270|[Toyota 86, second generation, low end](https://en.wikipedia.org/wiki/Toyota_86)|
|Vector LX|990|[Mazda MX-5 ND1, 1.5 manual](https://en.wikipedia.org/wiki/Mazda_MX-5_\(ND\))|
|Baron V8|1,922|[Dodge Challenger SRT Demon, 2018](https://en.wikipedia.org/wiki/Dodge_Challenger_\(2008\))|
|Rook 440|1,583|[Ford Mustang, sixth generation, low end](https://en.wikipedia.org/wiki/Ford_Mustang_\(sixth_generation\))|
|Terra RS|1,280|[Toyota GR Yaris, high end](https://en.wikipedia.org/wiki/Toyota_GR_Yaris)|
|Kodiak X|1,510|[Subaru WRX, second standalone generation, low end](https://en.wikipedia.org/wiki/Subaru_WRX)|
|Siren GT|1,565|[Ferrari 458](https://en.wikipedia.org/wiki/Ferrari_458)|
|Nova R|1,419|[McLaren 720S Coupé](https://en.wikipedia.org/wiki/McLaren_720S)|
|Veloce V12|1,731|[Lamborghini Aventador LP 700-4, European with fluids](https://en.wikipedia.org/wiki/Lamborghini_Aventador)|
|M Touring|1,605|[BMW M3 E90 manual sedan](https://en.wikipedia.org/wiki/BMW_M3)|
|Carrera Club|1,450|[Porsche 911 992 GT3, European specification](https://en.wikipedia.org/wiki/Porsche_911_\(992\))|

Run `blender -b -t 3 -P tools/fleet.py` to rebuild the 11 cars. The generator skips slot 8. Match dimensions in `src/shared.ts` to the generator profiles when changing body sizes.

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
