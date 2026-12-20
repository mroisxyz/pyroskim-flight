// Main entry point, fixed-timestep flight simulation loop, camera director, and screen controller for PYROSKIM v2.

import {
  clamp,
  createRng,
  v3Add,
  v3Lerp,
  v3Scale,
} from './math.js';
import { WeatherSystem } from './weather.js';
import { WindField } from './windfield.js';
import { DamageAndTelemetry } from './damage.js';
import { TacticalDecisionSystem } from './decisions.js';
import { HangarWorkshop } from './refits.js';
import { FlightAudioSynth } from './audio.js';
import { FlightInput } from './input.js';
import { VolumetricSkyRenderer } from './clouds.js';
import { WaterRenderer } from './water.js';
import { AIRFIELDS, TerrainSystem } from './terrain.js';
import { FlightDynamics } from './aerodynamics.js';
import { ParticleSystem } from './particles.js';
import { MissionDirector } from './missions.js';
import { HangarUIController } from './hangar.js';
import { Cockpit3DRenderer } from './cockpit3d.js';
import { FlightHud } from './hud.js';
import { parseShotQuery, stageShotScene } from './shots.js';
import { getAirframeById } from './airframes.js';
import { WebGL2FlightRenderer } from './renderer.js';

const FIXED_DT = 1 / 60;
const CAMERA_MODES = ['chase', 'cockpit', 'orbit'];

export class PyroskimGame {
  constructor() {
    this.glCanvas = document.getElementById('gl-canvas');
    this.hudCanvas = document.getElementById('hud-canvas');

    this.terrain = new TerrainSystem();
    this.weather = new WeatherSystem('golden');
    this.windfield = new WindField();
    this.flight = new FlightDynamics(getAirframeById('cinderhawk'));
    this.damage = new DamageAndTelemetry();
    this.mission = new MissionDirector();
    this.decisions = new TacticalDecisionSystem();
    this.workshop = new HangarWorkshop();
    this.renderer = new WebGL2FlightRenderer(this.glCanvas, this.terrain, {
      VolumetricSkyRenderer,
      WaterRenderer,
      ParticleSystem,
      Cockpit3DRenderer,
    });
    this.hud = new FlightHud(this.hudCanvas);
    this.audio = new FlightAudioSynth();
    this.input = new FlightInput(this.glCanvas, () => this.audio.ensureStarted());
    this.rng = createRng(2026);

    this.screen = 'hangar';
    this.cameraMode = 'hangar';
    this.cameraIndex = 0;
    this.orbitAngle = 0.55;
    this.customChaseOffset = null;
    this.customHangarCam = null;

    this.camEye = [0, 40, 520];
    this.camTarget = [0, 22, 480];
    this.camUp = [0, 1, 0];

    this.hangarUI = new HangarUIController({
      onSelectAirframe: (id) => {
        this.flight.setAirframe(getAirframeById(id));
      },
      onSelectWeather: (id) => {
        this.weather.setWeather(id);
      },
      onSelectSortie: (sortie) => {
        this.flight.setAirframe(getAirframeById(sortie.airframe));
        this.weather.setWeather(sortie.weather);
        this.mission.loadSortie(sortie.id, this.terrain, 1);
      },
      onLaunch: (sortieId, airframeId, weatherId) => {
        this.audio.ensureStarted();
        this.launchSortie(sortieId, airframeId, weatherId);
      },
      onReturnHangar: () => {
        this.enterHangar();
      },
    });

    this.handleResize();
    window.addEventListener('resize', () => this.handleResize());

    const { shot, seed } = parseShotQuery();
    if (shot) {
      this._runDeterministicShot(shot, seed);
    } else {
      this.enterHangar();
      this._startMainLoop();
    }
  }

  handleResize() {
    const w = Math.max(640, window.innerWidth || 1280);
    const h = Math.max(480, window.innerHeight || 720);
    this.renderer.resize(w, h);
    this.hud.resize(w, h);
  }

  enterHangar() {
    this.screen = 'hangar';
    this.cameraMode = 'hangar';
    this.customChaseOffset = null;
    this.customHangarCam = null;
    const kestrel = AIRFIELDS[0];
    this.flight.resetOnAirfield(92, kestrel.elevation + 0.35, 536, -0.58);
    this.flight.rpm = 0.42;
    this.mission.loadSortie(this.hangarUI.selectedSortieId, this.terrain, 1);
    this.hangarUI.showHangar(this.damage, this.workshop);
  }

  launchSortie(sortieId, airframeId, weatherId) {
    this.screen = 'play';
    this.cameraIndex = 0;
    this.cameraMode = 'chase';
    this.customChaseOffset = null;
    this.renderer.particles.clear();
    this.damage.reset();
    this.decisions.reset();
    this.flight.setAirframe(getAirframeById(airframeId));
    this.weather.setWeather(weatherId);
    const sortie = this.mission.loadSortie(sortieId, this.terrain, 1);

    if (sortie.spawnMode === 'runway') {
      this.flight.resetOnAirfield(sortie.spawnPos[0], sortie.spawnPos[1] - 2.1, sortie.spawnPos[2], sortie.spawnYaw);
      this.flight.throttle = 0.45;
    } else {
      this.flight.resetInFlight(sortie.spawnPos, sortie.spawnYaw, -0.02, 0, sortie.spawnSpeed, 0.88, 0.94);
    }

    const cam = this._computeDesiredCamera(1.0);
    this.camEye = cam.eye;
    this.camTarget = cam.target;
    this.camUp = cam.up;
    this.hangarUI.hideAll();
  }

  _computeDesiredCamera(alpha) {
    const f = this.flight;
    const b = f.getBasis();

    if (this.cameraMode === 'hangar') {
      if (this.customHangarCam) {
        return {
          eye: this.customHangarCam.eye,
          target: this.customHangarCam.target,
          up: [0, 1, 0],
          fovDeg: 47,
        };
      }
      const dist = f.spec.layout === 'twinboom' ? 30.0 : 25.0;
      const ang = this.orbitAngle;
      const eye = [
        f.pos[0] + Math.sin(ang) * dist,
        f.pos[1] + 6.4,
        f.pos[2] - Math.cos(ang) * dist,
      ];
      const target = [f.pos[0] - 8, f.pos[1] + 2.4, f.pos[2] + 10];
      return { eye, target, up: [0, 1, 0], fovDeg: 47 };
    }

    if (this.cameraMode === 'cockpit') {
      const eye = v3Add(f.pos, v3Add(v3Scale(b.up, 1.32), v3Scale(b.forward, 3.25)));
      const target = v3Add(eye, v3Scale(b.forward, 120));
      return { eye, target, up: b.up, fovDeg: 62 };
    }

    if (this.cameraMode === 'orbit') {
      const dist = 26;
      const eye = [
        f.pos[0] + Math.sin(this.orbitAngle) * dist,
        f.pos[1] + 7.5,
        f.pos[2] + Math.cos(this.orbitAngle) * dist,
      ];
      return { eye, target: f.pos.slice(), up: [0, 1, 0], fovDeg: 54 };
    }

    // Velocity-lead chase camera framed slightly above horizon so bottom 7-gauge console never blocks aircraft
    const off = this.customChaseOffset || { back: 23.5, up: 7.4, side: 0.0 };
    const flatFwd = [Math.sin(f.yaw), 0, -Math.cos(f.yaw)];
    const flatRight = [Math.cos(f.yaw), 0, Math.sin(f.yaw)];

    const desiredEye = [
      f.pos[0] - flatFwd[0] * off.back + flatRight[0] * off.side,
      Math.max(this.terrain.getHeight(f.pos[0], f.pos[2]) + 4.8, f.pos[1] + off.up - f.pitch * 4.2),
      f.pos[2] - flatFwd[2] * off.back + flatRight[2] * off.side,
    ];
    const desiredTarget = [
      f.pos[0] + b.forward[0] * 18,
      f.pos[1] + b.forward[1] * 8 - 1.2,
      f.pos[2] + b.forward[2] * 18,
    ];

    if (alpha >= 0.99) {
      return { eye: desiredEye, target: desiredTarget, up: [0, 1, 0], fovDeg: 56 };
    }
    this.camEye = v3Lerp(this.camEye, desiredEye, alpha);
    this.camTarget = v3Lerp(this.camTarget, desiredTarget, alpha);
    return { eye: this.camEye, target: this.camTarget, up: [0, 1, 0], fovDeg: 56 };
  }

  _stepSimulation(dt) {
    this.windfield.update(dt);
    const thunderHit = this.weather.update(dt, this.flight.pos, this.rng);
    if (thunderHit) this.audio.playThunder();

    const ws = this.windfield.sample(this.flight.pos, this.weather.preset, this.terrain, this.mission.fires);

    if (this.screen === 'hangar') {
      this.orbitAngle += dt * 0.14;
      this.flight.propAngle = (this.flight.propAngle + dt * 16) % (Math.PI * 2);
      this.renderer.particles.update(dt, this.flight, this.mission.fires, this.weather, this.terrain);
      this.audio.update(dt, this.flight, 'hangar');
      return ws;
    }

    const inp = this.input.poll();
    if (inp.openHangar) {
      this.enterHangar();
      return ws;
    }
    if (inp.resetSortie) {
      this.launchSortie(this.hangarUI.selectedSortieId, this.flight.spec.id, this.weather.preset.id);
      return ws;
    }
    if (inp.cycleCamera) {
      this.cameraIndex = (this.cameraIndex + 1) % CAMERA_MODES.length;
      this.cameraMode = CAMERA_MODES[this.cameraIndex];
    }

    if (this.screen === 'play') {
      const ev = this.flight.step(dt, inp, this.terrain, ws, this.damage);
      if (ev.droppedAmount > 0) {
        this.damage.totalWaterDroppedKg += ev.droppedAmount * this.flight.spec.maxWaterKg;
      }
      if (ev.touchdownEvent) {
        const rep = this.damage.evaluateLanding(ev.touchdownEvent, this.flight);
        this.audio.playTouchdown();
        if (rep) {
          this.mission.score += rep.bonus;
          this.workshop.purse += Math.round(rep.bonus * 0.5);
          this.mission.setRadio(`TOWER: ${rep.grade}-RANK TOUCHDOWN (${rep.fpm} FPM · ${rep.label})`);
        }
      }
      this.damage.update(dt, this.flight, ws);
      this.decisions.update(dt, inp, this.flight, this.mission, this.damage);
      this.workshop.updateAirmanship(dt, this.flight);
      this.mission.update(dt, this.flight, this.damage, this.renderer.particles);
      this.renderer.particles.update(dt, this.flight, this.mission.fires, this.weather, this.terrain);

      if (this.flight.crashed || this.mission.completed) {
        this.screen = 'debrief';
        if (this.mission.completed) this.workshop.flightsHome += 1;
        this.hangarUI.showDebrief(this.flight, this.mission, this.damage);
      }
    } else if (this.screen === 'debrief') {
      this.orbitAngle += dt * 0.25;
      this.renderer.particles.update(dt, this.flight, this.mission.fires, this.weather, this.terrain);
    }

    this.audio.update(dt, this.flight, this.screen);
    return ws;
  }

  _runDeterministicShot(shotName, seed) {
    this.renderer.resize(1280, 720);
    this.hud.resize(1280, 720);
    const staged = stageShotScene(shotName, seed, this);
    this.screen = staged.screen;
    this.cameraMode = staged.cameraMode;
    this.customChaseOffset = staged.customChaseOffset || null;
    this.customHangarCam = staged.customHangarCam || null;
    if (shotName === 'hangar') {
      this.orbitAngle = 0.62;
    }

    const ws = this.windfield.sample(this.flight.pos, this.weather.preset, this.terrain, this.mission.fires);
    const cam = this._computeDesiredCamera(1.0);
    this.renderer.render(cam, this.flight, this.mission, this.weather, this.damage, ws, this.cameraMode);
    this.hud.render(this.flight, this.mission, this.damage, ws, this.weather, this.cameraMode, {
      decisions: this.decisions,
      workshop: this.workshop,
      viewProj: this.renderer.lastViewProj,
    });
    window.__PYROSKIM_READY__ = true;
  }

  _startMainLoop() {
    let lastTime = performance.now();
    let accum = 0;

    const tick = (now) => {
      const frameDt = clamp((now - lastTime) / 1000, 0, 0.08);
      lastTime = now;
      accum += frameDt;

      let latestWind = null;
      while (accum >= FIXED_DT) {
        latestWind = this._stepSimulation(FIXED_DT);
        accum -= FIXED_DT;
      }
      if (!latestWind) {
        latestWind = this.windfield.sample(this.flight.pos, this.weather.preset, this.terrain, this.mission.fires);
      }

      const camAlpha = this.cameraMode === 'chase' ? clamp(frameDt * 7.5, 0.05, 0.45) : 1.0;
      const cam = this._computeDesiredCamera(camAlpha);
      this.renderer.render(cam, this.flight, this.mission, this.weather, this.damage, latestWind, this.cameraMode);
      this.hud.render(this.flight, this.mission, this.damage, latestWind, this.weather, this.cameraMode, {
        decisions: this.decisions,
        workshop: this.workshop,
        viewProj: this.renderer.lastViewProj,
      });

      requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__PYROSKIM_GAME__ = new PyroskimGame();
});
