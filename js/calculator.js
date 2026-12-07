const Sex = {
  M: { id: "M", label: "Maschio" },
  F: { id: "F", label: "Femmina" }
};

const Tolerance = {
  OCCASIONAL: { id: "OCCASIONAL", label: "Occasionale", betaMgPerLPerH: 120.0 },
  MODERATE: { id: "MODERATE", label: "Moderato", betaMgPerLPerH: 150.0 },
  HABITUAL: { id: "HABITUAL", label: "Abituale", betaMgPerLPerH: 180.0 }
};

const Stomach = {
  EMPTY: { id: "EMPTY", label: "Vuoto", choiceLabel: "No, stomaco vuoto", fBio: 1.0, kaPerHour: 4.5 },
  SNACK: { id: "SNACK", label: "Spuntino", choiceLabel: "Uno spuntino", fBio: 0.9, kaPerHour: 3.0 },
  FULL: { id: "FULL", label: "Pieno", choiceLabel: "Sì, pasto completo", fBio: 0.8, kaPerHour: 2.0 }
};

const LicenseCategory = {
  NEW: { id: "NEW", label: "Neopatentato", thresholdMgL: 0.0 },
  STANDARD: { id: "STANDARD", label: "Standard", thresholdMgL: 500.0 }
};

const Constants = {
  TOLERANCE_PERCENT: 20.0,
  UPPER_FACTOR: 1.20,
  PRUDENT_BETA_FACTOR: 0.85,
  ETHANOL_DENSITY: 0.789,
  WATER_FRACTION: 0.80,
  BRAC_DIVISOR: 2.3,
  STEP_HOURS: 1.0 / 60.0,
  MAX_SIMULATION_HOURS: 72.0,

  WATSON_M_CONST: 2.447,
  WATSON_M_AGE: 0.09516,
  WATSON_M_HEIGHT: 0.1074,
  WATSON_M_WEIGHT: 0.3362,
  WATSON_F_CONST: -2.097,
  WATSON_F_HEIGHT: 0.1069,
  WATSON_F_WEIGHT: 0.2466
};

function getThresholdMgL(profile) {
  const lic = LicenseCategory[profile.license] || LicenseCategory.STANDARD;
  if (lic.id === "NEW" || Number(profile.age) < 21) return 0.0;
  return lic.thresholdMgL;
}

class BacCurve {
  constructor(startMillis, bacMgL, prudentBacMgL) {
    this.startMillis = startMillis;
    this.bacMgL = bacMgL;
    this.prudentBacMgL = prudentBacMgL;
    this.stepMillis = Constants.STEP_HOURS * 3600000.0;
  }

  millisAt(index) {
    return this.startMillis + Math.round(index * this.stepMillis);
  }

  bacAtMillis(ms) {
    const i = Math.round((ms - this.startMillis) / this.stepMillis);
    if (i < 0 || i >= this.bacMgL.length) return 0.0;
    return this.bacMgL[i];
  }

  prudentBacAtMillis(ms) {
    const i = Math.round((ms - this.startMillis) / this.stepMillis);
    if (i < 0 || i >= this.prudentBacMgL.length) return 0.0;
    return this.prudentBacMgL[i];
  }

  get peakIndex() {
    let bestIdx = 0;
    for (let i = 1; i < this.bacMgL.length; i++) {
      if (this.bacMgL[i] > this.bacMgL[bestIdx]) bestIdx = i;
    }
    return bestIdx;
  }

  get peakMgL() {
    return this.bacMgL[this.peakIndex] ?? 0.0;
  }

  get prudentPeakIndex() {
    let bestIdx = 0;
    for (let i = 1; i < this.prudentBacMgL.length; i++) {
      if (this.prudentBacMgL[i] > this.prudentBacMgL[bestIdx]) bestIdx = i;
    }
    return bestIdx;
  }

  get prudentPeakMgL() {
    return this.prudentBacMgL[this.prudentPeakIndex] ?? 0.0;
  }

  firstPrudentIndexAtOrBelow(thresholdMgL, fromIndex) {
    for (let i = Math.max(0, fromIndex); i < this.prudentBacMgL.length; i++) {
      if (this.prudentBacMgL[i] <= thresholdMgL) return i;
    }
    return null;
  }
}

const BacCalculator = {
  totalBodyWater(profile) {
    const age = Number(profile.age);
    const h = Number(profile.heightCm);
    const w = Number(profile.weightKg);
    if (profile.sex === "M") {
      return Constants.WATSON_M_CONST -
        Constants.WATSON_M_AGE * age +
        Constants.WATSON_M_HEIGHT * h +
        Constants.WATSON_M_WEIGHT * w;
    }
    return Constants.WATSON_F_CONST +
      Constants.WATSON_F_HEIGHT * h +
      Constants.WATSON_F_WEIGHT * w;
  },

  ethanolGrams(drink) {
    return Number(drink.volumeMl) * (Number(drink.abvPercent) / 100.0) * Constants.ETHANOL_DENSITY;
  },

  bacMax(drink, tbw) {
    const st = Stomach[drink.stomach] || Stomach.EMPTY;
    return (this.ethanolGrams(drink) * Constants.WATER_FRACTION / tbw * st.fBio) * 1000.0;
  },

  simulate(profile, drinks, startMillis) {
    if (!drinks || drinks.length === 0) throw new Error("Nessuna bevanda inserita");
    const tbw = this.totalBodyWater(profile);
    if (!(tbw > 0)) throw new Error("Acqua corporea non valida: controlla altezza, peso ed età");

    const tol = Tolerance[profile.tolerance] || Tolerance.MODERATE;
    const beta = tol.betaMgPerLPerH;
    const prudentBeta = beta * Constants.PRUDENT_BETA_FACTOR;
    const dt = Constants.STEP_HOURS;

    const tStart = Math.min(...drinks.map((d) => d.timeHours));
    const tLastDrink = Math.max(...drinks.map((d) => d.timeHours));
    const bacMaxList = drinks.map((d) => this.bacMax(d, tbw));
    const maxSteps = Math.floor(Constants.MAX_SIMULATION_HOURS / dt);

    const centralValues = [0.0];
    const prudentValues = [0.0];
    let bac = 0.0;
    let prudentBac = 0.0;
    let tPrev = tStart;

    for (let m = 1; m <= maxSteps; m++) {
      const tm = tStart + m * dt;
      let inflow = 0.0;
      for (let idx = 0; idx < drinks.length; idx++) {
        const d = drinks[idx];
        if (tm > d.timeHours) {
          const from = Math.max(tPrev, d.timeHours);
          const st = Stomach[d.stomach] || Stomach.EMPTY;
          const ka = st.kaPerHour;
          inflow += bacMaxList[idx] *
            (Math.exp(-ka * (from - d.timeHours)) - Math.exp(-ka * (tm - d.timeHours)));
        }
      }
      bac = Math.max(0.0, bac + inflow - beta * dt);
      prudentBac = Math.max(0.0, prudentBac + inflow * Constants.UPPER_FACTOR - prudentBeta * dt);

      centralValues.push(bac);
      prudentValues.push(prudentBac);
      tPrev = tm;

      if (tm > tLastDrink && bac <= 0.0 && prudentBac <= 0.0) break;
    }

    return new BacCurve(startMillis, centralValues, prudentValues);
  },

  mgLToGL(mgL) {
    return mgL / 1000.0;
  },

  brac(mgL) {
    return this.mgLToGL(mgL) / Constants.BRAC_DIVISOR;
  }
};