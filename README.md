# pyroskim-flight

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/mroisxyz/pyroskim-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/mroisxyz/pyroskim-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**PYROSKIM** is an offline WebGL2 aerial wildfire firefighting and storm-operations flight simulator built in vanilla ES modules with zero external libraries and zero network requests. Skim glacial alpine lakes to fill your internal water ballast tanks, feel the weight shift alter stall speed and turn authority, battle thermal wildfire updrafts and monsoon crosswind shear, unleash cascading retardant drops across spreading 3D forest blazes, and bring your aircraft home onto PAPI-lit mountain and coastal runways.

## Highlights

- **4 Original Airframes**: `CL-740 Cinderhawk` (amphibious twin-turboprop water bomber), `K-18 Galekestrel` (STOL alpine bush scout), `A-92 Thundercrest` (twin-boom jet-assisted super-tanker), and `V-45 Fjordvanguard` (all-weather maritime SAR & IFR storm specialist).
- **12 Campaign Sorties & 4 Weather Conditions**: Golden Hour Wildfire, Alpine Dawn Mist, Monsoon Night Storm, and Twilight Approach across wildfire suppression, canyon firebreak corridors, storm rescue drops, and graded runway landings.
- **Custom WebGL2 Photorealistic Pipeline**: Real-time 2048px PCF directional shadow mapping, raymarched Perlin-Worley volumetric clouds with storm lightning, Beer-Lambert ocean/lake depth with Fresnel sky reflections, triplanar PBR mountain terrain with burn scars, Cook-Torrance GGX aircraft shading, 3D volumetric fire/smoke/water-drop/rain particles, and 2-pass HDR bloom with ACES Filmic tone mapping.
- **True 3D Cockpit & Aviation HUD**: Braced 3D canopy frame with live-rendered glowing 6-pack instruments, central MFD thermal/terrain radar, PAPI glideslope guidance, and procedural Web Audio engine/cockpit acoustics.

## Run it

```sh
node serve.ts
# Open http://localhost:8080 in desktop Chrome or Edge

# Build deterministic dossier into out/
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

- `W / S` or `Arrow Up / Down` — Pitch down / up (or Mouse Yoke toggle with `M`)
- `A / D` or `Arrow Left / Right` — Roll left / right
- `Q / E` — Rudder yaw left / right
- `Shift / Ctrl` (or `R / F`) — Throttle up / down
- `Space` or `Left Click` — Release water / fire-retardant drop
- `G` — Toggle landing gear & lake scoop doors
- `B` — Toggle flaps / airbrake
- `C` — Cycle cameras (Chase / True 3D Cockpit / Orbit)

---

<sub>Entered on [make.fun](https://make.fun/?ref=jhbwqchj&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
