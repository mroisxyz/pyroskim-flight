// Structural integrity, wildfire thermal stress, engine wear, and graded landing telemetry for PYROSKIM.

import { clamp } from './math.js';

export class DamageAndTelemetry {
  constructor() {
    this.reset();
  }

  reset() {
    this.hull = 1.0;
    this.engineTemp = 0.28; // 0..1 normalized
    this.engineWear = 0.0;
    this.thermalWarning = false;
    this.overspeedWarning = false;
    this.lowFuelWarning = false;
    this.lastLanding = null;
    this.bestLandingFpm = 142;
    this.totalWaterDroppedKg = 0;
    this.totalFiresSuppressed = 0;
    this.sortieEvents = [];
  }

  update(dt, flight, windSample) {
    const spec = flight.spec;

    // Engine temperature responds to throttle & airspeed cooling
    const targetTemp = 0.22 + flight.throttle * 0.56 - clamp(flight.airspeedKnots / 220, 0, 0.20);
    const fireHeat = windSample ? windSample.heatExposure : 0;
    this.engineTemp = clamp(this.engineTemp + (targetTemp + fireHeat * 0.45 - this.engineTemp) * dt * 1.4, 0.15, 1.0);
    this.thermalWarning = fireHeat > 0.25 || this.engineTemp > 0.85;

    if (fireHeat > 0.35) {
      this.hull = clamp(this.hull - (fireHeat - 0.35) * dt * (0.14 / spec.hullStrength), 0, 1);
    }

    // Overspeed structural flutter above maxKnots
    this.overspeedWarning = flight.airspeedKnots > spec.maxKnots * 0.96;
    if (flight.airspeedKnots > spec.maxKnots * 1.02) {
      this.hull = clamp(this.hull - dt * 0.08, 0, 1);
      this.engineWear = clamp(this.engineWear + dt * 0.04, 0, 0.8);
    }

    this.lowFuelWarning = flight.fuelFill < 0.20;

    if (this.hull <= 0.001 && !flight.crashed) {
      flight._triggerCrash('Airframe structural failure from thermal & aerodynamic overload');
    }
  }

  evaluateLanding(touchdownEvent, flight) {
    if (!touchdownEvent) return null;
    const { fpm, onRunway, airfield, lateralOffset, gearDown } = touchdownEvent;

    if (!gearDown) {
      this.hull = clamp(this.hull - 0.35, 0.05, 1);
    } else if (fpm > 380) {
      this.hull = clamp(this.hull - ((fpm - 380) / 500) * 0.25, 0.05, 1);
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
