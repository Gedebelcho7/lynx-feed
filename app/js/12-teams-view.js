// ===== TABLEAU DE TOUTES LES ÉQUIPES + FICHE DÉTAILLÉE (title-chip / at-sort-th) =====
        let _atSort = { k: "pts", dir: -1 };
        async function renderAllTeams() {
            const anchor = document.getElementById("home-extremes-container");
            if (!anchor) return;
            let S; try { S = await seasonLiveStats(); } catch (e) { return; }
            // v2.31 : les blocs Rivalités et Comparateur de saisons vivent dans l'onglet « Lynx » (ex-Effectif)
            try { _lvRenameLynxTab(); } catch (e) {}
            try { renderRivalryBlock(); } catch (e) {}
            try { renderSeasonsCompare(); } catch (e) {}
            let el = document.getElementById("all-teams-block");
            if (!el) {
                el = document.createElement("div"); el.id = "all-teams-block";
                el.className = "bg-white/70 dark:bg-dark-card/70 backdrop-blur-lg p-4 rounded-xl shadow-xl mt-4";
                anchor.parentNode.insertBefore(el, anchor.nextSibling);
            }
            const ts = (S.teams || []).filter(t => t && t.name && (t.mj || t.rep));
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
                if (k === null || a[k] == null || b[k] == null) return (b.pts - a.pts) || (b.gf - b.ga) - (a.gf - a.ga);
                return _atSort.dir * (b[k] - a[k]);
            });
            const cell = (t, c) => {
                switch (c[1]) {
                    case "name": return `<td class="py-2 px-2 font-bold text-left cursor-pointer team-detail-open hover:text-lynx-red" data-team="${xmlEsc(t.name)}">${xmlEsc(t.name)}</td>`;
                    case null: return c[0] === "Bilan" ? `<td class="py-2 px-2 whitespace-nowrap">${t.w}-${t.l}${(t.wot || t.lot) ? ` <span class="text-[10px] text-gray-400">(${t.wot || 0}pp/${t.lot || 0}po)</span>` : ""}</td>` : `<td class="py-2 px-2 whitespace-nowrap">${t.gf}:${t.ga}</td>`;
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
            el.innerHTML = `<div class="flex items-center justify-between mb-2 flex-wrap gap-1"><h3 class="text-sm font-bold uppercase text-gray-500 tracking-widest">📊 Toutes les équipes — la saison en chiffres</h3><span class="text-[10px] text-gray-400">Clique sur un nom pour la fiche complète · clique sur un titre de colonne pour trier</span></div><div class="overflow-x-auto"><table class="w-full text-xs text-center min-w-[760px]"><thead><tr class="text-[10px] uppercase text-gray-400 border-b dark:border-gray-700">${cols.map(c => `<th class="py-2 px-2 cursor-pointer hover:text-lynx-red at-sort-th" data-k="${c[1] || ""}" data-lab="${c[0]}">${c[0]}${_atSort.k === c[1] ? (_atSort.dir < 0 ? " ▼" : " ▲") : ""}</th>`).join("")}</tr></thead><tbody>${ts.map(t => `<tr class="border-b dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50">${cols.map(c => cell(t, c)).join("")}</tr>`).join("")}</tbody></table></div>`;
        }
        async function openTeamDetail(name) {
            let S; try { S = await seasonLiveStats(); } catch (e) { return; }
            const t = (S.teams || []).find(x => normalize(x.name) === normalize(name));
            if (!t) return;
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
            document.getElementById("team-detail-content").innerHTML = `<h2 class="text-2xl font-black mb-1">${xmlEsc(t.name)}</h2><div class="flex items-center gap-2 mb-3">${dots}<span class="text-[10px] text-gray-400">forme (5 derniers)</span></div>${T.length ? `<div class="flex flex-wrap gap-1.5 mb-4">${T.map(x => `<span class="text-[10px] font-bold px-2 py-1 rounded-full bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300">${x.icon} ${xmlEsc(x.label)} · ${xmlEsc(x.val)}</span>`).join("")}</div>` : ""}<div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4 text-sm">${row("Matchs", t.mj) + row("Points", t.pts + (t.xN ? " (mérités : " + Math.round(t.xPts) + ")" : "")) + row("Bilan", t.w + " V · " + (t.wot || 0) + " Vp · " + (t.lot || 0) + " Dp · " + t.l + " D") + row("Buts", t.gf + " pour / " + t.ga + " contre") + row("Supériorité", pp + " (" + t.supG + "/" + t.ppOcc + ")") + row("Infériorité", pk + " (" + t.infGa + " encaissés/" + t.penN + ")") + row("Tirs", (t.shotsN ? (t.shotsF / t.shotsN).toFixed(1) + " pour / match" : "—") + (t.shotsN ? " · " + (t.shotsAg / t.shotsN).toFixed(1) + " concédés" : "")) + row("Pénalités", (t.rep ? (t.penMin / t.rep).toFixed(1) + " min/match" : "—") + (t.pen5 ? " · " + t.pen5 + " en fin de match" : "")) + row("1er but", (t.fbN ? Math.round(t.fbW / t.fbN * 100) + "% (" + t.fbW + "/" + t.fbN + ")" : "—")) + row("Matchs serrés", t.closeN + " joués · " + t.closeW + " gagnés") + row("Remontées", t.behind2N + " mené après 2 tiers · " + t.behind2W + " gagné(s)") + row("Égalisations", t.eq + " dont " + t.eqW + " suivies d\'une victoire") + row("Fin de match", t.late + " buts après la 58e · " + t.lateGa + " encaissés") + row("Rebond après défaite", (t.bounceN ? Math.round(t.bounceW / t.bounceN * 100) + "% (" + t.bounceW + "/" + t.bounceN + ")" : "—")) + row("Meilleure série", (t.bestW ? t.bestW + " victoires" : "—") + (t.bestL ? " / " + t.bestL + " défaites" : "")) + row("Repos", "≤2j : " + (t.rest.a[0] ? (t.rest.a[1] / t.rest.a[0]).toFixed(2) + " pts/m" : "—") + " · 3-6j : " + (t.rest.b[0] ? (t.rest.b[1] / t.rest.b[0]).toFixed(2) + " pts/m" : "—") + " · >6j : " + (t.rest.c[0] ? (t.rest.c[1] / t.rest.c[0]).toFixed(2) + " pts/m" : "—"))}</div>${scorers.length ? `<div class="mt-4"><div class="text-[10px] font-black uppercase text-gray-400 mb-1">Buteurs (déroulés archivés)</div>${scorers.map(s => `<div class="flex justify-between text-sm py-0.5"><span>${xmlEsc(s)}</span><span class="font-bold">${t.scorers[s]}</span></div>`).join("")}${t.topDuo ? `<div class="text-[10px] text-gray-400 mt-1">Meilleur duo : ${xmlEsc(t.topDuo.label)} (${t.topDuo.n} fois)</div>` : ""}${t.topDec ? `<div class="text-[10px] text-gray-400">Buts décisifs : ${xmlEsc(t.topDec)}</div>` : ""}</div>` : ""}${past.length ? `<div class="mt-4"><div class="text-[10px] font-black uppercase text-gray-400 mb-1">Historique des titres (cette saison, sur cet appareil)</div><div class="text-xs text-gray-500 space-y-0.5">${past.map(p => `<div>🎖️ ${xmlEsc(p)}</div>`).join("")}</div></div>` : ""}`;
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

        // ==================== v2.31 : ONGLET « LYNX » (ex-Effectif), RIVALITÉS & COMPARATEUR DE SAISONS ====================
        // - L'onglet Effectif est renommé « Lynx » (bouton desktop, select mobile, titre de section) SANS toucher
        //   à index.html : l'id de section reste « roster », donc aucun autre module ne casse.
        // - Deux blocs Lynx y sont ajoutés au-dessus de l'effectif, construits uniquement depuis les matchs
        //   archivés (zéro saisie) :
        //   ⚔️ Rivalités : la bête noire (pire taux de points face à elle), le rival de toujours (le plus joué),
        //      le client (le meilleur taux), les derbys marqués 🏒, et le détail adversaire par adversaire.
        //   📈 Les Lynx à travers les saisons : courbe des points cumulés par match joué, une ligne par saison.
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
        function _lvEnsureBlock(id, sectionId) {
            const sec = document.getElementById(sectionId);
            if (!sec) return null;
            let el = document.getElementById(id);
            if (!el) {
                el = document.createElement("div"); el.id = id; el.className = "bg-white/70 dark:bg-dark-card/70 backdrop-blur-lg p-4 rounded-xl shadow-xl mt-4";
                const shortcuts = sec.querySelector(".flex.gap-2");
                if (shortcuts && shortcuts.parentNode === sec) shortcuts.parentNode.insertBefore(el, shortcuts.nextSibling);
                else sec.insertBefore(el, sec.children[1] || null);
            }
            return el;
        }
        function _lvDerby(team) { return /villard|lyon/i.test(String(team || '')); }
        async function renderRivalryBlock() {
            const el = _lvEnsureBlock("rivalry-block", "roster");
            if (!el) return;
            const ms = (allMatches || []).filter(m => /valence/i.test(`${m.homeTeam || ''}${m.awayTeam || ''}`) && isMatchFinished(m)).sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0));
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
            const list = Object.values(agg).filter(r => r.n >= 3); // min 3 matchs pour un vrai verdict
            if (!list.length) { el.innerHTML = ""; return; }
            const rate = (r) => (r.w + 0.5 * r.d) / r.n;
            const rival = [...list].sort((a, b) => b.n - a.n)[0];
            const nemesis = [...list].sort((a, b) => (rate(a) - rate(b)) || (b.n - a.n))[0];
            const client = [...list].sort((a, b) => (rate(b) - rate(a)) || (b.n - a.n))[0];
            const derbys = list.filter(r => _lvDerby(r.team));
            const card = (icon, lab, r, colorCls) => `<div class="rounded-xl p-3 ${colorCls} border border-gray-200 dark:border-gray-700 text-center"><div class="text-[10px] font-black uppercase tracking-wider opacity-60 mb-1">${icon} ${lab}</div><img src="${getLogo(r.team)}" class="w-9 h-9 object-contain mx-auto mb-1" alt=""><div class="font-black text-sm truncate">${xmlEsc(r.team)}${_lvDerby(r.team) ? ' 🏒' : ''}</div><div class="text-xs font-bold mt-0.5">${r.w} V · ${r.d} N · ${r.l} D</div><div class="text-[10px] text-gray-400">${Math.round(rate(r) * 100)} % de points · ${r.gf}:${r.ga} en ${r.n} matchs</div></div>`;
            el.innerHTML = `<div class="flex items-center justify-between mb-2 flex-wrap gap-1"><h3 class="text-sm font-bold uppercase text-gray-500 tracking-widest">⚔️ Rivalités — les Lynx face aux autres</h3><span class="text-[10px] text-gray-400">toutes saisons confondues · ${ms.length} matchs archivés</span></div>` +
                `<div class="grid grid-cols-1 sm:grid-cols-3 gap-2">${card('😈', 'La bête noire', nemesis, 'bg-red-50 dark:bg-red-900/20')}${card('🔁', 'Le rival de toujours', rival, 'bg-orange-50 dark:bg-orange-900/20')}${card('😋', 'Le client', client, 'bg-green-50 dark:bg-green-900/20')}</div>` +
                `${derbys.length ? `<div class="text-[11px] text-gray-500 mt-2">🏒 Derby${derbys.length > 1 ? 's' : ''} : ${derbys.map(r => `${xmlEsc(r.team)} (${r.w} V · ${r.l} D${r.d ? ` · ${r.d} N` : ''})`).join(' · ')}</div>` : ''}` +
                `<div class="overflow-x-auto mt-3"><table class="w-full text-xs text-center min-w-[420px]"><thead><tr class="text-[10px] uppercase text-gray-400 border-b dark:border-gray-700"><th class="py-1.5 px-2 text-left">Adversaire</th><th class="py-1.5 px-2">MJ</th><th class="py-1.5 px-2">V-N-D</th><th class="py-1.5 px-2">% points</th><th class="py-1.5 px-2">Buts</th></tr></thead><tbody>${[...list].sort((a, b) => b.n - a.n).map(r => `<tr class="border-b dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50"><td class="py-1.5 px-2 text-left font-bold">${_lvDerby(r.team) ? '<span title="Derby">🏒</span> ' : ''}${xmlEsc(r.team)}</td><td class="py-1.5 px-2">${r.n}</td><td class="py-1.5 px-2">${r.w}-${r.d}-${r.l}</td><td class="py-1.5 px-2 font-bold">${Math.round(rate(r) * 100)} %</td><td class="py-1.5 px-2">${r.gf}:${r.ga}</td></tr>`).join('')}</tbody></table></div>`;
        }
        function renderSeasonsCompare() {
            const el = _lvEnsureBlock("seasons-compare-block", "roster");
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
