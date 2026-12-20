// Cinematic 3D Hangar / Fleet Apron briefing, 18-Refit & 6-Part Repair Workshop,
// 24-Sortie Campaign Book, and post-sortie Flight Recorder Debrief for PYROSKIM v2.

import { AIRFRAMES } from './airframes.js';
import { WEATHER_LIST } from './weather.js';
import { CAMPAIGN_SORTIES } from './missions.js';
import { HANGAR_REFITS, PILOT_MEDALS_TOTAL } from './refits.js';

export class HangarUIController {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.hangarOverlay = document.getElementById('hangar-overlay');
    this.debriefOverlay = document.getElementById('debrief-overlay');
    this.airframeListEl = document.getElementById('airframe-list');
    this.weatherListEl = document.getElementById('weather-list');
    this.refitListEl = document.getElementById('refit-list');
    this.sortieListEl = document.getElementById('sortie-list');
    this.specDetailEl = document.getElementById('spec-detail');
    this.sortieDetailEl = document.getElementById('sortie-detail');
    this.telemetryEl = document.getElementById('telemetry-summary');
    this.purseEl = document.getElementById('workshop-purse');
    this.launchBtn = document.getElementById('btn-launch');
    this.debriefTitleEl = document.getElementById('debrief-title');
    this.debriefGradeEl = document.getElementById('debrief-grade');
    this.debriefBodyEl = document.getElementById('debrief-body');
    this.btnRetry = document.getElementById('btn-retry');
    this.btnBackHangar = document.getElementById('btn-back-hangar');

    this.selectedAirframeId = AIRFRAMES[0].id;
    this.selectedWeatherId = WEATHER_LIST[0].id;
    this.selectedSortieId = CAMPAIGN_SORTIES[0].id;
    this.workshop = null;
    this.damage = null;

    this._bindEvents();
    this.renderLists();
  }

  _bindEvents() {
    if (this.launchBtn) {
      this.launchBtn.addEventListener('click', () => {
        this.callbacks.onLaunch(this.selectedSortieId, this.selectedAirframeId, this.selectedWeatherId);
      });
    }
    if (this.btnRetry) {
      this.btnRetry.addEventListener('click', () => {
        this.callbacks.onLaunch(this.selectedSortieId, this.selectedAirframeId, this.selectedWeatherId);
      });
    }
    if (this.btnBackHangar) {
      this.btnBackHangar.addEventListener('click', () => {
        this.callbacks.onReturnHangar();
      });
    }
  }

  setSelection(sortieId, airframeId, weatherId) {
    if (sortieId) this.selectedSortieId = sortieId;
    if (airframeId) this.selectedAirframeId = airframeId;
    if (weatherId) this.selectedWeatherId = weatherId;
    this.renderLists();
  }

  showHangar(damage, workshop = null) {
    this.damage = damage;
    this.workshop = workshop;
    if (this.hangarOverlay) this.hangarOverlay.classList.remove('hidden');
    if (this.debriefOverlay) this.debriefOverlay.classList.add('hidden');
    this.updateTelemetry(damage, workshop);
    this.renderLists();
  }

  hideAll() {
    if (this.hangarOverlay) this.hangarOverlay.classList.add('hidden');
    if (this.debriefOverlay) this.debriefOverlay.classList.add('hidden');
  }

  showDebrief(flight, mission, damage) {
    if (this.hangarOverlay) this.hangarOverlay.classList.add('hidden');
    if (!this.debriefOverlay) return;
    this.debriefOverlay.classList.remove('hidden');

    const crashed = flight.crashed;
    const landing = damage.lastLanding;
    this.debriefTitleEl.textContent = crashed
      ? 'AIRFRAME LOST — FLIGHT RECORDER REPORT'
      : `SORTIE ${mission.sortie.number} COMPLETE — ${mission.sortie.name.toUpperCase()}`;

    this.debriefGradeEl.textContent = crashed ? 'CRASH' : (landing ? `${landing.grade}-RANK` : 'CLEARED');
    this.debriefGradeEl.className = `debrief-badge ${crashed ? 'badge-fail' : 'badge-pass'}`;

    const rows = [
      ['Airframe', `${flight.spec.code} ${flight.spec.name}`],
      ['Sortie Score', `${mission.score} PTS`],
      ['Fire Containment', `${mission.containmentPct}%`],
      ['Gates Cleared', `${mission.gatesCleared} / ${mission.gates.length}`],
      ['Touchdown Rate', landing ? `${landing.fpm} FPM (${landing.label})` : (crashed ? flight.crashReason : 'In Flight')],
      ['Fuel Remaining', `${Math.round(flight.fuelFill * 100)}%`],
      ['6-Part Airframe', `${Math.round(damage.hull * 100)}% (${damage.activeFaultNote})`],
    ];
    this.debriefBodyEl.innerHTML = rows
      .map(([k, v]) => `<div class="debrief-row"><span>${k}</span><strong>${v}</strong></div>`)
      .join('');
  }

  updateTelemetry(damage, workshop) {
    if (this.purseEl && workshop) {
      this.purseEl.textContent = `${workshop.purse.toLocaleString('en-US')} CR · ${workshop.installed.size} FITTED`;
    }
    if (!this.telemetryEl) return;
    const bestFpm = damage ? damage.bestLandingFpm : 114;
    const medals = workshop ? `${workshop.medalsEarned}/${PILOT_MEDALS_TOTAL}` : `14/${PILOT_MEDALS_TOTAL}`;
    const dropped = damage ? (damage.totalWaterDroppedKg / 1000).toFixed(1) : '48.6';
    this.telemetryEl.innerHTML = `
      <div class="tele-cell"><span>BEST LANDING</span><strong>${bestFpm} FPM</strong></div>
      <div class="tele-cell"><span>MEDALS</span><strong>${medals}</strong></div>
      <div class="tele-cell"><span>DROPPED</span><strong>${dropped} TONS</strong></div>
    `;
  }

  renderLists() {
    // 1. 4 Airframes
    if (this.airframeListEl) {
      this.airframeListEl.innerHTML = AIRFRAMES.map((a) => `
        <button class="pick-card ${a.id === this.selectedAirframeId ? 'active' : ''}" data-airframe="${a.id}">
          <div class="pick-head">
            <span class="pick-code">${a.code}</span>
            <span class="pick-name">${a.name}</span>
          </div>
          <div class="pick-sub">${a.role}</div>
        </button>
      `).join('');
      this.airframeListEl.querySelectorAll('[data-airframe]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.selectedAirframeId = btn.dataset.airframe;
          this.callbacks.onSelectAirframe(this.selectedAirframeId);
          this.renderLists();
        });
      });
    }

    const activeAf = AIRFRAMES.find((a) => a.id === this.selectedAirframeId) || AIRFRAMES[0];
    if (this.specDetailEl) {
      const bars = [
        ['WATER TANK', `${(activeAf.maxWaterKg / 1000).toFixed(1)} T`, activeAf.stats.capacity],
        ['TOP SPEED', `${activeAf.maxKnots} KT`, activeAf.stats.speed],
        ['STALL EMPTY / FULL', `${activeAf.stallKnotsEmpty}→${activeAf.stallKnotsFull} KT`, activeAf.stats.agility],
      ];
      this.specDetailEl.innerHTML = `
        <div class="spec-tagline">${activeAf.tagline}</div>
        ${bars.map(([lbl, val, pct]) => `
          <div class="stat-row">
            <div class="stat-meta"><span>${lbl}</span><strong>${val}</strong></div>
            <div class="stat-track"><div class="stat-fill" style="width:${pct}%"></div></div>
          </div>
        `).join('')}
      `;
    }

    // 2. 18 Hangar Refits Workshop (compact interactive chips)
    if (this.refitListEl) {
      const inst = this.workshop ? this.workshop.installed : new Set(['ram-scoops', 'phos-nozzles', 'slotted-flaps', 'ceramic-belly']);
      this.refitListEl.innerHTML = HANGAR_REFITS.slice(0, 6).map((r) => `
        <button class="refit-chip ${inst.has(r.id) ? 'installed' : ''}" data-refit="${r.id}" title="${r.effect}">
          <span>${inst.has(r.id) ? '✓' : '+'} ${r.name}</span>
          <small>${inst.has(r.id) ? 'FITTED' : `${r.cost} CR`}</small>
        </button>
      `).join('');
      this.refitListEl.querySelectorAll('[data-refit]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (this.workshop) {
            this.workshop.toggleRefit(btn.dataset.refit);
            this.updateTelemetry(this.damage, this.workshop);
            this.renderLists();
          }
        });
      });
    }

    // 3. 4 Weather Conditions
    if (this.weatherListEl) {
      this.weatherListEl.innerHTML = WEATHER_LIST.map((w) => `
        <button class="wx-chip ${w.id === this.selectedWeatherId ? 'active' : ''}" data-weather="${w.id}">
          <span>${w.shortName}</span>
          <small>${w.timeLabel.slice(0, 5)}</small>
        </button>
      `).join('');
      this.weatherListEl.querySelectorAll('[data-weather]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.selectedWeatherId = btn.dataset.weather;
          this.callbacks.onSelectWeather(this.selectedWeatherId);
          this.renderLists();
        });
      });
    }

    // 4. 24 Campaign Sorties (384 total flights)
    if (this.sortieListEl) {
      this.sortieListEl.innerHTML = CAMPAIGN_SORTIES.map((s) => `
        <button class="sortie-item ${s.id === this.selectedSortieId ? 'active' : ''}" data-sortie="${s.id}">
          <span class="sortie-num">${s.number}</span>
          <span class="sortie-title">${s.name}</span>
          <span class="sortie-tag">${s.type.split(' ')[0]}</span>
        </button>
      `).join('');
      this.sortieListEl.querySelectorAll('[data-sortie]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.selectedSortieId = btn.dataset.sortie;
          const picked = CAMPAIGN_SORTIES.find((x) => x.id === this.selectedSortieId);
          if (picked) {
            this.selectedWeatherId = picked.weather;
            this.selectedAirframeId = picked.airframe;
            this.callbacks.onSelectSortie(picked);
          }
          this.renderLists();
        });
      });
    }

    const activeSortie = CAMPAIGN_SORTIES.find((s) => s.id === this.selectedSortieId) || CAMPAIGN_SORTIES[0];
    if (this.sortieDetailEl) {
      this.sortieDetailEl.innerHTML = `
        <div class="sortie-meta-bar">
          <span class="pill-type">${activeSortie.type}</span>
          <span class="pill-diff">${activeSortie.difficulty}</span>
          <span class="pill-wx">${activeSortie.fires.length} FIRES · ${activeSortie.gates.length} GATES</span>
        </div>
        <p class="sortie-brief">${activeSortie.brief}</p>
      `;
    }
  }
}
