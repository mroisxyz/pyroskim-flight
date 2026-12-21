// Deterministic 4-scene screenshot staging (?shot=play|cockpit|storm|hangar&seed=1) for PYROSKIM v4.
// Runs real aerodynamics, 8-part damage, live advancing fire/squall fronts, tactical [1]/[2] calls,
// wildfire simulation, windfield, and 3D particles deterministically for authentic live game renders.

import { getAirframeById } from './airframes.js';
import { AIRFIELDS } from './terrain.js';

const STEP = 1 / 60;

export function parseShotQuery() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Math.max(1, parseInt(params.get('seed') || '1', 10) || 1);
  return { shot, seed };
}

export function stageShotScene(shotName, seed, app) {
  const { terrain, weather, windfield, flight, damage, mission, decisions, workshop, renderer, hangarUI } = app;
  renderer.particles.clear();
  damage.reset();
  decisions.reset();
  damage.bestLandingFpm = 108;
  damage.totalFiresSuppressed = 16;
  damage.totalWaterDroppedKg = 64200;

  if (shotName === 'cockpit') {
    // 2-cockpit.jpg: SCULPTED WALNUT/BRASS COCKPIT on dramatic CLOSE SHORT FINAL to Kestrel RWY 09!
    // Huge crisp painted "09" + 8 white piano keys + glowing 2W/2R PAPI + Kestrel Hangar & Tower
    // right outside the windscreen, twin spinning props, hairline thermal crack & gloved hands on yoke!
    const spec = getAirframeById('cinderhawk');
    flight.setAirframe(spec);
    weather.setWeather('dawn');
    weather.time = 18.5;
    mission.loadSortie('alpine-dawn-ils', terrain, seed);
    mission.score = 2140;
    mission.gatesCleared = 1;
    if (mission.gates[0]) mission.gates[0].cleared = true;
    // Add a distant alpine ridge smoke column on the dawn horizon past Kestrel runway for mission continuity!
    mission.fires.push({
      x: 520,
      y: terrain.getHeight(520, 320),
      z: 320,
      radius: 36,
      intensity: 0.72,
    });
    damage.applyPartHit('rightWing', 0.22, 'Ember heat warped right flap');

    flight.resetInFlight([-325, 32, 480], Math.PI * 0.5, -0.05, 0.0, 96, 0.68, 0.82);
    flight.gearDown = true;
    flight.flaps = 1;
    flight.throttle = 0.56;

    for (let i = 0; i < 28; i++) {
      windfield.update(STEP);
      const ws = windfield.sample(flight.pos, weather.preset, terrain, mission.fires);
      flight.step(STEP, { pitch: 0.04, roll: 0, yaw: 0, throttleDelta: 0, drop: false }, terrain, ws, damage);
      damage.update(STEP, flight, ws);
      mission.update(STEP, flight, damage, renderer.particles);
      renderer.particles.update(STEP, flight, mission.fires, weather, terrain);
    }

    // Close short final framing directly over approach lights: exact 3.8° glideslope -> LIVE 2 WHITE / 2 RED PAPI!!
    flight.pos = [-312, 24.4, 480];
    flight.yaw = Math.PI * 0.5;
    flight.pitch = -0.062;
    flight.roll = -0.010;
    flight.vsiFpm = -310;
    flight.airspeedKnots = 94;
    flight.altitudeFeet = 128;
    flight.aglMeters = 21;
    flight.headingDeg = 90;
    flight.throttle = 0.56;
    mission.setRadio('KESTREL TOWER: SHORT FINAL RWY 09 · PAPI 2W/2R ON GLIDEPATH');

    hangarUI.hideAll();
    return { screen: 'play', cameraMode: 'cockpit' };
  }

  if (shotName === 'storm') {
    // 3-storm.jpg: DRAMATIC MONSOON COASTAL APPROACH over stormy fjord ocean!
    // V-45 Fjordvanguard banking over dark storm waves past glowing red/white coastal Lighthouse
    // straight into lit Stormwatch Pier RWY 06/24 under a massive forked lightning bolt & driving rain!
    const spec = getAirframeById('fjordvanguard');
    flight.setAirframe(spec);
    weather.setWeather('storm');
    weather.time = 24.4;
    mission.loadSortie('monsoon-watch', terrain, seed);
    mission.score = 2640;
    damage.applyPartHit('tail', 0.16, 'Monsoon hail dented elevator');

    flight.resetInFlight([-1065, 58, -58], 2.52, -0.01, 0.14, 134, 0.58, 0.64);
    flight.gearDown = true;
    flight.flaps = 1;
    flight.throttle = 0.72;
    weather.triggerLightning([-640, 420, 310], 1.0);

    for (let i = 0; i < 55; i++) {
      windfield.update(STEP);
      const ws = windfield.sample(flight.pos, weather.preset, terrain, mission.fires);
      flight.step(STEP, { pitch: 0.04, roll: 0.02, yaw: 0, throttleDelta: 0, drop: false }, terrain, ws, damage);
      damage.update(STEP, flight, ws);
      mission.update(STEP, flight, damage, renderer.particles);
      renderer.particles.update(STEP, flight, mission.fires, weather, terrain);
    }

    flight.pos = [-960, 56, -82];
    flight.yaw = 2.62;
    flight.pitch = -0.020;
    flight.roll = 0.15;
    flight.vsiFpm = -260;
    flight.airspeedKnots = 132;
    flight.altitudeFeet = 242;
    flight.aglMeters = 58;
    flight.headingDeg = 150;
    flight.throttle = 0.72;
    decisions.setFrontBanner({
      kind: 'squall',
      title: 'MONSOON SQUALL OVER RWY 06 IN',
      countdownSec: 138,
      totalSec: 240,
      statusLeft: 'FLOODED PIER · 54% BRAKE · 26 KT XW',
      statusRight: 'DRY STRIP KESTREL 4.2 KM',
      accent: '#3ad4ff',
    });
    decisions.triggerDecision(decisions.createMonsoonWetRunwayDecision(flight));
    decisions.active.timer = 9;
    mission.setRadio('SAR OPS: 26 KT CROSSWIND · RWY 06 WET BRAKE 54%');

    hangarUI.hideAll();
    return {
      screen: 'play',
      cameraMode: 'chase',
      customChaseOffset: { back: 22.0, up: 4.8, side: -7.5 },
    };
  }

  if (shotName === 'hangar') {
    // 4-hangar.jpg: WARM-LIT OPEN-BAY KESTREL FLEET HANGAR & REPAIR APRON!
    // Shows 3 sculpted PBR aircraft (A-92 Thundercrest, CL-740 Cinderhawk, S-110 Ridgewing),
    // warm overhead hanging bay lamps, red sliding hangar doors, spare wing on dolly, mechanics,
    // glowing ATC tower, 6-airframe/24-refit workshop, 24-sortie book & live SVG Caldera Route Map!
    const spec = getAirframeById('thundercrest');
    flight.setAirframe(spec);
    weather.setWeather('golden');
    weather.time = 11.4;
    mission.loadSortie('caldera-firebreak', terrain, seed);

    const kestrel = AIRFIELDS[0];
    flight.resetOnAirfield(92, kestrel.elevation + 0.35, 536, -0.58);
    flight.rpm = 0.44;
    flight.waterFill = 1.0;

    for (let i = 0; i < 65; i++) {
      renderer.particles.update(STEP * 1.4, flight, mission.fires, weather, terrain);
    }

    hangarUI.setSelection('caldera-firebreak', 'thundercrest', 'golden');
    hangarUI.showHangar(damage, workshop);
    return {
      screen: 'hangar',
      cameraMode: 'hangar',
      customHangarCam: {
        eye: [112, kestrel.elevation + 6.4, 514],
        target: [84, kestrel.elevation + 4.4, 554],
      },
    };
  }

  // Default: 1-play.jpg (PANORAMIC GOLDEN ALPINE COVER SHOT!)
  // CL-740 Cinderhawk sweeping low & dramatic over sparkling turquoise Mirror Caldera Lake & lakeside
  // village cabins, banking cleanly into Pinecrest Ridge Wildfire with crimson Phos-Chek retardant
  // curtain pouring from belly bay, wingtip contrails, golden drop ring ahead, AND breathtaking
  // sunlit snow-capped alpine peaks + volumetric golden clouds filling the open upper sky!
  const spec = getAirframeById('cinderhawk');
  flight.setAirframe(spec);
  weather.setWeather('golden');
  weather.time = 19.6;
  mission.loadSortie('pinecrest-blaze', terrain, seed);
  mission.score = 2480;
  damage.applyPartHit('rightWing', 0.22, 'Ridge ember scorched right flap');

  flight.resetInFlight([-48, 72, -125], 0.60, 0.02, -0.20, 122, 0.88, 0.78);
  flight.gearDown = false;
  flight.flaps = 0;
  flight.throttle = 0.80;

  for (let i = 0; i < 62; i++) {
    windfield.update(STEP);
    const ws = windfield.sample(flight.pos, weather.preset, terrain, mission.fires);
    const isDropping = i >= 48;
    flight.step(STEP, { pitch: 0.06, roll: -0.02, yaw: 0, throttleDelta: 0, drop: isDropping }, terrain, ws, damage);
    damage.update(STEP, flight, ws);
    mission.update(STEP, flight, damage, renderer.particles);
    renderer.particles.update(STEP, flight, mission.fires, weather, terrain);
  }

  flight.pos = [-34, 96, -108];
  flight.yaw = 0.54;
  flight.pitch = -0.01;
  flight.roll = -0.20;
  flight.vsiFpm = -140;
  flight.airspeedKnots = 118;
  flight.altitudeFeet = 414;
  flight.aglMeters = 84;
  flight.headingDeg = 31;
  flight.throttle = 0.80;
  flight.waterFill = 0.71;
  flight.fuelFill = 0.76;
  flight.dropping = true;
  flight.slipBall = 0.06;

  // Emit dense crimson Phos-Chek retardant cascade cleanly beneath belly bay
  for (let b = 0; b < 3; b++) {
    renderer.particles.emitWaterDrop(flight);
    renderer.particles.update(STEP * 3, flight, mission.fires, weather, terrain);
  }
  mission.containmentPct = 64;
  decisions.setFrontBanner({
    kind: 'fire',
    title: 'CROWN FIRE REACHES MIRROR VILLAGE IN',
    countdownSec: 222,
    totalSec: 360,
    statusLeft: 'FRONT 340 M OUT · FOEHN 21 KT',
    statusRight: 'DROP HOLDS LINE · +900 PTS',
    accent: '#ff8a34',
  });
  decisions.triggerDecision(decisions.createWildfireWindShiftDecision(flight, mission));
  decisions.active.timer = 9;
  mission.setRadio('FIRE BOSS: DIRECT DROP ON PINECREST · TOWN SAFE');

  hangarUI.hideAll();
  return {
    screen: 'play',
    cameraMode: 'chase',
    // Balanced panoramic chase angle: open alpine sky & peaks on top, golden drop hoop dead-center, lake & village below!
    customChaseOffset: { back: 24.5, up: 6.2, side: -8.5 },
  };
}
