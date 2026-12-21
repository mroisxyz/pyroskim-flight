// Four original airframe specifications and detailed procedural PBR 3D mesh builders for PYROSKIM.
// Local aircraft coordinates: -Z forward (nose), +X right wing, +Y up.

import { v3Cross, v3Normalize, v3Sub } from './math.js';

export const AIRFRAMES = [
  {
    id: 'cinderhawk',
    code: 'CL-740',
    name: 'Cinderhawk',
    role: 'Amphibious Water Bomber',
    tagline: 'Twin-turboprop flying-boat hull built for high-volume lake skimming and ridge drops.',
    layout: 'amphib',
    dryMassKg: 11200,
    maxWaterKg: 6200,
    maxFuelKg: 2400,
    maxThrustN: 58000,
    wingAreaM2: 64,
    cruiseKnots: 132,
    stallKnotsEmpty: 56,
    stallKnotsFull: 74,
    maxKnots: 192,
    rollRate: 1.55,
    pitchRate: 1.15,
    yawRate: 0.65,
    canScoop: true,
    dropRatePerSec: 0.42,
    hullStrength: 1.15,
    engineType: 'twin-prop',
    propOffsets: [[-3.1, 1.38, -2.1], [3.1, 1.38, -2.1]],
    dropBayOffset: [0, -0.75, 0.35],
    wingtipOffsets: [[-10.4, 1.55, 0.2], [10.4, 1.55, 0.2]],
    primaryColor: [0.82, 0.13, 0.10],    // Deep vermilion fire-bomber red
    secondaryColor: [0.91, 0.88, 0.80],  // Crisp aviation cream fuselage
    accentColor: [0.98, 0.72, 0.10],     // High-vis rescue amber
    trimColor: [0.11, 0.13, 0.17],       // Dark charcoal anti-glare & de-ice boots
    stats: { capacity: 92, speed: 68, agility: 74, rugged: 94 },
  },
  {
    id: 'galekestrel',
    code: 'K-18',
    name: 'Galekestrel',
    role: 'Alpine STOL Scout & Dropper',
    tagline: 'Nimble single-prop mountain bush plane for narrow canyons and steep glacial strips.',
    layout: 'stol',
    dryMassKg: 3800,
    maxWaterKg: 2600,
    maxFuelKg: 1400,
    maxThrustN: 26500,
    wingAreaM2: 34,
    cruiseKnots: 118,
    stallKnotsEmpty: 44,
    stallKnotsFull: 58,
    maxKnots: 174,
    rollRate: 2.15,
    pitchRate: 1.48,
    yawRate: 0.88,
    canScoop: true,
    dropRatePerSec: 0.55,
    hullStrength: 0.95,
    engineType: 'single-prop',
    propOffsets: [[0, 0.28, -5.05]],
    dropBayOffset: [0, -0.58, 0.25],
    wingtipOffsets: [[-8.1, 1.32, 0.1], [8.1, 1.32, 0.1]],
    primaryColor: [0.12, 0.36, 0.72],    // Alpine cobalt blue
    secondaryColor: [0.94, 0.94, 0.92],  // Glacier white
    accentColor: [0.98, 0.42, 0.10],     // International rescue orange
    trimColor: [0.16, 0.18, 0.22],
    stats: { capacity: 54, speed: 62, agility: 96, rugged: 80 },
  },
  {
    id: 'thundercrest',
    code: 'A-92',
    name: 'Thundercrest',
    role: 'Twin-Boom Super Tanker',
    tagline: 'Jet-assisted twin-boom heavy air tanker delivering sweeping firebreak curtains.',
    layout: 'twinboom',
    dryMassKg: 16800,
    maxWaterKg: 9400,
    maxFuelKg: 3600,
    maxThrustN: 96000,
    wingAreaM2: 82,
    cruiseKnots: 168,
    stallKnotsEmpty: 66,
    stallKnotsFull: 86,
    maxKnots: 238,
    rollRate: 1.35,
    pitchRate: 1.05,
    yawRate: 0.58,
    canScoop: true,
    dropRatePerSec: 0.35,
    hullStrength: 1.25,
    engineType: 'twin-jetprop',
    propOffsets: [[-3.7, 0.72, -2.6], [3.7, 0.72, -2.6]],
    dropBayOffset: [0, -0.82, 0.4],
    wingtipOffsets: [[-11.8, 0.95, 0.5], [11.8, 0.95, 0.5]],
    primaryColor: [0.24, 0.28, 0.34],    // Titanium storm slate
    secondaryColor: [0.92, 0.34, 0.08],  // Blazing tanker orange
    accentColor: [0.96, 0.80, 0.18],     // Hazard gold
    trimColor: [0.10, 0.12, 0.15],
    stats: { capacity: 100, speed: 94, agility: 64, rugged: 96 },
  },
  {
    id: 'fjordvanguard',
    code: 'V-45',
    name: 'Fjordvanguard',
    role: 'All-Weather Storm SAR',
    tagline: 'Twin-engine T-tail maritime patrol and crosswind IFR specialist with searchlight.',
    layout: 'sar',
    dryMassKg: 8900,
    maxWaterKg: 4200,
    maxFuelKg: 3200,
    maxThrustN: 56000,
    wingAreaM2: 52,
    cruiseKnots: 154,
    stallKnotsEmpty: 54,
    stallKnotsFull: 68,
    maxKnots: 218,
    rollRate: 1.78,
    pitchRate: 1.30,
    yawRate: 0.85,
    canScoop: true,
    dropRatePerSec: 0.48,
    hullStrength: 1.20,
    engineType: 'twin-prop',
    propOffsets: [[-2.75, 0.42, -2.45], [2.75, 0.42, -2.45]],
    dropBayOffset: [0, -0.68, 0.2],
    wingtipOffsets: [[-9.4, 0.65, 0.35], [9.4, 0.65, 0.35]],
    primaryColor: [0.92, 0.94, 0.96],    // Coast-guard white
    secondaryColor: [0.88, 0.14, 0.18],  // Rescue crimson stripes
    accentColor: [0.12, 0.68, 0.88],     // SAR cyan beacon trim
    trimColor: [0.14, 0.18, 0.24],
    stats: { capacity: 70, speed: 86, agility: 84, rugged: 92 },
  },
  {
    id: 'ashhound',
    code: 'D-64',
    name: 'Ashhound',
    role: 'Forestry Radial Foam Tanker',
    tagline: 'Strut-braced twin-radial bush tanker built for steep smokejump canyons and short gravel strips.',
    layout: 'radial',
    dryMassKg: 6400,
    maxWaterKg: 3800,
    maxFuelKg: 2100,
    maxThrustN: 42000,
    wingAreaM2: 46,
    cruiseKnots: 126,
    stallKnotsEmpty: 47,
    stallKnotsFull: 62,
    maxKnots: 182,
    rollRate: 1.88,
    pitchRate: 1.38,
    yawRate: 0.82,
    canScoop: true,
    dropRatePerSec: 0.50,
    hullStrength: 1.18,
    engineType: 'twin-prop',
    propOffsets: [[-2.6, 0.92, -2.25], [2.6, 0.92, -2.25]],
    dropBayOffset: [0, -0.68, 0.25],
    wingtipOffsets: [[-9.2, 1.45, 0.15], [9.2, 1.45, 0.15]],
    primaryColor: [0.16, 0.36, 0.22],    // Forestry pine emerald
    secondaryColor: [0.94, 0.90, 0.80],  // Warm expedition cream
    accentColor: [0.94, 0.44, 0.10],     // Smokejumper orange
    trimColor: [0.13, 0.14, 0.16],
    stats: { capacity: 64, speed: 66, agility: 88, rugged: 95 },
  },
  {
    id: 'ridgewing',
    code: 'S-110',
    name: 'Ridgewing',
    role: 'Swept-Wing Jet Super Tanker',
    tagline: 'Twin-turbofan heavy retardant jet capable of laying 12-ton firebreaks at 260 KT.',
    layout: 'jettanker',
    dryMassKg: 21400,
    maxWaterKg: 12000,
    maxFuelKg: 4800,
    maxThrustN: 138000,
    wingAreaM2: 94,
    cruiseKnots: 196,
    stallKnotsEmpty: 72,
    stallKnotsFull: 94,
    maxKnots: 268,
    rollRate: 1.42,
    pitchRate: 1.12,
    yawRate: 0.62,
    canScoop: false,
    dropRatePerSec: 0.32,
    hullStrength: 1.30,
    engineType: 'twin-jet',
    propOffsets: [[-4.2, -0.05, -1.8], [4.2, -0.05, -1.8]],
    dropBayOffset: [0, -0.95, 0.5],
    wingtipOffsets: [[-13.4, 0.85, 2.2], [13.4, 0.85, 2.2]],
    primaryColor: [0.76, 0.80, 0.85],    // Brushed titanium aluminum
    secondaryColor: [0.86, 0.15, 0.12],  // Heavy tanker vermilion
    accentColor: [0.98, 0.76, 0.14],     // High-vis tail stripe
    trimColor: [0.12, 0.14, 0.18],
    stats: { capacity: 100, speed: 100, agility: 60, rugged: 98 },
  },
];

export function getAirframeById(id) {
  return AIRFRAMES.find((a) => a.id === id) || AIRFRAMES[0];
}

// Procedural geometry accumulator: pos(3), normal(3), color(3), mat(3: metallic, roughness, emissive)
export class MeshBuilder {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.colors = [];
    this.materials = [];
    this.indices = [];
  }

  addQuad(a, b, c, d, color, mat = [0.2, 0.4, 0], smoothNormals = null) {
    const base = this.positions.length / 3;
    const n = v3Normalize(v3Cross(v3Sub(b, a), v3Sub(c, a)));
    const pts = [a, b, c, d];
    for (let i = 0; i < 4; i++) {
      const p = pts[i];
      const ni = smoothNormals ? smoothNormals[i] : n;
      this.positions.push(p[0], p[1], p[2]);
      this.normals.push(ni[0], ni[1], ni[2]);
      this.colors.push(color[0], color[1], color[2]);
      this.materials.push(mat[0], mat[1], mat[2]);
    }
    this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  addTri(a, b, c, color, mat = [0.2, 0.4, 0]) {
    const base = this.positions.length / 3;
    const n = v3Normalize(v3Cross(v3Sub(b, a), v3Sub(c, a)));
    const pts = [a, b, c];
    for (let i = 0; i < 3; i++) {
      const p = pts[i];
      this.positions.push(p[0], p[1], p[2]);
      this.normals.push(n[0], n[1], n[2]);
      this.colors.push(color[0], color[1], color[2]);
      this.materials.push(mat[0], mat[1], mat[2]);
    }
    this.indices.push(base, base + 1, base + 2);
  }

  addBox(cx, cy, cz, sx, sy, sz, color, mat = [0.2, 0.4, 0], rotZ = 0, rotX = 0) {
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const czr = Math.cos(rotZ), szr = Math.sin(rotZ);
    const cxr = Math.cos(rotX), sxr = Math.sin(rotX);
    const xf = (x, y, z) => {
      const y1 = y * cxr - z * sxr;
      const z1 = y * sxr + z * cxr;
      const x2 = x * czr - y1 * szr;
      const y2 = x * szr + y1 * czr;
      return [cx + x2, cy + y2, cz + z1];
    };
    const v = [
      xf(-hx, -hy, -hz), xf(hx, -hy, -hz), xf(hx, hy, -hz), xf(-hx, hy, -hz),
      xf(-hx, -hy,  hz), xf(hx, -hy,  hz), xf(hx, hy,  hz), xf(-hx, hy,  hz),
    ];
    this.addQuad(v[0], v[3], v[2], v[1], color, mat); // -Z
    this.addQuad(v[4], v[5], v[6], v[7], color, mat); // +Z
    this.addQuad(v[0], v[4], v[7], v[3], color, mat); // -X
    this.addQuad(v[1], v[2], v[6], v[5], color, mat); // +X
    this.addQuad(v[3], v[7], v[6], v[2], color, mat); // +Y
    this.addQuad(v[0], v[1], v[5], v[4], color, mat); // -Y
  }

  /**
   * Loft a smooth multi-station fuselage or nacelle along Z.
   * Each station: { z, rx, ry, yOff, keelFlat, color, mat }
   */
  addLoftZ(stations, segments = 14) {
    const rings = [];
    for (let s = 0; s < stations.length; s++) {
      const st = stations[s];
      const ring = [];
      for (let i = 0; i < segments; i++) {
        const ang = (i / segments) * Math.PI * 2;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        let x = ca * st.rx;
        let y = sa * st.ry;
        // Boat-hull V-chine for amphibious hull bottom
        if (st.keelFlat && sa < -0.15) {
          y = (-0.15 - Math.abs(ca) * 0.22 - (1 - Math.abs(ca)) * 0.72) * st.ry;
        }
        ring.push([x + (st.xOff || 0), y + (st.yOff || 0), st.z]);
      }
      rings.push(ring);
    }

    for (let s = 0; s < stations.length - 1; s++) {
      const r0 = rings[s];
      const r1 = rings[s + 1];
      const color = stations[s].color;
      const mat = stations[s].mat || [0.32, 0.34, 0];
      for (let i = 0; i < segments; i++) {
        const j = (i + 1) % segments;
        const a = r0[i], b = r0[j], c = r1[j], d = r1[i];
        const st0 = stations[s], st1 = stations[s + 1];
        const nA = v3Normalize([a[0] - (st0.xOff || 0), a[1] - (st0.yOff || 0), 0]);
        const nB = v3Normalize([b[0] - (st0.xOff || 0), b[1] - (st0.yOff || 0), 0]);
        const nC = v3Normalize([c[0] - (st1.xOff || 0), c[1] - (st1.yOff || 0), 0]);
        const nD = v3Normalize([d[0] - (st1.xOff || 0), d[1] - (st1.yOff || 0), 0]);
        this.addQuad(a, d, c, b, color, mat, [nA, nD, nC, nB]);
      }
    }
  }

  /**
   * Build a tapered airfoil wing or tail fin spanning along X from x0 to x1.
   */
  addAirfoilSpan(x0, x1, y0, y1, zLead0, zLead1, chord0, chord1, thick0, thick1, color, mat = [0.25, 0.36, 0]) {
    // 6-point streamlined airfoil cross-section
    const profile = [
      [0.0, 0.0],
      [0.22, 0.56],
      [0.62, 0.42],
      [1.0, 0.02],
      [0.58, -0.32],
      [0.18, -0.36],
    ];
    const r0 = profile.map(([u, v]) => [x0, y0 + v * thick0, zLead0 + u * chord0]);
    const r1 = profile.map(([u, v]) => [x1, y1 + v * thick1, zLead1 + u * chord1]);
    const n = profile.length;
    const flip = x1 < x0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (flip) {
        this.addQuad(r0[j], r1[j], r1[i], r0[i], color, mat);
      } else {
        this.addQuad(r0[i], r1[i], r1[j], r0[j], color, mat);
      }
    }
    // Cap wingtip
    for (let i = 1; i < n - 1; i++) {
      if (flip) {
        this.addTri(r1[0], r1[i + 1], r1[i], color, mat);
      } else {
        this.addTri(r1[0], r1[i], r1[i + 1], color, mat);
      }
    }
  }

  /**
   * Build a vertical tail stabilizer fin spanning vertically from y0 to y1 at xOff.
   */
  addVerticalFin(xOff, y0, y1, zLead0, zLead1, chord0, chord1, thick0, thick1, color, mat = [0.28, 0.35, 0]) {
    const profile = [
      [0.0, 0.0],
      [0.25, 0.5],
      [0.68, 0.34],
      [1.0, 0.0],
      [0.68, -0.34],
      [0.25, -0.5],
    ];
    const r0 = profile.map(([u, v]) => [xOff + v * thick0, y0, zLead0 + u * chord0]);
    const r1 = profile.map(([u, v]) => [xOff + v * thick1, y1, zLead1 + u * chord1]);
    const n = profile.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      this.addQuad(r0[i], r0[j], r1[j], r1[i], color, mat);
    }
    for (let i = 1; i < n - 1; i++) {
      this.addTri(r1[0], r1[i], r1[i + 1], color, mat);
    }
  }

  addCylinderZ(cx, cy, z0, z1, r0, r1, color, mat = [0.4, 0.3, 0], segs = 12) {
    this.addLoftZ([
      { z: z0, rx: 0.001, ry: 0.001, xOff: cx, yOff: cy, color, mat },
      { z: z0, rx: r0, ry: r0, xOff: cx, yOff: cy, color, mat },
      { z: z1, rx: r1, ry: r1, xOff: cx, yOff: cy, color, mat },
      { z: z1, rx: 0.001, ry: 0.001, xOff: cx, yOff: cy, color, mat },
    ], segs);
  }

  addDiscZ(cx, cy, z, radius, color, mat = [0.1, 0.2, 0.25], segs = 20) {
    const center = [cx, cy, z];
    const ring = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      ring.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, z]);
    }
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      this.addTri(center, ring[i], ring[j], color, mat);
      this.addTri(center, ring[j], ring[i], color, mat);
    }
  }

  finalize() {
    return {
      positions: new Float32Array(this.positions),
      normals: new Float32Array(this.normals),
      colors: new Float32Array(this.colors),
      materials: new Float32Array(this.materials),
      indices: new Uint32Array(this.indices),
    };
  }
}

/**
 * Construct full PBR 3D geometry for any of the 4 airframes:
 * returns { body, props, gear } so landing gear retracts and propellers spin smoothly.
 */
export function buildAirframeMeshes(spec) {
  const body = new MeshBuilder();
  const gear = new MeshBuilder();
  const props = new MeshBuilder();

  const cPrim = spec.primaryColor;
  const cSec = spec.secondaryColor;
  const cAcc = spec.accentColor;
  const cTrim = spec.trimColor;
  const cGlass = [0.12, 0.24, 0.34];
  const cGlowCockpit = [0.22, 0.92, 0.72]; // Lit cockpit avionics glare visible from outside!
  const cMetal = [0.76, 0.80, 0.84];
  const cTire = [0.09, 0.09, 0.10];

  const mPaint = [0.30, 0.32, 0];
  const mMetal = [0.82, 0.24, 0];
  const mGlass = [0.92, 0.08, 0.06];
  const mGlow = [0.0, 0.3, 2.2];
  const mNavRed = [0.0, 0.2, 3.8];
  const mNavGreen = [0.0, 0.2, 3.8];
  const mNavWhite = [0.0, 0.2, 4.4];

  if (spec.layout === 'amphib') {
    // CL-740 CINDERHAWK: Amphibious flying-boat hull, high wing, wingtip pontoons, twin nacelles
    body.addLoftZ([
      { z: -6.4, rx: 0.02, ry: 0.02, yOff: 0.12, color: cTrim, mat: mPaint },
      { z: -5.8, rx: 0.56, ry: 0.52, yOff: 0.14, keelFlat: true, color: cTrim, mat: mPaint },
      { z: -4.4, rx: 0.96, ry: 0.92, yOff: 0.16, keelFlat: true, color: cSec, mat: mPaint },
      { z: -2.4, rx: 1.18, ry: 1.24, yOff: 0.28, keelFlat: true, color: cSec, mat: mPaint },
      { z:  0.8, rx: 1.20, ry: 1.26, yOff: 0.24, keelFlat: true, color: cPrim, mat: mPaint },
      { z:  3.6, rx: 0.92, ry: 0.95, yOff: 0.34, keelFlat: false, color: cPrim, mat: mPaint },
      { z:  6.4, rx: 0.48, ry: 0.54, yOff: 0.58, keelFlat: false, color: cSec, mat: mPaint },
      { z:  8.4, rx: 0.18, ry: 0.28, yOff: 0.80, keelFlat: false, color: cPrim, mat: mPaint },
      { z:  8.7, rx: 0.02, ry: 0.02, yOff: 0.82, color: cPrim, mat: mPaint },
    ], 16);

    // High-vis yellow rescue stripe along hull flanks + water bomb bay doors underneath
    body.addBox(0, -0.78, 0.35, 1.38, 0.22, 3.2, cTrim, mMetal);
    body.addBox(-1.14, 0.15, -0.3, 0.12, 0.26, 6.2, cAcc, mPaint);
    body.addBox( 1.14, 0.15, -0.3, 0.12, 0.26, 6.2, cAcc, mPaint);

    // Cockpit raised greenhouse canopy + glowing avionics dash visible inside
    body.addBox(0, 1.08, -3.15, 1.62, 0.58, 1.95, cGlass, mGlass, 0, -0.18);
    body.addBox(0, 0.98, -3.55, 1.18, 0.24, 0.35, cGlowCockpit, mGlow);
    body.addBox(-0.80, 1.08, -3.1, 0.10, 0.62, 1.85, cTrim, mMetal);
    body.addBox( 0.80, 1.08, -3.1, 0.10, 0.62, 1.85, cTrim, mMetal);
    body.addBox( 0.00, 1.12, -3.95, 0.08, 0.54, 0.12, cTrim, mMetal);

    // High parasol main wings (span 20.8m) with dark leading-edge de-ice boots, crimson tips & bold livery stripes!
    body.addAirfoilSpan(-0.9, -7.8, 1.44, 1.54, -1.35, -1.0, 2.75, 2.15, 0.44, 0.32, cSec, mPaint);
    body.addAirfoilSpan(-7.8, -10.4, 1.54, 1.58, -1.0, -0.72, 2.15, 1.35, 0.32, 0.18, cPrim, mPaint);
    body.addAirfoilSpan( 0.9,  7.8, 1.44, 1.54, -1.35, -1.0, 2.75, 2.15, 0.44, 0.32, cSec, mPaint);
    body.addAirfoilSpan( 7.8,  10.4, 1.54, 1.58, -1.0, -0.72, 2.15, 1.35, 0.32, 0.18, cPrim, mPaint);
    // Bold contrasting top-wing registration bands & charcoal leading-edge boots so wings look handcrafted & crisp!
    body.addBox(-5.1, 1.72, -0.15, 1.15, 0.06, 2.15, cPrim, mPaint);
    body.addBox( 5.1, 1.72, -0.15, 1.15, 0.06, 2.15, cPrim, mPaint);
    body.addBox(-5.1, 1.73, -0.15, 0.36, 0.07, 2.18, cAcc, mPaint);
    body.addBox( 5.1, 1.73, -0.15, 0.36, 0.07, 2.18, cAcc, mPaint);
    body.addBox(-5.6, 1.50, -1.24, 9.2, 0.22, 0.24, cTrim, mMetal);
    body.addBox( 5.6, 1.50, -1.24, 9.2, 0.22, 0.24, cTrim, mMetal);
    body.addBox(0, 1.46, 0.05, 2.1, 0.42, 2.75, cPrim, mPaint); // Center wing box fairing

    // Wingtip amphibious stabilizing floats/pontoons
    for (const s of [-1, 1]) {
      body.addCylinderZ(s * 7.6, 0.22, -1.65, 1.85, 0.36, 0.24, cAcc, mPaint, 10);
      body.addBox(s * 7.6, 0.88, -0.35, 0.14, 1.15, 0.32, cTrim, mMetal);
      body.addBox(s * 7.6, 0.88,  0.55, 0.14, 1.15, 0.32, cTrim, mMetal);
    }

    // Twin high-mounted turboprop engine nacelles + exhaust stacks
    for (const [px, py, pz] of spec.propOffsets) {
      body.addCylinderZ(px, py, pz + 0.1, pz + 2.8, 0.48, 0.34, cPrim, mPaint, 12);
      body.addCylinderZ(px, py - 0.14, pz + 0.2, pz + 1.1, 0.32, 0.28, cTrim, mMetal, 10);
      body.addCylinderZ(px, py, pz - 0.35, pz + 0.12, 0.05, 0.24, cMetal, mMetal, 10);
    }

    // Tall cruciform tail with mid-mounted horizontal stabilizer
    body.addVerticalFin(0, 0.85, 4.45, 5.5, 7.1, 2.85, 1.55, 0.32, 0.16, cPrim, mPaint);
    body.addAirfoilSpan(0, -3.9, 2.45, 2.48, 6.25, 6.85, 1.85, 1.12, 0.22, 0.12, cAcc, mPaint);
    body.addAirfoilSpan(0,  3.9, 2.45, 2.48, 6.25, 6.85, 1.85, 1.12, 0.22, 0.12, cAcc, mPaint);
  } else if (spec.layout === 'stol') {
    // K-18 GALEKESTREL: Nimble STOL alpine bush/scout with strut-braced high wing & oversized floats/wheels
    body.addLoftZ([
      { z: -4.9, rx: 0.02, ry: 0.02, yOff: 0.28, color: cTrim, mat: mMetal },
      { z: -4.5, rx: 0.56, ry: 0.58, yOff: 0.28, color: cPrim, mat: mPaint },
      { z: -2.9, rx: 0.78, ry: 0.88, yOff: 0.32, color: cSec, mat: mPaint },
      { z: -0.6, rx: 0.86, ry: 0.96, yOff: 0.30, color: cSec, mat: mPaint },
      { z:  2.2, rx: 0.62, ry: 0.72, yOff: 0.34, color: cPrim, mat: mPaint },
      { z:  5.4, rx: 0.22, ry: 0.36, yOff: 0.44, color: cPrim, mat: mPaint },
      { z:  6.4, rx: 0.02, ry: 0.02, yOff: 0.46, color: cAcc, mat: mPaint },
    ], 14);
    body.addBox(0, -0.52, 0.1, 1.05, 0.34, 2.4, cAcc, mPaint); // Belly retardant tank pod
    body.addBox(0, 0.86, -1.75, 1.38, 0.58, 1.9, cGlass, mGlass, 0, -0.14);
    body.addBox(0, 0.72, -2.15, 0.96, 0.20, 0.32, cGlowCockpit, mGlow);
    body.addAirfoilSpan(-0.6, -8.1, 1.26, 1.34, -1.1, -0.85, 2.15, 1.55, 0.34, 0.20, cSec, mPaint);
    body.addAirfoilSpan( 0.6,  8.1, 1.26, 1.34, -1.1, -0.85, 2.15, 1.55, 0.34, 0.20, cSec, mPaint);
    body.addBox(-5.6, 1.30, 0.0, 2.2, 0.36, 1.8, cAcc, mPaint);
    body.addBox( 5.6, 1.30, 0.0, 2.2, 0.36, 1.8, cAcc, mPaint);
    for (const s of [-1, 1]) {
      body.addBox(s * 2.4, 0.58, -0.1, 3.6, 0.10, 0.16, cTrim, mMetal, s * 0.38);
    }
    body.addVerticalFin(0, 0.5, 2.95, 4.2, 5.4, 2.0, 1.05, 0.22, 0.12, cAcc, mPaint);
    body.addAirfoilSpan(0, -3.0, 0.55, 0.55, 4.7, 5.1, 1.4, 0.88, 0.18, 0.10, cPrim, mPaint);
    body.addAirfoilSpan(0,  3.0, 0.55, 0.55, 4.7, 5.1, 1.4, 0.88, 0.18, 0.10, cPrim, mPaint);
    body.addCylinderZ(0, 0.28, -5.28, -4.85, 0.04, 0.24, cMetal, mMetal, 10);
  } else if (spec.layout === 'twinboom') {
    // A-92 THUNDERCREST: Heavy twin-boom super-tanker with twin tails & jet-assisted pods
    body.addLoftZ([
      { z: -6.8, rx: 0.02, ry: 0.02, yOff: 0.2, color: cTrim, mat: mMetal },
      { z: -5.9, rx: 0.72, ry: 0.64, yOff: 0.2, color: cPrim, mat: mPaint },
      { z: -3.2, rx: 1.35, ry: 1.32, yOff: 0.26, color: cPrim, mat: mPaint },
      { z:  1.8, rx: 1.38, ry: 1.34, yOff: 0.24, color: cSec, mat: mPaint },
      { z:  4.2, rx: 0.82, ry: 0.80, yOff: 0.35, color: cPrim, mat: mPaint },
      { z:  5.0, rx: 0.02, ry: 0.02, yOff: 0.42, color: cPrim, mat: mPaint },
    ], 16);
    body.addBox(0, -0.78, 0.2, 1.75, 0.42, 4.4, cSec, mPaint); // Giant retardant tank belly
    body.addBox(0, 1.18, -3.55, 1.72, 0.62, 2.2, cGlass, mGlass, 0, -0.2);
    body.addBox(0, 1.04, -4.05, 1.24, 0.24, 0.36, cGlowCockpit, mGlow);
    // Swept heavy main wings (23.6m span)
    body.addAirfoilSpan(-1.2, -11.8, 0.78, 0.98, -1.6, -0.4, 3.3, 1.75, 0.50, 0.22, cPrim, mPaint);
    body.addAirfoilSpan( 1.2,  11.8, 0.78, 0.98, -1.6, -0.4, 3.3, 1.75, 0.50, 0.22, cPrim, mPaint);
    body.addBox(-8.5, 0.92, 0.05, 3.6, 0.38, 2.2, cSec, mPaint);
    body.addBox( 8.5, 0.92, 0.05, 3.6, 0.38, 2.2, cSec, mPaint);
    // Twin tail booms + twin vertical fins + high connecting bridge elevator
    for (const s of [-1, 1]) {
      const bx = s * 3.7;
      body.addCylinderZ(bx, 0.72, -2.5, 7.9, 0.52, 0.26, cPrim, mPaint, 12);
      body.addCylinderZ(bx, 0.72, -3.0, -2.45, 0.06, 0.28, cMetal, mMetal, 10);
      // Auxiliary jet booster pods outboard of booms
      body.addCylinderZ(s * 6.4, 0.28, -1.6, 1.4, 0.36, 0.30, cTrim, mMetal, 10);
      body.addDiscZ(s * 6.4, 0.28, 1.42, 0.24, [1.0, 0.52, 0.14], [0, 0.2, 3.2], 12);
      body.addVerticalFin(bx, 0.8, 3.9, 5.4, 6.8, 2.45, 1.35, 0.26, 0.14, cSec, mPaint);
    }
    body.addAirfoilSpan(-3.7, 3.7, 3.25, 3.25, 6.1, 6.1, 1.65, 1.65, 0.20, 0.20, cAcc, mPaint);
  } else if (spec.layout === 'sar') {
    // V-45 FJORDVANGUARD: Sleek twin-engine T-tail maritime storm SAR interceptor
    body.addLoftZ([
      { z: -6.5, rx: 0.02, ry: 0.02, yOff: 0.16, color: cTrim, mat: mMetal },
      { z: -5.6, rx: 0.62, ry: 0.58, yOff: 0.18, color: cTrim, mat: mPaint },
      { z: -3.4, rx: 1.05, ry: 1.04, yOff: 0.26, color: cPrim, mat: mPaint },
      { z:  1.2, rx: 1.08, ry: 1.08, yOff: 0.24, color: cPrim, mat: mPaint },
      { z:  4.6, rx: 0.64, ry: 0.70, yOff: 0.36, color: cSec, mat: mPaint },
      { z:  7.8, rx: 0.24, ry: 0.34, yOff: 0.60, color: cSec, mat: mPaint },
      { z:  8.3, rx: 0.02, ry: 0.02, yOff: 0.64, color: cSec, mat: mPaint },
    ], 16);
    // Ventral maritime radar radome + high-vis coast-guard stripes
    body.addCylinderZ(0, -0.78, -2.5, 0.2, 0.44, 0.42, cTrim, mMetal, 10);
    body.addBox(-1.02, 0.22, -0.5, 0.12, 0.28, 6.4, cSec, mPaint);
    body.addBox( 1.02, 0.22, -0.5, 0.12, 0.28, 6.4, cSec, mPaint);
    body.addBox(0, 1.02, -3.45, 1.54, 0.56, 2.1, cGlass, mGlass, 0, -0.18);
    body.addBox(0, 0.88, -3.95, 1.10, 0.22, 0.34, [0.16, 0.85, 1.0], mGlow);
    // Low-mid swept wings + dark leading-edge de-ice boots + high-vis coast-guard stripes + twin nacelles
    body.addAirfoilSpan(-0.95, -9.4, 0.32, 0.68, -1.45, -0.35, 2.65, 1.35, 0.40, 0.18, cPrim, mPaint);
    body.addAirfoilSpan( 0.95,  9.4, 0.32, 0.68, -1.45, -0.35, 2.65, 1.35, 0.40, 0.18, cPrim, mPaint);
    body.addBox(-5.2, 0.56, -0.92, 7.6, 0.16, 0.22, cTrim, mMetal);
    body.addBox( 5.2, 0.56, -0.92, 7.6, 0.16, 0.22, cTrim, mMetal);
    body.addBox(-6.6, 0.62, 0.08, 2.5, 0.24, 1.65, cSec, mPaint);
    body.addBox( 6.6, 0.62, 0.08, 2.5, 0.24, 1.65, cSec, mPaint);
    body.addBox(-4.2, 0.60, 0.08, 0.55, 0.25, 1.78, cAcc, mPaint);
    body.addBox( 4.2, 0.60, 0.08, 0.55, 0.25, 1.78, cAcc, mPaint);
    for (const [px, py, pz] of spec.propOffsets) {
      body.addCylinderZ(px, py, pz + 0.1, pz + 2.7, 0.46, 0.32, cTrim, mMetal, 12);
      body.addCylinderZ(px, py, pz + 0.3, pz + 1.9, 0.48, 0.44, cSec, mPaint, 12);
      body.addCylinderZ(px, py, pz - 0.34, pz + 0.12, 0.05, 0.22, cMetal, mMetal, 10);
    }
    // Bright under-wing SAR searchlight emitting HDR glow + visible forward beacon beam
    body.addCylinderZ(-4.8, 0.08, -1.65, -0.65, 0.24, 0.22, cTrim, mMetal, 10);
    body.addDiscZ(-4.8, 0.08, -1.68, 0.22, [0.95, 0.98, 1.0], [0, 0.1, 6.2], 12);
    body.addBox(0, 1.12, 1.4, 0.22, 0.16, 5.2, cSec, mPaint); // Dorsal spine stripe
    // T-Tail with crisp red vertical fin & cyan rescue stripe
    body.addVerticalFin(0, 0.68, 4.15, 5.2, 7.0, 2.7, 1.45, 0.28, 0.14, cSec, mPaint);
    body.addAirfoilSpan(0, -3.5, 4.05, 4.02, 6.5, 7.05, 1.55, 0.95, 0.20, 0.11, cPrim, mPaint);
    body.addAirfoilSpan(0,  3.5, 4.05, 4.02, 6.5, 7.05, 1.55, 0.95, 0.20, 0.11, cPrim, mPaint);
    body.addBox(0, 4.16, 6.85, 6.8, 0.06, 0.36, cSec, mPaint);
  }
  if (spec.layout === 'radial') {
    // D-64 ASHHOUND: Forestry emerald/cream strut-braced twin-radial bush tanker
    body.addLoftZ([
      { z: -5.8, rx: 0.02, ry: 0.02, yOff: 0.15, color: cAcc, mat: mPaint },
      { z: -5.1, rx: 0.54, ry: 0.52, yOff: 0.16, color: cAcc, mat: mPaint },
      { z: -3.2, rx: 0.96, ry: 1.02, yOff: 0.22, color: cSec, mat: mPaint },
      { z:  1.4, rx: 0.98, ry: 1.04, yOff: 0.22, color: cPrim, mat: mPaint },
      { z:  4.8, rx: 0.56, ry: 0.62, yOff: 0.38, color: cPrim, mat: mPaint },
      { z:  7.8, rx: 0.16, ry: 0.24, yOff: 0.62, color: cAcc, mat: mPaint },
      { z:  8.1, rx: 0.02, ry: 0.02, yOff: 0.64, color: cAcc, mat: mPaint },
    ], 14);
    body.addBox(0, 1.04, -3.1, 1.48, 0.52, 1.85, cGlass, mGlass, 0, -0.15);
    body.addBox(0, -0.70, 0.35, 1.25, 0.24, 3.0, cTrim, mMetal);
    body.addAirfoilSpan(-0.8, -9.2, 1.38, 1.46, -1.2, -0.95, 2.55, 1.75, 0.38, 0.20, cSec, mPaint);
    body.addAirfoilSpan( 0.8,  9.2, 1.38, 1.46, -1.2, -0.95, 2.55, 1.75, 0.38, 0.20, cSec, mPaint);
    body.addBox(-6.6, 1.62, -0.1, 2.4, 0.07, 1.9, cAcc, mPaint);
    body.addBox( 6.6, 1.62, -0.1, 2.4, 0.07, 1.9, cAcc, mPaint);
    for (const [px, py, pz] of spec.propOffsets) {
      body.addCylinderZ(px, py, pz + 0.1, pz + 2.4, 0.52, 0.38, cTrim, mMetal, 12);
      body.addCylinderZ(px, py, pz - 0.18, pz + 0.15, 0.44, 0.50, cAcc, mPaint, 12);
    }
    body.addVerticalFin(0, 0.72, 4.1, 5.2, 7.0, 2.55, 1.4, 0.26, 0.14, cPrim, mPaint);
    body.addAirfoilSpan(0, -3.4, 1.65, 1.65, 6.1, 6.5, 1.6, 1.0, 0.18, 0.10, cSec, mPaint);
    body.addAirfoilSpan(0,  3.4, 1.65, 1.65, 6.1, 6.5, 1.6, 1.0, 0.18, 0.10, cSec, mPaint);
  } else if (spec.layout === 'jettanker') {
    // S-110 RIDGEWING: Slept-wing brushed-titanium & vermilion heavy jet air tanker
    body.addLoftZ([
      { z: -7.8, rx: 0.02, ry: 0.02, yOff: 0.18, color: cTrim, mat: mMetal },
      { z: -6.9, rx: 0.68, ry: 0.66, yOff: 0.20, color: cSec, mat: mPaint },
      { z: -4.2, rx: 1.38, ry: 1.42, yOff: 0.34, color: cPrim, mat: mMetal },
      { z:  2.2, rx: 1.40, ry: 1.44, yOff: 0.34, color: cPrim, mat: mMetal },
      { z:  6.4, rx: 0.88, ry: 0.96, yOff: 0.52, color: cSec, mat: mPaint },
      { z:  9.6, rx: 0.26, ry: 0.36, yOff: 0.78, color: cSec, mat: mPaint },
      { z: 10.1, rx: 0.02, ry: 0.02, yOff: 0.80, color: cSec, mat: mPaint },
    ], 16);
    // Heavy under-belly 12-ton retardant tank fairing + red spine + dark cockpit wrap windscreen
    body.addBox(0, -0.92, 0.45, 1.65, 0.42, 6.2, cSec, mPaint);
    body.addBox(0, 1.24, -4.65, 1.88, 0.64, 2.35, cGlass, mGlass, 0, -0.22);
    body.addBox(0, 1.12, -5.10, 1.32, 0.24, 0.38, cGlowCockpit, mGlow);
    // Swept heavy main wings + winglets + twin underwing turbofan pods with warm exhaust glow
    body.addAirfoilSpan(-1.25, -13.4, 0.35, 0.95, -2.0, 2.2, 3.85, 1.45, 0.56, 0.20, cPrim, mMetal);
    body.addAirfoilSpan( 1.25,  13.4, 0.35, 0.95, -2.0, 2.2, 3.85, 1.45, 0.56, 0.20, cPrim, mMetal);
    body.addBox(-10.2, 0.85, 1.35, 2.8, 0.32, 1.85, cSec, mPaint);
    body.addBox( 10.2, 0.85, 1.35, 2.8, 0.32, 1.85, cSec, mPaint);
    for (const s of [-1, 1]) {
      body.addCylinderZ(s * 4.2, -0.15, -2.4, 1.35, 0.72, 0.58, cTrim, mMetal, 14);
      body.addCylinderZ(s * 4.2, -0.15, -2.55, -2.25, 0.74, 0.72, cSec, mPaint, 14);
      body.addDiscZ(s * 4.2, -0.15, 1.38, 0.42, [1.0, 0.54, 0.16], [0, 0.2, 3.4], 12);
      body.addVerticalFin(s * 13.4, 0.95, 1.9, 2.6, 3.0, 1.45, 0.75, 0.16, 0.08, cAcc, mPaint);
    }
    body.addVerticalFin(0, 1.05, 5.4, 7.2, 9.4, 3.6, 1.8, 0.34, 0.16, cSec, mPaint);
    body.addAirfoilSpan(0, -4.4, 1.35, 1.55, 7.2, 8.8, 1.85, 0.95, 0.22, 0.11, cPrim, mMetal);
    body.addAirfoilSpan(0,  4.4, 1.35, 1.55, 7.2, 8.8, 1.85, 0.95, 0.22, 0.11, cPrim, mMetal);
  }

  // Wingtip navigation lights (Port Red, Starboard Green) + Tail White Strobe + Nose Landing Lamp
  const [wtL, wtR] = spec.wingtipOffsets;
  body.addBox(wtL[0], wtL[1], wtL[2], 0.28, 0.24, 0.42, [1.0, 0.12, 0.10], mNavRed);
  body.addBox(wtR[0], wtR[1], wtR[2], 0.28, 0.24, 0.42, [0.12, 1.0, 0.32], mNavGreen);
  body.addBox(0, 4.25, 7.55, 0.22, 0.22, 0.28, [1.0, 0.96, 0.88], mNavWhite);
  body.addBox(0, -0.18, -5.85, 0.28, 0.18, 0.18, [1.0, 0.95, 0.80], [0, 0.1, 4.5]);

  // Retractable tricycle landing gear struts + chunky rubber tires
  gear.addBox(0, -1.22, -3.85, 0.18, 1.15, 0.18, cMetal, mMetal);
  gear.addBox(0, -1.78, -3.85, 0.36, 0.56, 0.56, cTire, [0.05, 0.85, 0]);
  for (const s of [-1, 1]) {
    gear.addBox(s * 1.95, -1.16, 0.45, 0.22, 1.25, 0.22, cMetal, mMetal);
    gear.addBox(s * 2.10, -1.78, 0.45, 0.46, 0.72, 0.72, cTire, [0.05, 0.85, 0]);
  }

  // Single centered sleek 4-blade turboprop propeller + polished aluminum spinner cone (zero opaque blur disc!)
  const bladeLen = spec.layout === 'stol' ? 1.42 : 1.62;
  props.addCylinderZ(0, 0, -0.42, 0.08, 0.04, 0.24, cMetal, mMetal, 12);
  for (let b = 0; b < 4; b++) {
    const ang = (b / 4) * Math.PI * 2;
    const bx = Math.cos(ang) * (bladeLen * 0.52);
    const by = Math.sin(ang) * (bladeLen * 0.52);
    props.addBox(bx, by, -0.10, bladeLen * 0.88, 0.14, 0.035, [0.12, 0.13, 0.15], mMetal, ang);
    const tx = Math.cos(ang) * (bladeLen * 0.91);
    const ty = Math.sin(ang) * (bladeLen * 0.91);
    props.addBox(tx, ty, -0.105, 0.22, 0.145, 0.04, cAcc, [0.15, 0.35, 0.12], ang);
  }

  return {
    body: body.finalize(),
    gear: gear.finalize(),
    props: props.finalize(),
  };
}
