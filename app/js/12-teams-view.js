// ===== TABLEAU DE TOUTES LES ÉQUIPES + FICHE DÉTAILLÉE (title-chip / at-sort-th) =====
        let _atSort = { k: "pts", dir: -1 };
        // v2.82 : stats du CALENDRIER OFFICIEL (tous les matchs finis de la saison) — MJ, points, bilan, buts.
        // Avant, le tableau et la fiche affichaient ces compteurs depuis les seuls déroulés archivés avec
        // événements (souvent une fraction de la saison) : « MJ 3 » pour une équipe à 14 matchs officiels,
        // en désaccord total avec le classement et le dossier avant-match.
        function atCalStats() {
            const m = {};
            const get = (nm) => { const k = normalize(nm || '?'); if (!m[k]) m[k] = { name: nm || '?', mj: 0, w: 0, wot: 0, n: 0, l: 0, lot: 0, gf: 0, ga: 0, pts: 0 }; return m[k]; };
            (allMatches || []).forEach(x => {
                if (!x || x.season !== activeSeason || (x.type && x.type !== 'Saison') || !isMatchFinished(x) || x.scoreHome == null || x.scoreAway == null) return;
                const prol = !!x.isProl, sh = Number(x.scoreHome), sa = Number(x.scoreAway);
                const ptsOf = (s, o) => s > o ? (prol ? 2 : 3) : (s < o ? (prol ? 1 : 0) : 1);
                [[x.homeTeam, sh, sa], [x.awayTeam, sa, sh]].forEach(([nm, s, o]) => {
                    const t = get(nm);
                    t.mj++; t.gf += s; t.ga += o; t.pts += ptsOf(s, o);
                    if (s > o) { if (prol) t.wot++; else t.w++; }
                    else if (s < o) { if (prol) t.lot++; else t.l++; }
                    else t.n++;
                });
            });
            return m;
        }
        async function renderAllTeams() {
            const anchor = document.getElementById("home-extremes-container");
            if (!anchor) return;
            // v2.33 : onglet Lynx rendu AVANT les stats — si seasonLiveStats échoue (base live grosse,
            // indisponible…), l'onglet et son condensé doivent rester visibles au lieu de disparaître
            // en silence avec le return du catch.
            // v2.32 : l'onglet « Lynx » (ex-Effectif) — sélecteur de périmètre, essentiel, titres, rivalités, comparateur
            try { _lvRenameLynxTab(); } catch (e) {}
            try { renderLynxHub(); } catch (e) {}
            let S; try { S = await seasonLiveStats(); } catch (e) { return; }
            let el = document.getElementById("all-teams-block");
            if (!el) {
                el = document.createElement("div"); el.id = "all-teams-block";
                el.className = "bg-white/70 dark:bg-dark-card/70 backdrop-blur-lg p-4 rounded-xl shadow-xl mt-4";
                anchor.parentNode.insertBefore(el, anchor.nextSibling);
            }
            const ts = (S.teams || []).filter(t => t && t.name && (t.mj || t.rep || t.realPts)); // v2.82 : une équipe du calendrier sans déroulé reste dans la table
            const cal = atCalStats();
            const ck = (t) => cal[normalize(t.name)] || { mj: 0, w: 0, wot: 0, n: 0, l: 0, lot: 0, gf: 0, ga: 0, pts: 0 };
            const calCell = (t, which) => { const c2 = ck(t); return which === 'b' ? `${c2.w}-${c2.l}${c2.n ? '-' + c2.n : ''}${(c2.wot || c2.lot) ? ' <span class="text-[10px] text-gray-400">(' + (c2.wot || 0) + 'pp/' + (c2.lot || 0) + 'po)</span>' : ''}` : `${c2.gf}:${c2.ga}`; };
            if (!ts.length) { el.innerHTML = ""; return; }
            const cols = [
                ["Équipe", "name", 0], ["MJ", "mj", -1], ["Pts", "pts", -1], ["Bilan", null, 0], ["Buts", null, 0], ["PP%", "ppr", -1], ["PK%", "pkr", -1],
                ["Tirs/m", "shm", -1], ["Pén/m", "penm", -1], ["Serrés", "closeN", -1], ["1er but", "fbr", -1], ["xPts", "xPts", -1], ["Δ", "delta", -1]
            ];
            ts.forEach(t => {
                t.ppr = t.ppOcc ? t.supG / t.ppOcc : -1;
                t.pkr = t.penN ? 1 - t.infGa / t.penN : -1;
                t.shm = t.shotsN ? t.shotsF / t.shotsN : -1;
                t.penm = t.rep ? t.penMin / t.rep : -1;
                t.fbr = t.fbN ? t.fbW / t.fbN : -1;
                t.delta = (t.xN && t.xPts != null) ? t.realPts - t.xPts : -99;
            });
            const k = _atSort.k;
            ts.sort((a, b) => {
                if (k === "name") return _atSort.dir * String(a.name).localeCompare(String(b.name));
                if (k === "mj" || k === "pts") return _atSort.dir * (ck(b)[k] - ck(a)[k]); // v2.82 : MJ et Pts = calendrier officiel
                if (k === null || a[k] == null || b[k] == null) return (ck(b).pts - ck(a).pts) || (ck(b).gf - ck(b).ga) - (ck(a).gf - ck(a).ga);
                return _atSort.dir * (b[k] - a[k]);
            });
            const cell = (t, c) => {
                switch (c[1]) {
                    case "name": return `<td class="py-2 px-2 font-bold text-left cursor-pointer team-detail-open hover:text-lynx-red" data-team="${xmlEsc(t.name)}">${xmlEsc(t.name)}</td>`;
                    case "mj": return `<td class="py-2 px-2">${ck(t).mj}</td>`; // v2.82 : calendrier officiel
                    case "pts": return `<td class="py-2 px-2">${ck(t).pts}</td>`; // v2.82 : calendrier officiel
                    case null: return c[0] === "Bilan" ? `<td class="py-2 px-2 whitespace-nowrap">${calCell(t, 'b')}</td>` : `<td class="py-2 px-2 whitespace-nowrap">${calCell(t, 'g')}</td>`;
                    case "ppr": return `<td class="py-2 px-2">${t.ppOcc ? Math.round(t.ppr * 100) + "%" : "—"}</td>`;
                    case "pkr": return `<td class="py-2 px-2">${t.penN ? Math.round(t.pkr * 100) + "%" : "—"}</td>`;
                    case "shm": return `<td class="py-2 px-2">${t.shotsN ? t.shm.toFixed(1) : "—"}</td>`;
                    case "penm": return `<td class="py-2 px-2">${t.rep ? t.penm.toFixed(1) : "—"}</td>`;
                    case "fbr": return `<td class="py-2 px-2">${t.fbN ? Math.round(t.fbr * 100) + "%" : "—"}</td>`;
                    case "xPts": return `<td class="py-2 px-2">${t.xN ? Math.round(t.xPts) : "—"}</td>`;
                    case "delta": return `<td class="py-2 px-2 font-bold ${(t.delta > 0) ? "text-green-600" : ((t.delta < 0 && t.delta > -99) ? "text-red-500" : "")}">${(t.delta > -99 && t.delta != 0) ? ((t.delta > 0 ? "+" : "") + Math.round(t.delta)) : "="}</td>`;
                    default: return `<td class="py-2 px-2">${t[c[1]] != null ? t[c[1]] : "—"}</td>`;
                }
            };
            el.innerHTML = `<div class="flex items-center justify-between mb-2 flex-wrap gap-1"><h3 class="text-sm font-bold uppercase text-gray-500 tracking-widest">📊 Toutes les équipes — la saison en chiffres</h3><span class="text-[10px] text-gray-400">Clique sur un nom pour la fiche complète · clique sur un titre de colonne pour trier · MJ, Pts, Bilan, Buts : calendrier officiel — PP%, PK%, tirs, pénalités, 1er but, points mérités : déroulés archivés</span></div><div class="overflow-x-auto"><table class="w-full text-xs text-center min-w-[760px]"><thead><tr class="text-[10px] uppercase text-gray-400 border-b dark:border-gray-700">${cols.map(c => `<th class="py-2 px-2 cursor-pointer hover:text-lynx-red at-sort-th" data-k="${c[1] || ""}" data-lab="${c[0]}">${c[0]}${_atSort.k === c[1] ? (_atSort.dir < 0 ? " ▼" : " ▲") : ""}</th>`).join("")}</tr></thead><tbody>${ts.map(t => `<tr class="border-b dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50">${cols.map(c => cell(t, c)).join("")}</tr>`).join("")}</tbody></table></div>`;
        }
        async function openTeamDetail(name) {
            let S; try { S = await seasonLiveStats(); } catch (e) { return; }
            const t = (S.teams || []).find(x => normalize(x.name) === normalize(name));
            if (!t) return;
            const c = atCalStats()[normalize(t.name)] || { mj: 0, w: 0, wot: 0, n: 0, l: 0, lot: 0, gf: 0, ga: 0, pts: 0 }; // v2.82
            const T = computeTitles(S).filter(x => normalize(x.team) === normalize(name));
            const h = titlesHistory();
            const sn = String(activeSeason || "?");
            const past = [];
            Object.keys(h[sn] || {}).forEach(k2 => {
                const c = h[sn][k2];
                if (normalize(c.team) === normalize(name)) past.push(k2 + " (depuis le " + new Date(c.since).toLocaleDateString("fr-FR") + ")");
                (c.prev || []).forEach(p => { if (normalize(p.team) === normalize(name)) past.push(k2 + " (jusqu\'au " + new Date(p.until).toLocaleDateString("fr-FR") + ")"); });
            });
            const scorers = Object.keys(t.scorers || {}).sort((a, b) => t.scorers[b] - t.scorers[a]).slice(0, 5);
            const pp = t.ppOcc ? Math.round(t.supG / t.ppOcc * 100) + "%" : "—", pk = t.penN ? Math.round((1 - t.infGa / t.penN) * 100) + "%" : "—";
            const row = (lab, val) => `<div class="flex justify-between gap-2 py-1 border-b border-gray-100 dark:border-gray-800"><span class="text-gray-400">${lab}</span><span class="font-bold text-right">${val}</span></div>`;
            let modal = document.getElementById("team-detail-modal");
            if (!modal) {
                modal = document.createElement("div"); modal.id = "team-detail-modal";
                modal.className = "modal fixed inset-0 bg-black/80 backdrop-blur-sm flex justify-center items-center p-4 z-[9999] opacity-0 pointer-events-none";
                modal.innerHTML = `<div class="modal-content bg-white dark:bg-dark-card w-[95%] max-w-lg rounded-2xl p-6 shadow-2xl border border-gray-200 dark:border-gray-700 relative max-h-[85vh] overflow-y-auto"><button id="team-detail-close" class="absolute top-3 right-3 text-gray-400 hover:text-lynx-red text-2xl p-2">✕</button><div id="team-detail-content"></div></div>`;
                document.body.appendChild(modal);
                modal.querySelector("#team-detail-close").onclick = () => toggleModal("team-detail-modal", false);
            }
            const dots = (t.form || []).slice(-5).map(f => `<span class="form-dot ${String(f)[0] === "V" ? "form-win" : (String(f)[0] === "D" ? "form-loss" : "form-draw")}" title="${f}"></span>`).join("");
            document.getElementById("team-detail-content").innerHTML = `<h2 class="text-2xl font-black mb-1">${xmlEsc(t.name)}</h2><div class="flex items-center gap-2 mb-3">${dots}<span class="text-[10px] text-gray-400">forme (5 derniers)</span></div>${T.length ? `<div class="flex flex-wrap gap-1.5 mb-4">${T.map(x => `<span class="text-[10px] font-bold px-2 py-1 rounded-full bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300">${x.icon} ${xmlEsc(x.label)} · ${xmlEsc(x.val)}</span>`).join("")}</div>` : ""}<div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4 text-sm"><div class="col-span-full text-[10px] text-gray-400 mb-1">⚖️ Matchs, points, bilan, buts : calendrier officiel (${c.mj} matchs) · stats détaillées : déroulés archivés avec événements (${t.rep} matchs — le dossier avant-match compte tous les déroulés avec score, d'où des bases différentes)</div>${row("Matchs (calendrier officiel)", c.mj) + row("Points (saison)", t.realPts + (t.xN ? " (mérités : " + Math.round(t.xPts) + ")" : "")) + row("Bilan (calendrier officiel)", c.w + " V · " + c.wot + " Vp · " + c.n + " N · " + c.lot + " Dp · " + c.l + " D") + row("Buts (calendrier officiel)", c.gf + " pour / " + c.ga + " contre") + row("Supériorité", pp + " (" + t.supG + "/" + t.ppOcc + ")") + row("Infériorité", pk + " (" + t.infGa + " encaissés/" + t.penN + ")") + row("Tirs", (t.shotsN ? (t.shotsF / t.shotsN).toFixed(1) + " pour / match" : "—") + (t.shotsN ? " · " + (t.shotsAg / t.shotsN).toFixed(1) + " concédés" : "")) + row("Pénalités", (t.rep ? (t.penMin / t.rep).toFixed(1) + " min/match" : "—") + (t.pen5 ? " · " + t.pen5 + " en fin de match" : "")) + row("1er but", (t.fbN ? Math.round(t.fbW / t.fbN * 100) + "% (" + t.fbW + "/" + t.fbN + ")" : "—")) + row("Matchs serrés", t.closeN + " joués · " + t.closeW + " gagnés") + row("Remontées", t.behind2N + " mené après 2 tiers · " + t.behind2W + " gagné(s)") + row("Égalisations", t.eq + " dont " + t.eqW + " suivies d\'une victoire") + row("Fin de match", t.late + " buts après la 58e · " + t.lateGa + " encaissés") + row("Rebond après défaite", (t.bounceN ? Math.round(t.bounceW / t.bounceN * 100) + "% (" + t.bounceW + "/" + t.bounceN + ")" : "—")) + row("Meilleure série", (t.bestW ? t.bestW + " victoires" : "—") + (t.bestL ? " / " + t.bestL + " défaites" : "")) + row("Repos", "≤2j : " + (t.rest.a[0] ? (t.rest.a[1] / t.rest.a[0]).toFixed(2) + " pts/m" : "—") + " · 3-6j : " + (t.rest.b[0] ? (t.rest.b[1] / t.rest.b[0]).toFixed(2) + " pts/m" : "—") + " · >6j : " + (t.rest.c[0] ? (t.rest.c[1] / t.rest.c[0]).toFixed(2) + " pts/m" : "—"))}</div>${scorers.length ? `<div class="mt-4"><div class="text-[10px] font-black uppercase text-gray-400 mb-1">Buteurs (déroulés archivés)</div>${scorers.map(s => `<div class="flex justify-between text-sm py-0.5"><span>${xmlEsc(s)}</span><span class="font-bold">${t.scorers[s]}</span></div>`).join("")}${t.topDuo ? `<div class="text-[10px] text-gray-400 mt-1">Meilleur duo : ${xmlEsc(t.topDuo.label)} (${t.topDuo.n} fois)</div>` : ""}${t.topDec ? `<div class="text-[10px] text-gray-400">Buts décisifs : ${xmlEsc(t.topDec)}</div>` : ""}</div>` : ""}${past.length ? `<div class="mt-4"><div class="text-[10px] font-black uppercase text-gray-400 mb-1">Historique des titres (cette saison, sur cet appareil)</div><div class="text-xs text-gray-500 space-y-0.5">${past.map(p => `<div>🎖️ ${xmlEsc(p)}</div>`).join("")}</div></div>` : ""}`;
            toggleModal("team-detail-modal", true);
        }
        document.addEventListener("click", (ev) => {
            const tc = ev.target && ev.target.closest ? ev.target.closest(".team-detail-open") : null;
            if (tc) { ev.preventDefault(); try { openTeamDetail(tc.dataset.team); } catch (e) {} return; }
            const tt = ev.target && ev.target.closest ? ev.target.closest(".title-chip") : null;
            if (tt) { ev.preventDefault(); try { openTeamDetail(tt.dataset.team); } catch (e) {} return; }
            const th = ev.target && ev.target.closest ? ev.target.closest(".at-sort-th") : null;
            if (th) { ev.preventDefault(); const k = th.dataset.k || null; if (_atSort.k === k) _atSort.dir *= -1; else { _atSort.k = k; _atSort.dir = -1; } try { renderAllTeams(); } catch (e) {} return; }
        });

        // ==================== v2.32 : ONGLET « LYNX » (ex-Effectif) — LE CONDENSÉ ====================
        // - L'onglet Effectif est renommé « Lynx » (bouton desktop, select mobile, titre de section) SANS toucher
        //   à index.html : l'id de section reste « roster », donc aucun autre module ne casse.
        // - Un sélecteur de périmètre pilote tout l'onglet : saison en cours, toutes saisons, ou une saison précise.
        // - Blocs, tous recalculés depuis les matchs archivés (zéro saisie) :
        //   🧭 L'essentiel : bilan, forme, confiance du modèle, meneurs, classement actuel + projeté, objectifs
        //      (magic numbers en victoires, min/max possible, ce qui est assuré) et records du club.
        //   🏆 Titres de la saison (les badges : meilleure attaque, powerplay en or… — saison en cours).
        //   ⚔️ Rivalités : la bête noire, le rival de toujours, le client, les derbys 🏒 — filtrées par périmètre.
        //   📈 Les Lynx à travers les saisons : courbe des points cumulés par match joué (toujours toutes saisons).
        function _lvRenameLynxTab() {
            try {
                const b = document.querySelector('.main-nav-tab[data-content="roster"]');
                if (b && !/Lynx/.test(b.textContent)) b.innerHTML = '<i class="fa-solid fa-star mr-2"></i>Lynx';
                const opt = document.querySelector('#mobile-nav-select option[value="roster"]');
                if (opt && opt.textContent !== 'Lynx') opt.textContent = 'Lynx';
                const h2 = document.querySelector('#roster > h2');
                if (h2 && !/Lynx —/.test(h2.textContent)) h2.textContent = 'Lynx — l\'effectif et nos stats maison';
            } catch (e) {}
        }
        let _lvScope = 'current';
        try { _lvScope = localStorage.getItem('lynx_lv_scope') || 'current'; } catch (e) {}
        const _lvScopeLbl = () => _lvScope === 'all' ? 'toutes saisons' : (String(_lvScope) === String(activeSeason) ? 'saison en cours (' + activeSeason + ')' : 'saison ' + _lvScope);
        function _lvHub() {
            const sec = document.getElementById('roster');
            if (!sec) return null;
            let hub = document.getElementById('lynx-hub-block');
            if (!hub) {
                hub = document.createElement('div'); hub.id = 'lynx-hub-block'; hub.className = 'mt-6 space-y-4';
                const shortcuts = sec.querySelector('.flex.gap-2');
                if (shortcuts && shortcuts.parentNode === sec) shortcuts.parentNode.insertBefore(hub, shortcuts.nextSibling);
                else sec.insertBefore(hub, sec.children[1] || null);
            }
            return hub;
        }
        function _lvSub(id) {
            const hub = _lvHub(); if (!hub) return null;
            let el = document.getElementById(id);
            if (!el) { el = document.createElement('div'); el.id = id; el.className = 'bg-white/70 dark:bg-dark-card/70 backdrop-blur-lg p-4 rounded-xl shadow-xl'; hub.appendChild(el); }
            return el;
        }
        async function renderLynxHub() {
            if (!_lvHub()) return;
            renderLynxScope();
            try { await renderEssentialLynx(); } catch (e) {}
            try { await renderLynxTitles(); } catch (e) {}
            try { await renderRivalryBlock(); } catch (e) {}
            try { renderSeasonsCompare(); } catch (e) {}
        }
        function renderLynxScope() {
            const el = _lvSub('lynx-scope-bar'); if (!el) return;
            const btn = (val, lab) => `<button class="lv-scope-btn text-[11px] font-bold px-3 py-1.5 rounded-full border transition ${_lvScope === val ? 'bg-lynx-red text-white border-lynx-red' : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-500 hover:border-lynx-red'}" data-scope="${xmlEsc(val)}">${xmlEsc(lab)}</button>`;
            // v2.32b : deux choix suffisent — la saison précise se choisit déjà dans l'en-tête du site (Saison : …)
            el.innerHTML = `<div class="flex items-center gap-2 flex-wrap"><span class="text-[10px] font-black uppercase tracking-widest text-gray-400 mr-1">Périmètre</span>${btn('current', 'Saison en cours')}${btn('all', 'Toutes saisons')}</div>`;
            el.querySelectorAll('.lv-scope-btn').forEach(b => b.onclick = () => { _lvScope = b.dataset.scope; try { localStorage.setItem('lynx_lv_scope', _lvScope); } catch (e) {} try { renderLynxHub(); } catch (e) {} });
        }
        // Matchs finis des Lynx dans le périmètre choisi, triés par date
        function _lvScopeMs() {
            return (allMatches || [])
                .filter(m => /valence/i.test(`${m.homeTeam || ''}${m.awayTeam || ''}`) && isMatchFinished(m)
                    && (_lvScope === 'all' || String(m.season || '') === String(_lvScope === 'current' ? activeSeason : _lvScope)))
                .sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0));
        }
        function _lvDerby(team) { return /villard|lyon/i.test(String(team || '')); }
        async function renderRivalryBlock() {
            const el = _lvSub("lynx-rivalry-block");
            if (!el) return;
            const ms = _lvScopeMs();
            const agg = {};
            ms.forEach(m => {
                const lvHome = /valence/i.test(m.homeTeam || '');
                const opp = String(lvHome ? m.awayTeam : (m.homeTeam || '')).trim();
                const k = normalize(opp);
                if (!k || k.includes('valence')) return;
                const gf = Number(lvHome ? m.scoreHome : m.scoreAway) || 0, ga = Number(lvHome ? m.scoreAway : m.scoreHome) || 0;
                if (!agg[k]) agg[k] = { team: opp, n: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 };
                const r = agg[k]; r.n++; r.gf += gf; r.ga += ga;
                if (gf > ga) r.w++; else if (gf < ga) r.l++; else r.d++;
            });
            const list = Object.values(agg).sort((a, b) => b.n - a.n);
            if (!list.length) { el.innerHTML = `<div class="text-xs text-gray-400 italic text-center py-2">Aucun match archivé ${_lvScope === 'all' ? '' : 'pour ' + xmlEsc(_lvScopeLbl())}.</div>`; return; }
            const rate = (r) => (r.w + 0.5 * r.d) / r.n;
            // v2.32b : les cartes exigent un vrai verdict (min. 3 matchs) — sinon on l'explique au lieu d'un bloc vide
            const verdicts = list.filter(r => r.n >= 3);
            const nemesis = verdicts.length ? [...verdicts].sort((a, b) => (rate(a) - rate(b)) || (b.n - a.n))[0] : null;
            const client = verdicts.length ? [...verdicts].sort((a, b) => (rate(b) - rate(a)) || (b.n - a.n))[0] : null;
            const rival = verdicts.length ? verdicts.reduce((mx, r) => (r.n > mx.n ? r : mx), verdicts[0]) : null;
            const derbys = list.filter(r => _lvDerby(r.team));
            const card = (icon, lab, r, colorCls) => `<div class="rounded-xl p-3 ${colorCls} border border-gray-200 dark:border-gray-700 text-center"><div class="text-[10px] font-black uppercase tracking-wider opacity-60 mb-1">${icon} ${lab}</div><img src="${getLogo(r.team)}" class="w-9 h-9 object-contain mx-auto mb-1" alt=""><div class="font-black text-sm truncate">${xmlEsc(r.team)}${_lvDerby(r.team) ? ' 🏒' : ''}</div><div class="text-xs font-bold mt-0.5">${r.w} V · ${r.d} N · ${r.l} D</div><div class="text-[10px] text-gray-400">${Math.round(rate(r) * 100)} % de points · ${r.gf}:${r.ga} en ${r.n} matchs</div></div>`;
            const cardsHtml = verdicts.length
                ? `<div class="grid grid-cols-1 sm:grid-cols-3 gap-2">${card('😈', 'La bête noire', nemesis, 'bg-red-50 dark:bg-red-900/20')}${card('🔁', 'Le rival de toujours', rival, 'bg-orange-50 dark:bg-orange-900/20')}${card('😋', 'Le client', client, 'bg-green-50 dark:bg-green-900/20')}</div>`
                : `<div class="rounded-xl p-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-center text-xs text-gray-500">Trop tôt pour un verdict : il faut au moins 3 matchs contre un adversaire. En attendant, le détail est déjà là-dessous. 🧊</div>`;
            el.innerHTML = `<div class="flex items-center justify-between mb-2 flex-wrap gap-1"><h3 class="text-sm font-bold uppercase text-gray-500 tracking-widest">⚔️ Rivalités — les Lynx face aux autres</h3><span class="text-[10px] text-gray-400">${_lvScopeLbl()} · ${ms.length} matchs archivés</span></div>` +
                cardsHtml +
                `${derbys.length ? `<div class="text-[11px] text-gray-500 mt-2">🏒 Derby${derbys.length > 1 ? 's' : ''} : ${derbys.map(r => `${xmlEsc(r.team)} (${r.w} V · ${r.l} D${r.d ? ` · ${r.d} N` : ''})`).join(' · ')}</div>` : ''}` +
                `<div class="overflow-x-auto mt-3"><table class="w-full text-xs text-center min-w-[420px]"><thead><tr class="text-[10px] uppercase text-gray-400 border-b dark:border-gray-700"><th class="py-1.5 px-2 text-left">Adversaire</th><th class="py-1.5 px-2">MJ</th><th class="py-1.5 px-2">V-N-D</th><th class="py-1.5 px-2">% points</th><th class="py-1.5 px-2">Buts</th></tr></thead><tbody>${[...list].sort((a, b) => b.n - a.n).map(r => `<tr class="border-b dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50"><td class="py-1.5 px-2 text-left font-bold">${_lvDerby(r.team) ? '<span title="Derby">🏒</span> ' : ''}${xmlEsc(r.team)}</td><td class="py-1.5 px-2">${r.n}</td><td class="py-1.5 px-2">${r.w}-${r.d}-${r.l}</td><td class="py-1.5 px-2 font-bold">${Math.round(rate(r) * 100)} %</td><td class="py-1.5 px-2">${r.gf}:${r.ga}</td></tr>`).join('')}</tbody></table></div>`;
        }
        function renderSeasonsCompare() {
            const el = _lvSub("lynx-seasons-block");
            if (!el) return;
            const seasons = [...new Set((allMatches || []).map(m => m.season).filter(Boolean))].sort();
            const palette = ['#ef4444', '#3b82f6', '#10b981', '#a855f7', '#f59e0b', '#14b8a6', '#ec4899', '#6366f1'];
            const data = seasons.map((sn, si) => {
                // saison régulière uniquement (playoffs et maintien exclus) pour comparer à périmètre égal
                const ms = (allMatches || []).filter(m => m.season === sn && (!m.type || m.type === 'Saison') && /valence/i.test(`${m.homeTeam || ''}${m.awayTeam || ''}`) && isMatchFinished(m)).sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0));
                let pts = 0, gf = 0, ga = 0, w = 0, d = 0, l = 0;
                const series = ms.map((m, i) => {
                    const lvHome = /valence/i.test(m.homeTeam || '');
                    const sf = Number(lvHome ? m.scoreHome : m.scoreAway) || 0, sa = Number(lvHome ? m.scoreAway : m.scoreHome) || 0;
                    pts += matchPoints(sf, sa, m.isProl); gf += sf; ga += sa;
                    if (sf > sa) w++; else if (sf < sa) l++; else d++;
                    return pts / (i + 1);
                });
                return { season: sn, series, n: ms.length, pts, gf, ga, w, d, l, color: palette[si % palette.length] };
            }).filter(x => x.n >= 1);
            if (!data.length) { el.innerHTML = ""; return; }
            const W = 660, H = 260, pL = 36, pR = 12, pT = 14, pB = 26;
            const maxN = Math.max(...data.map(x => x.series.length));
            const px = (i) => pL + (maxN <= 1 ? (W - pL - pR) / 2 : i * (W - pL - pR) / (maxN - 1));
            const py = (v) => H - pB - (Math.max(0, Math.min(3, v)) * (H - pT - pB) / 3);
            const grid = [0, 1, 2, 3].map(v => `<line x1="${pL}" y1="${py(v)}" x2="${W - pR}" y2="${py(v)}" stroke="currentColor" stroke-opacity="0.12" stroke-width="1"/><text x="${pL - 6}" y="${py(v) + 3}" text-anchor="end" font-size="9" fill="currentColor" fill-opacity="0.45">${v}</text>`).join('');
            const lines = data.map(x => `<polyline fill="none" stroke="${x.color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${x.series.map((v, i) => `${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(' ')}"/>`).join('');
            const xTicks = [];
            for (let i = 5; i <= maxN; i += 5) xTicks.push(`<text x="${px(i - 1).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="9" fill="currentColor" fill-opacity="0.45">J${i}</text>`);
            const legend = data.map(x => `<span class="inline-flex items-center gap-1.5 text-[11px] font-bold mr-3 mb-1"><span class="inline-block w-3 h-1.5 rounded" style="background:${x.color}"></span>${xmlEsc(x.season)} — ${x.n} MJ · ${(x.pts / x.n).toFixed(2)} pts/m · ${x.w}-${x.d}-${x.l} · ${x.gf}:${x.ga}</span>`).join('');
            el.innerHTML = `<div class="flex items-center justify-between mb-2 flex-wrap gap-1"><h3 class="text-sm font-bold uppercase text-gray-500 tracking-widest">📈 Les Lynx à travers les saisons</h3><span class="text-[10px] text-gray-400">points cumulés par match joué · saison régulière</span></div>` +
                `<div class="overflow-x-auto"><svg viewBox="0 0 ${W} ${H}" class="w-full min-w-[520px] text-gray-900 dark:text-gray-100" role="img" aria-label="Comparaison des saisons des Lynx">${grid}${lines}${xTicks.join('')}</svg></div>` +
                `<div class="mt-2">${legend}</div>`;
        }
        // ---- v2.32 : 🏆 Titres de la saison (les badges : meilleure attaque, powerplay en or…) ----
        // Réutilise computeTitles (module des extrêmes). Périmètre « saison en cours » seulement :
        // les titres sont calculés par seasonLiveStats, qui ne connaît que la saison active.
        async function renderLynxTitles() {
            const el = _lvSub('lynx-titles-block');
            if (!el) return;
            if (_lvScope !== 'current') { el.innerHTML = ''; return; }
            try {
                const S = await seasonLiveStats();
                const T = computeTitles(S);
                if (!T.length) { el.innerHTML = ''; return; }
                el.innerHTML = `<h3 class="text-sm font-bold uppercase text-gray-500 mb-3 tracking-widest text-center">🏆 Titres de la saison</h3><div class="grid grid-cols-2 md:grid-cols-4 gap-2">${T.map(t => `<button class="title-chip text-left p-2 rounded-lg bg-white/80 dark:bg-gray-800/80 shadow border-l-4 border-purple-500 hover:shadow-md transition" data-team="${xmlEsc(t.team)}"><div class="text-[10px] font-black uppercase text-gray-400 truncate">${t.icon} ${xmlEsc(t.label)}</div><div class="text-xs font-black truncate">${xmlEsc(t.team)}</div><div class="text-[10px] text-gray-400 truncate">${xmlEsc(t.val)}</div></button>`).join('')}</div><div class="text-[10px] text-gray-400 mt-2">Clique sur un titre pour ouvrir la fiche de l'équipe.</div>`;
            } catch (e) { el.innerHTML = ''; }
        }
        // ---- v2.32 : 🧭 L'essentiel Lynx — le condensé (bilan, forme, confiance, meneurs, classement, objectifs, records) ----
        async function renderEssentialLynx() {
            const el = _lvSub('lynx-essential-block');
            if (!el) return;
            const ms = _lvScopeMs();
            if (!ms.length) { el.innerHTML = ''; return; }
            const isL = (m) => /valence/i.test(m.homeTeam || '');
            const gf = (m) => Number(isL(m) ? m.scoreHome : m.scoreAway) || 0, ga = (m) => Number(isL(m) ? m.scoreAway : m.scoreHome) || 0;
            let w = 0, n = 0, l = 0, pts = 0, bpf = 0, bpa = 0;
            ms.forEach(m => { const f = gf(m), a2 = ga(m); bpf += f; bpa += a2; pts += matchPoints(f, a2, m.isProl); if (f > a2) w++; else if (f < a2) l++; else n++; });
            const rows = [];
            const row = (lab, val) => `<div class="flex justify-between gap-2 py-1.5 border-b border-gray-100 dark:border-gray-800 items-center"><span class="text-gray-400 text-xs whitespace-nowrap">${lab}</span><span class="font-bold text-right text-sm">${val}</span></div>`;
            // Forme : 5 derniers du périmètre
            const last5 = ms.slice(-5).map(m => { const f = gf(m), a2 = ga(m); return f > a2 ? 'V' : (f < a2 ? 'D' : 'N'); });
            const dots = last5.map(c => `<span class="form-dot ${c === 'V' ? 'form-win' : (c === 'D' ? 'form-loss' : 'form-draw')}" title="${c}"></span>`).join('');
            rows.push(row('Forme (5 derniers)', `<span class="inline-flex items-center gap-1">${dots}</span>`));
            rows.push(row('Bilan (' + _lvScopeLbl() + ')', `${w} V · ${n} N · ${l} D — <strong>${pts} pts</strong> (${ms.length ? (pts / ms.length).toFixed(2).replace('.', ',') : '0'} /match) · ${bpf}:${bpa}`));
            // Confiance : bilan des pronostics vérifiés (saison en cours)
            try {
                const tr = predictionTrackRecord();
                if (tr && tr.rows && tr.rows.length >= 2) rows.push(row('Confiance du modèle', `${tr.ok}/${tr.rows.length} pronostics réussis (${tr.pct} %)`));
            } catch (e) {}
            // Meneurs, classement actuel + projeté, objectifs : saison en cours seulement
            if (_lvScope === 'current') {
                try {
                    const leaders = (leaguePlayers || []).filter(p => String(p.season) === String(activeSeason) && normalize(p.team).includes('valence')).sort((a, b) => (Number(b.pts) || 0) - (Number(a.pts) || 0)).slice(0, 3);
                    if (leaders.length) rows.push(row('Meneurs', leaders.map(p => `${xmlEsc(p.name)} <strong>${p.pts} pts</strong>`).join(' · ')));
                } catch (e) {}
                try {
                    const poules = seasonHasPoules(activeSeason);
                    const tryPoule = (poule) => {
                        const csv = (poules ? (poule === 'A' ? rankingA : rankingB) : [...rankingA, ...rankingB]).filter(r => r.season === activeSeason);
                        const rk = sortRankFFHG(computeLiveRanking(activeSeason, poule, csv), activeSeason);
                        return { rk, idx: rk.findIndex(t => normalize(t.team).includes('valence')) };
                    };
                    let res = tryPoule('B');
                    if (res.idx < 0 && poules) res = tryPoule('A');
                    if (res.idx >= 0) {
                        const rk = res.rk, idx = res.idx, t = rk[idx];
                        const fmt = getFormat(activeSeason);
                        const poS = fmt.playoffSpots || 8, mtS = fmt.maintienSpots || 0;
                        const zone = (mtS > 0 && idx >= rk.length - mtS) ? 'zone maintien' : (idx < poS ? 'zone playoffs' : 'hors zone');
                        const expG = (rk.length - 1) * 2;
                        const projOf = (x) => (x.pts || 0) + Math.round(((x.mj || 0) ? (x.pts / x.mj) : 0) * Math.max(0, expG - (x.mj || 0)));
                        const proj = projOf(t);
                        const projRank = 1 + rk.filter(x => normalize(x.team) !== normalize(t.team) && (projOf(x) > proj || (projOf(x) === proj && ((x.bp || 0) - (x.bc || 0)) > ((t.bp || 0) - (t.bc || 0))))).length;
                        rows.push(row('Classement', `${idx + 1}e${poules ? ' de la poule ' + xmlEsc(t.poule || 'B') : ''} — <strong>${t.pts} pts</strong> en ${t.mj} matchs · ${zone}`));
                        rows.push(row('Classement projeté', `${projRank}e au rythme actuel — ~${proj} pts en fin de saison`));
                        // Objectifs : magic numbers (mêmes formules que le bloc Magic Number) + min/max + assuré
                        const srt = [...rk].sort((a, b) => (b.pts || 0) - (a.pts || 0));
                        const magicOf = (nn) => srt[nn] ? (srt[nn].pts + Math.max(0, (expG - (srt[nn].mj || 0)) * 3) - t.pts + 1) : null;
                        const remOf = (team) => { const k = normalize(team); return (allMatches || []).filter(m => m && m.season === activeSeason && (!m.type || m.type === 'Saison') && !isMatchFinished(m) && (normalize(m.homeTeam) === k || normalize(m.awayTeam) === k) && (!poules || String(m.poule || '').toUpperCase() === String(t.poule || 'B').toUpperCase())).length; };
                        const remL = remOf(t.team), capL = 3 * remL;
                        const decomp = (mn) => { const ww = Math.floor(mn / 3), r = mn % 3, p = []; if (ww) p.push(ww + (ww > 1 ? ' victoires' : ' victoire')); if (r === 2) p.push('1 v. en prolong'); if (r === 1) p.push('1 d. en prolong'); return p.join(' + '); };
                        const bits = [];
                        const mnPo = magicOf(poS);
                        if (mnPo != null) bits.push(mnPo <= 0 ? '✅ playoffs assurées' : `🎯 playoffs : ${mnPo} pts (${decomp(mnPo)})`);
                        const mnT4 = magicOf(4);
                        if (mnT4 != null) bits.push(mnT4 <= 0 ? '✅ top 4 assuré' : `🎯 top 4 : ${mnT4} pts`);
                        if (mtS > 0 && srt[rk.length - mtS]) { const safe = srt[rk.length - mtS].pts + Math.max(0, (expG - (srt[rk.length - mtS].mj || 0)) * 3) - t.pts + 1; if (safe <= 0) bits.push('✅ maintien assuré'); }
                        if (!bits.length) bits.push('⏳ rien n\'est encore assuré');
                        rows.push(row('Objectifs', bits.join(' · ')));
                        if (remL > 0) {
                            const others = rk.filter(x => normalize(x.team) !== normalize(t.team));
                            const best = 1 + others.filter(x => (x.pts || 0) > (t.pts || 0) + capL).length;
                            const worst = 1 + others.filter(x => ((x.pts || 0) + 3 * remOf(x.team)) >= (t.pts || 0)).length;
                            rows.push(row('Place possible', `🚀 au mieux ${best}e · 🥶 au pire ${worst}e (à l'instant T)`));
                        }
                    }
                } catch (e) {}
            }
            // Records du club : dans le périmètre choisi (v2.32b — plus de références à l'an passé
            // quand on regarde la saison en cours)
            try {
                const all = _lvScopeMs();
                if (all.length) {
                    const dif = (m) => (isL(m) ? 1 : -1) * ((Number(m.scoreHome) || 0) - (Number(m.scoreAway) || 0));
                    const bigW = all.reduce((b, m) => (!b || dif(m) > dif(b)) ? m : b, null);
                    const bigL = all.reduce((b, m) => (!b || dif(m) < dif(b)) ? m : b, null);
                    let cur = 0, bestSt = 0, bestEnd = null;
                    all.forEach(m => { if (dif(m) > 0) { cur++; if (cur > bestSt) { bestSt = cur; bestEnd = m; } } else cur = 0; });
                    const dt = (m) => m && m.date ? ' (le ' + new Date(m.date).toLocaleDateString('fr-FR') + ')' : '';
                    rows.push(row('Records (' + _lvScopeLbl() + ')', `Plus grosse victoire <strong>${Math.max(Number(bigW.scoreHome) || 0, Number(bigW.scoreAway) || 0)}-${Math.min(Number(bigW.scoreHome) || 0, Number(bigW.scoreAway) || 0)}</strong> vs ${xmlEsc(isL(bigW) ? bigW.awayTeam : bigW.homeTeam)}${dt(bigW)}`));
                    rows.push(row('', `Plus longue série : <strong>${bestSt} victoire${bestSt > 1 ? 's' : ''}</strong>${bestEnd ? dt(bestEnd) : ''} · Plus grosse défaite ${Math.max(Number(bigL.scoreHome) || 0, Number(bigL.scoreAway) || 0)}-${Math.min(Number(bigL.scoreHome) || 0, Number(bigL.scoreAway) || 0)} vs ${xmlEsc(isL(bigL) ? bigL.awayTeam : bigL.homeTeam)}${dt(bigL)}`));
                }
            } catch (e) {}
            el.innerHTML = `<div class="flex items-center justify-between mb-2 flex-wrap gap-1"><h3 class="text-sm font-bold uppercase text-gray-500 tracking-widest">🧭 L'essentiel Lynx</h3><span class="text-[10px] text-gray-400">${_lvScopeLbl()}</span></div><div>${rows.join('')}</div>`;
        }
