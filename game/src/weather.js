// Atmospheric, lighting, cloud, precipitation, and time-of-day presets for PYROSKIM.

import { v3Normalize } from './math.js';

export const WEATHER_PRESETS = {
  golden: {
    id: 'golden',
    name: 'Golden Wildfire',
    shortName: 'GOLDEN',
    timeLabel: '17:45 LOCAL',
    description: 'Low amber sun, dry ridge gusts, crisp thermal columns over Pinecrest.',
    sunDir: v3Normalize([0.62, 0.27, -0.74]),
    sunColor: [2.85, 1.82, 1.05],
    sunGlowColor: [1.4, 0.68, 0.25],
    zenithColor: [0.10, 0.24, 0.50],
    horizonColor: [0.95, 0.58, 0.30],
    ambientSky: [0.34, 0.42, 0.56],
    ambientGround: [0.24, 0.17, 0.12],
    fogColor: [0.84, 0.62, 0.42],
    fogDensity: 0.00028,
    valleyMistColor: [0.95, 0.72, 0.48],
    valleyMistDensity: 0.18,
    cloudCoverage: 0.46,
    cloudDensity: 1.05,
    cloudDarkness: 0.35,
    cloudTint: [1.18, 0.88, 0.64],
    waterDeepColor: [0.025, 0.11, 0.19],
    waterShallowColor: [0.07, 0.34, 0.36],
    windBase: [6.5, 0, -3.2],
    turbulence: 0.35,
    rainIntensity: 0.0,
    lightningRate: 0.0,
    nightFactor: 0.08,
    bloomStrength: 0.42,
    exposure: 1.12,
  },
  dawn: {
    id: 'dawn',
    name: 'Alpine Dawn',
    shortName: 'DAWN',
    timeLabel: '06:12 LOCAL',
    description: 'Cool mountain inversion mist, glassy glacial lakes, rose-gold peaks.',
    sunDir: v3Normalize([0.78, 0.21, -0.58]),
    sunColor: [2.55, 1.75, 1.32],
    sunGlowColor: [1.25, 0.72, 0.54],
    zenithColor: [0.12, 0.24, 0.46],
    horizonColor: [0.92, 0.64, 0.56],
    ambientSky: [0.38, 0.48, 0.65],
    ambientGround: [0.18, 0.20, 0.24],
    fogColor: [0.78, 0.72, 0.78],
    fogDensity: 0.00032,
    valleyMistColor: [0.86, 0.82, 0.88],
    valleyMistDensity: 0.24,
    cloudCoverage: 0.42,
    cloudDensity: 0.92,
    cloudDarkness: 0.28,
    cloudTint: [1.12, 0.92, 0.88],
    waterDeepColor: [0.02, 0.13, 0.24],
    waterShallowColor: [0.09, 0.44, 0.46],
    windBase: [3.2, 0, 1.8],
    turbulence: 0.20,
    rainIntensity: 0.0,
    lightningRate: 0.0,
    nightFactor: 0.18,
    bloomStrength: 0.40,
    exposure: 1.14,
  },
  storm: {
    id: 'storm',
    name: 'Monsoon Storm',
    shortName: 'STORM',
    timeLabel: '21:30 LOCAL',
    description: 'Lightning cells, driving rain, heavy crosswind shear, full PAPI night lighting.',
    sunDir: v3Normalize([-0.42, 0.34, -0.84]),
    sunColor: [0.42, 0.56, 0.88],
    sunGlowColor: [0.22, 0.38, 0.68],
    zenithColor: [0.015, 0.030, 0.070],
    horizonColor: [0.065, 0.115, 0.20],
    ambientSky: [0.10, 0.16, 0.28],
    ambientGround: [0.035, 0.05, 0.08],
    fogColor: [0.055, 0.095, 0.17],
    fogDensity: 0.00064,
    valleyMistColor: [0.08, 0.14, 0.24],
    valleyMistDensity: 0.42,
    cloudCoverage: 0.80,
    cloudDensity: 1.65,
    cloudDarkness: 0.78,
    cloudTint: [0.46, 0.58, 0.82],
    waterDeepColor: [0.008, 0.032, 0.068],
    waterShallowColor: [0.025, 0.10, 0.16],
    windBase: [13.5, 0, 7.2],
    turbulence: 0.92,
    rainIntensity: 1.0,
    lightningRate: 0.35,
    nightFactor: 0.92,
    bloomStrength: 0.56,
    exposure: 1.24,
  },
  twilight: {
    id: 'twilight',
    name: 'Twilight Approach',
    shortName: 'DUSK',
    timeLabel: '19:20 LOCAL',
    description: 'Deep cobalt dusk, illuminated airfields, intense ember contrast on mountain ridges.',
    sunDir: v3Normalize([-0.74, 0.14, -0.66]),
    sunColor: [2.15, 1.10, 0.78],
    sunGlowColor: [1.35, 0.42, 0.36],
    zenithColor: [0.045, 0.085, 0.24],
    horizonColor: [0.76, 0.33, 0.34],
    ambientSky: [0.22, 0.26, 0.46],
    ambientGround: [0.14, 0.10, 0.12],
    fogColor: [0.42, 0.26, 0.34],
    fogDensity: 0.00052,
    valleyMistColor: [0.52, 0.32, 0.40],
    valleyMistDensity: 0.40,
    cloudCoverage: 0.54,
    cloudDensity: 1.15,
    cloudDarkness: 0.55,
    cloudTint: [1.10, 0.62, 0.62],
    waterDeepColor: [0.015, 0.06, 0.14],
    waterShallowColor: [0.06, 0.20, 0.28],
    windBase: [-5.2, 0, 4.4],
    turbulence: 0.44,
    rainIntensity: 0.0,
    lightningRate: 0.0,
    nightFactor: 0.56,
    bloomStrength: 0.54,
    exposure: 1.18,
  },
};

export const WEATHER_LIST = [
  WEATHER_PRESETS.golden,
  WEATHER_PRESETS.dawn,
  WEATHER_PRESETS.storm,
  WEATHER_PRESETS.twilight,
];

export class WeatherSystem {
  constructor(initialId = 'golden') {
    this.preset = WEATHER_PRESETS[initialId] || WEATHER_PRESETS.golden;
    this.time = 0;
    this.lightningFlash = 0;
    this.lightningPos = [-520, 420, -480];
    this.lightningCooldown = 2.6;
    this.forcedBolt = false;
  }

  setWeather(id) {
    this.preset = WEATHER_PRESETS[id] || WEATHER_PRESETS.golden;
    this.lightningFlash = 0;
    this.forcedBolt = false;
  }

  triggerLightning(pos, intensity = 1.0) {
    this.lightningPos = pos.slice();
    this.lightningFlash = intensity;
    this.forcedBolt = true;
  }

  update(dt, playerPos, rng) {
    this.time += dt;
    if (this.forcedBolt) {
      this.lightningFlash = Math.max(0.75, this.lightningFlash);
      return false;
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.8);
    if (this.preset.lightningRate > 0) {
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0) {
        this.lightningCooldown = 2.5 + (rng ? rng() : 0.5) * 4.5;
        const angle = (rng ? rng() : 0.3) * Math.PI * 2;
        const dist = 420 + (rng ? rng() : 0.5) * 450;
        this.lightningPos = [
          playerPos[0] + Math.sin(angle) * dist,
          360 + (rng ? rng() : 0.5) * 140,
          playerPos[2] - Math.cos(angle) * dist,
        ];
        this.lightningFlash = 1.0;
        return true;
      }
    }
    return false;
  }
}
