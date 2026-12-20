// Twelve original campaign sorties, live wildfire spread/suppression, tactical approach gates,
// and radio ATC mission directives for PYROSKIM.

import { clamp, createRng, v3Len, v3Sub } from './math.js';
import { AIRFIELDS, LAKE_ZONE } from './terrain.js';

export const CAMPAIGN_SORTIES = [
  {
    id: 'pinecrest-blaze',
    number: '01',
    name: 'Pinecrest Wildfire',
    type: 'WILDFIRE OPS',
    weather: 'golden',
    airframe: 'cinderhawk',
    difficulty: 'STANDARD',
    brief: 'Scoop Mirror Caldera Lake and extinguish the spreading Pinecrest timber fire before it crosses the valley.',
    spawnMode: 'air',
    spawnPos: [65, 118, -40],
    spawnYaw: 0.42,
    spawnSpeed: 122,
    targetAirfield: 'kestrel',
    fires: [
      { x: 175, z: -265, radius: 44, intensity: 1.0 },
      { x: 248, z: -320, radius: 46, intensity: 1.0 },
      { x: 138, z: -355, radius: 38, intensity: 0.92 },
      { x: 295, z: -245, radius: 40, intensity: 0.88 },
    ],
    gates: [
      { x: 145, y: 122, z: -235, yaw: 0.22, label: 'DROP LINE ALPHA' },
      { x: 235, y: 136, z: -375, yaw: -0.55, label: 'RIDGE EXIT' },
      { x: -100, y: 42, z: -280, yaw: 3.14, label: 'SCOOP CORRIDOR' },
    ],
  },
  {
    id: 'alpine-dawn-ils',
    number: '02',
    name: 'Kestrel Dawn Approach',
    type: 'IFR LANDING',
    weather: 'dawn',
    airframe: 'cinderhawk',
    difficulty: 'STANDARD',
    brief: 'Thread the misty valley approach gates onto Kestrel Fire Base RWY 09 and log an S-rank touchdown.',
    spawnMode: 'air',
    spawnPos: [-640, 128, 480],
    spawnYaw: Math.PI * 0.5,
    spawnSpeed: 108,
    targetAirfield: 'kestrel',
    fires: [],
    gates: [
      { x: -420, y: 78, z: 480, yaw: Math.PI * 0.5, label: 'ILS OUTER' },
      { x: -240, y: 40, z: 480, yaw: Math.PI * 0.5, label: 'RWY 09 FINAL' },
    ],
  },
  {
    id: 'monsoon-watch',
    number: '03',
    name: 'Stormwatch Monsoon Relief',
    type: 'STORM RESCUE',
    weather: 'storm',
    airframe: 'fjordvanguard',
    difficulty: 'VETERAN',
    brief: 'Fly through coastal lightning shear, drop emergency beacons over Stormwatch Bay, and land RWY 06.',
    spawnMode: 'air',
    spawnPos: [-960, 96, -340],
    spawnYaw: 2.74,
    spawnSpeed: 138,
    targetAirfield: 'stormwatch',
    fires: [
      { x: -645, z: 32, radius: 28, intensity: 0.90 },
    ],
    gates: [
      { x: -852, y: 54, z: -48, yaw: 2.65, label: 'BEACON DROP' },
      { x: -792, y: 34, z: 62, yaw: 2.55, label: 'RWY 06 FINAL' },
    ],
  },
  {
    id: 'caldera-firebreak',
    number: '04',
    name: 'Caldera Crown Firebreak',
    type: 'WILDFIRE OPS',
    weather: 'twilight',
    airframe: 'thundercrest',
    difficulty: 'HARD',
    brief: 'Deploy heavy retardant lines across five high-elevation crown fires under fading dusk skies.',
    spawnMode: 'air',
    spawnPos: [-80, 155, 220],
    spawnYaw: 0.55,
    spawnSpeed: 152,
    targetAirfield: 'kestrel',
    fires: [
      { x: 190, z: -160, radius: 48, intensity: 1.0 },
      { x: 280, z: -260, radius: 50, intensity: 1.0 },
      { x: 350, z: -360, radius: 46, intensity: 1.0 },
      { x: 140, z: -410, radius: 42, intensity: 0.9 },
      { x: 420, z: -220, radius: 44, intensity: 0.95 },
    ],
    gates: [
      { x: 220, y: 145, z: -200, yaw: 0.45, label: 'TANKER RUN 1' },
      { x: 340, y: 162, z: -350, yaw: 0.25, label: 'TANKER RUN 2' },
    ],
  },
  {
    id: 'kestrel-canyon-run',
    number: '05',
    name: 'Galekestrel Canyon Thread',
    type: 'CANYON OPS',
    weather: 'golden',
    airframe: 'galekestrel',
    difficulty: 'STANDARD',
    brief: 'Carve low through the alpine gorge in the agile STOL scout, dousing spot fires along the river bend.',
    spawnMode: 'air',
    spawnPos: [-420, 74, -220],
    spawnYaw: 1.12,
    spawnSpeed: 112,
    targetAirfield: 'glacier',
    fires: [
      { x: 60, z: -420, radius: 36, intensity: 0.9 },
      { x: 240, z: -480, radius: 38, intensity: 0.95 },
    ],
    gates: [
      { x: -160, y: 44, z: -260, yaw: 1.25, label: 'GORGE ENTRY' },
      { x: 120, y: 88, z: -420, yaw: 0.95, label: 'TIMBER BEND' },
      { x: 560, y: 78, z: -320, yaw: 0.0, label: 'GLACIER STRIP' },
    ],
  },
  {
    id: 'mirror-lake-qualification',
    number: '06',
    name: 'Mirror Lake Skim Drill',
    type: 'SCOOP DRILL',
    weather: 'dawn',
    airframe: 'cinderhawk',
    difficulty: 'STANDARD',
    brief: 'Touch the hull onto Mirror Caldera Lake at 85 KT, scoop to 100% ballast, and climb clear over the north peaks.',
    spawnMode: 'air',
    spawnPos: [-115, 58, 120],
    spawnYaw: 0.0,
    spawnSpeed: 98,
    targetAirfield: 'kestrel',
    fires: [
      { x: 230, z: -280, radius: 42, intensity: 0.85 },
    ],
    gates: [
      { x: -115, y: 18, z: -180, yaw: 0.0, label: 'SCOOP TOUCH' },
      { x: -115, y: 20, z: -430, yaw: 0.0, label: 'PULL-UP GATE' },
    ],
  },
  {
    id: 'glacier-medevac',
    number: '07',
    name: 'Glacier Strip Medevac',
    type: 'IFR LANDING',
    weather: 'dawn',
    airframe: 'galekestrel',
    difficulty: 'HARD',
    brief: 'Depart Kestrel Base, climb over the smoke deck, and execute a short-field STOL landing at Glacier Ridge.',
    spawnMode: 'runway',
    spawnPos: [-140, 20.1, 480],
    spawnYaw: Math.PI * 0.5,
    spawnSpeed: 0,
    targetAirfield: 'glacier',
    fires: [
      { x: 260, z: -240, radius: 38, intensity: 0.7 },
    ],
    gates: [
      { x: 280, y: 115, z: 180, yaw: 0.4, label: 'CLIMB OUT' },
      { x: 560, y: 95, z: -220, yaw: 0.0, label: 'GLACIER FINAL' },
    ],
  },
  {
    id: 'lighthouse-squall',
    number: '08',
    name: 'Lighthouse Squall Patrol',
    type: 'STORM RESCUE',
    weather: 'storm',
    airframe: 'fjordvanguard',
    difficulty: 'VETERAN',
    brief: 'Navigate gale-force gusts around the Stormwatch Lighthouse and recover safely onto the flooded coastal strip.',
    spawnMode: 'air',
    spawnPos: [-1120, 110, 420],
    spawnYaw: 0.15,
    spawnSpeed: 136,
    targetAirfield: 'stormwatch',
    fires: [
      { x: -910, z: -110, radius: 32, intensity: 0.85 },
    ],
    gates: [
      { x: -1010, y: 66, z: -150, yaw: 0.55, label: 'LIGHTHOUSE PASS' },
      { x: -760, y: 42, z: -40, yaw: 2.95, label: 'PIER APPROACH' },
    ],
  },
  {
    id: 'ember-ridge-night',
    number: '09',
    name: 'Night Ember Containment',
    type: 'WILDFIRE OPS',
    weather: 'twilight',
    airframe: 'cinderhawk',
    difficulty: 'HARD',
    brief: 'Fly night-vision thermal sweeps over Pinecrest Ridge, riding wildfire updrafts to quench active crown blazes.',
    spawnMode: 'air',
    spawnPos: [-10, 125, 110],
    spawnYaw: 0.35,
    spawnSpeed: 120,
    targetAirfield: 'kestrel',
    fires: [
      { x: 205, z: -240, radius: 44, intensity: 1.0 },
      { x: 285, z: -315, radius: 46, intensity: 1.0 },
      { x: 165, z: -355, radius: 40, intensity: 0.95 },
    ],
    gates: [
      { x: 225, y: 128, z: -260, yaw: 0.28, label: 'NIGHT DROP' },
    ],
  },
  {
    id: 'super-tanker-salvo',
    number: '10',
    name: 'Thundercrest Heavy Salvo',
    type: 'WILDFIRE OPS',
    weather: 'golden',
    airframe: 'thundercrest',
    difficulty: 'HARD',
    brief: 'Fly the A-92 at full 9.4-ton ballast weight across six blazing sectors and manage stall margins in tight turns.',
    spawnMode: 'air',
    spawnPos: [40, 152, 80],
    spawnYaw: 0.38,
    spawnSpeed: 158,
    targetAirfield: 'kestrel',
    fires: [
      { x: 185, z: -195, radius: 46, intensity: 1.0 },
      { x: 255, z: -265, radius: 48, intensity: 1.0 },
      { x: 335, z: -335, radius: 46, intensity: 1.0 },
      { x: 295, z: -175, radius: 42, intensity: 0.9 },
    ],
    gates: [
      { x: 210, y: 138, z: -215, yaw: 0.42, label: 'SALVO ENTRY' },
      { x: 325, y: 150, z: -325, yaw: 0.42, label: 'SALVO EXIT' },
    ],
  },
  {
    id: 'fjord-crosswind-check',
    number: '11',
    name: 'Crosswind Checkride',
    type: 'IFR LANDING',
    weather: 'storm',
    airframe: 'galekestrel',
    difficulty: 'VETERAN',
    brief: 'Crab into 26-knot monsoon crosswinds and kick straight right before touchdown at Kestrel Fire Base.',
    spawnMode: 'air',
    spawnPos: [-690, 134, 480],
    spawnYaw: Math.PI * 0.5,
    spawnSpeed: 102,
    targetAirfield: 'kestrel',
    fires: [],
    gates: [
      { x: -460, y: 82, z: 480, yaw: Math.PI * 0.5, label: 'CROSSWIND OUTER' },
      { x: -260, y: 48, z: 480, yaw: Math.PI * 0.5, label: 'THRESHOLD 09' },
    ],
  },
  {
    id: 'alpine-grand-sortie',
    number: '12',
    name: 'Operation Ashfall Finale',
    type: 'WILDFIRE OPS',
    weather: 'twilight',
    airframe: 'thundercrest',
    difficulty: 'ACE',
    brief: 'Full-scale multi-front wildfire containment across Pinecrest & North Basin followed by twilight landing at Kestrel.',
    spawnMode: 'air',
    spawnPos: [-40, 148, 160],
    spawnYaw: 0.44,
    spawnSpeed: 148,
    targetAirfield: 'kestrel',
    fires: [
      { x: 195, z: -210, radius: 48, intensity: 1.0 },
      { x: 270, z: -290, radius: 50, intensity: 1.0 },
      { x: 350, z: -230, radius: 44, intensity: 1.0 },
      { x: 155, z: -360, radius: 44, intensity: 0.95 },
      { x: 310, z: -410, radius: 46, intensity: 0.95 },
    ],
    gates: [
      { x: 215, y: 136, z: -230, yaw: 0.42, label: 'SECTOR ALPHA' },
      { x: 320, y: 152, z: -380, yaw: -0.35, label: 'SECTOR BRAVO' },
    ],
  },
  {
    id: 'timber-town-shield',
    number: '13',
    name: 'Timber Town Fireline',
    type: 'TOWN DEFENSE',
    weather: 'golden',
    airframe: 'cinderhawk',
    difficulty: 'HARD',
    brief: 'Lay a red retardant perimeter directly uphill of Mirror Lake Village before crown embers jump the cedar roofs.',
    spawnMode: 'air',
    spawnPos: [-40, 118, 95],
    spawnYaw: 0.22,
    spawnSpeed: 120,
    targetAirfield: 'kestrel',
    fires: [
      { x: 155, z: -210, radius: 44, intensity: 1.0 },
      { x: 225, z: -285, radius: 46, intensity: 0.95 },
    ],
    gates: [{ x: 150, y: 112, z: -190, yaw: 0.25, label: 'VILLAGE SHIELD' }],
  },
  {
    id: 'double-scoop-relay',
    number: '14',
    name: 'Double-Scoop Express',
    type: 'SCOOP DRILL',
    weather: 'golden',
    airframe: 'cinderhawk',
    difficulty: 'STANDARD',
    brief: 'Two back-to-back Mirror Lake hydroplane scoops and ridge drops under 4 minutes with tight ballast climb margins.',
    spawnMode: 'air',
    spawnPos: [-115, 48, 110],
    spawnYaw: 0.0,
    spawnSpeed: 96,
    targetAirfield: 'kestrel',
    fires: [
      { x: 215, z: -250, radius: 45, intensity: 1.0 },
      { x: 270, z: -330, radius: 45, intensity: 1.0 },
    ],
    gates: [{ x: -115, y: 16, z: -260, yaw: 0.0, label: 'LAKE SKIM 1' }],
  },
  {
    id: 'ridge-rotor-medevac',
    number: '15',
    name: 'Rotor Wind Smokejumper Lift',
    type: 'CANYON OPS',
    weather: 'dawn',
    airframe: 'galekestrel',
    difficulty: 'HARD',
    brief: 'Slip under lee-side mountain rotor gusts to deliver medical flares and touch down on Glacier Strip RWY 36.',
    spawnMode: 'air',
    spawnPos: [140, 110, 120],
    spawnYaw: 0.45,
    spawnSpeed: 108,
    targetAirfield: 'glacier',
    fires: [{ x: 310, z: -240, radius: 36, intensity: 0.8 }],
    gates: [{ x: 560, y: 74, z: -260, yaw: 0.0, label: 'GLACIER FINAL' }],
  },
  {
    id: 'squall-ferry-bingo',
    number: '16',
    name: 'Bingo Fuel Storm Ferry',
    type: 'STORM RESCUE',
    weather: 'storm',
    airframe: 'fjordvanguard',
    difficulty: 'VETERAN',
    brief: 'Bring a damaged tanker home across monsoon headwinds on 24% fuel — throttle discipline decides survival.',
    spawnMode: 'air',
    spawnPos: [-980, 116, -340],
    spawnYaw: 2.65,
    spawnSpeed: 132,
    targetAirfield: 'stormwatch',
    fires: [],
    gates: [{ x: -810, y: 42, z: 20, yaw: 2.55, label: 'RWY 06 BINGO' }],
  },
  {
    id: 'heavy-drop-canyon',
    number: '17',
    name: 'Super-Tanker Gorge Line',
    type: 'WILDFIRE OPS',
    weather: 'golden',
    airframe: 'thundercrest',
    difficulty: 'HARD',
    brief: 'Thread the A-92 at 26 tons gross weight down the smoke-choked canyon and surge clear right after release.',
    spawnMode: 'air',
    spawnPos: [-60, 142, 40],
    spawnYaw: 0.36,
    spawnSpeed: 156,
    targetAirfield: 'kestrel',
    fires: [
      { x: 185, z: -245, radius: 48, intensity: 1.0 },
      { x: 280, z: -340, radius: 48, intensity: 1.0 },
    ],
    gates: [{ x: 205, y: 132, z: -265, yaw: 0.35, label: 'GORGE DROP' }],
  },
  {
    id: 'dawn-inversion-ils',
    number: '18',
    name: 'Glacier Mist ILS Run',
    type: 'IFR LANDING',
    weather: 'dawn',
    airframe: 'fjordvanguard',
    difficulty: 'STANDARD',
    brief: 'Fly the valley cloud deck solely by glowing 6-pack HSI & PAPI glideslope onto Kestrel Fire Base RWY 09.',
    spawnMode: 'air',
    spawnPos: [-660, 122, 480],
    spawnYaw: Math.PI * 0.5,
    spawnSpeed: 112,
    targetAirfield: 'kestrel',
    fires: [],
    gates: [{ x: -240, y: 40, z: 480, yaw: Math.PI * 0.5, label: 'PAPI GATE 09' }],
  },
  {
    id: 'night-beacon-drop',
    number: '19',
    name: 'Lighthouse Distress Flare',
    type: 'STORM RESCUE',
    weather: 'storm',
    airframe: 'fjordvanguard',
    difficulty: 'VETERAN',
    brief: 'Circle Stormwatch Lighthouse in driving rain, mark the shoal vessel, and land wet on Stormwatch Pier.',
    spawnMode: 'air',
    spawnPos: [-1060, 92, -320],
    spawnYaw: 2.7,
    spawnSpeed: 130,
    targetAirfield: 'stormwatch',
    fires: [{ x: -645, z: 32, radius: 28, intensity: 0.85 }],
    gates: [{ x: -960, y: 58, z: -135, yaw: 2.6, label: 'BEACON PASS' }],
  },
  {
    id: 'twilight-crown-wall',
    number: '20',
    name: 'Dusk Crown Fire Wall',
    type: 'TOWN DEFENSE',
    weather: 'twilight',
    airframe: 'cinderhawk',
    difficulty: 'HARD',
    brief: 'Four linked ridge fires glow vivid amber under twilight skies; extinguish three sectors before fuel hits bingo.',
    spawnMode: 'air',
    spawnPos: [30, 134, -40],
    spawnYaw: 0.32,
    spawnSpeed: 122,
    targetAirfield: 'kestrel',
    fires: [
      { x: 175, z: -265, radius: 44, intensity: 1.0 },
      { x: 255, z: -325, radius: 46, intensity: 1.0 },
      { x: 315, z: -240, radius: 40, intensity: 0.95 },
    ],
    gates: [{ x: 190, y: 122, z: -255, yaw: 0.30, label: 'DUSK DROP' }],
  },
  {
    id: 'stol-short-field',
    number: '21',
    name: 'STOL Short-Field Mastery',
    type: 'IFR LANDING',
    weather: 'golden',
    airframe: 'galekestrel',
    difficulty: 'STANDARD',
    brief: 'Full flaps, 58 KT on the numbers, touch within 60 m of Glacier Strip threshold and stop before midfield.',
    spawnMode: 'air',
    spawnPos: [560, 118, -110],
    spawnYaw: 0.0,
    spawnSpeed: 84,
    targetAirfield: 'glacier',
    fires: [],
    gates: [{ x: 560, y: 66, z: -310, yaw: 0.0, label: 'STOL THRESHOLD' }],
  },
  {
    id: 'thermal-climb-test',
    number: '22',
    name: 'Pyrocumulus Climb Out',
    type: 'WILDFIRE OPS',
    weather: 'golden',
    airframe: 'thundercrest',
    difficulty: 'ACE',
    brief: 'Surf intense +1,200 FPM wildfire convection updrafts without overheating engines or stalling heavy wings.',
    spawnMode: 'air',
    spawnPos: [70, 128, -80],
    spawnYaw: 0.28,
    spawnSpeed: 146,
    targetAirfield: 'kestrel',
    fires: [
      { x: 185, z: -250, radius: 48, intensity: 1.0 },
      { x: 265, z: -310, radius: 48, intensity: 1.0 },
    ],
    gates: [{ x: 215, y: 148, z: -280, yaw: 0.28, label: 'THERMAL CORE' }],
  },
  {
    id: 'monsoon-crosswind-ace',
    number: '23',
    name: 'Typhoon Pier Recovery',
    type: 'STORM RESCUE',
    weather: 'storm',
    airframe: 'galekestrel',
    difficulty: 'ACE',
    brief: 'Hold 14-degree crab angle into 32 KT coastal shear and execute a clean single-wheel wet touchdown on RWY 06.',
    spawnMode: 'air',
    spawnPos: [-920, 88, -210],
    spawnYaw: 2.66,
    spawnSpeed: 96,
    targetAirfield: 'stormwatch',
    fires: [],
    gates: [{ x: -792, y: 34, z: 62, yaw: 2.55, label: 'TYPHOON FINAL' }],
  },
  {
    id: 'grand-alpine-triathlon',
    number: '24',
    name: 'Grand Alpine Master Sortie',
    type: 'TOWN DEFENSE',
    weather: 'twilight',
    airframe: 'cinderhawk',
    difficulty: 'ACE',
    brief: 'Scoop Mirror Lake, extinguish Pinecrest Blaze, survive mid-sortie wind shift call, and butter RWY 09 at dusk.',
    spawnMode: 'air',
    spawnPos: [-115, 76, -40],
    spawnYaw: 0.14,
    spawnSpeed: 118,
    targetAirfield: 'kestrel',
    fires: [
      { x: 175, z: -265, radius: 46, intensity: 1.0 },
      { x: 255, z: -325, radius: 48, intensity: 1.0 },
      { x: 145, z: -350, radius: 42, intensity: 0.95 },
    ],
    gates: [
      { x: -115, y: 20, z: -280, yaw: 0.0, label: 'SCOOP RUN' },
      { x: 175, y: 122, z: -260, yaw: 0.35, label: 'DROP ALPHA' },
    ],
  },
];

export class MissionDirector {
  constructor() {
    this.sortie = CAMPAIGN_SORTIES[0];
    this.fires = [];
    this.gates = [];
    this.score = 0;
    this.elapsed = 0;
    this.gatesCleared = 0;
    this.containmentPct = 0;
    this.initialFireTotal = 1;
    this.radioLog = 'KESTREL OPS: CLEARED FOR RIDGE APPROACH · CHECK WATER BALLAST';
    this.radioTimer = 0;
    this.completed = false;
    this.targetAirfield = AIRFIELDS[0];
    this.rng = createRng(101);
  }

  loadSortie(sortieId, terrain, seed = 1) {
    this.sortie = CAMPAIGN_SORTIES.find((s) => s.id === sortieId) || CAMPAIGN_SORTIES[0];
    this.rng = createRng(seed * 97 + 13);
    this.score = 0;
    this.elapsed = 0;
    this.gatesCleared = 0;
    this.completed = false;
    this.targetAirfield = AIRFIELDS.find((a) => a.id === this.sortie.targetAirfield) || AIRFIELDS[0];

    this.fires = this.sortie.fires.map((f, idx) => ({
      id: idx,
      x: f.x,
      y: terrain.getHeight(f.x, f.z),
      z: f.z,
      radius: f.radius,
      intensity: f.intensity,
      burnScar: f.intensity,
      steamTimer: 0,
    }));

    this.initialFireTotal = Math.max(0.01, this.fires.reduce((s, f) => s + f.intensity, 0));
    this.containmentPct = this.fires.length === 0 ? 100 : 0;

    this.gates = this.sortie.gates.map((g, idx) => ({
      id: idx,
      x: g.x,
      y: g.y,
      z: g.z,
      yaw: g.yaw,
      radius: 26,
      label: g.label,
      cleared: false,
    }));

    this.setRadio(`KESTREL OPS: SORTIE ${this.sortie.number} "${this.sortie.name.toUpperCase()}" · ${this.sortie.type}`);
    return this.sortie;
  }

  setRadio(msg) {
    this.radioLog = msg;
    this.radioTimer = 6.5;
  }

  update(dt, flight, damageSystem, particles) {
    this.elapsed += dt;
    if (this.radioTimer > 0) this.radioTimer -= dt;

    // 1. Check tactical corridor gate passage
    for (let i = 0; i < this.gates.length; i++) {
      const g = this.gates[i];
      if (g.cleared) continue;
      const d = v3Len(v3Sub(flight.pos, [g.x, g.y, g.z]));
      if (d < g.radius + 7) {
        g.cleared = true;
        this.gatesCleared += 1;
        this.score += 350;
        this.setRadio(`ATC: GATE "${g.label}" CLEARED (+350 PTS)`);
      }
    }

    // 2. Apply water/retardant drop suppression onto nearby wildfire cells
    if (flight.dropping) {
      const dropImpactX = flight.pos[0] + flight.vel[0] * 0.95;
      const dropImpactZ = flight.pos[2] + flight.vel[2] * 0.95;
      let hitAny = false;
      for (let i = 0; i < this.fires.length; i++) {
        const f = this.fires[i];
        if (f.intensity <= 0.01) continue;
        const dist = Math.hypot(dropImpactX - f.x, dropImpactZ - f.z);
        if (dist < f.radius * 1.85) {
          const hitWeight = clamp(1 - dist / (f.radius * 1.85), 0.15, 1.0);
          const before = f.intensity;
          f.intensity = Math.max(0, f.intensity - dt * hitWeight * 0.68);
          f.steamTimer = 2.8;
          hitAny = true;
          this.score += Math.round((before - f.intensity) * 900);
          if (before > 0.02 && f.intensity <= 0.02) {
            damageSystem.totalFiresSuppressed += 1;
            this.score += 650;
            this.setRadio(`FIRE BOSS: SECTOR ${i + 1} EXTINGUISHED · DIRECT RETARDANT HIT!`);
          }
          if (particles) {
            particles.emitSteamBurst(f.x + (this.rng() - 0.5) * 18, f.y + 4, f.z + (this.rng() - 0.5) * 18);
          }
        }
      }
      if (hitAny && this.radioTimer <= 0) {
        this.setRadio('FIRE BOSS: DIRECT HIT ON RIDGE FRONT — KEEP THE LINE STEADY!');
      }
    }

    // 3. Slow organic wildfire flare-up if left untended + update containment %
    let remaining = 0;
    for (let i = 0; i < this.fires.length; i++) {
      const f = this.fires[i];
      if (f.steamTimer > 0) f.steamTimer = Math.max(0, f.steamTimer - dt);
      if (f.intensity > 0.04) {
        f.intensity = clamp(f.intensity + dt * 0.004, 0, 1.08);
        f.burnScar = Math.max(f.burnScar, f.intensity);
      }
      remaining += f.intensity;
    }

    if (this.fires.length > 0) {
      this.containmentPct = Math.round(clamp((1 - remaining / this.initialFireTotal) * 100, 0, 100));
    } else {
      this.containmentPct = 100;
    }

    // 4. Lake scooping callout
    if (flight.scooping && this.radioTimer <= 0) {
      this.setRadio(`SCOOP ACTIVE · MIRROR LAKE BALLAST ${Math.round(flight.waterFill * 100)}%`);
    }

    // 5. Check mission completion (containment >= 85% or all gates cleared + safe runway touchdown)
    const objectivesDone = this.fires.length > 0 ? this.containmentPct >= 85 : this.gatesCleared >= this.gates.length;
    if (objectivesDone && flight.onGround && flight.airspeedKnots < 24 && !this.completed && this.elapsed > 4) {
      this.completed = true;
      this.score += 1200;
      this.setRadio(`SORTIE ${this.sortie.number} COMPLETE · MISSION ACCOMPLISHED!`);
    }
  }

  getActiveObjective(flight) {
    if (this.fires.length > 0 && this.containmentPct < 85) {
      if (flight.waterFill < 0.14) {
        return {
          kind: 'scoop',
          label: `SCOOP ${LAKE_ZONE.name.toUpperCase()}`,
          pos: [LAKE_ZONE.cx, 12, LAKE_ZONE.cz],
        };
      }
      // Find strongest active fire cell
      let hottest = null;
      for (const f of this.fires) {
        if (f.intensity > 0.05 && (!hottest || f.intensity > hottest.intensity)) hottest = f;
      }
      if (hottest) {
        return {
          kind: 'fire',
          label: `DROP ON RIDGE FIRE (${this.containmentPct}% CONTAINED)`,
          pos: [hottest.x, hottest.y + 38, hottest.z],
        };
      }
    }
    const nextGate = this.gates.find((g) => !g.cleared);
    if (nextGate) {
      return {
        kind: 'gate',
        label: `FLY GATE: ${nextGate.label}`,
        pos: [nextGate.x, nextGate.y, nextGate.z],
      };
    }
    return {
      kind: 'land',
      label: `LAND ${this.targetAirfield.name.toUpperCase()} (${this.targetAirfield.code})`,
      pos: [this.targetAirfield.x, this.targetAirfield.elevation + 6, this.targetAirfield.z],
    };
  }
}
