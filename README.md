# pyroskim-flight

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/mroisxyz/pyroskim-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/mroisxyz/pyroskim-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**PYROSKIM** — *every ton you scoop makes her heavier* — is an offline WebGL2 aerial wildfire firefighting and storm-operations flight simulator built in vanilla ES modules with zero external libraries and zero network requests. Skim Mirror Caldera Lake to pack tons of water ballast into your belly tanks, feel the live mass shift push up your stall speed and turn radius, make timed mid-sortie `[1]` vs `[2]` pilot calls under wind shifts and flooded-runway squalls, manage real 6-part airframe damage, and bring your aircraft home onto PAPI-lit alpine and coastal strips.

## Highlights

- **384 Flights (24 Campaign Sorties × 4 Airframes × 4 Weathers)**:
  - **4 Original PBR Airframes**: `CL-740 Cinderhawk` (amphibious twin-turboprop water bomber), `K-18 Galekestrel` (STOL alpine bush scout), `A-92 Thundercrest` (twin-boom super tanker), and `V-45 Fjordvanguard` (all-weather maritime SAR & IFR storm specialist).
  - **4 Weather & Time Conditions**: Golden Hour Wildfire, Alpine Dawn Mist, Monsoon Night Storm (with lightning & slanted rain), and Twilight Approach.
- **Weight-Shifting Aerodynamics & 6-Part Airframe Damage**: Dynamic water ballast shifts gross mass, inertia, and stall speed in real time (`STALL 71 -> 56 KT` on retardant release). Individual damage across `ENG`, `L WNG`, `R WNG`, `TAIL`, `GEAR`, and `SCOOP` produces authentic asymmetric roll pull, slower pitch authority, thrust caps, and live top-down schematic telemetry.
- **Live Mid-Sortie `[1]` / `[2]` Tactical Decisions**: Timed operational dilemmas mid-flight — press a low hot ridge drop to save town vs dump ballast and divert to Runway 09, or commit to a flooded 54%-brake monsoon pier vs burn reserve fuel to hold and divert.
- **18 Hangar Refits, 30 Medals & Airmanship Streak**: Spend sortie purse credits on workshop upgrades (Ceramic Fire Shield, Dual Ram Scoops, Wide Phos-Chek Nozzles, STOL Slotted Flaps, Storm De-Icing Boots, Wingtip Fuel Bladders, and more) on an open 3D dual-aircraft fleet apron.
- **Lit 7-Gauge Analog Flight Deck & True 3D Cockpit**: Backlit tactile 6-pack + RPM/°C console with live annunciators and throttle/flaps/water levers in chase & storm views, plus a true 3D braced cockpit with gloved pilot hands gripping the moving yoke, warm-brass analog gauges, spinning twin props, and thermal/ILS radar MFD.
- **Custom WebGL2 Pipeline**: Real-time 2048px PCF directional shadow mapping, raymarched Perlin-Worley volumetric clouds with storm lightning, Beer-Lambert ocean/lake depth with Fresnel sky reflections, triplanar PBR alpine terrain with emerald pines & autumn larches, Mirror Lake Village cabins, Cook-Torrance GGX aircraft shading, 3D fire/smoke/water/rain particles, and 2-pass HDR bloom with ACES Filmic tone mapping.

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
- `1 / 2` — Answer live mid-sortie tactical pilot call
- `G` — Toggle landing gear & lake scoop doors
- `B` — Toggle flaps / airbrake
- `C` — Cycle cameras (Chase / True 3D Cockpit / Orbit)

---

<sub>Entered on [make.fun](https://make.fun/?ref=jhbwqchj&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
