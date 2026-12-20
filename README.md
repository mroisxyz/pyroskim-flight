# pyroskim-flight

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/mroisxyz/pyroskim-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/mroisxyz/pyroskim-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**PYROSKIM** — *every ton you scoop makes her heavier* — is an offline WebGL2 aerial wildfire firefighting and storm-operations flight simulator built in vanilla ES modules with zero external libraries and zero network requests. Skim Mirror Caldera Lake to pack tons of water ballast into your belly tanks, feel the live mass shift push up your stall speed and turn radius, make timed mid-sortie `[1]` vs `[2]` pilot calls under wind shifts and flooded-runway squalls, manage real 6-part airframe damage, and bring your aircraft home onto PAPI-lit alpine and coastal strips.

## Highlights

- **1,440 Flights (24 Campaign Sorties × 6 Airframes × 5 Light/Weather Presets × 2 Wind Regimes)**:
  - **6 Original PBR Airframes**: `CL-740 Cinderhawk` (amphibious twin-turboprop water bomber), `K-18 Galekestrel` (STOL alpine bush scout), `A-92 Thundercrest` (twin-boom super tanker), `V-45 Fjordvanguard` (all-weather maritime SAR & IFR storm specialist), `D-64 Ashhound` (forestry twin-radial bush tanker), and `S-110 Ridgewing` (swept-wing 12-ton turbofan heavy air tanker).
  - **6 Alpine & Coastal Airfields**: `Kestrel Fire Base (RWY 09/27)`, `Glacier Ridge Strip (RWY 36/18)`, `Stormwatch Coastal Pier (RWY 06/24)`, `Timberline Spur (RWY 03/21)`, `Ashcanyon Outpost (RWY 11/29)`, and `Mirror Dock Water Strip (W-01)` plotted on a live color-zoned Caldera topographic chart.
  - **5 Weather/Light Presets × 2 Wind Regimes**: Golden Hour Wildfire, Alpine Dawn, Monsoon Storm (with forked lightning & driving rain), Twilight Approach, and Dry Lightning Night across Steady Valley & Gusting Foehn winds.
- **Weight-Shifting Aerodynamics, Side-Profile CG Cutaway & 8-Part Airframe Damage**: Dynamic water ballast shifts gross mass, CG, and stall speed in real time (`STALL 71 -> 56 KT` on retardant release, climbing `+420 FPM`). Per-part damage across `ENG L`, `ENG R`, `L WNG`, `R WNG`, `TAIL`, `FLAPS`, `GEAR`, and `SCOOP` produces authentic roll pull, flap-drag shifts, thrust caps, and live top-down schematic telemetry.
- **Advancing Fire/Squall Front Clock & Live Mid-Sortie `[1]` / `[2]` Tactical Calls**: Race a ticking crown fire advancing on Mirror Lake Village or a monsoon squall closing Runway 06, making timed operational calls under fuel, heat, and 54% wet-braking constraints.
- **24 Hangar Refits, Fleet Part Borrowing, 36 Medals & Airmanship Streak**: Spend sortie purse credits on 24 workshop upgrades or borrow donor parts across the 6-aircraft fleet on a 3-aircraft Kestrel apron with mechanics and tow tractor.
- **Lit 7-Gauge Analog Flight Deck & Sculpted Walnut/Brass Cockpit**: Backlit 7-gauge console + rolling vertical SPEED/ALT tapes + 8 dynamic annunciators in chase & storm views, plus a braced 3D canopy cockpit with warm walnut & brass 6-pack, clipped kneeboard checklist, spinning twin props, windscreen thermal crack, graduated Throttle/Flaps/Drop levers, and stitched-leather gloved aviator hands gripping the moving yoke.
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
