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
  const allEvenings = gs.evenings || [];
  const filtered = allEvenings.filter((ev) => {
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

  // Costruisce sempre l'elenco completo dei membri (anche a zero)
  const byMember = new Map();

  function ensureMember(uid, fallbackNick = "Amico") {
    if (!uid) return null;
    if (!byMember.has(uid)) {
      byMember.set(uid, {
        uid,
        nickname: fallbackNick || "Amico",
        drinks: 0,
        spend: 0,
        peakGL: 0,
        evenings: 0
      });
    } else if (fallbackNick && byMember.get(uid).nickname === "Amico") {
      byMember.get(uid).nickname = fallbackNick;
    }
    return byMember.get(uid);
  }

  if (Array.isArray(group.memberIds)) {
    group.memberIds.forEach((uid) => {
      const nick = (group.memberNames && group.memberNames[uid]) || "Amico";
      ensureMember(uid, nick);
    });
  }

  if (group.memberNames && typeof group.memberNames === "object") {
    Object.entries(group.memberNames).forEach(([uid, nick]) => {
      ensureMember(uid, nick || "Amico");
    });
  }

  // Recupera eventuali nickname presenti in serate anche fuori periodo
  allEvenings.forEach((ev) => {
    if (ev.userId && ev.nickname) {
      ensureMember(ev.userId, ev.nickname);
    }
  });

  // Somma solo i dati del periodo selezionato
  filtered.forEach((ev) => {
    const uid = ev.userId || "unknown";
    const m = ensureMember(uid, ev.nickname || "Amico");
    if (!m) return;
    if (ev.nickname) m.nickname = ev.nickname;
    m.drinks += Number(ev.drinkCount || 0);
    m.spend += Number(ev.totalCostEuro || 0);
    m.peakGL = Math.max(m.peakGL, Number(ev.peakPrudentGL || 0));
    m.evenings += 1;
  });

  const membersCard = document.createElement("div");
  membersCard.className = "card";
  membersCard.innerHTML = `<div class="section-title">Classifica e dettaglio membri</div>`;

  const sortedMembers = [...byMember.values()].sort((a, b) => {
    if (b.drinks !== a.drinks) return b.drinks - a.drinks;
    return a.nickname.localeCompare(b.nickname, "it");
  });

  if (sortedMembers.length === 0) {
    membersCard.innerHTML += `<p class="muted">Nessun membro presente nel gruppo.</p>`;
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