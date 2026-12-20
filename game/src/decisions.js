// Live mid-sortie tactical pilot decision engine ([1] vs [2]) and advancing wildfire/squall front
// clock for PYROSKIM v3. Turns water load, fuel margin, 8-part damage & wet braking into high-stakes calls.

export class TacticalDecisionSystem {
  constructor() {
    this.active = null;
    this.resolvedCount = 0;
    this.history = [];
    this.cooldown = 16;
    this.frontBanner = null;
  }

  reset() {
    this.active = null;
    this.resolvedCount = 0;
    this.history = [];
    this.cooldown = 12;
    this.frontBanner = {
      kind: 'fire',
      title: 'CROWN FIRE REACHES MIRROR VILLAGE IN',
      countdownSec: 222,
      totalSec: 360,
      statusLeft: 'FRONT 340 M OUT · FOEHN 21 KT',
      statusRight: 'DROP HOLDS LINE · +900 PTS',
      accent: '#ff8a34',
    };
  }

  setFrontBanner(banner) {
    this.frontBanner = banner ? { ...banner } : null;
  }

  triggerDecision(decision) {
    this.active = {
      ...decision,
      timer: decision.duration || 12,
    };
  }

  createWildfireWindShiftDecision(flight, mission) {
    const fuelKg = Math.round(flight.fuelFill * flight.spec.maxFuelKg);
    return {
      id: 'wind-shift-drop',
      header: 'WIND SHIFT · RIDGE',
      context: `Blaze 340 m from Village (${mission.containmentPct}% held)`,
      duration: 12,
      option1: {
        title: 'PRESS LOW DROP',
        detail: '+900 PTS · Holds line · Heat wear',
        tag: 'HIGH RISK',
        color: '#ff9638',
      },
      option2: {
        title: 'DUMP & DIVERT RWY 09',
        detail: `+350 PTS · Safe ${fuelKg} kg fuel`,
        tag: 'SAFE RTB',
        color: '#46e8a4',
      },
    };
  }

  createMonsoonWetRunwayDecision(flight) {
    const fuelPct = Math.round(flight.fuelFill * 100);
    return {
      id: 'wet-runway-call',
      header: 'SQUALL ON RWY 06',
      context: 'Flooded pier · 54% brake · 26 KT XW',
      duration: 10,
      option1: {
        title: 'LAND WET NOW',
        detail: 'Stop 340/480 m · +750 PTS',
        tag: 'ON FINAL',
        color: '#4be3ff',
      },
      option2: {
        title: 'HOLD & DIVERT KESTREL',
        detail: `Dry strip · -14% of ${fuelPct}% fuel`,
        tag: 'DIVERT',
        color: '#ffb838',
      },
    };
  }

  update(dt, input, flight, mission, damage) {
    if (this.frontBanner && !flight.onGround) {
      this.frontBanner.countdownSec = Math.max(0, this.frontBanner.countdownSec - dt);
    }

    if (!this.active) {
      this.cooldown -= dt;
      if (this.cooldown <= 0 && !flight.onGround && mission.elapsed > 14 && this.resolvedCount < 2) {
        if (mission.fires.length > 0 && mission.containmentPct < 80) {
          this.triggerDecision(this.createWildfireWindShiftDecision(flight, mission));
        } else {
          this.triggerDecision(this.createMonsoonWetRunwayDecision(flight));
        }
        this.cooldown = 36;
      }
      return null;
    }

    this.active.timer -= dt;
    let choice = 0;
    if (input && input.chooseOption1) choice = 1;
    else if (input && input.chooseOption2) choice = 2;
    else if (this.active.timer <= 0) choice = 1;

    if (choice > 0) {
      const dec = this.active;
      this.active = null;
      this.resolvedCount += 1;
      let radioMsg = '';

      if (dec.id === 'wind-shift-drop') {
        if (choice === 1) {
          mission.score += 900;
          damage.applyPartHit('rightWing', 0.14, 'Ridge ember scorched right flap');
          radioMsg = 'CALL [1] PRESS DROP (+900) · WATCH R-WING!';
        } else {
          mission.score += 350;
          flight.waterFill = Math.max(0, flight.waterFill - 0.5);
          radioMsg = 'CALL [2] BALLAST DUMPED · LIGHT FOR RWY 09!';
        }
      } else {
        if (choice === 1) {
          mission.score += 750;
          radioMsg = 'CALL [1] WET LANDING RWY 06 · FULL BRAKES!';
        } else {
          mission.score += 250;
          flight.fuelFill = Math.max(0.08, flight.fuelFill - 0.10);
          radioMsg = 'CALL [2] DIVERT KESTREL · SAVE THROTTLE!';
        }
      }
      this.history.push({ id: dec.id, choice });
      mission.setRadio(radioMsg);
      return { id: dec.id, choice, radioMsg };
    }

    return null;
  }
}
