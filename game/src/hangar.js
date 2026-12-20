// Cinematic 3D Hangar / Airbase Apron briefing interface & post-sortie debrief controller.
// Uses compact translucent edge rails so the sunlit 3D aircraft in the center stays 100% unobstructed.

import { AIRFRAMES } from './airframes.js';
import { WEATHER_LIST } from './weather.js';
import { CAMPAIGN_SORTIES } from './missions.js';

export class HangarUIController {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.hangarOverlay = document.getElementById('hangar-overlay');
    this.debriefOverlay = document.getElementById('debrief-overlay');
    this.airframeListEl = document.getElementById('airframe-list');
    this.weatherListEl = document.getElementById('weather-list');
    this.sortieListEl = document.getElementById('sortie-list');
    this.specDetailEl = document.getElementById('spec-detail');
    this.sortieDetailEl = document.getElementById('sortie-detail');
    this.telemetryEl = document.getElementById('telemetry-summary');
    this.launchBtn = document.getElementById('btn-launch');
    this.debriefTitleEl = document.getElementById('debrief-title');
    this.debriefGradeEl = document.getElementById('debrief-grade');
    this.debriefBodyEl = document.getElementById('debrief-body');
    this.btnRetry = document.getElementById('btn-retry');
    this.btnBackHangar = document.getElementById('btn-back-hangar');

    this.selectedAirframeId = AIRFRAMES[0].id;
    this.selectedWeatherId = WEATHER_LIST[0].id;
    this.selectedSortieId = CAMPAIGN_SORTIES[0].id;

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

  showHangar(damage) {
    if (this.hangarOverlay) this.hangarOverlay.classList.remove('hidden');
    if (this.debriefOverlay) this.debriefOverlay.classList.add('hidden');
    this.updateTelemetry(damage);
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
      ['Structural Hull', `${Math.round(damage.hull * 100)}%`],
    ];
    this.debriefBodyEl.innerHTML = rows
      .map(([k, v]) => `<div class="debrief-row"><span>${k}</span><strong>${v}</strong></div>`)
      .join('');
  }

  updateTelemetry(damage) {
    if (!this.telemetryEl) return;
    const bestFpm = damage ? damage.bestLandingFpm : 142;
    const dropped = damage ? Math.round(damage.totalWaterDroppedKg) : 0;
    const fires = damage ? damage.totalFiresSuppressed : 0;
    this.telemetryEl.innerHTML = `
      <div class="tele-cell"><span>BEST LANDING</span><strong>${bestFpm} FPM</strong></div>
      <div class="tele-cell"><span>FIRES DOUSED</span><strong>${fires} SECTORS</strong></div>
      <div class="tele-cell"><span>RETARDANT</span><strong>${(dropped / 1000).toFixed(1)} TONS</strong></div>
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
        ['AGILITY', `${activeAf.stallKnotsEmpty} KT Vso`, activeAf.stats.agility],
        ['RUGGEDNESS', activeAf.engineType.toUpperCase(), activeAf.stats.rugged],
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

    // 2. 4 Weather Conditions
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

    // 3. 12 Campaign Sorties (compact scrollable list)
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
