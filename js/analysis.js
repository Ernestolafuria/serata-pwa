const LIMIT_STANDARD_MG_L = 500.0;

const Fmt = {
  pad2(n) {
    return String(n).padStart(2, "0");
  },

  time(ms) {
    const d = new Date(ms);
    return `${this.pad2(d.getHours())}:${this.pad2(d.getMinutes())}`;
  },

  date(ms) {
    const d = new Date(ms);
    return `${this.pad2(d.getDate())}/${this.pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
  },

  dateTime(ms) {
    return `${this.date(ms)} ${this.time(ms)}`;
  },

  shortDateTime(ms) {
    const d = new Date(ms);
    return `${this.pad2(d.getDate())}/${this.pad2(d.getMonth() + 1)} ${this.time(ms)}`;
  },

  duration(ms) {
    const totMin = Math.round(ms / 60000.0);
    return `${Math.floor(totMin / 60)} h ${totMin % 60} min`;
  },

  mg(v) {
    return String(Math.round(v));
  },

  euro(v) {
    return `${Number(v || 0).toFixed(2).replace(".", ",")} €`;
  },

  dayNumber(ms) {
    const d = new Date(ms);
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  },

  dayTime(ms, nowMs) {
    const diff = this.dayNumber(ms) - this.dayNumber(nowMs);
    if (diff === 0) return this.time(ms);
    if (diff === 1) return `domani ${this.time(ms)}`;
    return this.shortDateTime(ms);
  }
};

const Analysis = {
  curveFor(profile, drinks) {
    const first = Math.min(...drinks.map((d) => d.timeMillis));
    const events = drinks.map((d) => ({
      volumeMl: d.volumeMl,
      abvPercent: d.abvPercent,
      timeHours: (d.timeMillis - first) / 3600000.0,
      stomach: d.stomach
    }));
    return BacCalculator.simulate(profile, events, first);
  },

  totalEthanolGrams(drinks) {
    return drinks.reduce((acc, d) => {
      return acc + BacCalculator.ethanolGrams({
        volumeMl: d.volumeMl,
        abvPercent: d.abvPercent,
        timeHours: 0.0,
        stomach: d.stomach
      });
    }, 0.0);
  },

  liveSummary(curve, nowMs) {
    const pct = Constants.TOLERANCE_PERCENT;
    const central = curve.bacAtMillis(nowMs);
    const prudent = curve.prudentBacAtMillis(nowMs);
    const peakPrudent = curve.prudentPeakMgL;
    const peakMs = curve.millisAt(curve.prudentPeakIndex);

    return [
      `Adesso (+${pct.toFixed(0)}%): ${Fmt.mg(prudent)} mg/L (${BacCalculator.mgLToGL(prudent).toFixed(2).replace(".", ",")} g/L)`,
      `Valore centrale: ${Fmt.mg(central)} mg/L (${BacCalculator.mgLToGL(central).toFixed(2).replace(".", ",")} g/L)`,
      `Aria espirata stimata (+${pct.toFixed(0)}%): ${BacCalculator.brac(prudent).toFixed(2).replace(".", ",")} mg/L`,
      `Picco (+${pct.toFixed(0)}%): ${Fmt.mg(peakPrudent)} mg/L alle ${Fmt.dayTime(peakMs, nowMs)}`
    ].join("\n");
  },

  liveLine(curve, thrMgL, name, nowMs) {
    if (curve.prudentPeakMgL <= thrMgL) {
      return `${name}: mai superata secondo la stima.`;
    }
    const idx = curve.firstPrudentIndexAtOrBelow(thrMgL, curve.prudentPeakIndex);
    if (idx === null) return `${name}: non calcolabile.`;
    const ms = curve.millisAt(idx);
    if (ms <= nowMs) {
      return `${name}: già sotto da ${Fmt.dayTime(ms, nowMs)}.`;
    }
    return `${name}: sotto alle ${Fmt.dayTime(ms, nowMs)} (tra circa ${Fmt.duration(ms - nowMs)}).`;
  },

  liveThresholds(curve, profile, nowMs) {
    const pct = Constants.TOLERANCE_PERCENT;
    const thr = getThresholdMgL(profile);
    const thrNote = thr === 0.0
      ? "La tua soglia è 0,0 g/L (zero tolleranza: neopatentato o under 21)."
      : "La tua soglia è 0,5 g/L.";

    return [
      this.liveLine(curve, LIMIT_STANDARD_MG_L, "Soglia 0,5 g/L", nowMs),
      this.liveLine(curve, 0.0, "Soglia 0,0 g/L", nowMs),
      thrNote,
      `Orari calcolati sulla stima prudente (+${pct.toFixed(0)}%).`,
      "Stima teorica: non usarla per decidere se guidare."
    ].join("\n");
  },

  homeEta(curve, profile, nowMs) {
    const lines = [];
    if (getThresholdMgL(profile) > 0) {
      lines.push(this.liveLine(curve, LIMIT_STANDARD_MG_L, "Soglia 0,5 g/L", nowMs));
    }
    lines.push(this.liveLine(curve, 0.0, "Soglia 0,0 g/L", nowMs));
    return lines.join("\n");
  },

  historyLine(curve, thrMgL, name) {
    if (curve.prudentPeakMgL <= thrMgL) {
      return `${name}: mai superata secondo la stima.`;
    }
    const idx = curve.firstPrudentIndexAtOrBelow(thrMgL, curve.prudentPeakIndex);
    if (idx === null) return `${name}: non calcolabile.`;
    return `${name}: sotto dal ${Fmt.shortDateTime(curve.millisAt(idx))}.`;
  },

  historySummary(curve, drinks) {
    const pct = Constants.TOLERANCE_PERCENT;
    const peakPrudent = curve.prudentPeakMgL;
    const peakMs = curve.millisAt(curve.prudentPeakIndex);
    const spend = drinks.reduce((s, d) => s + Number(d.costEuro || 0), 0);

    return [
      `Bevande: ${drinks.length} (${Math.round(this.totalEthanolGrams(drinks))} g di etanolo puro)`,
      `Picco (+${pct.toFixed(0)}%): ${Fmt.mg(peakPrudent)} mg/L (${BacCalculator.mgLToGL(peakPrudent).toFixed(2).replace(".", ",")} g/L) il ${Fmt.shortDateTime(peakMs)}`,
      `Spesa: ${Fmt.euro(spend)}`,
      this.historyLine(curve, LIMIT_STANDARD_MG_L, "Soglia 0,5 g/L"),
      this.historyLine(curve, 0.0, "Soglia 0,0 g/L")
    ].join("\n");
  }
};