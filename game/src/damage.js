// 8-Part per-component airframe damage, thermal stress, aerodynamic fault physics,
// fleet donor-part borrowing, and graded runway landing telemetry for PYROSKIM v3.

import { clamp } from './math.js';

export class DamageAndTelemetry {
  constructor() {
    this.reset();
  }

  reset() {
    this.parts = {
      engL: 1.0,
      engR: 1.0,
      leftWing: 1.0,
      rightWing: 1.0,
      tail: 1.0,
      flaps: 1.0,
      gear: 1.0,
      scoop: 1.0,
    };
    this.borrowedParts = {};
    this.hull = 1.0;
    this.engineTemp = 0.28;
    this.engineWear = 0.0;
    this.thermalWarning = false;
    this.overspeedWarning = false;
    this.lowFuelWarning = false;
    this.activeFaultNote = 'ALL 8 SYSTEMS NOMINAL';
    this.lastLanding = null;
    this.bestLandingFpm = 108;
    this.totalWaterDroppedKg = 64200;
    this.totalFiresSuppressed = 16;
    this.sortieEvents = [];
  }

  applyPartHit(partKey, amount, reason = '') {
    const key = partKey === 'engine' ? 'engR' : partKey;
    if (!(key in this.parts)) return;
    this.parts[key] = clamp(this.parts[key] - amount, 0.18, 1.0);
    this.syncOverallHull();
    if (reason) this.sortieEvents.push(reason);
  }

  syncOverallHull() {
    const vals = Object.values(this.parts);
    this.hull = vals.reduce((a, b) => a + b, 0) / vals.length;
    const engAvg = (this.parts.engL + this.parts.engR) * 0.5;
    this.engineWear = 1 - engAvg;

    if (this.parts.rightWing < 0.85) {
      this.activeFaultNote = `R WING ${Math.round(this.parts.rightWing * 100)}% · ROLLS RIGHT · HOLD 2° L`;
    } else if (this.parts.leftWing < 0.85) {
      this.activeFaultNote = `L WING ${Math.round(this.parts.leftWing * 100)}% · ROLLS LEFT · STALL +4 KT`;
    } else if (this.parts.flaps < 0.85) {
      this.activeFaultNote = `FLAPS ${Math.round(this.parts.flaps * 100)}% · ASYM DRAG · +5 KT REF`;
    } else if (this.parts.tail < 0.85) {
      this.activeFaultNote = `TAIL ${Math.round(this.parts.tail * 100)}% · SLOW PITCH AUTHORITY`;
    } else if (this.parts.gear < 0.85) {
      this.activeFaultNote = `GEAR ${Math.round(this.parts.gear * 100)}% · BENT STRUT`;
    } else if (this.parts.engL < 0.85 || this.parts.engR < 0.85) {
      const minEng = Math.round(Math.min(this.parts.engL, this.parts.engR) * 100);
      this.activeFaultNote = `ENGINE ${minEng}% · HOT OIL · THRUST CAP`;
    } else {
      this.activeFaultNote = 'ALL 8 AIRFRAME SYSTEMS NOMINAL';
    }
  }

  getFlightPenalties() {
    const engAvg = (this.parts.engL + this.parts.engR) * 0.5;
    const rollPull = (this.parts.leftWing - this.parts.rightWing) * 0.24 + (this.parts.engL - this.parts.engR) * 0.08;
    const stallPenaltyKt = ((1 - this.parts.leftWing) + (1 - this.parts.rightWing)) * 12 + (1 - this.parts.flaps) * 6;
    const pitchScale = 0.65 + this.parts.tail * 0.35;
    const thrustScale = 0.56 + engAvg * 0.44;
    return { rollPull, stallPenaltyKt, pitchScale, thrustScale };
  }

  update(dt, flight, windSample) {
    const spec = flight.spec;
    const engAvg = (this.parts.engL + this.parts.engR) * 0.5;
    const targetTemp = 0.24 + flight.throttle * 0.56 - clamp(flight.airspeedKnots / 220, 0, 0.20) + (1 - engAvg) * 0.28;
    const fireHeat = windSample ? windSample.heatExposure : 0;
    this.engineTemp = clamp(this.engineTemp + (targetTemp + fireHeat * 0.48 - this.engineTemp) * dt * 1.4, 0.15, 1.0);
    this.thermalWarning = fireHeat > 0.24 || this.engineTemp > 0.84;

    if (fireHeat > 0.34) {
      const wear = (fireHeat - 0.34) * dt * (0.14 / spec.hullStrength);
      this.applyPartHit('rightWing', wear * 0.85);
      this.applyPartHit('engR', wear * 0.55);
      this.applyPartHit('scoop', wear * 0.45);
    }

    this.overspeedWarning = flight.airspeedKnots > spec.maxKnots * 0.96;
    if (flight.airspeedKnots > spec.maxKnots * 1.02) {
      this.applyPartHit('leftWing', dt * 0.08);
      this.applyPartHit('flaps', dt * 0.07);
      this.applyPartHit('tail', dt * 0.06);
    }

    this.lowFuelWarning = flight.fuelFill < 0.22;

    if (this.hull <= 0.18 && !flight.crashed) {
      flight._triggerCrash('Structural airframe failure from cumulative heat & stress');
    }
  }

  evaluateLanding(touchdownEvent, flight) {
    if (!touchdownEvent) return null;
    const { fpm, onRunway, airfield, lateralOffset, gearDown } = touchdownEvent;

    if (!gearDown) {
      this.applyPartHit('scoop', 0.42, 'Belly scrape damaged scoop doors');
    } else if (fpm > 360) {
      this.applyPartHit('gear', ((fpm - 360) / 480) * 0.32, 'Hard landing bent main gear');
    }

    let grade = 'B';
    let label = 'FIRM TOUCHDOWN';
    let bonus = 250;

    if (!onRunway) {
      grade = 'C';
      label = 'OFF-FIELD LANDING';
      bonus = 100;
    } else if (fpm < 160 && lateralOffset < 6.5 && gearDown) {
      grade = 'S';
      label = 'GREASER BUTTER';
      bonus = 900;
    } else if (fpm < 280 && lateralOffset < 11.0 && gearDown) {
      grade = 'A';
      label = 'PRECISION TOUCHDOWN';
      bonus = 600;
    } else if (fpm < 450 && gearDown) {
      grade = 'B';
      label = 'FIRM TOUCHDOWN';
      bonus = 320;
    } else {
      grade = 'C';
      label = 'HARD LANDING';
      bonus = 120;
    }

    if (onRunway && fpm < this.bestLandingFpm) {
      this.bestLandingFpm = Math.round(fpm);
    }

    const report = {
      grade,
      label,
      fpm: Math.round(fpm),
      airfieldName: airfield ? airfield.name : 'Backcountry',
      centerlineMeters: Math.round(lateralOffset * 10) / 10,
      bonus,
      fuelPct: Math.round(flight.fuelFill * 100),
      hullPct: Math.round(this.hull * 100),
    };
    this.lastLanding = report;
    this.sortieEvents.push(`${report.grade}-GRADE · ${report.fpm} FPM @ ${report.airfieldName}`);
    return report;
  }
}
