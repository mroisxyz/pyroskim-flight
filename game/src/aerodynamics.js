// 6-DOF aerodynamic flight physics, dynamic water ballast mass shift, lake skimming,
// ground effect, flaps/gear drag, stall dynamics, and runway rollout for PYROSKIM.

import {
  basisFromEuler,
  clamp,
  DEG2RAD,
  lerp,
  METERS_TO_FEET,
  MPS_TO_FPM,
  MPS_TO_KNOTS,
  normalizeHeadingDeg,
  RAD2DEG,
  v3Add,
  v3Dot,
  v3Len,
  v3Scale,
  v3Sub,
} from './math.js';

const GRAVITY = 9.81;
const AIR_DENSITY_SEA = 1.225;

export class FlightDynamics {
  constructor(airframeSpec) {
    this.spec = airframeSpec;
    this.resetOnAirfield(0, 18, 480, Math.PI * 0.5);
  }

  setAirframe(spec) {
    this.spec = spec;
  }

  resetOnAirfield(x, elevation, z, headingRad) {
    this.pos = [x, elevation + 2.12, z];
    this.yaw = headingRad;
    this.pitch = 0.02;
    this.roll = 0;
    const basis = basisFromEuler(this.yaw, this.pitch, this.roll);
    this.vel = v3Scale(basis.forward, 0);
    this.angVel = [0, 0, 0]; // [pitchRate, yawRate, rollRate]
    this.throttle = 0.22;
    this.rpm = 0.35;
    this.propAngle = 0;
    this.gearDown = true;
    this.flaps = 0;
    this.waterFill = 0.65;
    this.fuelFill = 1.0;
    this.dropping = false;
    this.scooping = false;
    this.onGround = true;
    this.onWater = false;
    this.stalling = false;
    this.aoaDeg = 0;
    this.airspeedMps = 0;
    this.airspeedKnots = 0;
    this.altitudeFeet = this.pos[1] * METERS_TO_FEET;
    this.aglMeters = 0;
    this.vsiFpm = 0;
    this.headingDeg = normalizeHeadingDeg(this.yaw * RAD2DEG);
    this.gLoad = 1.0;
    this.slipBall = 0;
    this.controls = { pitch: 0, roll: 0, yaw: 0 };
    this.lastTouchdownFpm = 0;
    this.justTouchedDown = false;
    this.crashed = false;
    this.crashReason = '';
  }

  resetInFlight(pos, yaw, pitch, roll, speedKnots, waterFill = 0.85, fuelFill = 0.86) {
    this.pos = pos.slice();
    this.yaw = yaw;
    this.pitch = pitch;
    this.roll = roll;
    const basis = basisFromEuler(yaw, pitch, roll);
    const mps = speedKnots / MPS_TO_KNOTS;
    this.vel = v3Scale(basis.forward, mps);
    this.angVel = [0, 0, 0];
    this.throttle = 0.78;
    this.rpm = 0.82;
    this.propAngle = 0;
    this.gearDown = false;
    this.flaps = 0;
    this.waterFill = clamp(waterFill, 0, 1);
    this.fuelFill = clamp(fuelFill, 0, 1);
    this.dropping = false;
    this.scooping = false;
    this.onGround = false;
    this.onWater = false;
    this.stalling = false;
    this.aoaDeg = 2.4;
    this.airspeedMps = mps;
    this.airspeedKnots = speedKnots;
    this.altitudeFeet = pos[1] * METERS_TO_FEET;
    this.aglMeters = 50;
    this.vsiFpm = this.vel[1] * MPS_TO_FPM;
    this.headingDeg = normalizeHeadingDeg(yaw * RAD2DEG);
    this.gLoad = 1.0;
    this.slipBall = 0;
    this.controls = { pitch: 0, roll: 0, yaw: 0 };
    this.lastTouchdownFpm = 0;
    this.justTouchedDown = false;
    this.crashed = false;
    this.crashReason = '';
  }

  getTotalMassKg() {
    return (
      this.spec.dryMassKg +
      this.waterFill * this.spec.maxWaterKg +
      this.fuelFill * this.spec.maxFuelKg
    );
  }

  getWaterMassKg() {
    return this.waterFill * this.spec.maxWaterKg;
  }

  getStallSpeedKnots(damageSystem = null) {
    const base = lerp(this.spec.stallKnotsEmpty, this.spec.stallKnotsFull, this.waterFill);
    const pen = damageSystem ? damageSystem.getFlightPenalties().stallPenaltyKt : 0;
    return (base + pen) * (1 - this.flaps * 0.14);
  }

  getBasis() {
    return basisFromEuler(this.yaw, this.pitch, this.roll);
  }

  step(dt, input, terrain, windSample, damageSystem) {
    this.justTouchedDown = false;
    if (this.crashed) {
      this.vel = v3Scale(this.vel, Math.max(0, 1 - dt * 2.5));
      this.rpm = Math.max(0, this.rpm - dt * 0.8);
      return { droppedAmount: 0, scoopedAmount: 0, touchdownEvent: null };
    }

    // Control inputs & throttle smoothing
    this.throttle = clamp(this.throttle + input.throttleDelta * dt * 0.68, 0, 1);
    if (input.toggleGear) this.gearDown = !this.gearDown;
    if (input.toggleFlaps) this.flaps = this.flaps > 0.5 ? 0 : 1;

    const hasFuel = this.fuelFill > 0.001;
    const engineHealth = damageSystem ? clamp(1 - damageSystem.engineWear * 0.5, 0.35, 1) : 1;
    const targetRpm = hasFuel ? (0.18 + this.throttle * 0.82) * engineHealth : 0.02;
    this.rpm = lerp(this.rpm, targetRpm, clamp(dt * 3.8, 0, 1));
    this.propAngle = (this.propAngle + dt * (8 + this.rpm * 46)) % (Math.PI * 2);

    // Fuel consumption scales with throttle
    if (hasFuel) {
      this.fuelFill = Math.max(0, this.fuelFill - dt * (0.00055 + this.throttle * 0.0022));
    }

    // Water / retardant release dynamics — creates upward ballast relief surge!
    let droppedAmount = 0;
    let ballastReliefAccel = 0;
    if (input.drop && this.waterFill > 0.005 && !this.onGround) {
      this.dropping = true;
      droppedAmount = Math.min(this.waterFill, this.spec.dropRatePerSec * dt);
      this.waterFill = Math.max(0, this.waterFill - droppedAmount);
      ballastReliefAccel = 2.6 * (this.spec.maxWaterKg / this.spec.dryMassKg);
    } else {
      this.dropping = false;
    }

    // Compute relative air velocity
    const windVel = windSample ? windSample.vel : [0, 0, 0];
    const airVel = v3Sub(this.vel, windVel);
    const speed = v3Len(airVel);
    this.airspeedMps = speed;
    this.airspeedKnots = speed * MPS_TO_KNOTS;

    // Control authority scales smoothly with airflow so controls answer at every speed
    const stallMps = this.getStallSpeedKnots() / MPS_TO_KNOTS;
    const authority = clamp((speed + 14) / (stallMps * 1.15), 0.25, 1.15);
    const ballastAgility = lerp(1.0, 0.72, this.waterFill);

    this.controls.pitch = lerp(this.controls.pitch, input.pitch, clamp(dt * 9.5, 0, 1));
    this.controls.roll = lerp(this.controls.roll, input.roll, clamp(dt * 9.5, 0, 1));
    this.controls.yaw = lerp(this.controls.yaw, input.yaw, clamp(dt * 8.0, 0, 1));

    // Rotational dynamics with natural stability, coordinated turns & 6-part damage asymmetries
    const pen = damageSystem ? damageSystem.getFlightPenalties() : { rollPull: 0, stallPenaltyKt: 0, pitchScale: 1, thrustScale: 1 };
    const targetPitchRate = this.controls.pitch * this.spec.pitchRate * authority * ballastAgility * pen.pitchScale;
    const targetRollRate = this.controls.roll * this.spec.rollRate * authority * ballastAgility + pen.rollPull;
    const bankTurnYaw = Math.sin(this.roll) * clamp(speed / 58, 0, 1.35) * 0.56;
    const targetYawRate = (this.controls.yaw * this.spec.yawRate * authority) + bankTurnYaw;
    this.slipBall = clamp(this.controls.yaw * 0.7 - pen.rollPull * 1.4, -1, 1);

    // Turbulence buffeting
    const turb = windSample ? (windSample.thermal * 0.03 + (windSample.speed > 12 ? 0.06 : 0.015)) : 0;
    const gustRoll = Math.sin(this.propAngle * 0.17 + this.pos[0] * 0.04) * turb;
    const gustPitch = Math.cos(this.propAngle * 0.13 + this.pos[2] * 0.04) * turb * 0.6;

    this.angVel[0] = lerp(this.angVel[0], targetPitchRate + gustPitch, clamp(dt * 6.5, 0, 1));
    this.angVel[1] = lerp(this.angVel[1], targetYawRate, clamp(dt * 5.2, 0, 1));
    this.angVel[2] = lerp(this.angVel[2], targetRollRate + gustRoll, clamp(dt * 7.2, 0, 1));

    // Apply angular rates (with gentle nose-drop torque if deeply stalled in air)
    const basis = basisFromEuler(this.yaw, this.pitch, this.roll);
    const fwdSpeed = v3Dot(airVel, basis.forward);
    const upSpeed = v3Dot(airVel, basis.up);
    const aoaRad = speed > 6 ? Math.atan2(-upSpeed, Math.max(4, fwdSpeed)) : 0;
    this.aoaDeg = clamp(aoaRad * RAD2DEG, -28, 35);

    this.stalling = !this.onGround && !this.onWater && (this.airspeedKnots < this.getStallSpeedKnots() * 0.96 || this.aoaDeg > 17.5);
    if (this.stalling) {
      this.angVel[0] -= dt * 1.45;
    }

    if (this.onGround) {
      this.roll = lerp(this.roll, 0, clamp(dt * 8, 0, 1));
      this.pitch = clamp(this.pitch + this.angVel[0] * dt * (speed > stallMps * 0.65 ? 1 : 0.15), -0.02, 0.24);
      this.yaw += (this.controls.yaw * 0.85 + this.controls.roll * 0.45) * dt * clamp(speed / 16, 0.15, 1.1);
    } else {
      this.pitch = clamp(this.pitch + this.angVel[0] * dt, -1.18, 1.18);
      this.roll = clamp(this.roll + this.angVel[2] * dt, -1.42, 1.42);
      // Gentle dihedral roll leveling when pilot releases stick
      if (Math.abs(input.roll) < 0.02) {
        this.roll = lerp(this.roll, 0, clamp(dt * 0.42, 0, 1));
      }
      this.yaw += this.angVel[1] * dt;
    }

    const nb = basisFromEuler(this.yaw, this.pitch, this.roll);

    // Aerodynamic Lift, Drag, Thrust & Ground Effect
    const mass = this.getTotalMassKg();
    const airDensity = AIR_DENSITY_SEA * Math.exp(-Math.max(0, this.pos[1]) / 8500);
    const qDyn = 0.5 * airDensity * speed * speed;

    const groundH = terrain.getHeight(this.pos[0], this.pos[2]);
    const surfaceH = Math.max(0, groundH);
    this.aglMeters = Math.max(0, this.pos[1] - surfaceH - 1.9);

    // Ground effect increases lift within 14m of water/runway
    const groundEffect = 1 + clamp(1 - this.aglMeters / 14, 0, 1) * 0.26;

    // Cl curve: steady lift around cruise AoA, drops sharply beyond 17 deg stall
    let cl = 0.28 + this.flaps * 0.44 + clamp(aoaRad, -0.35, 0.30) * 4.4;
    if (this.stalling) cl *= 0.56;
    const liftMag = clamp(qDyn * this.spec.wingAreaM2 * cl * groundEffect, -mass * 18, mass * 34);

    // Parasitic + induced + flaps + gear drag
    const cd = 0.032 + cl * cl * 0.048 + this.flaps * 0.042 + (this.gearDown ? 0.022 : 0) + (this.scooping ? 0.068 : 0);
    const dragMag = qDyn * this.spec.wingAreaM2 * cd;

    // Engine thrust
    const thrustMag = hasFuel ? this.spec.maxThrustN * (0.06 + this.rpm * 0.94) : 0;

    // Side-slip weathervane stabilization (aligns velocity vector cleanly with fuselage nose)
    const sideSpeed = v3Dot(airVel, nb.right);
    const sideForce = -sideSpeed * mass * 1.45;

    let fx = nb.forward[0] * thrustMag + nb.up[0] * liftMag + nb.right[0] * sideForce;
    let fy = nb.forward[1] * thrustMag + nb.up[1] * liftMag + nb.right[1] * sideForce - mass * GRAVITY;
    let fz = nb.forward[2] * thrustMag + nb.up[2] * liftMag + nb.right[2] * sideForce;

    if (speed > 0.2) {
      const invS = 1 / speed;
      fx -= airVel[0] * invS * dragMag;
      fy -= airVel[1] * invS * dragMag;
      fz -= airVel[2] * invS * dragMag;
    }

    // Add ballast drop upward kick & thermal lift nudge
    fy += ballastReliefAccel * mass;
    if (windSample && windSample.thermal > 0.1) {
      fy += windSample.thermal * mass * 0.45;
    }

    // Integrate velocity & position
    const ax = fx / mass;
    const ay = fy / mass;
    const az = fz / mass;
    this.gLoad = clamp((ay + GRAVITY) / GRAVITY, -1.5, 4.5);

    this.vel[0] += ax * dt;
    this.vel[1] += ay * dt;
    this.vel[2] += az * dt;

    // Enforce realistic top airspeed terminal drag
    const maxMps = this.spec.maxKnots / MPS_TO_KNOTS;
    const curSpd = v3Len(this.vel);
    if (curSpd > maxMps * 1.08) {
      const scale = lerp(curSpd, maxMps * 1.08, clamp(dt * 3, 0, 1)) / curSpd;
      this.vel = v3Scale(this.vel, scale);
    }

    this.pos[0] += this.vel[0] * dt;
    this.pos[1] += this.vel[1] * dt;
    this.pos[2] += this.vel[2] * dt;

    // Soft world boundary turn-back barrier
    const bound = 2050;
    if (Math.abs(this.pos[0]) > bound || Math.abs(this.pos[2]) > bound) {
      this.pos[0] = clamp(this.pos[0], -bound, bound);
      this.pos[2] = clamp(this.pos[2], -bound, bound);
      const toCenter = Math.atan2(-this.pos[0], this.pos[2]);
      this.yaw = lerp(this.yaw, toCenter, clamp(dt * 1.5, 0, 1));
    }

    // Surface Contact: Water Skimming vs Runway Landing vs Terrain Strike
    let scoopedAmount = 0;
    let touchdownEvent = null;
    const newGroundH = terrain.getHeight(this.pos[0], this.pos[2]);
    const overWater = newGroundH < -0.35;
    const gearClearance = this.gearDown ? 2.12 : 1.35;

    if (overWater) {
      const waterFloor = 1.15;
      if (this.pos[1] <= waterFloor + 2.4 && this.spec.canScoop && Math.abs(this.roll) < 0.28 && this.airspeedKnots > 55 && this.airspeedKnots < 135) {
        // Amphibious water scoop skimming!
        this.scooping = this.waterFill < 0.995;
        if (this.pos[1] < waterFloor) {
          const sinkFpm = Math.abs(this.vel[1] * MPS_TO_FPM);
          if (sinkFpm > 820 || Math.abs(this.roll) > 0.45) {
            this._triggerCrash(`Water impact (${Math.round(sinkFpm)} FPM)`);
          } else {
            this.pos[1] = waterFloor;
            this.vel[1] = Math.max(0, this.vel[1]);
            this.onWater = true;
            // Water hydroplane drag slows plane gently unless pilot holds throttle
            this.vel[0] *= 1 - dt * 0.24;
            this.vel[2] *= 1 - dt * 0.24;
          }
        }
        if (this.scooping) {
          scoopedAmount = Math.min(1 - this.waterFill, dt * 0.28);
          this.waterFill = clamp(this.waterFill + scoopedAmount, 0, 1);
        }
      } else {
        this.scooping = false;
        this.onWater = false;
        if (this.pos[1] < 0.8) {
          this._triggerCrash('Excessive bank or speed on water contact');
        }
      }
      this.onGround = false;
    } else {
      this.scooping = false;
      this.onWater = false;
      const contactY = newGroundH + gearClearance;
      if (this.pos[1] <= contactY) {
        const wasAirborne = !this.onGround;
        const sinkFpm = Math.abs(Math.min(0, this.vel[1]) * MPS_TO_FPM);
        const runwayHit = terrain.isOverRunway(this.pos[0], this.pos[2]);
        const hardLimit = runwayHit && this.gearDown ? 680 : 380;

        if (wasAirborne && (sinkFpm > hardLimit || Math.abs(this.roll) > 0.44 || (!this.gearDown && !runwayHit && speed > 28))) {
          const reason = !runwayHit
            ? `Terrain collision (${Math.round(sinkFpm)} FPM)`
            : !this.gearDown
              ? 'Belly impact — landing gear retracted'
              : `Hard runway impact (${Math.round(sinkFpm)} FPM)`;
          this._triggerCrash(reason);
        } else {
          this.pos[1] = contactY;
          if (wasAirborne && sinkFpm > 35) {
            this.lastTouchdownFpm = sinkFpm;
            this.justTouchedDown = true;
            touchdownEvent = {
              fpm: sinkFpm,
              onRunway: !!runwayHit,
              airfield: runwayHit ? runwayHit.airfield : null,
              lateralOffset: runwayHit ? Math.abs(runwayHit.lateralOffset) : 99,
              airspeedKnots: this.airspeedKnots,
              gearDown: this.gearDown,
            };
          }
          this.vel[1] = Math.max(0, this.vel[1]);
          this.onGround = true;

          // Rolling friction + wheel braking when throttle low or flaps/brake engaged
          const brake = (this.throttle < 0.12 ? 0.55 : 0.08) + this.flaps * 0.42 + (runwayHit ? 0 : 0.65);
          const dragFactor = Math.max(0, 1 - dt * brake);
          this.vel[0] *= dragFactor;
          this.vel[2] *= dragFactor;
        }
      } else {
        this.onGround = false;
      }
    }

    // Update cockpit telemetry readouts
    this.altitudeFeet = Math.max(0, this.pos[1] * METERS_TO_FEET);
    this.vsiFpm = this.vel[1] * MPS_TO_FPM;
    this.headingDeg = normalizeHeadingDeg(this.yaw * RAD2DEG);

    return { droppedAmount, scoopedAmount, touchdownEvent };
  }

  _triggerCrash(reason) {
    this.crashed = true;
    this.crashReason = reason;
    this.dropping = false;
    this.scooping = false;
    this.throttle = 0;
  }
}
