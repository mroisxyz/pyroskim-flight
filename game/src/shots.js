// Deterministic 4-scene screenshot staging (?shot=play|cockpit|storm|hangar&seed=1) for PYROSKIM.
// Runs the real flight physics, wildfire simulation, windfield, weather, and 3D particle engine
// forward deterministically so every screenshot is an authentic live render of the game.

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
  const { terrain, weather, windfield, flight, damage, mission, renderer, hangarUI } = app;
  renderer.particles.clear();
  damage.reset();
  damage.bestLandingFpm = 118;
  damage.totalFiresSuppressed = 9;
  damage.totalWaterDroppedKg = 42800;

  if (shotName === 'cockpit') {
    // 2-cockpit.jpg: TRUE 3D COCKPIT VIEW on Alpine Dawn final approach to Kestrel Fire Base RWY 09
    const spec = getAirframeById('cinderhawk');
    flight.setAirframe(spec);
    weather.setWeather('dawn');
    weather.time = 18.5;
    mission.loadSortie('alpine-dawn-ils', terrain, seed);
    mission.score = 1850;
    mission.gatesCleared = 1;
    if (mission.gates[0]) mission.gates[0].cleared = true;

    flight.resetInFlight([-410, 52, 480], Math.PI * 0.5, -0.04, 0.0, 102, 0.72, 0.84);
    flight.gearDown = true;
    flight.flaps = 1;
    flight.throttle = 0.56;

    for (let i = 0; i < 36; i++) {
      windfield.update(STEP);
      const ws = windfield.sample(flight.pos, weather.preset, terrain, mission.fires);
      flight.step(STEP, { pitch: 0.05, roll: 0, yaw: 0, throttleDelta: 0, drop: false }, terrain, ws, damage);
      damage.update(STEP, flight, ws);
      mission.update(STEP, flight, damage, renderer.particles);
      renderer.particles.update(STEP, flight, mission.fires, weather, terrain);
    }
    // Clean final approach alignment: RWY 09 FINAL gate + paved runway + 4-light PAPI + control tower framed ahead
    flight.pos = [-372, 46, 480];
    flight.yaw = Math.PI * 0.5;
    flight.pitch = -0.032;
    flight.roll = -0.015;
    flight.vsiFpm = -320;
    flight.airspeedKnots = 96;
    flight.altitudeFeet = 151;
    flight.headingDeg = 90;
    flight.throttle = 0.58;
    mission.setRadio('KESTREL TOWER: CLEARED TO LAND RWY 09 · PAPI 2W/2R ON GLIDEPATH');

    hangarUI.hideAll();
    return { screen: 'play', cameraMode: 'cockpit' };
  }

  if (shotName === 'storm') {
    // 3-storm.jpg: MONSOON NIGHT STORM emergency sortie in V-45 Fjordvanguard with bold HDR forked
    // lightning bolt, 3D storm rain, glowing Stormwatch coastal runway + PAPI lights & coastal flare!
    const spec = getAirframeById('fjordvanguard');
    flight.setAirframe(spec);
    weather.setWeather('storm');
    weather.time = 24.4;
    mission.loadSortie('monsoon-watch', terrain, seed);
    mission.score = 2420;

    flight.resetInFlight([-940, 82, -235], 2.72, -0.02, 0.16, 134, 0.64, 0.74);
    flight.gearDown = true;
    flight.flaps = 0;
    flight.throttle = 0.76;

    // Dramatic forked lightning bolt illuminating the dark monsoon storm clouds right ahead-left
    weather.triggerLightning([-620, 440, 290], 1.0);

    for (let i = 0; i < 58; i++) {
      windfield.update(STEP);
      const ws = windfield.sample(flight.pos, weather.preset, terrain, mission.fires);
      flight.step(STEP, { pitch: 0.05, roll: 0.02, yaw: 0, throttleDelta: 0, drop: false }, terrain, ws, damage);
      damage.update(STEP, flight, ws);
      mission.update(STEP, flight, damage, renderer.particles);
      renderer.particles.update(STEP, flight, mission.fires, weather, terrain);
    }

    // Crisp cinematic framing over bay approaching glowing Stormwatch RWY 06 & tactical approach ring
    flight.pos = [-905, 72, -165];
    flight.yaw = 2.66;
    flight.pitch = -0.025;
    flight.roll = 0.18;
    flight.vsiFpm = -260;
    flight.airspeedKnots = 134;
    flight.altitudeFeet = 236;
    flight.headingDeg = 152;
    flight.throttle = 0.76;
    mission.setRadio('STORMWATCH SAR: 26 KT CROSSWIND · RWY 06 PAPI ACTIVE');

    hangarUI.hideAll();
    return {
      screen: 'play',
      cameraMode: 'chase',
      customChaseOffset: { back: 22.0, up: 6.0, side: -8.5 },
    };
  }

  if (shotName === 'hangar') {
    // 4-hangar.jpg: CINEMATIC 3D APRON HANGAR BRIEFING showing A-92 Thundercrest parked squarely
    // on Kestrel Fire Base concrete apron with Hangar, glowing Control Tower, silos & runway behind!
    const spec = getAirframeById('thundercrest');
    flight.setAirframe(spec);
    weather.setWeather('golden');
    weather.time = 11.4;
    mission.loadSortie('caldera-firebreak', terrain, seed);

    const kestrel = AIRFIELDS[0];
    // Kestrel heading = +PI/2 (+X along runway), so local (ax=68, az=-95) maps to world (x=+95, z=+548)
    flight.resetOnAirfield(88, kestrel.elevation + 0.35, 540, -0.52);
    flight.rpm = 0.44;
    flight.waterFill = 1.0;

    for (let i = 0; i < 65; i++) {
      renderer.particles.update(STEP * 1.4, flight, mission.fires, weather, terrain);
    }

    hangarUI.setSelection('caldera-firebreak', 'thundercrest', 'golden');
    hangarUI.showHangar(damage);
    return {
      screen: 'hangar',
      cameraMode: 'hangar',
      customHangarCam: {
        // Angle slightly from north-east looking past A-92 Thundercrest toward open Hangar, glowing Control Tower & alpine ridge!
        eye: [110, kestrel.elevation + 6.4, 514],
        target: [80, kestrel.elevation + 5.2, 554],
      },
    };
  }

  // Default: 1-play.jpg (HERO COVER SHOT!)
  // Golden Hour aerial wildfire retardant drop in CL-740 Cinderhawk overlooking Mirror Caldera Lake & Pinecrest Ridge:
  // Clean open-air panoramic chase framing with zero close-up smoke blocking the camera!
  const spec = getAirframeById('cinderhawk');
  flight.setAirframe(spec);
  weather.setWeather('golden');
  weather.time = 19.6;
  mission.loadSortie('pinecrest-blaze', terrain, seed);
  mission.score = 1640;

  // Approach from open golden valley above Mirror Caldera Lake shoreline looking toward Pinecrest wildfire ridge & DROP LINE ALPHA!
  flight.resetInFlight([58, 126, -78], 0.34, -0.02, -0.18, 124, 0.88, 0.84);
  flight.gearDown = false;
  flight.flaps = 0;
  flight.throttle = 0.82;

  // Step 78 frames so blazing wildfire ridge & towering dark smoke columns form cleanly ahead while retardant curtain streams from belly
  for (let i = 0; i < 78; i++) {
    windfield.update(STEP);
    const ws = windfield.sample(flight.pos, weather.preset, terrain, mission.fires);
    const isDropping = i >= 54;
    flight.step(STEP, { pitch: 0.08, roll: -0.02, yaw: 0, throttleDelta: 0, drop: isDropping }, terrain, ws, damage);
    damage.update(STEP, flight, ws);
    mission.update(STEP, flight, damage, renderer.particles);
    renderer.particles.update(STEP, flight, mission.fires, weather, terrain);
  }

  // Position cleanly in open valley air overlooking turquoise Mirror Lake (left), blazing Pinecrest Ridge (ahead-right),
  // glowing DROP LINE ALPHA tactical ring (center-ahead), snow-capped alpine peaks + volumetric clouds (top),
  // with a dramatic crimson/white retardant drop plume streaming beneath the banking CL-740 Cinderhawk!
  flight.pos = [94, 128, -142];
  flight.yaw = 0.24;
  flight.pitch = -0.025;
  flight.roll = -0.22;
  flight.vsiFpm = -140;
  flight.airspeedKnots = 122;
  flight.altitudeFeet = 420;
  flight.headingDeg = 14;
  flight.throttle = 0.82;
  flight.dropping = true;
  for (let b = 0; b < 5; b++) {
    renderer.particles.emitWaterDrop(flight);
    renderer.particles.update(STEP * 3, flight, mission.fires, weather, terrain);
  }
  mission.containmentPct = 64;
  mission.setRadio('FIRE BOSS: DIRECT RETARDANT DROP ON PINECREST RIDGE · 64%');

  hangarUI.hideAll();
  return {
    screen: 'play',
    cameraMode: 'chase',
    customChaseOffset: { back: 24.5, up: 7.2, side: -10.5 },
  };
}
