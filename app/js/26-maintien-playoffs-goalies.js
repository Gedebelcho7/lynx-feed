// ===== POULE DE MAINTIEN + PROJECTION PLAYOFFS + GARDIENS DE LA LIGUE =====
        // ==================== POULE DE MAINTIEN (fin de saison) ====================
        function renderMaintien(list) {
            const container = document.getElementById('maintien-container');
            if (!container) return;
            const mm = list.filter(m => /maintien/i.test(m.type || ''));
            if (!mm.length) { container.classList.add('hidden'); return; }
            container.classList.remove('hidden');
            const content = document.getElementById('maintien-content');
            if (seasonHasPoules(activeSeason)) {
            // D2 : la phase de maintien est une POULE aller-retour → mini-championnat (tri officiel FFHG)
            const teams = {};
            mm.forEach(m => {
                const kH = normalize(m.homeTeam), kA = normalize(m.awayTeam);
                if (!teams[kH]) teams[kH] = { team: m.homeTeam, pts: 0, mj: 0, bp: 0, bc: 0 };
                if (!teams[kA]) teams[kA] = { team: m.awayTeam, pts: 0, mj: 0, bp: 0, bc: 0 };
                if (!isMatchFinished(m)) return;
                const h = teams[kH], a = teams[kA];
                h.mj++; a.mj++; h.bp += m.scoreHome; h.bc += m.scoreAway; a.bp += m.scoreAway; a.bc += m.scoreHome;
                h.pts += matchPoints(m.scoreHome, m.scoreAway, m.isProl);
                a.pts += matchPoints(m.scoreAway, m.scoreHome, m.isProl);
            });
            const arr = sortRankFFHG(Object.values(teams), activeSeason);
            content.innerHTML = `
                <table class="w-full text-left text-sm">
                    <thead class="ranking-header"><tr><th class="p-2 rounded-tl-lg">#</th><th class="p-2">Équipe</th><th class="p-2 text-center">Pts</th><th class="p-2 text-center">MJ</th><th class="p-2 text-center">BP</th><th class="p-2 text-center rounded-tr-lg">BC</th></tr></thead>
                    <tbody class="divide-y divide-white/10">${arr.map((t, i) => `<tr class="${normalize(t.team).includes('valence') ? 'bg-yellow-400/10' : ''}"><td class="p-2 font-bold">${i + 1}</td><td class="p-2 font-bold flex items-center gap-2"><img src="${getLogo(t.team)}" class="w-5 h-5 object-contain" onerror="this.style.display='none'">${t.team}</td><td class="p-2 text-center font-black">${t.pts}</td><td class="p-2 text-center">${t.mj}</td><td class="p-2 text-center">${t.bp}</td><td class="p-2 text-center">${t.bc}</td></tr>`).join('')}</tbody>
                </table>`;
            return;
            }
            // v2.17 : D1 (championnat unique) — la phase de maintien est 2 TOURS DE SÉRIES (règlement FFHG :
            // 13e-16e, les deux perdants du tour 1 s'affrontent au tour 2, le perdant descend en D2)
            // → mêmes cartes de série que les playoffs, groupées par tour (le nom du type des matchs importés).
            const tours = {};
            mm.forEach(m => { const k = m.type || 'Maintien'; (tours[k] = tours[k] || []).push(m); });
            const wTour = (p) => { const n = normalize(p); return (n.includes('tour 2') || n.includes('2e tour') || n.includes('maintien 2')) ? 20 : ((n.includes('tour 1') || n.includes('1er tour') || n.includes('maintien 1')) ? 10 : 0); };
            const keys = Object.keys(tours).sort((a, b) => wTour(a) - wTour(b));
            content.innerHTML = keys.map(k => {
                const pairs = {};
                tours[k].forEach(m => { const pk = [m.homeTeam, m.awayTeam].sort().join('_'); (pairs[pk] = pairs[pk] || []).push(m); });
                const cards = Object.values(pairs).map(ms => {
                    const tA = ms[0].homeTeam, tB = ms[0].awayTeam;
                    let wA = 0, wB = 0, played = 0;
                    ms.forEach(m => { if (!isMatchFinished(m)) return; played++; if ((m.homeTeam === tA && m.scoreHome > m.scoreAway) || (m.homeTeam === tB && m.scoreAway > m.scoreHome)) wA++; else wB++; });
                    const line = (tm, w, other) => `<div class="flex justify-between items-center py-1"><div class="flex items-center gap-2"><img src="${getLogo(tm)}" class="w-5 h-5 object-contain" onerror="this.style.display='none'"><span class="text-xs font-bold truncate max-w-[110px]">${tm}</span></div><span class="font-black ${w > other ? 'text-green-600 dark:text-green-400' : 'text-gray-400'}">${w}</span></div>`;
                    return `<div class="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 p-3 min-w-[190px] cursor-pointer open-series-modal" data-series="${encodeURIComponent(JSON.stringify(ms))}" data-phase="${k}">
                        <div class="text-[10px] font-bold uppercase text-gray-500 text-center pb-1 mb-1 border-b dark:border-gray-700">${played} match(s) joué(s)</div>
                        ${line(tA, wA, wB)}${line(tB, wB, wA)}
                    </div>`;
                }).join('');
                const note = wTour(k) >= 20 ? ' <span class="text-[10px] font-bold text-red-500 normal-case">— le perdant est rétrogradé en D2</span>' : '';
                return `<div class="mb-4"><div class="text-xs font-black uppercase tracking-widest text-gray-500 mb-2">${k}${note}</div><div class="flex flex-wrap gap-3">${cards}</div></div>`;
            }).join('');
            content.querySelectorAll('.open-series-modal').forEach(b => {
                b.onclick = () => openSeriesModal(JSON.parse(decodeURIComponent(b.dataset.series)), b.dataset.phase);
            });
        }

        // v2.17 : PROJECTION DE L'ARBRE — quand aucun match de phase finale n'est encore importé, on affiche
        // les paires probables d'après le classement : 1-4 qualifiés directs en quarts, huitièmes 5e-12e /
        // 6e-11e / 7e-10e / 8e-9e. Paires « à confirmer » (le tableau officiel FFHG peut croiser autrement) ;
        // dès que les vrais matchs sont importés, l'arbre réel remplace la projection.
        function buildPlayoffProjection() {
            try {
                if (seasonHasPoules(activeSeason)) return '';
                const spots = getFormat(activeSeason).playoffSpots || 12;
                const rows = sortRankFFHG(computeLiveRanking(activeSeason, 'A', [...rankingA, ...rankingB].filter(r => r.season === activeSeason)), activeSeason);
                if (rows.length < spots) return '';
                const top4 = rows.slice(0, 4);
                const rest = rows.slice(4, spots);
                const lynxCls = (t) => normalize(t.team || '').includes('valence') ? ' border-yellow-400/70 bg-yellow-400/10' : '';
                const line = (t, seed) => `<div class="flex items-center gap-2"><span class="text-[10px] font-black text-yellow-400/80 w-8">${seed}</span><img src="${getLogo(t.team)}" class="w-5 h-5 object-contain" onerror="this.style.display='none'"><span class="text-xs font-bold truncate">${t.team}</span></div>`;
                const qualCards = top4.map((t, i) => `<div class="rounded-xl p-3 min-w-[210px] text-left border border-white/10 bg-white/5${lynxCls(t)}">${line(t, (i === 0 ? '1er' : (i + 1) + 'e'))}<div class="text-[10px] text-gray-400 mt-1.5 uppercase font-bold tracking-wide">Qualifié direct — quart de finale</div><div class="text-[10px] text-gray-500">Adversaire : vainqueur d'un huitième</div></div>`).join('');
                const huitCards = [[0, 7], [1, 6], [2, 5], [3, 4]].map(([a, b]) => `<div class="rounded-xl p-3 min-w-[210px] text-left border border-white/10 bg-white/5${lynxCls(rest[a]) || lynxCls(rest[b])} space-y-1.5">${line(rest[a], (a + 5) + 'e')}${line(rest[b], (b + 5) + 'e')}<div class="text-[10px] text-gray-400 mt-1.5 uppercase font-bold tracking-wide">Huitième de finale — au meilleur des 5</div></div>`).join('');
                return `
                    <div class="w-full">
                        <div class="text-[11px] uppercase font-black tracking-[0.2em] text-yellow-400/80 text-center mb-6">Projection — si la saison s'arrêtait aujourd'hui <span class="normal-case font-normal text-gray-400">(paires probables, à confirmer par la fédération — remplacée par l'arbre réel dès l'import des matchs)</span></div>
                        <div class="flex flex-wrap justify-center gap-3 mb-6">
                            <div class="w-full text-center text-[10px] uppercase font-black text-gray-400 tracking-widest mb-1">1er-4e : qualifiés directs pour les quarts</div>
                            ${qualCards}
                        </div>
                        <div class="flex flex-wrap justify-center gap-3">
                            <div class="w-full text-center text-[10px] uppercase font-black text-gray-400 tracking-widest mb-1">5e-12e : huitièmes de finale</div>
                            ${huitCards}
                        </div>
                    </div>`;
            } catch (e) { return ''; }
        }

        // ==================== TOP GARDIENS LIGUE ====================
        let leagueGoalieSort = 'pct';
        function renderLeagueGoalies() {
            const body = document.getElementById('league-goalies-body');
            if (!body) return;
            const list = leagueGoalies.filter(g => g.season === activeSeason);
            if (!list.length) { body.innerHTML = '<tr><td colspan="8" class="p-4 text-center text-gray-400 italic">Importez les stats gardiens de la ligue (Admin → Import FFHG → "Top gardiens ligue").</td></tr>'; return; }
            const sorted = [...list].sort((a, b) => {
                if (leagueGoalieSort === 'moy') return (a.moy || 99) - (b.moy || 99) || (b.pct || 0) - (a.pct || 0);
                return (b[leagueGoalieSort] || 0) - (a[leagueGoalieSort] || 0);
            });
            body.innerHTML = sorted.slice(0, 15).map((g, i) => {
                const isVal = normalize(g.team || '').includes('valence');
                const pct = (typeof g.pct === 'number' && isFinite(g.pct)) ? g.pct.toFixed(2).replace('.', ',') + '%' : '-';
                const moy = (typeof g.moy === 'number' && isFinite(g.moy)) ? g.moy.toFixed(2).replace('.', ',') : '-';
                return `<tr class="border-b dark:border-gray-700 ${isVal ? 'bg-red-100 dark:bg-red-900/40 font-bold border-l-4 border-lynx-red' : 'hover:bg-gray-50 dark:hover:bg-gray-800'}">
                    <td class="p-3 font-bold ${isVal ? 'text-lynx-red' : 'text-gray-500'}">${i + 1}</td>
                    <td class="p-3 font-bold">${g.name}</td>
                    <td class="p-3 text-xs flex items-center gap-2"><img src="${getLogo(g.team)}" class="w-4 h-4 object-contain" onerror="this.style.display='none'">${g.team || '?'}</td>
                    <td class="p-3 text-center">${g.mj || 0}</td>
                    <td class="p-3 text-center">${g.v || 0}</td>
                    <td class="p-3 text-center hidden md:table-cell">${g.blan || 0}</td>
                    <td class="p-3 text-center hidden md:table-cell">${moy}</td>
                    <td class="p-3 text-center font-black ${leagueGoalieSort === 'pct' ? 'bg-gray-100 dark:bg-gray-700/50 rounded' : ''}">${pct}</td>
                </tr>`;
            }).join('');
        }

        function switchLeagueView(v) {
            const pb = document.getElementById('league-players-block');
            const gb = document.getElementById('league-goalies-block');
            const bp = document.getElementById('league-view-players');
            const bg = document.getElementById('league-view-goalies');
            if (!pb || !gb) return;
            const onCls = ['bg-white', 'dark:bg-gray-600', 'shadow', 'text-lynx-red'];
            const offCls = ['text-gray-500'];
            if (v === 'goalies') {
                pb.classList.add('hidden'); gb.classList.remove('hidden');
                bg.classList.add(...onCls); bg.classList.remove(...offCls);
                bp.classList.remove(...onCls); bp.classList.add(...offCls);
            } else {
                gb.classList.add('hidden'); pb.classList.remove('hidden');
                bp.classList.add(...onCls); bp.classList.remove(...offCls);
                bg.classList.remove(...onCls); bg.classList.add(...offCls);
            }
        }