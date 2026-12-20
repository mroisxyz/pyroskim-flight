// Hangar Refit Workshop (24 airframe refits), per-part maintenance & fleet part borrowing,
// 36 pilot medals/feats, and live airmanship streak multiplier for PYROSKIM v3.

export const HANGAR_REFITS = [
  { id: 'ceramic-belly', name: 'Ceramic Fire Shield', cost: 280, effect: '-35% thermal hull wear over crown blazes' },
  { id: 'ram-scoops', name: 'Dual Ram Water Scoops', cost: 320, effect: '+35% Mirror Lake scoop fill rate' },
  { id: 'phos-nozzles', name: 'Wide Phos-Chek Nozzles', cost: 360, effect: '+28% retardant drop footprint radius' },
  { id: 'slotted-flaps', name: 'STOL Slotted Flaps', cost: 300, effect: '-6 KT stall speed on short strips' },
  { id: 'deice-boots', name: 'Storm De-Icing Boots', cost: 260, effect: 'Cancels monsoon crosswind roll buffeting' },
  { id: 'aux-bladders', name: 'Wingtip Fuel Bladders', cost: 290, effect: '+25% sortie fuel endurance' },
  { id: 'carbon-props', name: '4-Blade Carbon Props', cost: 340, effect: '+14% climb torque with heavy water load' },
  { id: 'heavy-oleo', name: 'Reinforced Oleo Struts', cost: 240, effect: '+140 FPM hard-landing shock tolerance' },
  { id: 'wet-brakes', name: 'Hydro-Groove Carbon Brakes', cost: 270, effect: '+40% wet-runway stopping power' },
  { id: 'thermal-flir', name: 'FLIR Smoke-Pierce Radar', cost: 310, effect: 'Highlights ember cores & wind vectors' },
  { id: 'vortex-fins', name: 'Wingtip Vortex Strakes', cost: 250, effect: '+18% low-speed bank turn authority' },
  { id: 'oil-cooler', name: 'Oversized Oil Radiator', cost: 230, effect: '-22% engine temperature at full throttle' },
  { id: 'trim-tabs', name: 'Auto-Balance Trim Tabs', cost: 290, effect: 'Halves asymmetric pull from wing damage' },
  { id: 'high-vis-strobes', name: 'Night SAR Searchlight', cost: 220, effect: 'Illuminates storm approaches & cliffs' },
  { id: 'dump-valves', name: 'Rapid Jettison Valves', cost: 260, effect: 'Instant emergency ballast release' },
  { id: 'kevlar-tail', name: 'Kevlar Rudder Spar', cost: 300, effect: 'Protects tailplane from hail & embers' },
  { id: 'turbo-intercool', name: 'High-Altitude Intercooler', cost: 380, effect: 'Full thrust above 1,500 FT alpine peaks' },
  { id: 'blackbox-pro', name: 'Precision Telemetry Bus', cost: 240, effect: '+15% airmanship streak score bonus' },
  { id: 'baffle-tanks', name: 'Slosh-Baffle Tank Core', cost: 330, effect: 'Stabilizes CG shift during hard canyon banks' },
  { id: 'foam-injector', name: 'Class-A Foam Injector', cost: 350, effect: '+22% crown fire suppression per ton' },
  { id: 'reverse-pitch', name: 'Beta-Range Prop Reverse', cost: 310, effect: '-95 m rollout on flooded coastal strips' },
  { id: 'titanium-skid', name: 'Titanium Step-Hull Skid', cost: 275, effect: 'Eliminates skim drag chop on Mirror Lake' },
  { id: 'cabin-hepa', name: 'Smoke-Seal Cockpit Pack', cost: 210, effect: 'Keeps windscreen & avionics clear in plumes' },
  { id: 'papi-synth', name: 'Synthetic ILS Glideslope', cost: 340, effect: 'Locks glide-slope reference in zero-vis squalls' },
];

export const PILOT_MEDALS_TOTAL = 36;

export class HangarWorkshop {
  constructor() {
    this.purse = 1840;
    this.installed = new Set(['ram-scoops', 'phos-nozzles', 'slotted-flaps', 'ceramic-belly', 'baffle-tanks', 'wet-brakes']);
    this.medalsEarned = 19;
    this.flightsHome = 24;
    this.shopHours = 11;
    this.airmanshipTier = 2; // 0: Steady, 1: Trimmed, 2: On The Numbers, 3: Textbook
    this.airmanshipSec = 26;
  }

  toggleRefit(refitId) {
    const r = HANGAR_REFITS.find((x) => x.id === refitId);
    if (!r) return false;
    if (this.installed.has(refitId)) {
      this.installed.delete(refitId);
      this.purse += Math.round(r.cost * 0.5);
      return true;
    }
    if (this.purse >= r.cost) {
      this.purse -= r.cost;
      this.installed.add(refitId);
      return true;
    }
    return false;
  }

  repairPart(damageSystem, partKey, cost = 120) {
    if (this.purse < cost) return false;
    if (damageSystem.parts[partKey] >= 0.99) return false;
    this.purse -= cost;
    damageSystem.parts[partKey] = 1.0;
    delete damageSystem.borrowedParts[partKey];
    damageSystem.syncOverallHull();
    return true;
  }

  borrowFleetPart(damageSystem, donorCode, partKey) {
    if (!(partKey in damageSystem.parts)) return false;
    damageSystem.parts[partKey] = 0.94;
    damageSystem.borrowedParts[partKey] = donorCode;
    damageSystem.syncOverallHull();
    return true;
  }

  updateAirmanship(dt, flight) {
    if (flight.onGround || flight.crashed) return;
    const clean = !flight.stalling && Math.abs(flight.roll) < 0.72 && flight.airspeedKnots > flight.getStallSpeedKnots() + 8;
    if (clean) {
      this.airmanshipSec += dt;
      if (this.airmanshipSec > 35) this.airmanshipTier = 3;
      else if (this.airmanshipSec > 20) this.airmanshipTier = 2;
      else if (this.airmanshipSec > 8) this.airmanshipTier = 1;
      else this.airmanshipTier = 0;
    } else {
      this.airmanshipSec = Math.max(0, this.airmanshipSec - dt * 3);
      if (this.airmanshipSec < 6) this.airmanshipTier = 0;
    }
  }

  getAirmanshipLabel() {
    const labels = ['STEADY ×1', 'TRIMMED ×2', 'ON THE NUMBERS ×3', 'TEXTBOOK ×4'];
    return labels[this.airmanshipTier] || labels[0];
  }
}
