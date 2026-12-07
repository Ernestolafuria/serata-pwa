function parseItNumber(str) {
  if (str === null || str === undefined) return NaN;
  const cleaned = String(str).trim().replace(",", ".");
  if (!cleaned) return NaN;
  return Number(cleaned);
}

function minutesOfDayFromMs(ms) {
  const d = new Date(ms);
  return d.getHours() * 60 + d.getMinutes();
}

function minutesOfDayToTimeInput(mins) {
  return `${Fmt.pad2(Math.floor(mins / 60))}:${Fmt.pad2(mins % 60)}`;
}

function timeInputToMinutesOfDay(hhmm) {
  const parts = String(hhmm || "").split(":");
  if (parts.length !== 2) return minutesOfDayFromMs(Date.now());
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return minutesOfDayFromMs(Date.now());
  return Math.max(0, Math.min(23 * 60 + 59, h * 60 + m));
}

function minutesOfDayToMillis(minutesOfDay, nowMs) {
  const cal = new Date(nowMs);
  cal.setHours(Math.floor(minutesOfDay / 60), minutesOfDay % 60, 0, 0);
  if (cal.getTime() > nowMs) {
    cal.setDate(cal.getDate() - 1);
  }
  return cal.getTime();
}

const appState = {
  tab: "HOME",
  showInfo: false,
  openedSessionId: null,
  historyPeriod: "TOTAL",
  historyOffset: 0,
  profileText: ProfileStore.load(),
  stomach: EveningStore.loadStomach(),
  drinks: EveningStore.loadDrinks(),
  nowMs: Date.now(),

  get validProfile() {
    const p = this.profileText;
    const age = parseInt(String(p.age).trim(), 10);
    const height = parseItNumber(p.height);
    const weight = parseItNumber(p.weight);
    if (Number.isNaN(age) || age < 14 || age > 120) return null;
    if (Number.isNaN(height) || height < 100.0 || height > 250.0) return null;
    if (Number.isNaN(weight) || weight < 30.0 || weight > 300.0) return null;
    return {
      sex: p.sex,
      age,
      heightCm: height,
      weightKg: weight,
      tolerance: p.tolerance,
      license: p.license
    };
  },

  get curve() {
    const p = this.validProfile;
    if (!p || this.drinks.length === 0) return null;
    try {
      return Analysis.curveFor(p, this.drinks);
    } catch {
      return null;
    }
  },

  get totalCost() {
    return this.drinks.reduce((sum, d) => sum + Number(d.costEuro || 0), 0);
  },

  saveProfile() {
    ProfileStore.save(this.profileText);
    if (window.GroupsSync && this.drinks.length > 0) {
      window.GroupsSync.syncCurrentEvening(this);
    }
  },

  setStomach(s) {
    this.stomach = s;
    EveningStore.saveStomach(s);
  },

  commitDrinks(list) {
    const sorted = [...list].sort((a, b) => a.timeMillis - b.timeMillis);
    this.drinks = sorted;
    EveningStore.saveDrinks(sorted);
    if (sorted.length > 0) {
      EveningStore.getOrCreateSessionId();
    }
    if (window.GroupsSync) {
      window.GroupsSync.syncCurrentEvening(this);
    }
  },

  addDrink(drink) {
    LibraryStore.recordUse(
      drink.name || "Bevanda personalizzata",
      drink.volumeMl,
      drink.abvPercent,
      drink.costEuro,
      Date.now()
    );
    this.commitDrinks([...this.drinks, drink]);
  },

  replaceDrink(index, updated) {
    const copy = [...this.drinks];
    if (index >= 0 && index < copy.length) {
      copy[index] = updated;
      this.commitDrinks(copy);
    }
  },

  removeDrink(index) {
    const copy = [...this.drinks];
    if (index >= 0 && index < copy.length) {
      copy.splice(index, 1);
      this.commitDrinks(copy);
    }
  },

  clearDrinks() {
    this.commitDrinks([]);
    EveningStore.resetSessionId();
  }
};

const viewContainer = document.getElementById("viewContainer");
const modalBackdrop = document.getElementById("modalBackdrop");
const modalBox = document.getElementById("modalBox");

function closeModal() {
  modalBackdrop.classList.add("hidden");
  modalBox.innerHTML = "";
}

function openModal(buildFn) {
  modalBox.innerHTML = "";
  modalBackdrop.classList.remove("hidden");
  buildFn(modalBox);
}

modalBackdrop.addEventListener("click", (e) => {
  if (e.target === modalBackdrop) closeModal();
});

function setTab(newTab) {
  appState.tab = newTab;
  if (newTab !== "HISTORY") appState.openedSessionId = null;
  if (newTab !== "PROFILE") appState.showInfo = false;
  if (newTab !== "GROUPS" && window.GroupsSync) {
    window.GroupsSync.closeGroup();
  }
  document.querySelectorAll(".tab").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === newTab);
  });
  renderApp();
  if (newTab === "GROUPS" && window.GroupsSync && window.GroupsSync.getState().user) {
    window.GroupsSync.reloadCurrent();
  }
}

document.querySelectorAll(".tab").forEach((btn) => {
  btn.addEventListener("click", () => setTab(btn.dataset.tab));
});

function renderApp() {
  appState.nowMs = Date.now();
  viewContainer.innerHTML = "";

  if (appState.tab === "HOME") renderHomeView();
  else if (appState.tab === "DATA") renderDataView();
  else if (appState.tab === "HISTORY") renderHistoryView();
  else if (appState.tab === "GROUPS") renderGroupsView();
  else if (appState.tab === "PROFILE") {
    if (appState.showInfo) renderInfoView();
    else renderProfileView();
  }
}

window.renderApp = renderApp;

function makeChipGroup(title, options, selectedId, getLabel, onSelect) {
  const wrap = document.createElement("div");
  wrap.className = "chip-group";
  const lbl = document.createElement("span");
  lbl.className = "muted";
  lbl.textContent = title;
  wrap.appendChild(lbl);

  const row = document.createElement("div");
  row.className = "chip-row";
  options.forEach((opt) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip" + (opt.id === selectedId ? " selected" : "");
    b.textContent = getLabel(opt);
    b.addEventListener("click", () => onSelect(opt.id));
    row.appendChild(b);
  });
  wrap.appendChild(row);
  return wrap;
}

function makeField(labelText, inputType, value, step, placeholder, onInput) {
  const wrap = document.createElement("div");
  wrap.className = "field";
  const l = document.createElement("label");
  l.textContent = labelText;
  const inp = document.createElement("input");
  inp.type = inputType;
  if (step) inp.step = step;
  if (placeholder) inp.placeholder = placeholder;
  inp.value = value ?? "";
  inp.addEventListener("input", (e) => onInput(e.target.value));
  wrap.append(l, inp);
  return wrap;
}

// -- 1. HOME (BEVANDE) --
function renderHomeView() {
  viewContainer.innerHTML = "";
  const p = appState.validProfile;
  const curve = appState.curve;
  const now = appState.nowMs;

  if (!p) {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <h2 class="section-title">Completa il profilo</h2>
      <p class="muted">Servono sesso, età, altezza e peso per stimare il tasso alcolemico.</p>
    `;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn-primary";
    btn.textContent = "Vai al profilo";
    btn.addEventListener("click", () => setTab("PROFILE"));
    card.appendChild(btn);
    viewContainer.appendChild(card);
  } else {
    const bacMg = curve ? curve.prudentBacAtMillis(now) : 0.0;
    const laterMg = curve ? curve.prudentBacAtMillis(now + 5 * 60000) : 0.0;
    const thr = getThresholdMgL(p);
    const above = bacMg > thr;

    let heroClass = "hero-zero";
    if (bacMg > 0.0) heroClass = above ? "hero-above" : "hero-below";

    let trend = "Alcol a zero";
    if (!curve) trend = "Nessuna bevanda";
    else if (laterMg > bacMg + 1.0) trend = "In salita ↑";
    else if (laterMg < bacMg - 1.0) trend = "In discesa ↓";
    else if (bacMg > 0.0) trend = "Stabile";

    const thrText = thr === 0.0 ? "0,0 g/L" : "0,5 g/L";
    const statusLine = bacMg > 0.0
      ? `<p class="pre-text">${above ? `Stima sopra la soglia di ${thrText}` : `Stima sotto la soglia di ${thrText}`}</p>`
      : "";
    const etaLine = curve ? `<p class="pre-text">${Analysis.homeEta(curve, p, now)}</p>` : "";

    const card = document.createElement("div");
    card.className = `card ${heroClass}`;
    card.innerHTML = `
      <span class="muted">Tasso alcolemico stimato (limite +${Constants.TOLERANCE_PERCENT.toFixed(0)}%)</span>
      <div class="hero-row">
        <span class="hero-bac">${(bacMg / 1000.0).toFixed(2).replace(".", ",")} g/L</span>
        <span class="hero-trend">${trend}</span>
      </div>
      ${statusLine}
      <div class="section-title">Costo totale della serata: ${Fmt.euro(appState.totalCost)}</div>
      ${etaLine}
      <span class="muted">Aggiornato alle ${Fmt.time(now)}</span>
    `;
    viewContainer.appendChild(card);
  }

  const stomachBlock = document.createElement("div");
  stomachBlock.className = "card";
  stomachBlock.appendChild(
    makeChipGroup(
      "Hai mangiato?",
      Object.values(Stomach),
      appState.stomach,
      (s) => s.choiceLabel,
      (id) => {
        appState.setStomach(id);
        renderHomeView();
      }
    )
  );
  const stNote = document.createElement("p");
  stNote.className = "muted";
  stNote.textContent = "Vale per le bevande che aggiungi da ora.";
  stomachBlock.appendChild(stNote);
  viewContainer.appendChild(stomachBlock);

  const listTitle = document.createElement("h2");
  listTitle.className = "section-title";
  listTitle.textContent = "Cosa hai bevuto";
  viewContainer.appendChild(listTitle);

  if (appState.drinks.length === 0) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = 'Ancora niente. Premi "Aggiungi bevanda".';
    viewContainer.appendChild(empty);
  } else {
    appState.drinks.forEach((d, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "drink-item";
      const stLabel = (Stomach[d.stomach] || Stomach.EMPTY).label.toLowerCase();
      const costPart = d.costEuro > 0 ? ` · ${Fmt.euro(d.costEuro)}` : "";
      btn.innerHTML = `
        <span class="drink-item-title">${d.name || "Bevanda personalizzata"}</span>
        <span class="muted">${Math.round(d.volumeMl)} mL · ${Number(d.abvPercent).toFixed(1).replace(".", ",")}% · ${Fmt.dayTime(d.timeMillis, now)} · stomaco ${stLabel}${costPart}</span>
      `;
      btn.addEventListener("click", () => openEditDrinkModal(idx));
      viewContainer.appendChild(btn);
    });

    const tip = document.createElement("p");
    tip.className = "muted";
    tip.textContent = "Tocca una bevanda per cambiare orario, quantità o costo, o per eliminarla.";
    viewContainer.appendChild(tip);
  }

  const last = appState.drinks[appState.drinks.length - 1];
  const bacNow = curve ? curve.bacAtMillis(now) : 0.0;
  if (last && (now - last.timeMillis) > 6 * 3600000 && bacNow <= 0.0) {
    const doneNote = document.createElement("p");
    doneNote.className = "pre-text";
    doneNote.textContent = 'La serata sembra conclusa. Premi "Nuova serata" per ricominciare.';
    viewContainer.appendChild(doneNote);
  }

  const addBtn = document.createElement("button");
  addBtn.type = "button";
  addBtn.className = "btn-primary";
  addBtn.textContent = "Aggiungi bevanda";
  addBtn.addEventListener("click", openDrinkPickerModal);
  viewContainer.appendChild(addBtn);

  if (appState.drinks.length > 0) {
    const newEveningBtn = document.createElement("button");
    newEveningBtn.type = "button";
    newEveningBtn.className = "btn-secondary";
    newEveningBtn.textContent = "Nuova serata";
    newEveningBtn.addEventListener("click", openNewEveningModal);
    viewContainer.appendChild(newEveningBtn);
  }

  const disc = document.createElement("p");
  disc.className = "muted";
  disc.textContent = "Stima teorica: può differire molto dal valore reale. Non usarla per decidere se metterti alla guida: se hai bevuto, non guidare.";
  viewContainer.appendChild(disc);
}

// -- MODALI BEVANDE --
function openDrinkPickerModal() {
  openModal((box) => {
    let query = "";
    let customList = LibraryStore.loadCustom();
    const recentsList = LibraryStore.loadRecents().slice(0, 5).map((r) => ({
      name: r.name,
      category: RECENT_CATEGORY,
      detail: null,
      volumeMl: r.volumeMl,
      abvPercent: r.abvPercent
    }));

    const header = document.createElement("div");
    header.className = "modal-header";
    header.innerHTML = `<h3>Scegli la bevanda</h3>`;
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.textContent = "✕";
    closeBtn.addEventListener("click", closeModal);
    header.appendChild(closeBtn);
    box.appendChild(header);

    const searchField = makeField("Cerca (es. spritz, birra, gin)", "text", "", null, "Cerca...", (val) => {
      query = val;
      drawList();
    });
    box.appendChild(searchField);

    const listEl = document.createElement("div");
    listEl.className = "picker-list";
    box.appendChild(listEl);

    function drawList() {
      listEl.innerHTML = "";
      const sections = [];
      const rFiltered = DrinkCatalog.filter(recentsList, query);
      if (rFiltered.length) sections.push([RECENT_CATEGORY, rFiltered]);

      const cFiltered = DrinkCatalog.filter(customList, query);
      if (cFiltered.length) sections.push([MY_DRINKS_CATEGORY, cFiltered]);

      const grouped = {};
      DrinkCatalog.search(query).forEach((d) => {
        if (!grouped[d.category]) grouped[d.category] = [];
        grouped[d.category].push(d);
      });
      Object.entries(grouped).forEach(([cat, arr]) => sections.push([cat, arr]));

      if (sections.length === 0) {
        const p = document.createElement("p");
        p.className = "muted";
        p.textContent = 'Nessun risultato. Premi "Nuovo drink" per crearne uno tuo.';
        listEl.appendChild(p);
        return;
      }

      sections.forEach(([cat, items]) => {
        const catTitle = document.createElement("div");
        catTitle.className = "picker-cat";
        catTitle.textContent = cat;
        listEl.appendChild(catTitle);

        items.forEach((d) => {
          const row = document.createElement("div");
          row.className = "picker-row";

          const pickBtn = document.createElement("button");
          pickBtn.type = "button";
          pickBtn.className = "picker-pick";
          const grams = d.volumeMl * (d.abvPercent / 100.0) * Constants.ETHANOL_DENSITY;
          const baseSub = `${Math.round(d.volumeMl)} mL · ${d.abvPercent.toFixed(1).replace(".", ",")}% · ${grams.toFixed(1).replace(".", ",")} g di alcol`;
          const sub = d.detail ? `${d.detail} · ${baseSub}` : baseSub;
          pickBtn.innerHTML = `<div class="drink-item-title">${d.name}</div><div class="muted">${sub}</div>`;
          pickBtn.addEventListener("click", () => {
            closeModal();
            openCostModal(d);
          });
          row.appendChild(pickBtn);

          if (cat === MY_DRINKS_CATEGORY) {
            const delBtn = document.createElement("button");
            delBtn.type = "button";
            delBtn.className = "btn-danger-text";
            delBtn.textContent = "Elimina";
            delBtn.addEventListener("click", () => {
              LibraryStore.removeCustom(d);
              customList = LibraryStore.loadCustom();
              drawList();
            });
            row.appendChild(delBtn);
          }

          listEl.appendChild(row);
        });
      });
    }

    drawList();

    const actions = document.createElement("div");
    actions.className = "modal-actions";
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = "Chiudi";
    cancelBtn.addEventListener("click", closeModal);

    const newBtn = document.createElement("button");
    newBtn.type = "button";
    newBtn.className = "primary-action";
    newBtn.textContent = "Nuovo drink";
    newBtn.addEventListener("click", () => {
      closeModal();
      openNewDrinkModal();
    });

    actions.append(cancelBtn, newBtn);
    box.appendChild(actions);
  });
}

function openCostModal(drink) {
  const lbl = drinkLabel(drink.name, drink.detail);
  const suggested = LibraryStore.lastCostFor(lbl, drink.volumeMl, drink.abvPercent);

  openModal((box) => {
    let costStr = suggested && suggested > 0 ? suggested.toFixed(2).replace(".", ",") : "";
    box.innerHTML = `
      <h3>${drink.name}</h3>
      <p class="muted">${Math.round(drink.volumeMl)} mL · ${drink.abvPercent.toFixed(1).replace(".", ",")}%</p>
    `;
    const errEl = document.createElement("p");
    errEl.className = "error-text";

    box.appendChild(
      makeField("Quanto l'hai pagato? (€)", "text", costStr, null, "es. 6,00", (val) => {
        costStr = val;
        errEl.textContent = "";
      })
    );

    const hint = document.createElement("p");
    hint.className = "muted";
    hint.textContent = "Lascia vuoto se non hai pagato (0 €).";
    box.append(hint, errEl);

    const actions = document.createElement("div");
    actions.className = "modal-actions";
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = "Annulla";
    cancelBtn.addEventListener("click", closeModal);

    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "primary-action";
    addBtn.textContent = "Aggiungi";
    addBtn.addEventListener("click", () => {
      const c = costStr.trim() === "" ? 0.0 : parseItNumber(costStr);
      if (Number.isNaN(c) || c < 0 || c > 10000) {
        errEl.textContent = "Inserisci un costo valido (€).";
        return;
      }
      appState.addDrink({
        volumeMl: drink.volumeMl,
        abvPercent: drink.abvPercent,
        timeMillis: Date.now(),
        stomach: appState.stomach,
        name: lbl,
        costEuro: c
      });
      closeModal();
      renderHomeView();
    });

    actions.append(cancelBtn, addBtn);
    box.appendChild(actions);
  });
}

function openNewDrinkModal() {
  openDrinkFormModal({
    title: "Nuovo drink",
    confirmLabel: "Aggiungi",
    isNew: true,
    initial: {
      volumeMl: 0,
      abvPercent: 0,
      timeMillis: Date.now(),
      stomach: appState.stomach,
      name: "",
      costEuro: 0
    },
    onConfirm: (drink, saveToList) => {
      appState.addDrink(drink);
      if (saveToList && drink.name) {
        LibraryStore.addCustom(drink.name, drink.volumeMl, drink.abvPercent);
      }
      closeModal();
      renderHomeView();
    }
  });
}

function openEditDrinkModal(index) {
  const d = appState.drinks[index];
  if (!d) return;

  openDrinkFormModal({
    title: d.name || "Bevanda personalizzata",
    confirmLabel: "Salva",
    isNew: false,
    initial: d,
    onDelete: () => {
      appState.removeDrink(index);
      closeModal();
      renderHomeView();
    },
    onConfirm: (updated) => {
      appState.replaceDrink(index, updated);
      closeModal();
      renderHomeView();
    }
  });
}

function openDrinkFormModal({ title, confirmLabel, isNew, initial, onConfirm, onDelete }) {
  const originalMillis = initial.timeMillis;
  const originalMinutes = minutesOfDayFromMs(originalMillis);

  let name = initial.name || "";
  let volumeStr = initial.volumeMl > 0 ? String(Math.round(initial.volumeMl)) : "";
  let abvStr = initial.abvPercent > 0 ? String(initial.abvPercent).replace(".", ",") : "";
  let costStr = initial.costEuro > 0 ? initial.costEuro.toFixed(2).replace(".", ",") : "";
  let minutes = originalMinutes;
  let stomach = initial.stomach || "EMPTY";
  let saveToList = true;

  openModal((box) => {
    const h3 = document.createElement("h3");
    h3.textContent = title;
    box.appendChild(h3);

    if (isNew) {
      box.appendChild(
        makeField("Nome (es. il mio spritz)", "text", name, null, "Nome bevanda", (v) => {
          name = v;
        })
      );
    }

    box.appendChild(makeField("Volume (mL)", "text", volumeStr, null, "es. 330", (v) => { volumeStr = v; }));
    box.appendChild(makeField("Gradazione (% vol)", "text", abvStr, null, "es. 5,0", (v) => { abvStr = v; }));
    box.appendChild(makeField("Costo (€)", "text", costStr, null, "0,00", (v) => { costStr = v; }));

    const timeField = document.createElement("div");
    timeField.className = "field";
    timeField.innerHTML = `<label>Orario</label>`;
    const timeInp = document.createElement("input");
    timeInp.type = "time";
    timeInp.value = minutesOfDayToTimeInput(minutes);
    timeInp.addEventListener("change", (e) => {
      minutes = timeInputToMinutesOfDay(e.target.value);
    });
    timeField.appendChild(timeInp);
    box.appendChild(timeField);

    const stGroup = makeChipGroup(
      "Avevi mangiato?",
      Object.values(Stomach),
      stomach,
      (s) => s.choiceLabel,
      (id) => {
        stomach = id;
        stGroup.replaceWith(
          makeChipGroup("Avevi mangiato?", Object.values(Stomach), stomach, (s) => s.choiceLabel, (newId) => {
            stomach = newId;
          })
        );
      }
    );
    box.appendChild(stGroup);

    if (isNew) {
      const swWrap = document.createElement("label");
      swWrap.className = "switch-row";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = saveToList;
      cb.addEventListener("change", (e) => { saveToList = e.target.checked; });
      const span = document.createElement("span");
      span.textContent = "Salva nel mio elenco";
      swWrap.append(cb, span);
      box.appendChild(swWrap);
    }

    const errEl = document.createElement("p");
    errEl.className = "error-text";
    box.appendChild(errEl);

    if (onDelete) {
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-danger-text";
      delBtn.textContent = "Elimina bevanda";
      delBtn.addEventListener("click", onDelete);
      box.appendChild(delBtn);
    }

    const actions = document.createElement("div");
    actions.className = "modal-actions";
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = "Annulla";
    cancelBtn.addEventListener("click", closeModal);

    const okBtn = document.createElement("button");
    okBtn.type = "button";
    okBtn.className = "primary-action";
    okBtn.textContent = confirmLabel;
    okBtn.addEventListener("click", () => {
      const v = parseItNumber(volumeStr);
      const g = parseItNumber(abvStr);
      const c = costStr.trim() === "" ? 0.0 : parseItNumber(costStr);

      if (Number.isNaN(v) || v <= 0 || v > 5000) {
        errEl.textContent = "Inserisci un volume valido (mL).";
        return;
      }
      if (Number.isNaN(g) || g <= 0 || g > 100) {
        errEl.textContent = "Inserisci una gradazione valida (% vol).";
        return;
      }
      if (Number.isNaN(c) || c < 0 || c > 10000) {
        errEl.textContent = "Inserisci un costo valido (€).";
        return;
      }
      if (isNew && saveToList && !name.trim()) {
        errEl.textContent = "Dai un nome al drink per salvarlo nell'elenco.";
        return;
      }

      const t = minutes === originalMinutes
        ? originalMillis
        : minutesOfDayToMillis(minutes, Date.now());
      const finalName = isNew ? (name.trim() || null) : initial.name;

      onConfirm({
        volumeMl: v,
        abvPercent: g,
        timeMillis: t,
        stomach,
        name: finalName,
        costEuro: c
      }, isNew && saveToList);
    });

    actions.append(cancelBtn, okBtn);
    box.appendChild(actions);
  });
}

function openNewEveningModal() {
  openModal((box) => {
    box.innerHTML = `
      <h3>Nuova serata</h3>
      <p class="pre-text">Vuoi salvare questa serata nello storico prima di ricominciare?</p>
    `;

    const skipBtn = document.createElement("button");
    skipBtn.type = "button";
    skipBtn.className = "btn-danger-text";
    skipBtn.textContent = "Ricomincia senza salvare";
    skipBtn.addEventListener("click", () => {
      appState.clearDrinks();
      closeModal();
      renderHomeView();
    });
    box.appendChild(skipBtn);

    const actions = document.createElement("div");
    actions.className = "modal-actions";
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = "Annulla";
    cancelBtn.addEventListener("click", closeModal);

    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "primary-action";
    saveBtn.textContent = "Salva e ricomincia";
    saveBtn.addEventListener("click", () => {
      const p = appState.validProfile;
      const list = [...appState.drinks];
      if (p && list.length > 0) {
        const created = Date.now();
        const firstMs = Math.min(...list.map((d) => d.timeMillis));
        HistoryStore.add({
          id: created,
          name: `Serata del ${Fmt.date(firstMs)}`,
          createdMillis: created,
          profile: p,
          drinks: list
        });
      }
      appState.clearDrinks();
      closeModal();
      renderHomeView();
    });

    actions.append(cancelBtn, saveBtn);
    box.appendChild(actions);
  });
}

// -- 2. GRAFICO --
function renderDataView() {
  viewContainer.innerHTML = "";
  const p = appState.validProfile;
  const curve = appState.curve;
  const now = appState.nowMs;

  if (!p) {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `<p class="pre-text">Completa il profilo per vedere il grafico.</p>`;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn-primary";
    btn.textContent = "Vai al profilo";
    btn.addEventListener("click", () => setTab("PROFILE"));
    card.appendChild(btn);
    viewContainer.appendChild(card);
    return;
  }

  if (!curve) {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `<p class="pre-text">Aggiungi almeno una bevanda nella scheda Bevande per vedere il grafico.</p>`;
    viewContainer.appendChild(card);
    return;
  }

  const chartCard = document.createElement("div");
  chartCard.className = "card";
  chartCard.innerHTML = `<div class="section-title">Andamento stimato (mg/L)</div>`;
  const canvas = document.createElement("canvas");
  chartCard.appendChild(canvas);
  viewContainer.appendChild(chartCard);
  renderBacChart(canvas, curve, getThresholdMgL(p), now);

  const valCard = document.createElement("div");
  valCard.className = "card";
  valCard.innerHTML = `
    <div class="section-title">Valori</div>
    <p class="pre-text">${Analysis.liveSummary(curve, now)}</p>
    <p class="pre-text">Bevande: ${appState.drinks.length} · ${Math.round(Analysis.totalEthanolGrams(appState.drinks))} g di alcol puro</p>
  `;
  viewContainer.appendChild(valCard);

  const etaCard = document.createElement("div");
  etaCard.className = "card";
  etaCard.innerHTML = `
    <div class="section-title">Quando torni sotto soglia</div>
    <p class="pre-text">${Analysis.liveThresholds(curve, p, now)}</p>
  `;
  viewContainer.appendChild(etaCard);
}

// -- 3. STORICO --
function periodRange(period, offset) {
  if (period === "TOTAL") return null;
  const now = new Date();
  if (period === "MONTH") {
    const start = new Date(now.getFullYear(), now.getMonth() + offset, 1, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth() + offset + 1, 1, 0, 0, 0, 0);
    return [start.getTime(), end.getTime()];
  }
  const start = new Date(now.getFullYear() + offset, 0, 1, 0, 0, 0, 0);
  const end = new Date(now.getFullYear() + offset + 1, 0, 1, 0, 0, 0, 0);
  return [start.getTime(), end.getTime()];
}

function periodLabel(period, range) {
  if (!range) return "Totale";
  const d = new Date(range[0]);
  if (period === "MONTH") {
    const raw = d.toLocaleDateString("it-IT", { month: "long", year: "numeric" });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }
  return String(d.getFullYear());
}

function renderHistoryView() {
  viewContainer.innerHTML = "";
  const allSessions = HistoryStore.loadAll();

  if (appState.openedSessionId !== null) {
    const session = allSessions.find((s) => s.id === appState.openedSessionId);
    if (session) {
      renderSessionDetail(session);
      return;
    }
    appState.openedSessionId = null;
  }

  if (allSessions.length === 0) {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `<p class="pre-text">Nessuna serata salvata.\nDalla scheda Bevande premi "Nuova serata" e scegli di salvarla.</p>`;
    viewContainer.appendChild(card);
    return;
  }

  const stats = allSessions.map((s) => {
    const startMs = Math.min(...s.drinks.map((d) => d.timeMillis));
    const cost = s.drinks.reduce((acc, d) => acc + Number(d.costEuro || 0), 0);
    let peakUpperMgL = null;
    try {
      peakUpperMgL = Analysis.curveFor(s.profile, s.drinks).prudentPeakMgL;
    } catch {
      peakUpperMgL = null;
    }
    return { session: s, startMs, cost, peakUpperMgL };
  }).sort((a, b) => b.startMs - a.startMs);

  const range = periodRange(appState.historyPeriod, appState.historyOffset);
  const filtered = range
    ? stats.filter((st) => st.startMs >= range[0] && st.startMs < range[1])
    : stats;

  const spend = filtered.reduce((acc, st) => acc + st.cost, 0);
  const peaks = filtered.map((st) => st.peakUpperMgL).filter((v) => v !== null);
  const peakMax = peaks.length > 0 ? Math.max(...peaks) : null;

  const sumCard = document.createElement("div");
  sumCard.className = "card";
  sumCard.innerHTML = `<div class="section-title">Riepilogo</div>`;

  const periods = [
    { id: "MONTH", label: "Mese" },
    { id: "YEAR", label: "Anno" },
    { id: "TOTAL", label: "Totale" }
  ];
  sumCard.appendChild(
    makeChipGroup("Periodo", periods, appState.historyPeriod, (o) => o.label, (id) => {
      appState.historyPeriod = id;
      appState.historyOffset = 0;
      renderHistoryView();
    })
  );

  if (appState.historyPeriod !== "TOTAL") {
    const nav = document.createElement("div");
    nav.className = "period-nav";
    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.textContent = "‹";
    prevBtn.addEventListener("click", () => {
      appState.historyOffset -= 1;
      renderHistoryView();
    });

    const lbl = document.createElement("span");
    lbl.className = "section-title";
    lbl.textContent = periodLabel(appState.historyPeriod, range);

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.textContent = "›";
    nextBtn.disabled = appState.historyOffset >= 0;
    nextBtn.addEventListener("click", () => {
      appState.historyOffset += 1;
      renderHistoryView();
    });

    nav.append(prevBtn, lbl, nextBtn);
    sumCard.appendChild(nav);
  }

  const metrics = document.createElement("div");
  metrics.innerHTML = `
    <div class="section-title">Spesa: ${Fmt.euro(spend)}</div>
    <p class="pre-text">Serate: ${filtered.length}</p>
    <p class="pre-text">${peakMax === null ? "Picco massimo: –" : `Picco massimo (+${Constants.TOLERANCE_PERCENT.toFixed(0)}%): ${(peakMax / 1000.0).toFixed(2).replace(".", ",")} g/L`}</p>
  `;
  sumCard.appendChild(metrics);
  viewContainer.appendChild(sumCard);

  if (filtered.length === 0) {
    const emptyP = document.createElement("p");
    emptyP.className = "muted";
    emptyP.textContent = "Nessuna serata in questo periodo.";
    viewContainer.appendChild(emptyP);
  }

  filtered.forEach((st) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "drink-item";
    const peakText = st.peakUpperMgL !== null
      ? ` · picco ${(st.peakUpperMgL / 1000.0).toFixed(2).replace(".", ",")} g/L`
      : "";
    const costText = st.cost > 0 ? ` · ${Fmt.euro(st.cost)}` : "";
    btn.innerHTML = `
      <span class="drink-item-title">${st.session.name}</span>
      <span class="muted">${Fmt.dateTime(st.startMs)}</span>
      <span class="muted">${st.session.drinks.length} bevande${peakText}${costText}</span>
    `;
    btn.addEventListener("click", () => {
      appState.openedSessionId = st.session.id;
      renderHistoryView();
    });
    viewContainer.appendChild(btn);
  });
}

function renderSessionDetail(session) {
  viewContainer.innerHTML = "";
  const backBtn = document.createElement("button");
  backBtn.type = "button";
  backBtn.className = "btn-link";
  backBtn.textContent = "← Torna all'elenco";
  backBtn.addEventListener("click", () => {
    appState.openedSessionId = null;
    renderHistoryView();
  });
  viewContainer.appendChild(backBtn);

  const p = session.profile;
  const sexLbl = (Sex[p.sex] || Sex.M).label;
  const tolLbl = (Tolerance[p.tolerance] || Tolerance.MODERATE).label.toLowerCase();
  const licLbl = (LicenseCategory[p.license] || LicenseCategory.STANDARD).label.toLowerCase();

  const metaCard = document.createElement("div");
  metaCard.className = "card";
  metaCard.innerHTML = `
    <h2 class="section-title">${session.name}</h2>
    <span class="muted">Salvata il ${Fmt.dateTime(session.createdMillis)}</span>
    <p class="pre-text">${sexLbl}, ${p.age} anni, ${Math.round(p.heightCm)} cm, ${Number(p.weightKg).toFixed(1).replace(".", ",")} kg · consumo ${tolLbl} · patente ${licLbl}</p>
  `;
  viewContainer.appendChild(metaCard);

  const drinksCard = document.createElement("div");
  drinksCard.className = "card";
  drinksCard.innerHTML = `<div class="section-title">Bevande</div>`;
  [...session.drinks].sort((a, b) => a.timeMillis - b.timeMillis).forEach((d) => {
    const stLbl = (Stomach[d.stomach] || Stomach.EMPTY).label.toLowerCase();
    const costPart = d.costEuro > 0 ? ` · ${Fmt.euro(d.costEuro)}` : "";
    const row = document.createElement("p");
    row.className = "pre-text";
    row.textContent = `• ${d.name ? `${d.name}: ` : ""}${Math.round(d.volumeMl)} mL al ${Number(d.abvPercent).toFixed(1).replace(".", ",")}% alle ${Fmt.time(d.timeMillis)}, stomaco ${stLbl}${costPart}`;
    drinksCard.appendChild(row);
  });
  viewContainer.appendChild(drinksCard);

  let curve = null;
  try {
    curve = Analysis.curveFor(p, session.drinks);
  } catch {
    curve = null;
  }

  const resCard = document.createElement("div");
  resCard.className = "card";
  if (!curve) {
    resCard.innerHTML = `<p class="error-text">Impossibile ricalcolare questa serata.</p>`;
    viewContainer.appendChild(resCard);
  } else {
    resCard.innerHTML = `
      <p class="pre-text">${Analysis.historySummary(curve, session.drinks)}</p>
      <div class="section-title">Andamento stimato (mg/L)</div>
    `;
    const canvas = document.createElement("canvas");
    resCard.appendChild(canvas);
    viewContainer.appendChild(resCard);
    renderBacChart(canvas, curve, getThresholdMgL(p), null);
  }

  const delBtn = document.createElement("button");
  delBtn.type = "button";
  delBtn.className = "btn-secondary";
  delBtn.textContent = "Elimina serata";
  delBtn.addEventListener("click", () => {
    HistoryStore.delete(session.id);
    appState.openedSessionId = null;
    renderHistoryView();
  });
  viewContainer.appendChild(delBtn);
}

// -- 4. GRUPPI --
function renderGroupsView() {
  viewContainer.innerHTML = "";
  const gs = window.GroupsSync ? window.GroupsSync.getState() : null;

  if (!gs || !gs.ready) {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `<p class="pre-text">Connessione ai gruppi in corso...</p>`;
    viewContainer.appendChild(card);
    return;
  }

  if (gs.error) {
    const errCard = document.createElement("div");
    errCard.className = "card";
    errCard.innerHTML = `<p class="error-text">${gs.error}</p>`;
    viewContainer.appendChild(errCard);
  }

  if (!gs.user) {
    renderGroupsAuthCard();
    return;
  }

  if (gs.openedGroupId) {
    const group = gs.groups.find((g) => g.id === gs.openedGroupId);
    if (group) {
      renderGroupDetail(group, gs);
      return;
    }
    window.GroupsSync.closeGroup();
  }

  // Card account + nickname
  const accCard = document.createElement("div");
  accCard.className = "card";
  let nickVal = gs.nickname || "";
  accCard.innerHTML = `
    <h2 class="section-title">Account: ${gs.nickname || "Amico"}</h2>
    <span class="muted">${gs.user.email || "Account Google"} · Invio automatico attivo a ogni drink sui gruppi con interruttore ON</span>
  `;
  accCard.appendChild(
    makeField("Il tuo nome nel gruppo", "text", nickVal, null, "Es. Davide", (v) => {
      nickVal = v;
    })
  );

  const accRow = document.createElement("div");
  accRow.className = "modal-actions";

  const saveNickBtn = document.createElement("button");
  saveNickBtn.type = "button";
  saveNickBtn.className = "primary-action";
  saveNickBtn.textContent = "Salva nome";
  saveNickBtn.addEventListener("click", async () => {
    await window.GroupsSync.updateNickname(nickVal);
    renderGroupsView();
  });

  const outBtn = document.createElement("button");
  outBtn.type = "button";
  outBtn.textContent = "Esci";
  outBtn.addEventListener("click", () => window.GroupsSync.logout());

  accRow.append(saveNickBtn, outBtn);
  accCard.appendChild(accRow);
  viewContainer.appendChild(accCard);

  // Azioni Crea / Unisciti
  const actionsRow = document.createElement("div");
  actionsRow.className = "groups-actions-grid";

  const createBtn = document.createElement("button");
  createBtn.type = "button";
  createBtn.className = "btn-primary";
  createBtn.textContent = "Crea gruppo";
  createBtn.addEventListener("click", openCreateGroupModal);

  const joinBtn = document.createElement("button");
  joinBtn.type = "button";
  joinBtn.className = "btn-secondary";
  joinBtn.textContent = "Entra con codice";
  joinBtn.addEventListener("click", openJoinGroupModal);

  actionsRow.append(createBtn, joinBtn);
  viewContainer.appendChild(actionsRow);

  if (gs.loading) {
    const loadP = document.createElement("p");
    loadP.className = "muted";
    loadP.textContent = "Aggiornamento gruppi...";
    viewContainer.appendChild(loadP);
  }

  if (gs.groups.length === 0) {
    const emptyCard = document.createElement("div");
    emptyCard.className = "card";
    emptyCard.innerHTML = `<p class="pre-text">Non sei ancora in nessun gruppo.\nCrea un gruppo o inserisci il codice invito di un amico.</p>`;
    viewContainer.appendChild(emptyCard);
    return;
  }

  gs.groups.forEach((g) => {
    const syncOn = GroupPrefsStore.isSyncEnabled(g.id);
    const memberCount = Array.isArray(g.memberIds) ? g.memberIds.length : 1;

    const card = document.createElement("div");
    card.className = "card";

    const topRow = document.createElement("div");
    topRow.className = "group-card-top";
    topRow.innerHTML = `
      <div>
        <div class="drink-item-title">${g.name}</div>
        <div class="muted">Codice: <strong>${g.inviteCode}</strong> · ${memberCount} ${memberCount === 1 ? "membro" : "membri"}</div>
      </div>
    `;

    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "btn-link";
    openBtn.textContent = "Statistiche →";
    openBtn.addEventListener("click", () => window.GroupsSync.openGroup(g.id));
    topRow.appendChild(openBtn);
    card.appendChild(topRow);

    const swRow = document.createElement("label");
    swRow.className = "switch-row";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = syncOn;
    cb.addEventListener("change", (e) => {
      GroupPrefsStore.setSyncEnabled(g.id, e.target.checked);
      if (e.target.checked && appState.drinks.length > 0) {
        window.GroupsSync.syncCurrentEvening(appState);
      }
      renderGroupsView();
    });
    const lbl = document.createElement("span");
    lbl.textContent = syncOn ? "Invio automatico drink: ON" : "Invio automatico drink: OFF";
    swRow.append(cb, lbl);
    card.appendChild(swRow);

    viewContainer.appendChild(card);
  });
}

function renderGroupsAuthCard() {
  let email = "";
  let password = "";
  let nickname = "";
  let mode = "LOGIN"; // "LOGIN" | "REGISTER"

  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `
    <h2 class="section-title">Accedi ai Gruppi</h2>
    <p class="muted">Condividi automaticamente drink, picco massimo e spesa delle serate con i tuoi amici (gratuito su PWA e Android).</p>
  `;

  const googleBtn = document.createElement("button");
  googleBtn.type = "button";
  googleBtn.className = "btn-primary";
  googleBtn.textContent = "Continua con Google";
  googleBtn.addEventListener("click", () => window.GroupsSync.signInGoogle());
  card.appendChild(googleBtn);

  const formWrap = document.createElement("div");
  formWrap.className = "auth-form";

  function drawForm() {
    formWrap.innerHTML = "";
    if (mode === "REGISTER") {
      formWrap.appendChild(
        makeField("Nickname (visibile nel gruppo)", "text", nickname, null, "Es. Davide", (v) => {
          nickname = v;
        })
      );
    }
    formWrap.appendChild(
      makeField("Email", "email", email, null, "nome@esempio.it", (v) => {
        email = v;
      })
    );
    formWrap.appendChild(
      makeField("Password", "password", password, null, "Almeno 6 caratteri", (v) => {
        password = v;
      })
    );

    const submitBtn = document.createElement("button");
    submitBtn.type = "button";
    submitBtn.className = "btn-secondary";
    submitBtn.textContent = mode === "LOGIN" ? "Accedi con Email" : "Registrati con Email";
    submitBtn.addEventListener("click", () => {
      if (mode === "LOGIN") {
        window.GroupsSync.signInEmail(email, password);
      } else {
        window.GroupsSync.registerEmail(email, password, nickname);
      }
    });
    formWrap.appendChild(submitBtn);

    const toggleModeBtn = document.createElement("button");
    toggleModeBtn.type = "button";
    toggleModeBtn.className = "btn-link";
    toggleModeBtn.textContent = mode === "LOGIN"
      ? "Non hai un account? Registrati"
      : "Hai già un account? Accedi";
    toggleModeBtn.addEventListener("click", () => {
      mode = mode === "LOGIN" ? "REGISTER" : "LOGIN";
      drawForm();
    });
    formWrap.appendChild(toggleModeBtn);
  }

  drawForm();
  card.appendChild(formWrap);
  viewContainer.appendChild(card);
}

function renderGroupDetail(group, gs) {
  const backBtn = document.createElement("button");
  backBtn.type = "button";
  backBtn.className = "btn-link";
  backBtn.textContent = "← Tutti i gruppi";
  backBtn.addEventListener("click", () => {
    window.GroupsSync.closeGroup();
    renderGroupsView();
  });
  viewContainer.appendChild(backBtn);

  const infoCard = document.createElement("div");
  infoCard.className = "card";
  infoCard.innerHTML = `
    <h2 class="section-title">${group.name}</h2>
    <p class="muted">Codice invito da condividere: <strong>${group.inviteCode}</strong></p>
  `;
  const refreshBtn = document.createElement("button");
  refreshBtn.type = "button";
  refreshBtn.className = "btn-secondary";
  refreshBtn.textContent = gs.loading ? "Aggiornamento..." : "Aggiorna dati";
  refreshBtn.disabled = gs.loading;
  refreshBtn.addEventListener("click", () => window.GroupsSync.reloadCurrent());
  infoCard.appendChild(refreshBtn);
  viewContainer.appendChild(infoCard);

  const range = periodRange(gs.period, gs.offset);
  const filtered = (gs.evenings || []).filter((ev) => {
    const t = Number(ev.startMillis || ev.updatedAt || 0);
    if (!range) return true;
    return t >= range[0] && t < range[1];
  });

  const statsCard = document.createElement("div");
  statsCard.className = "card";
  statsCard.innerHTML = `<div class="section-title">Statistiche del gruppo</div>`;

  const periods = [
    { id: "MONTH", label: "Mese" },
    { id: "YEAR", label: "Anno" },
    { id: "TOTAL", label: "Totale" }
  ];
  statsCard.appendChild(
    makeChipGroup("Periodo", periods, gs.period, (o) => o.label, (id) => {
      gs.period = id;
      gs.offset = 0;
      renderGroupsView();
    })
  );

  if (gs.period !== "TOTAL") {
    const nav = document.createElement("div");
    nav.className = "period-nav";
    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.textContent = "‹";
    prevBtn.addEventListener("click", () => {
      gs.offset -= 1;
      renderGroupsView();
    });

    const lbl = document.createElement("span");
    lbl.className = "section-title";
    lbl.textContent = periodLabel(gs.period, range);

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.textContent = "›";
    nextBtn.disabled = gs.offset >= 0;
    nextBtn.addEventListener("click", () => {
      gs.offset += 1;
      renderGroupsView();
    });

    nav.append(prevBtn, lbl, nextBtn);
    statsCard.appendChild(nav);
  }

  const totalDrinks = filtered.reduce((acc, ev) => acc + Number(ev.drinkCount || 0), 0);
  const totalSpend = filtered.reduce((acc, ev) => acc + Number(ev.totalCostEuro || 0), 0);
  const peaks = filtered.map((ev) => Number(ev.peakPrudentGL || 0)).filter((v) => v > 0);
  const maxPeakGL = peaks.length > 0 ? Math.max(...peaks) : null;

  const summaryBox = document.createElement("div");
  summaryBox.innerHTML = `
    <p class="pre-text">Drink totali: <strong>${totalDrinks}</strong> · Serate: <strong>${filtered.length}</strong></p>
    <p class="pre-text">Picco massimo (+${Constants.TOLERANCE_PERCENT.toFixed(0)}%): <strong>${maxPeakGL === null ? "–" : `${maxPeakGL.toFixed(2).replace(".", ",")} g/L`}</strong></p>
    <p class="pre-text">Spesa complessiva: <strong>${Fmt.euro(totalSpend)}</strong></p>
  `;
  statsCard.appendChild(summaryBox);
  viewContainer.appendChild(statsCard);

  // Dettaglio per singolo membro nel periodo selezionato
  const byMember = new Map();
  if (group.memberNames && typeof group.memberNames === "object") {
    Object.entries(group.memberNames).forEach(([uid, nick]) => {
      byMember.set(uid, {
        uid,
        nickname: nick || "Amico",
        drinks: 0,
        spend: 0,
        peakGL: 0,
        evenings: 0
      });
    });
  }

  filtered.forEach((ev) => {
    const uid = ev.userId || "unknown";
    if (!byMember.has(uid)) {
      byMember.set(uid, {
        uid,
        nickname: ev.nickname || "Amico",
        drinks: 0,
        spend: 0,
        peakGL: 0,
        evenings: 0
      });
    }
    const m = byMember.get(uid);
    if (ev.nickname) m.nickname = ev.nickname;
    m.drinks += Number(ev.drinkCount || 0);
    m.spend += Number(ev.totalCostEuro || 0);
    m.peakGL = Math.max(m.peakGL, Number(ev.peakPrudentGL || 0));
    m.evenings += 1;
  });

  const membersCard = document.createElement("div");
  membersCard.className = "card";
  membersCard.innerHTML = `<div class="section-title">Classifica e dettaglio membri</div>`;

  const sortedMembers = [...byMember.values()].sort((a, b) => b.drinks - a.drinks);
  if (sortedMembers.length === 0) {
    membersCard.innerHTML += `<p class="muted">Nessun dato registrato in questo periodo.</p>`;
  } else {
    sortedMembers.forEach((m) => {
      const row = document.createElement("div");
      row.className = "member-stat-row";
      const peakStr = m.peakGL > 0 ? `${m.peakGL.toFixed(2).replace(".", ",")} g/L` : "–";
      row.innerHTML = `
        <div class="drink-item-title">${m.nickname}</div>
        <div class="muted">${m.drinks} drink · ${m.evenings} ${m.evenings === 1 ? "serata" : "serate"} · picco ${peakStr} · ${Fmt.euro(m.spend)}</div>
      `;
      membersCard.appendChild(row);
    });
  }

  viewContainer.appendChild(membersCard);
}

function openCreateGroupModal() {
  openModal((box) => {
    let name = "";
    box.innerHTML = `<h3>Crea un nuovo gruppo</h3>`;
    const errEl = document.createElement("p");
    errEl.className = "error-text";

    box.appendChild(
      makeField("Nome del gruppo", "text", "", null, "Es. Banda del venerdì", (v) => {
        name = v;
        errEl.textContent = "";
      })
    );
    box.appendChild(errEl);

    const actions = document.createElement("div");
    actions.className = "modal-actions";
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = "Annulla";
    cancelBtn.addEventListener("click", closeModal);

    const okBtn = document.createElement("button");
    okBtn.type = "button";
    okBtn.className = "primary-action";
    okBtn.textContent = "Crea";
    okBtn.addEventListener("click", async () => {
      if (!name.trim()) {
        errEl.textContent = "Inserisci un nome per il gruppo.";
        return;
      }
      okBtn.disabled = true;
      await window.GroupsSync.createGroup(name.trim());
      closeModal();
      renderGroupsView();
    });

    actions.append(cancelBtn, okBtn);
    box.appendChild(actions);
  });
}

function openJoinGroupModal() {
  openModal((box) => {
    let code = "";
    box.innerHTML = `<h3>Entra con codice invito</h3>`;
    const errEl = document.createElement("p");
    errEl.className = "error-text";

    box.appendChild(
      makeField("Codice a 6 caratteri", "text", "", null, "Es. SER482", (v) => {
        code = v;
        errEl.textContent = "";
      })
    );
    box.appendChild(errEl);

    const actions = document.createElement("div");
    actions.className = "modal-actions";
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = "Annulla";
    cancelBtn.addEventListener("click", closeModal);

    const okBtn = document.createElement("button");
    okBtn.type = "button";
    okBtn.className = "primary-action";
    okBtn.textContent = "Unisciti";
    okBtn.addEventListener("click", async () => {
      okBtn.disabled = true;
      const res = await window.GroupsSync.joinGroupByCode(code);
      if (!res.ok) {
        okBtn.disabled = false;
        errEl.textContent = res.error;
        return;
      }
      closeModal();
      renderGroupsView();
    });

    actions.append(cancelBtn, okBtn);
    box.appendChild(actions);
  });
}

// -- 5. PROFILO & INFO --
function renderProfileView() {
  viewContainer.innerHTML = "";
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `
    <h2 class="section-title">Il tuo profilo</h2>
    <p class="muted">I dati si salvano da soli e servono per stimare il tasso alcolemico.</p>
  `;

  card.appendChild(
    makeChipGroup("Sesso biologico", Object.values(Sex), appState.profileText.sex, (o) => o.label, (id) => {
      appState.profileText.sex = id;
      appState.saveProfile();
      renderProfileView();
    })
  );

  card.appendChild(
    makeField("Età (anni)", "text", appState.profileText.age, null, "es. 21", (v) => {
      appState.profileText.age = v;
      appState.saveProfile();
      updateStatus();
    })
  );

  card.appendChild(
    makeField("Altezza (cm)", "text", appState.profileText.height, null, "es. 175", (v) => {
      appState.profileText.height = v;
      appState.saveProfile();
      updateStatus();
    })
  );

  card.appendChild(
    makeField("Peso (kg)", "text", appState.profileText.weight, null, "es. 62", (v) => {
      appState.profileText.weight = v;
      appState.saveProfile();
      updateStatus();
    })
  );

  card.appendChild(
    makeChipGroup("Abitudine al consumo", Object.values(Tolerance), appState.profileText.tolerance, (o) => o.label, (id) => {
      appState.profileText.tolerance = id;
      appState.saveProfile();
      renderProfileView();
    })
  );

  card.appendChild(
    makeChipGroup("Categoria patente", Object.values(LicenseCategory), appState.profileText.license, (o) => o.label, (id) => {
      appState.profileText.license = id;
      appState.saveProfile();
      renderProfileView();
    })
  );

  const statusEl = document.createElement("p");
  card.appendChild(statusEl);

  function updateStatus() {
    if (!appState.validProfile) {
      statusEl.className = "error-text";
      statusEl.textContent = "Controlla i valori: età tra 14 e 120, altezza tra 100 e 250 cm, peso tra 30 e 300 kg.";
    } else {
      statusEl.className = "muted";
      statusEl.textContent = "Profilo completo.";
    }
  }
  updateStatus();

  viewContainer.appendChild(card);

  const infoBtn = document.createElement("button");
  infoBtn.type = "button";
  infoBtn.className = "btn-secondary";
  infoBtn.textContent = "Come funziona il calcolo";
  infoBtn.addEventListener("click", () => {
    appState.showInfo = true;
    renderApp();
  });
  viewContainer.appendChild(infoBtn);
}

function renderInfoView() {
  viewContainer.innerHTML = "";
  const backBtn = document.createElement("button");
  backBtn.type = "button";
  backBtn.className = "btn-link";
  backBtn.textContent = "← Torna al profilo";
  backBtn.addEventListener("click", () => {
    appState.showInfo = false;
    renderApp();
  });
  viewContainer.appendChild(backBtn);

  const betaText = Object.values(Tolerance)
    .map((t) => `${t.label}: ${t.betaMgPerLPerH} mg/L/h`)
    .join("\n");
  const stomachText = Object.values(Stomach)
    .map((s) => `${s.label.padEnd(9, " ")} f_bio = ${s.fBio.toFixed(2)}   k_a = ${s.kaPerHour.toFixed(1)} 1/h`)
    .join("\n");

  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `
    <h2 class="section-title">Come funziona il calcolo</h2>
    <p class="pre-text">L'app stima il tasso alcolemico (BAC) con un modello di tipo Widmark esteso: ogni bevanda viene assorbita gradualmente nel tempo e l'alcol viene eliminato a velocità costante. Il risultato è in mg/L; 1000 mg/L corrispondono a 1 g/L.</p>

    <div class="section-title">1. Acqua corporea totale (Watson)</div>
    <div class="formula-box">Maschio:
TBW = ${Constants.WATSON_M_CONST} - ${Constants.WATSON_M_AGE}·età + ${Constants.WATSON_M_HEIGHT}·altezza + ${Constants.WATSON_M_WEIGHT}·peso

Femmina:
TBW = ${Constants.WATSON_F_CONST} + ${Constants.WATSON_F_HEIGHT}·altezza + ${Constants.WATSON_F_WEIGHT}·peso</div>

    <div class="section-title">2. Alcol puro e picco teorico</div>
    <div class="formula-box">A = V × (ABV / 100) × ${Constants.ETHANOL_DENSITY}
BACmax = (A × ${Constants.WATER_FRACTION} / TBW × f_bio) × 1000   [mg/L]</div>

    <div class="section-title">3. Parametri usati</div>
    <div class="formula-box">${betaText}\n\n${stomachText}</div>

    <div class="section-title">4. Tolleranza del ${Constants.TOLERANCE_PERCENT.toFixed(0)}% e smaltimento prudente</div>
    <p class="pre-text">La curva prudenziale applica il +${Constants.TOLERANCE_PERCENT.toFixed(0)}% sull'assorbimento e riduce la velocità di eliminazione β (fattore ${Constants.PRUDENT_BETA_FACTOR}), rendendo gli orari di rientro sotto soglia più conservativi.</p>
    <div class="formula-box">BAC prudente(t) = max(0, BAC_prudente(t-1) + entra(t)×${Constants.UPPER_FACTOR} - (β×${Constants.PRUDENT_BETA_FACTOR})·Δt)</div>

    <div class="section-title">5. Soglie e avvertenze</div>
    <p class="pre-text">Standard: 500 mg/L (0,5 g/L). Neopatentati e under 21: 0 mg/L. Questa è una stima teorica e non sostituisce un etilometro: se hai bevuto, non guidare.</p>
  `;
  viewContainer.appendChild(card);
}

setInterval(() => {
  appState.nowMs = Date.now();
  if (appState.tab === "HOME") renderHomeView();
  else if (appState.tab === "DATA") renderDataView();
}, 30000);

renderApp();