const KEYS = {
  PROFILE: "bac_pwa_profile_v1",
  EVENING_DRINKS: "bac_pwa_evening_drinks_v1",
  EVENING_STOMACH: "bac_pwa_evening_stomach_v1",
  EVENING_SESSION_ID: "bac_pwa_evening_session_id_v1",
  GROUP_SYNC_PREFS: "bac_pwa_group_sync_prefs_v1",
  CUSTOM_DRINKS: "bac_pwa_custom_drinks_v1",
  RECENT_DRINKS: "bac_pwa_recent_drinks_v1",
  HISTORY: "bac_pwa_history_v1"
};

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, val) {
  localStorage.setItem(key, JSON.stringify(val));
}

function drinkKey(name, volumeMl, abvPercent) {
  return `${String(name || "").trim().toLowerCase()}|${Number(volumeMl).toFixed(0)}|${Number(abvPercent).toFixed(1)}`;
}

const ProfileStore = {
  load() {
    const p = readJson(KEYS.PROFILE, null);
    return {
      sex: p?.sex || "M",
      age: p?.age ?? "",
      height: p?.height ?? "",
      weight: p?.weight ?? "",
      tolerance: p?.tolerance || "MODERATE",
      license: p?.license || "STANDARD"
    };
  },
  save(profile) {
    writeJson(KEYS.PROFILE, profile);
  }
};

const EveningStore = {
  loadDrinks() {
    const list = readJson(KEYS.EVENING_DRINKS, []);
    if (!Array.isArray(list)) return [];
    return list.map((d) => ({
      volumeMl: Number(d.volumeMl),
      abvPercent: Number(d.abvPercent),
      timeMillis: Number(d.timeMillis),
      stomach: Stomach[d.stomach] ? d.stomach : "EMPTY",
      name: d.name || null,
      costEuro: Number(d.costEuro || 0)
    })).sort((a, b) => a.timeMillis - b.timeMillis);
  },
  saveDrinks(list) {
    writeJson(KEYS.EVENING_DRINKS, list);
  },
  loadStomach() {
    const s = localStorage.getItem(KEYS.EVENING_STOMACH);
    return Stomach[s] ? s : "EMPTY";
  },
  saveStomach(s) {
    localStorage.setItem(KEYS.EVENING_STOMACH, s);
  },
  getOrCreateSessionId() {
    let id = localStorage.getItem(KEYS.EVENING_SESSION_ID);
    if (!id) {
      id = `srv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(KEYS.EVENING_SESSION_ID, id);
    }
    return id;
  },
  resetSessionId() {
    localStorage.removeItem(KEYS.EVENING_SESSION_ID);
  }
};

const GroupPrefsStore = {
  loadAll() {
    const obj = readJson(KEYS.GROUP_SYNC_PREFS, {});
    return obj && typeof obj === "object" ? obj : {};
  },
  isSyncEnabled(groupId) {
    const prefs = this.loadAll();
    return prefs[groupId] !== false; // Attivo di default su ON
  },
  setSyncEnabled(groupId, enabled) {
    const prefs = this.loadAll();
    prefs[groupId] = Boolean(enabled);
    writeJson(KEYS.GROUP_SYNC_PREFS, prefs);
  }
};

const LibraryStore = {
  loadCustom() {
    const arr = readJson(KEYS.CUSTOM_DRINKS, []);
    if (!Array.isArray(arr)) return [];
    return arr
      .map((d) => ({
        name: String(d.name || "").trim(),
        category: MY_DRINKS_CATEGORY,
        detail: null,
        volumeMl: Number(d.volumeMl),
        abvPercent: Number(d.abvPercent)
      }))
      .filter((d) => d.name && d.volumeMl > 0 && d.abvPercent > 0)
      .sort((a, b) => a.name.localeCompare(b.name, "it"));
  },
  addCustom(name, volumeMl, abvPercent) {
    const trimmed = String(name || "").trim();
    if (!trimmed) return;
    const key = drinkKey(trimmed, volumeMl, abvPercent);
    const others = this.loadCustom().filter((d) => drinkKey(d.name, d.volumeMl, d.abvPercent) !== key);
    others.push({
      name: trimmed,
      category: MY_DRINKS_CATEGORY,
      detail: null,
      volumeMl: Number(volumeMl),
      abvPercent: Number(abvPercent)
    });
    writeJson(KEYS.CUSTOM_DRINKS, others);
  },
  removeCustom(drink) {
    const key = drinkKey(drink.name, drink.volumeMl, drink.abvPercent);
    const next = this.loadCustom().filter((d) => drinkKey(d.name, d.volumeMl, d.abvPercent) !== key);
    writeJson(KEYS.CUSTOM_DRINKS, next);
  },
  loadRecents() {
    const arr = readJson(KEYS.RECENT_DRINKS, []);
    if (!Array.isArray(arr)) return [];
    return arr.sort((a, b) => (b.usedAtMillis || 0) - (a.usedAtMillis || 0));
  },
  recordUse(name, volumeMl, abvPercent, cost, usedAtMillis) {
    const trimmed = String(name || "").trim();
    if (!trimmed) return;
    const key = drinkKey(trimmed, volumeMl, abvPercent);
    const all = this.loadRecents();
    const prev = all.find((r) => drinkKey(r.name, r.volumeMl, r.abvPercent) === key);
    const others = all.filter((r) => drinkKey(r.name, r.volumeMl, r.abvPercent) !== key);
    const entry = {
      name: trimmed,
      volumeMl: Number(volumeMl),
      abvPercent: Number(abvPercent),
      lastCost: Number(cost) > 0 ? Number(cost) : Number(prev?.lastCost || 0),
      usedAtMillis: Number(usedAtMillis || Date.now())
    };
    writeJson(KEYS.RECENT_DRINKS, [entry, ...others].slice(0, 30));
  },
  lastCostFor(name, volumeMl, abvPercent) {
    const key = drinkKey(name, volumeMl, abvPercent);
    const found = this.loadRecents().find((r) => drinkKey(r.name, r.volumeMl, r.abvPercent) === key);
    return found ? found.lastCost : null;
  }
};

const HistoryStore = {
  loadAll() {
    const arr = readJson(KEYS.HISTORY, []);
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((s) => s && Array.isArray(s.drinks) && s.drinks.length > 0 && s.profile)
      .sort((a, b) => (b.createdMillis || 0) - (a.createdMillis || 0));
  },
  add(session) {
    const all = this.loadAll();
    writeJson(KEYS.HISTORY, [session, ...all]);
  },
  delete(id) {
    const next = this.loadAll().filter((s) => s.id !== id);
    writeJson(KEYS.HISTORY, next);
  }
};