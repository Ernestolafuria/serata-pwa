import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  query,
  where,
  arrayUnion
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAbEHBHPxKyCzhhMgLXs7Cwjvzz71Q5vbQ",
  authDomain: "serata-alc.firebaseapp.com",
  projectId: "serata-alc",
  storageBucket: "serata-alc.firebasestorage.app",
  messagingSenderId: "831022729437",
  appId: "1:831022729437:web:52bf73e1518dab78d5f334",
  measurementId: "G-RXV6TPMXEN"
};

const fbApp = initializeApp(firebaseConfig);
const auth = getAuth(fbApp);
const db = getFirestore(fbApp);
const googleProvider = new GoogleAuthProvider();

const groupsState = {
  ready: false,
  user: null,
  nickname: "",
  groups: [],
  openedGroupId: null,
  period: "MONTH",
  offset: 0,
  evenings: [],
  loading: false,
  error: ""
};

function generateInviteCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

async function ensureUserDoc(user, customNick = null) {
  const nick = (
    customNick ||
    groupsState.nickname ||
    user.displayName ||
    (user.email ? user.email.split("@")[0] : "Amico")
  ).trim() || "Amico";

  groupsState.nickname = nick;
  try {
    if (user.displayName !== nick) {
      await updateProfile(user, { displayName: nick }).catch(() => {});
    }
    await setDoc(
      doc(db, "users", user.uid),
      {
        uid: user.uid,
        nickname: nick,
        email: user.email || "",
        updatedAt: Date.now()
      },
      { merge: true }
    );
  } catch {
    // Ignora errori temporanei offline
  }
}

async function refreshGroups() {
  if (!groupsState.user) {
    groupsState.groups = [];
    return;
  }
  const q = query(collection(db, "groups"), where("memberIds", "array-contains", groupsState.user.uid));
  const snap = await getDocs(q);
  groupsState.groups = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

async function refreshGroupEvenings(groupId) {
  if (!groupsState.user || !groupId) {
    groupsState.evenings = [];
    return;
  }

  // Aggiorna anche il documento del gruppo per avere membri e nomi sempre freschi
  const gSnap = await getDoc(doc(db, "groups", groupId));
  if (gSnap.exists()) {
    const updatedGroup = { id: gSnap.id, ...gSnap.data() };
    const idx = groupsState.groups.findIndex((g) => g.id === groupId);
    if (idx >= 0) {
      groupsState.groups[idx] = updatedGroup;
    } else {
      groupsState.groups.push(updatedGroup);
    }
  }

  const snap = await getDocs(collection(db, "groups", groupId, "evenings"));
  groupsState.evenings = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

onAuthStateChanged(auth, async (user) => {
  groupsState.user = user;
  groupsState.error = "";
  if (user) {
    groupsState.loading = true;
    try {
      const uSnap = await getDoc(doc(db, "users", user.uid));
      const savedNick = uSnap.exists() ? uSnap.data().nickname : null;
      await ensureUserDoc(user, savedNick);
      await refreshGroups();
      if (groupsState.openedGroupId) {
        await refreshGroupEvenings(groupsState.openedGroupId);
      }
      if (window.appState && window.appState.drinks.length > 0) {
        await GroupsSync.syncCurrentEvening(window.appState);
      }
    } catch (e) {
      groupsState.error = e?.message || "Errore durante il caricamento dei gruppi.";
    } finally {
      groupsState.loading = false;
    }
  } else {
    groupsState.groups = [];
    groupsState.evenings = [];
    groupsState.openedGroupId = null;
  }
  groupsState.ready = true;
  if (window.appState && window.appState.tab === "GROUPS" && typeof window.renderApp === "function") {
    window.renderApp();
  }
});

export const GroupsSync = {
  getState() {
    return groupsState;
  },

  async signInGoogle() {
    groupsState.error = "";
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (e) {
      groupsState.error = e?.message || "Accesso con Google non riuscito.";
      if (typeof window.renderApp === "function") window.renderApp();
    }
  },

  async signInEmail(email, password) {
    groupsState.error = "";
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (e) {
      groupsState.error = e?.message || "Email o password non validi.";
      if (typeof window.renderApp === "function") window.renderApp();
    }
  },

  async registerEmail(email, password, nickname) {
    groupsState.error = "";
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await ensureUserDoc(cred.user, nickname);
    } catch (e) {
      groupsState.error = e?.message || "Registrazione non riuscita.";
      if (typeof window.renderApp === "function") window.renderApp();
    }
  },

  async updateNickname(newNick) {
    if (!groupsState.user) return;
    const cleaned = String(newNick || "").trim();
    if (!cleaned) return;
    await ensureUserDoc(groupsState.user, cleaned);
    if (window.appState) {
      await this.syncCurrentEvening(window.appState);
    }
  },

  async logout() {
    await signOut(auth);
  },

  async createGroup(groupName) {
    if (!groupsState.user) return null;
    const name = String(groupName || "").trim();
    if (!name) return null;

    let code = generateInviteCode();
    for (let attempt = 0; attempt < 5; attempt++) {
      const q = query(collection(db, "groups"), where("inviteCode", "==", code));
      const existing = await getDocs(q);
      if (existing.empty) break;
      code = generateInviteCode();
    }

    const groupRef = doc(collection(db, "groups"));
    const payload = {
      name,
      inviteCode: code,
      createdBy: groupsState.user.uid,
      createdAt: Date.now(),
      memberIds: [groupsState.user.uid],
      memberNames: {
        [groupsState.user.uid]: groupsState.nickname || "Amico"
      }
    };
    await setDoc(groupRef, payload);
    GroupPrefsStore.setSyncEnabled(groupRef.id, true);
    await refreshGroups();
    if (window.appState && window.appState.drinks.length > 0) {
      await this.syncCurrentEvening(window.appState);
    }
    return { id: groupRef.id, ...payload };
  },

  async joinGroupByCode(rawCode) {
    if (!groupsState.user) return { ok: false, error: "Devi prima accedere." };
    const code = String(rawCode || "").trim().toUpperCase();
    if (!code) return { ok: false, error: "Inserisci un codice invito." };

    const q = query(collection(db, "groups"), where("inviteCode", "==", code));
    const snap = await getDocs(q);
    if (snap.empty) {
      return { ok: false, error: "Nessun gruppo trovato con questo codice." };
    }

    const target = snap.docs[0];
    const nick = groupsState.nickname || "Amico";
    await setDoc(
      doc(db, "groups", target.id),
      {
        memberIds: arrayUnion(groupsState.user.uid),
        [`memberNames.${groupsState.user.uid}`]: nick
      },
      { merge: true }
    );
    GroupPrefsStore.setSyncEnabled(target.id, true);
    await refreshGroups();
    if (window.appState && window.appState.drinks.length > 0) {
      await this.syncCurrentEvening(window.appState);
    }
    return { ok: true, id: target.id };
  },

  async openGroup(groupId) {
    groupsState.openedGroupId = groupId;
    groupsState.offset = 0;
    groupsState.loading = true;
    if (typeof window.renderApp === "function") window.renderApp();
    try {
      await refreshGroupEvenings(groupId);
    } finally {
      groupsState.loading = false;
      if (typeof window.renderApp === "function") window.renderApp();
    }
  },

  closeGroup() {
    groupsState.openedGroupId = null;
    groupsState.evenings = [];
  },

  async reloadCurrent() {
    if (!groupsState.user) return;
    groupsState.loading = true;
    if (typeof window.renderApp === "function") window.renderApp();
    try {
      await refreshGroups();
      if (groupsState.openedGroupId) {
        await refreshGroupEvenings(groupsState.openedGroupId);
      }
    } finally {
      groupsState.loading = false;
      if (typeof window.renderApp === "function") window.renderApp();
    }
  },

  /**
   * Sincronizzazione automatica ad ogni aggiunta/modifica/eliminazione di drink.
   * Usa lo stesso eveningSessionId per tutta la serata (anche dopo mezzanotte)
   * finché l'utente non avvia una "Nuova serata".
   */
  async syncCurrentEvening(state) {
    const user = auth.currentUser || groupsState.user;
    if (!user || !state) return;

    const drinks = Array.isArray(state.drinks) ? state.drinks : [];
    const activeGroups = groupsState.groups.filter((g) => GroupPrefsStore.isSyncEnabled(g.id));
    if (activeGroups.length === 0) return;

    const sessionId = EveningStore.getOrCreateSessionId();
    const docId = `${user.uid}_${sessionId}`;

    if (drinks.length === 0) {
      for (const g of activeGroups) {
        try {
          await deleteDoc(doc(db, "groups", g.id, "evenings", docId));
        } catch {
          // Ignora se non ancora presente o offline
        }
      }
      return;
    }

    const startMs = Math.min(...drinks.map((d) => Number(d.timeMillis)));
    const totalCostEuro = drinks.reduce((sum, d) => sum + Number(d.costEuro || 0), 0);
    let peakPrudentGL = 0;

    const profile = state.validProfile;
    if (profile) {
      try {
        const curve = Analysis.curveFor(profile, drinks);
        peakPrudentGL = Number(curve.prudentPeakMgL || 0) / 1000.0;
      } catch {
        peakPrudentGL = 0;
      }
    }

    const nick = groupsState.nickname || user.displayName || (user.email ? user.email.split("@")[0] : "Amico");
    const payload = {
      sessionId,
      userId: user.uid,
      nickname: nick,
      startMillis: startMs,
      updatedAt: Date.now(),
      drinkCount: drinks.length,
      peakPrudentGL: Number(peakPrudentGL.toFixed(4)),
      totalCostEuro: Number(totalCostEuro.toFixed(2))
    };

    for (const g of activeGroups) {
      try {
        await setDoc(
          doc(db, "groups", g.id, "evenings", docId),
          payload,
          { merge: true }
        );
      } catch {
        // Firestore SDK metterà in coda offline quando disponibile
      }
    }
  }
};

window.GroupsSync = GroupsSync;