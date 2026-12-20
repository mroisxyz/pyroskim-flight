// 3D spatial wind field: altitude shear, crosswind gusts, ridge lift, and wildfire convection thermals.

import { clamp } from './math.js';

export class WindField {
  constructor() {
    this.time = 0;
  }

  update(dt) {
    this.time += dt;
  }

  /**
   * Sample total 3D wind velocity (m/s) and thermal updraft intensity at world position `pos`.
   */
  sample(pos, weatherPreset, terrain, fireCells = []) {
    const [x, y, z] = pos;
    const t = this.time;

    // Altitude-dependent wind shear
    const altScale = 0.65 + clamp(y / 280, 0, 1.35);
    let wx = weatherPreset.windBase[0] * altScale;
    let wy = 0;
    let wz = weatherPreset.windBase[2] * altScale;

    // Coherent low-frequency crosswind gusts & storm shear
    const turb = weatherPreset.turbulence;
    const gustPhase = x * 0.0045 + z * 0.0038 + t * 0.72;
    const gustWave = Math.sin(gustPhase) * 0.65 + Math.cos(x * 0.009 - t * 1.15) * 0.35;
    wx += gustWave * (2.6 + turb * 6.5);
    wz += Math.cos(z * 0.0052 + t * 0.85) * (2.2 + turb * 5.8);
    wy += Math.sin(x * 0.011 + z * 0.009 + t * 1.4) * turb * 2.8;

    // Orographic ridge lift when wind hits mountain slopes
    let ridgeLift = 0;
    if (terrain) {
      const groundY = terrain.getHeight(x, z);
      const agl = y - groundY;
      if (agl > 4 && agl < 140) {
        const normal = terrain.getNormal(x, z);
        const slopePush = -(normal[0] * wx + normal[2] * wz);
        const falloff = 1 - agl / 140;
        ridgeLift = clamp(slopePush * 0.24, -2.5, 4.8) * falloff;
        wy += ridgeLift;
      }
    }

    // Intense wildfire thermal convection columns directly over burning cells
    let thermalStrength = 0;
    let heatExposure = 0;
    for (let i = 0; i < fireCells.length; i++) {
      const fire = fireCells[i];
      if (fire.intensity <= 0.04) continue;
      const dx = x - fire.x;
      const dz = z - fire.z;
      const rSq = dx * dx + dz * dz;
      const colRadius = fire.radius * 2.1;
      if (rSq < colRadius * colRadius) {
        const dist = Math.sqrt(rSq);
        const radial = Math.max(0, 1 - dist / colRadius);
        const aglFire = y - fire.y;
        if (aglFire > -10 && aglFire < 220) {
          const vertical = clamp(1 - Math.abs(aglFire - 75) / 155, 0, 1);
          const lift = radial * radial * vertical * fire.intensity * 10.5;
          thermalStrength += lift;
          wy += lift;
          // Turbulent eddy roll around plume edge
          wx += Math.sin(t * 4.5 + i * 1.7) * radial * fire.intensity * 3.4;
          wz += Math.cos(t * 4.1 + i * 2.1) * radial * fire.intensity * 3.4;
          if (aglFire < 52 && dist < fire.radius * 1.15) {
            heatExposure += (1 - aglFire / 52) * radial * fire.intensity;
          }
        }
      }
    }

    return {
      vel: [wx, wy, wz],
      speed: Math.hypot(wx, wz),
      headingRad: Math.atan2(wx, -wz),
      thermal: thermalStrength,
      ridgeLift,
      heatExposure: clamp(heatExposure, 0, 1.5),
    };
  }
}
