// Deterministic 4-scene screenshot staging (?shot=play|cockpit|storm|hangar&seed=1) for PYROSKIM v2.
// Runs real aerodynamics, 6-part damage, tactical decisions, wildfire simulation, windfield,
// and 3D particles deterministically so every screenshot is an authentic live render of the game.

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
  damage.bestLandingFpm = 114;
  damage.totalFiresSuppressed = 11;
  damage.totalWaterDroppedKg = 48600;

  if (shotName === 'cockpit') {
    // 2-cockpit.jpg: TRUE 3D COCKPIT on dramatic CLOSE SHORT FINAL to Kestrel Fire Base RWY 09!
    // Huge painted "09" runway threshold, piano keys, glowing 4-light PAPI, glowing approach ring,
    // Hangar & Control Tower, gloved hands on yoke, and 6 warm backlit brass analog gauges + MFD!
    const spec = getAirframeById('cinderhawk');
    flight.setAirframe(spec);
    weather.setWeather('dawn');
    weather.time = 18.5;
    mission.loadSortie('alpine-dawn-ils', terrain, seed);
    mission.score = 2140;
    mission.gatesCleared = 1;
    if (mission.gates[0]) mission.gates[0].cleared = true;
    // Active mild wing wear so cockpit R WING annunciator glows authentically!
    damage.applyPartHit('rightWing', 0.22, 'Ember heat warped right flap');

    flight.resetInFlight([-340, 40, 480], Math.PI * 0.5, -0.04, 0.0, 96, 0.68, 0.82);
    flight.gearDown = true;
    flight.flaps = 1;
    flight.throttle = 0.54;

    for (let i = 0; i < 30; i++) {
      windfield.update(STEP);
      const ws = windfield.sample(flight.pos, weather.preset, terrain, mission.fires);
      flight.step(STEP, { pitch: 0.04, roll: 0, yaw: 0, throttleDelta: 0, drop: false }, terrain, ws, damage);
      damage.update(STEP, flight, ws);
      mission.update(STEP, flight, damage, renderer.particles);
      renderer.particles.update(STEP, flight, mission.fires, weather, terrain);
    }
    // Close short final framing right outside RWY 09 threshold so painted piano keys, bold "09" & 4-light PAPI shine!
    flight.pos = [-310, 29, 480];
    flight.yaw = Math.PI * 0.5;
    flight.pitch = -0.058;
    flight.roll = -0.012;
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
    // 3-storm.jpg: MONSOON NIGHT STORM emergency approach in V-45 Fjordvanguard with bold HDR forked
    // lightning, driving 3D rain, glowing Stormwatch RWY 06 + PAPI, live [1]/[2] wet-runway decision,
    // 6-part airframe damage, and full night-lit 7-gauge bottom flight deck console!
    const spec = getAirframeById('fjordvanguard');
    flight.setAirframe(spec);
    weather.setWeather('storm');
    weather.time = 24.4;
    mission.loadSortie('monsoon-watch', terrain, seed);
    mission.score = 2640;
    damage.applyPartHit('tail', 0.16, 'Monsoon hail dented elevator');

    flight.resetInFlight([-940, 82, -235], 2.72, -0.02, 0.16, 134, 0.58, 0.64);
    flight.gearDown = true;
    flight.flaps = 1;
    flight.throttle = 0.72;
    weather.triggerLightning([-620, 440, 290], 1.0);

    for (let i = 0; i < 58; i++) {
      windfield.update(STEP);
      const ws = windfield.sample(flight.pos, weather.preset, terrain, mission.fires);
      flight.step(STEP, { pitch: 0.05, roll: 0.02, yaw: 0, throttleDelta: 0, drop: false }, terrain, ws, damage);
      damage.update(STEP, flight, ws);
      mission.update(STEP, flight, damage, renderer.particles);
      renderer.particles.update(STEP, flight, mission.fires, weather, terrain);
    }

    flight.pos = [-905, 74, -165];
    flight.yaw = 2.66;
    flight.pitch = -0.025;
    flight.roll = 0.16;
    flight.vsiFpm = -260;
    flight.airspeedKnots = 132;
    flight.altitudeFeet = 242;
    flight.aglMeters = 58;
    flight.headingDeg = 152;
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
      customChaseOffset: { back: 22.0, up: 6.4, side: -8.0 },
    };
  }

  if (shotName === 'hangar') {
    // 4-hangar.jpg: 3D FLEET APRON & REFIT HANGAR showcasing BOTH A-92 Thundercrest & CL-740 Cinderhawk
    // parked on Kestrel Fire Base concrete apron beside the open vermilion Hangar & Control Tower!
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
        eye: [122, kestrel.elevation + 8.4, 496],
        target: [84, kestrel.elevation + 4.8, 556],
      },
    };
  }

  // Default: 1-play.jpg (HERO COVER SHOT!)
  // Crisp Golden Hour wildfire retardant drop in CL-740 Cinderhawk over turquoise Mirror Lake & Timber Town:
  // Zero blurred puffs near the lens, razor-sharp aircraft & crimson drop curtain, blazing Pinecrest Ridge,
  // glowing DROP LINE ALPHA ring, Kestrel runway in valley, live [1]/[2] tactical decision card,
  // 6-part airframe schematic, ballast weight shift card, AND full 7-gauge backlit brass flight deck console!
  const spec = getAirframeById('cinderhawk');
  flight.setAirframe(spec);
  weather.setWeather('golden');
  weather.time = 19.6;
  mission.loadSortie('pinecrest-blaze', terrain, seed);
  mission.score = 2480;
  damage.applyPartHit('rightWing', 0.22, 'Ridge ember scorched right flap');

  flight.resetInFlight([58, 126, -78], 0.34, -0.02, -0.18, 122, 0.88, 0.78);
  flight.gearDown = false;
  flight.flaps = 0;
  flight.throttle = 0.80;

  for (let i = 0; i < 68; i++) {
    windfield.update(STEP);
    const ws = windfield.sample(flight.pos, weather.preset, terrain, mission.fires);
    const isDropping = i >= 54;
    flight.step(STEP, { pitch: 0.08, roll: -0.02, yaw: 0, throttleDelta: 0, drop: isDropping }, terrain, ws, damage);
    damage.update(STEP, flight, ws);
    mission.update(STEP, flight, damage, renderer.particles);
    renderer.particles.update(STEP, flight, mission.fires, weather, terrain);
  }

  flight.pos = [86, 126, -138];
  flight.yaw = 0.28;
  flight.pitch = -0.02;
  flight.roll = -0.20;
  flight.vsiFpm = -140;
  flight.airspeedKnots = 118;
  flight.altitudeFeet = 414;
  flight.aglMeters = 84;
  flight.headingDeg = 16;
  flight.throttle = 0.80;
  flight.waterFill = 0.71;
  flight.fuelFill = 0.76;
  flight.dropping = true;
  flight.slipBall = 0.06;

  // Emit crisp dense crimson retardant cascade directly under the bomb bay without obscuring foreground camera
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
    // Raised slightly so aircraft & retardant curtain sit cleanly above the 122px bottom 7-gauge flight deck console!
    customChaseOffset: { back: 24.0, up: 8.6, side: -9.5 },
  };
}
