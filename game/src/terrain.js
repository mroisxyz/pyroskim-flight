// Deterministic multi-biome alpine fjord terrain, 3 paved airfields, glacial lake basin,
// burn-scar field, and instanced 3D pine forest & airfield prop layout for PYROSKIM.

import { clamp, createRng, fbm2D, lerp, ridgeNoise2D, smoothstep, v3Normalize } from './math.js';

export const WORLD_HALF_SIZE = 2200;
export const TERRAIN_GRID = 200;

export const AIRFIELDS = [
  {
    id: 'kestrel',
    name: 'Kestrel Fire Base',
    code: 'RWY 09 / 27',
    x: 0,
    z: 480,
    elevation: 18,
    length: 540,
    width: 36,
    headingRad: Math.PI * 0.5, // Aligned East-West (+X)
    hasHangar: true,
    apronOffset: [-95, 68],
  },
  {
    id: 'glacier',
    name: 'Glacier Ridge Strip',
    code: 'RWY 36 / 18',
    x: 560,
    z: -560,
    elevation: 30,
    length: 440,
    width: 30,
    headingRad: 0, // Aligned North-South (-Z)
    hasHangar: false,
    apronOffset: [52, 40],
  },
  {
    id: 'stormwatch',
    name: 'Stormwatch Coastal Pier',
    code: 'RWY 06 / 24',
    x: -760,
    z: 140,
    elevation: 8.5,
    length: 480,
    width: 32,
    headingRad: Math.PI * 0.34,
    hasHangar: true,
    apronOffset: [-55, 62],
  },
  {
    id: 'timberline',
    name: 'Timberline Spur',
    code: 'RWY 03 / 21',
    x: 780,
    z: 220,
    elevation: 44,
    length: 390,
    width: 26,
    headingRad: Math.PI * 0.16,
    hasHangar: false,
    apronOffset: [46, 36],
  },
  {
    id: 'ashcanyon',
    name: 'Ashcanyon Outpost',
    code: 'RWY 11 / 29',
    x: -480,
    z: -860,
    elevation: 34,
    length: 410,
    width: 28,
    headingRad: Math.PI * 0.62,
    hasHangar: false,
    apronOffset: [-48, 36],
  },
  {
    id: 'mirrordock',
    name: 'Mirror Dock Water Strip',
    code: 'WATER W-01',
    x: -115,
    z: -290,
    elevation: 0.2,
    length: 620,
    width: 54,
    headingRad: 0.12,
    hasHangar: false,
    isWaterStrip: true,
    apronOffset: [0, 0],
  },
];

export const LAKE_ZONE = {
  name: 'Mirror Caldera Lake',
  cx: -115,
  cz: -290,
  rx: 255,
  rz: 430,
};

export const LIGHTHOUSE_POS = [-1020, 26, -155];

export class TerrainSystem {
  constructor() {
    this.halfSize = WORLD_HALF_SIZE;
    this.grid = TERRAIN_GRID;
    this.heights = new Float32Array((TERRAIN_GRID + 1) * (TERRAIN_GRID + 1));
    this.trees = [];
    this.lighthousePos = LIGHTHOUSE_POS.slice();
    this._bakeHeightGrid();
    this._generateForest();
  }

  /**
   * Analytical multi-biome height function:
   * - Glacial Mirror Caldera Lake in central-north basin (y < 0)
   * - Coastal storm ocean on far west (x < -860) and far south (z > 1050)
   * - Towering snow-capped alpine granite peaks ringing the north & east
   * - Pinecrest wildfire ridge flanking the east side of the glacial lake
   * - Cleanly graded plateaus around all 3 paved airfields
   */
  sampleProceduralHeight(x, z) {
    // Base rolling foothills + jagged alpine ridges
    const macro = fbm2D(x * 0.00075 + 4.1, z * 0.00075 - 2.3, 4);
    const ridge = ridgeNoise2D(x * 0.00115 - 1.7, z * 0.00115 + 3.4, 4);
    const detail = fbm2D(x * 0.0042 + 9.2, z * 0.0042 + 1.8, 3);

    // Alpine range rises dramatically toward North (-Z) and East (+X)
    const northMountains = smoothstep(-100, -1350, z) * 295;
    const eastMountains = smoothstep(140, 1450, x) * 230;
    const westRidge = smoothstep(-520, -1080, x) * smoothstep(260, -760, z) * 140;

    let h = 14 + macro * 56 + ridge * (72 + northMountains * 0.85 + eastMountains * 0.72) + (detail - 0.5) * 18;
    h += northMountains * 0.52 + eastMountains * 0.34 + westRidge;

    // Pinecrest Wildfire Ridge: prominent sculpted forested ridge east of Mirror Lake
    const prDx = (x - 245) / 260;
    const prDz = (z + 250) / 340;
    const prDist = Math.hypot(prDx, prDz);
    const pinecrestLift = (1 - smoothstep(0.15, 1.15, prDist)) * 78;
    h += pinecrestLift;

    // Carve dramatic central Mirror Caldera Lake (ideal for water-bomber skimming!)
    const lDx = (x - LAKE_ZONE.cx) / LAKE_ZONE.rx;
    const lDz = (z - LAKE_ZONE.cz) / LAKE_ZONE.rz;
    const lakeWarp = (fbm2D(x * 0.0038 + 2.1, z * 0.0038 - 5.4, 3) - 0.5) * 0.28;
    const lakeDist = Math.hypot(lDx, lDz) + lakeWarp;
    const lakeMask = 1 - smoothstep(0.68, 1.24, lakeDist);
    h = lerp(h, -18.5 + detail * 5.0, lakeMask);

    // Scenic river outlet connecting Mirror Lake toward the West coastal fjord
    const riverPathZ = -40 + Math.sin(x * 0.0048) * 110;
    const riverDist = Math.abs(z - riverPathZ) / 95;
    const riverRegion = smoothstep(-80, -320, x) * smoothstep(-1150, -720, x);
    const riverMask = (1 - smoothstep(0.35, 1.25, riverDist)) * riverRegion;
    h = lerp(h, -12.0, riverMask * 0.92);

    // Coastal storm fjord / ocean bay along the western & southern rim
    const westCoast = smoothstep(-760, -1120, x + Math.sin(z * 0.0035) * 130);
    const southCoast = smoothstep(820, 1280, z + Math.cos(x * 0.003) * 140);
    const oceanMask = clamp(Math.max(westCoast, southCoast), 0, 1);
    h = lerp(h, -24.0 + detail * 4.0, oceanMask);

    // Lighthouse rocky headland peninsula on the storm coast
    const lhDist = Math.hypot((x - LIGHTHOUSE_POS[0]) / 88, (z - LIGHTHOUSE_POS[2]) / 88);
    const lhLift = 1 - smoothstep(0.2, 1.0, lhDist);
    h = lerp(h, LIGHTHOUSE_POS[1], lhLift);

    // Flatten sculpted plateaus for all land airfields + aprons with smooth embankments
    for (let i = 0; i < AIRFIELDS.length; i++) {
      const af = AIRFIELDS[i];
      if (af.isWaterStrip) continue;
      const cosH = Math.cos(-af.headingRad);
      const sinH = Math.sin(-af.headingRad);
      const dx = x - af.x;
      const dz = z - af.z;
      const lx = dx * cosH - dz * sinH;
      const lz = dx * sinH + dz * cosH;
      const halfL = af.length * 0.5 + 85;
      const halfW = af.width * 0.5 + (af.hasHangar ? 95 : 55);
      const boxDist = Math.max(Math.abs(lx) / halfW, Math.abs(lz) / halfL);
      const flatMask = 1 - smoothstep(0.85, 1.55, boxDist);
      if (flatMask > 0.001) {
        h = lerp(h, af.elevation, flatMask);
      }
    }

    return h;
  }

  _bakeHeightGrid() {
    const step = (this.halfSize * 2) / this.grid;
    const stride = this.grid + 1;
    for (let gz = 0; gz <= this.grid; gz++) {
      const z = -this.halfSize + gz * step;
      for (let gx = 0; gx <= this.grid; gx++) {
        const x = -this.halfSize + gx * step;
        this.heights[gz * stride + gx] = this.sampleProceduralHeight(x, z);
      }
    }
  }

  getHeight(x, z) {
    const u = ((x + this.halfSize) / (this.halfSize * 2)) * this.grid;
    const v = ((z + this.halfSize) / (this.halfSize * 2)) * this.grid;
    if (u < 0 || u >= this.grid || v < 0 || v >= this.grid) {
      return -22;
    }
    const gx = Math.floor(u);
    const gz = Math.floor(v);
    const fx = u - gx;
    const fz = v - gz;
    const stride = this.grid + 1;
    const h00 = this.heights[gz * stride + gx];
    const h10 = this.heights[gz * stride + gx + 1];
    const h01 = this.heights[(gz + 1) * stride + gx];
    const h11 = this.heights[(gz + 1) * stride + gx + 1];
    return lerp(lerp(h00, h10, fx), lerp(h01, h11, fx), fz);
  }

  getNormal(x, z) {
    const eps = 6.0;
    const hL = this.getHeight(x - eps, z);
    const hR = this.getHeight(x + eps, z);
    const hD = this.getHeight(x, z - eps);
    const hU = this.getHeight(x, z + eps);
    return v3Normalize([hL - hR, 2 * eps, hD - hU]);
  }

  isOverWater(x, z) {
    return this.getHeight(x, z) < -0.3;
  }

  isOverRunway(x, z) {
    for (let i = 0; i < AIRFIELDS.length; i++) {
      const af = AIRFIELDS[i];
      const cosH = Math.cos(-af.headingRad);
      const sinH = Math.sin(-af.headingRad);
      const dx = x - af.x;
      const dz = z - af.z;
      const lx = dx * cosH - dz * sinH;
      const lz = dx * sinH + dz * cosH;
      if (Math.abs(lx) <= af.width * 0.55 && Math.abs(lz) <= af.length * 0.52) {
        return {
          airfield: af,
          lateralOffset: lx,
          alongOffset: lz,
        };
      }
    }
    return null;
  }

  isNearAirfieldClearance(x, z) {
    for (let i = 0; i < AIRFIELDS.length; i++) {
      const af = AIRFIELDS[i];
      const dx = x - af.x;
      const dz = z - af.z;
      if (dx * dx + dz * dz < 350 * 350) {
        const cosH = Math.cos(-af.headingRad);
        const sinH = Math.sin(-af.headingRad);
        const lx = dx * cosH - dz * sinH;
        const lz = dx * sinH + dz * cosH;
        if (Math.abs(lx) < af.width + 105 && Math.abs(lz) < af.length * 0.5 + 115) {
          return true;
        }
      }
    }
    return false;
  }

  _generateForest() {
    const rng = createRng(4077);
    const targetCount = 1950;
    let attempts = 0;
    while (this.trees.length < targetCount && attempts < targetCount * 8) {
      attempts++;
      const x = (rng() * 2 - 1) * 1650;
      const z = (rng() * 2 - 1) * 1550;
      const y = this.getHeight(x, z);
      if (y < 4.5 || y > 138) continue;
      if (this.isNearAirfieldClearance(x, z)) continue;
      const n = this.getNormal(x, z);
      if (n[1] < 0.78) continue;
      const scale = 0.75 + rng() * 0.90;
      // Rich alpine-autumn conifer tapestry: deep emerald pines + sunlit golden-amber mountain larches!
      const hueShift = (rng() < 0.30) ? (0.45 + rng() * 0.25) : ((rng() - 0.5) * 0.14);
      this.trees.push({ x, y: y - 0.4, z, scale, rot: rng() * Math.PI * 2, hueShift });
    }
  }

  buildTerrainGeometry() {
    const step = (this.halfSize * 2) / this.grid;
    const stride = this.grid + 1;
    const vertCount = stride * stride;
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);

    for (let gz = 0; gz <= this.grid; gz++) {
      const z = -this.halfSize + gz * step;
      for (let gx = 0; gx <= this.grid; gx++) {
        const x = -this.halfSize + gx * step;
        const idx = gz * stride + gx;
        const y = this.heights[idx];
        positions[idx * 3] = x;
        positions[idx * 3 + 1] = y;
        positions[idx * 3 + 2] = z;

        const hL = this.heights[gz * stride + Math.max(0, gx - 1)];
        const hR = this.heights[gz * stride + Math.min(this.grid, gx + 1)];
        const hD = this.heights[Math.max(0, gz - 1) * stride + gx];
        const hU = this.heights[Math.min(this.grid, gz + 1) * stride + gx];
        const n = v3Normalize([hL - hR, 2 * step, hD - hU]);
        normals[idx * 3] = n[0];
        normals[idx * 3 + 1] = n[1];
        normals[idx * 3 + 2] = n[2];
      }
    }

    const indices = new Uint32Array(this.grid * this.grid * 6);
    let ptr = 0;
    for (let gz = 0; gz < this.grid; gz++) {
      for (let gx = 0; gx < this.grid; gx++) {
        const i00 = gz * stride + gx;
        const i10 = i00 + 1;
        const i01 = i00 + stride;
        const i11 = i01 + 1;
        indices[ptr++] = i00;
        indices[ptr++] = i01;
        indices[ptr++] = i10;
        indices[ptr++] = i10;
        indices[ptr++] = i01;
        indices[ptr++] = i11;
      }
    }

    return { positions, normals, indices };
  }
}
