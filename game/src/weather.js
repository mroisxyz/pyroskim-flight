// Atmospheric, lighting, cloud, precipitation, and wind-regime presets for PYROSKIM v3.
// 5 Weather/Light Presets × 2 Wind Regimes × 6 Airframes × 24 Sorties = 1,440 Playable Flights.

import { v3Normalize } from './math.js';

export const WIND_REGIMES = [
  { id: 'steady', name: 'Steady Valley', shortName: 'STEADY', gustScale: 1.0, fireSpreadScale: 1.0 },
  { id: 'foehn', name: 'Gusting Foehn', shortName: 'FOEHN', gustScale: 1.55, fireSpreadScale: 1.45 },
];

export const WEATHER_PRESETS = {
  golden: {
    id: 'golden',
    name: 'Golden Wildfire',
    shortName: 'GOLDEN',
    timeLabel: '17:45 LOCAL',
    description: 'Low amber sun, dry ridge gusts, crisp visibility across Pinecrest blaze.',
    sunDir: v3Normalize([0.60, 0.24, -0.76]),
    sunColor: [2.80, 1.72, 0.98],
    sunGlowColor: [1.55, 0.64, 0.22],
    zenithColor: [0.06, 0.16, 0.46],
    horizonColor: [0.98, 0.48, 0.24],
    ambientSky: [0.34, 0.42, 0.64],
    ambientGround: [0.22, 0.15, 0.11],
    fogColor: [0.76, 0.52, 0.38],
    fogDensity: 0.00014,
    valleyMistColor: [0.88, 0.60, 0.42],
    valleyMistDensity: 0.08,
    cloudCoverage: 0.48,
    cloudDensity: 1.08,
    cloudDarkness: 0.36,
    cloudTint: [1.22, 0.80, 0.58],
    waterDeepColor: [0.02, 0.11, 0.24],
    waterShallowColor: [0.05, 0.38, 0.44],
    windBase: [6.8, 0, -3.4],
    turbulence: 0.35,
    rainIntensity: 0.0,
    lightningRate: 0.0,
    nightFactor: 0.08,
    bloomStrength: 0.24,
    exposure: 1.08,
  },
  dawn: {
    id: 'dawn',
    name: 'Alpine Dawn',
    shortName: 'DAWN',
    timeLabel: '06:12 LOCAL',
    description: 'Crisp mountain sunrise, glassy glacial caldera lake, rose-gold snow peaks.',
    sunDir: v3Normalize([0.78, 0.18, -0.60]),
    sunColor: [2.65, 1.68, 1.14],
    sunGlowColor: [1.45, 0.66, 0.40],
    zenithColor: [0.08, 0.16, 0.44],
    horizonColor: [0.98, 0.54, 0.36],
    ambientSky: [0.36, 0.44, 0.66],
    ambientGround: [0.18, 0.18, 0.22],
    fogColor: [0.76, 0.58, 0.58],
    fogDensity: 0.00015,
    valleyMistColor: [0.86, 0.68, 0.62],
    valleyMistDensity: 0.10,
    cloudCoverage: 0.44,
    cloudDensity: 0.96,
    cloudDarkness: 0.30,
    cloudTint: [1.18, 0.84, 0.72],
    waterDeepColor: [0.02, 0.13, 0.26],
    waterShallowColor: [0.07, 0.44, 0.48],
    windBase: [3.2, 0, 1.8],
    turbulence: 0.20,
    rainIntensity: 0.0,
    lightningRate: 0.0,
    nightFactor: 0.16,
    bloomStrength: 0.22,
    exposure: 1.08,
  },
  storm: {
    id: 'storm',
    name: 'Monsoon Storm',
    shortName: 'STORM',
    timeLabel: '21:30 LOCAL',
    description: 'Forked lightning cells, driving rain, 26 KT crosswind shear, full PAPI night lighting.',
    sunDir: v3Normalize([-0.42, 0.34, -0.84]),
    sunColor: [0.48, 0.64, 0.96],
    sunGlowColor: [0.24, 0.42, 0.74],
    zenithColor: [0.015, 0.032, 0.080],
    horizonColor: [0.070, 0.125, 0.23],
    ambientSky: [0.12, 0.19, 0.34],
    ambientGround: [0.04, 0.06, 0.10],
    fogColor: [0.060, 0.105, 0.19],
    fogDensity: 0.00046,
    valleyMistColor: [0.08, 0.14, 0.26],
    valleyMistDensity: 0.26,
    cloudCoverage: 0.80,
    cloudDensity: 1.65,
    cloudDarkness: 0.78,
    cloudTint: [0.48, 0.60, 0.86],
    waterDeepColor: [0.008, 0.036, 0.078],
    waterShallowColor: [0.028, 0.12, 0.19],
    windBase: [13.5, 0, 7.2],
    turbulence: 0.92,
    rainIntensity: 1.0,
    lightningRate: 0.35,
    nightFactor: 0.92,
    bloomStrength: 0.44,
    exposure: 1.24,
  },
  twilight: {
    id: 'twilight',
    name: 'Twilight Approach',
    shortName: 'DUSK',
    timeLabel: '19:20 LOCAL',
    description: 'Deep cobalt dusk, illuminated airfields, vivid ember contrast along mountain ridges.',
    sunDir: v3Normalize([-0.74, 0.15, -0.66]),
    sunColor: [2.20, 1.12, 0.78],
    sunGlowColor: [1.35, 0.44, 0.36],
    zenithColor: [0.045, 0.090, 0.26],
    horizonColor: [0.78, 0.34, 0.34],
    ambientSky: [0.24, 0.28, 0.48],
    ambientGround: [0.14, 0.10, 0.12],
    fogColor: [0.40, 0.26, 0.34],
    fogDensity: 0.00038,
    valleyMistColor: [0.50, 0.32, 0.40],
    valleyMistDensity: 0.26,
    cloudCoverage: 0.54,
    cloudDensity: 1.15,
    cloudDarkness: 0.55,
    cloudTint: [1.10, 0.64, 0.62],
    waterDeepColor: [0.015, 0.06, 0.15],
    waterShallowColor: [0.06, 0.22, 0.30],
    windBase: [-5.2, 0, 4.4],
    turbulence: 0.44,
    rainIntensity: 0.0,
    lightningRate: 0.0,
    nightFactor: 0.56,
    bloomStrength: 0.40,
    exposure: 1.16,
  },
  drynight: {
    id: 'drynight',
    name: 'Dry Lightning Night',
    shortName: 'NIGHT',
    timeLabel: '23:10 LOCAL',
    description: 'Dry-lightning night patrol, blazing ridge firelines, NVG-sharp illuminated runways.',
    sunDir: v3Normalize([0.35, 0.48, -0.80]),
    sunColor: [0.34, 0.46, 0.76],
    sunGlowColor: [0.20, 0.30, 0.54],
    zenithColor: [0.008, 0.016, 0.048],
    horizonColor: [0.055, 0.075, 0.15],
    ambientSky: [0.09, 0.13, 0.25],
    ambientGround: [0.035, 0.04, 0.065],
    fogColor: [0.04, 0.06, 0.12],
    fogDensity: 0.00034,
    valleyMistColor: [0.07, 0.09, 0.16],
    valleyMistDensity: 0.20,
    cloudCoverage: 0.52,
    cloudDensity: 1.25,
    cloudDarkness: 0.82,
    cloudTint: [0.38, 0.46, 0.70],
    waterDeepColor: [0.006, 0.025, 0.060],
    waterShallowColor: [0.022, 0.085, 0.14],
    windBase: [9.4, 0, -5.8],
    turbulence: 0.68,
    rainIntensity: 0.0,
    lightningRate: 0.42,
    nightFactor: 0.96,
    bloomStrength: 0.46,
    exposure: 1.22,
  },
};

export const WEATHER_LIST = [
  WEATHER_PRESETS.golden,
  WEATHER_PRESETS.dawn,
  WEATHER_PRESETS.storm,
  WEATHER_PRESETS.twilight,
  WEATHER_PRESETS.drynight,
];

export class WeatherSystem {
  constructor(initialId = 'golden') {
    this.preset = WEATHER_PRESETS[initialId] || WEATHER_PRESETS.golden;
    this.windRegime = WIND_REGIMES[0];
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

  setWindRegime(id) {
    this.windRegime = WIND_REGIMES.find((w) => w.id === id) || WIND_REGIMES[0];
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
