// ===== CLASSEMENTS + EFFECTIF/JOUEURS (statistiques live, fiches) + LIENS UTILES =====
let _honorsCache = null;

function prevSeasonHonors() {
    if (_honorsCache) return _honorsCache;
    const out = {};
    try {
        const seasons = [...new Set((allMatches || []).map(function(m) { return m.season; }).filter(Boolean))].sort();
        const idx = seasons.indexOf(String(activeSeason));
        if (idx > 0) {
            const prev = seasons[idx - 1];
            const ms = (allMatches || []).filter(function(m) { return m.season === prev && isMatchFinished(m); });
            const isPo = function(m) { return m.type && String(m.type) !== 'Saison' && !/maintien/i.test(String(m.type)); };
            const st = {};
            ms.filter(function(m) { return !isPo(m); }).forEach(function(m) {
                const h = Number(m.scoreHome) || 0, a = Number(m.scoreAway) || 0;
                [[m.homeTeam, h, a], [m.awayTeam, a, h]].forEach(function(item) {
                    const t = item[0], sf = item[1], sa = item[2];
                    const k = normalize(t); 
                    if (!k) return;
                    if (!st[k]) st[k] = { team: t, pts: 0, diff: 0 };
                    st[k].pts += matchPoints(sf, sa, m.isProl); 
                    st[k].diff += sf - sa;
                });
            });
            const reg = Object.values(st).sort(function(x, y) { return (y.pts - x.pts) || (y.diff - x.diff); })[0];
            if (reg) out.reg = reg.team;
            const poMs = ms.filter(isPo).sort(function(a, b) { return new Date(a.date || 0) - new Date(b.date || 0); });
            const last = poMs[poMs.length - 1];
            if (last) {
                const sh = Number(last.scoreHome) || 0, sa2 = Number(last.scoreAway) || 0;
                if (sh > sa2) out.po = last.homeTeam; else if (sa2 > sh) out.po = last.awayTeam;
            }
            out.season = prev;
        }
    } catch (e) {}
    _honorsCache = out;
    return out;
}

function honorBadges(team) {
    try {
        const h = prevSeasonHonors();
        if (!h.season) return '';
        const k = normalize(team); 
        if (!k) return '';
        let b = '';
        if (h.reg && normalize(h.reg) === k) b += ' <span title="Champion de la saison reguliere ' + xmlEsc(h.season) + '" class="cursor-help">🏆</span>';
        if (h.po && normalize(h.po) === k) b += ' <span title="Vainqueur des playoffs ' + xmlEsc(h.season) + '" class="cursor-help">🥇</span>';
        return b;
    } catch (e) { return ''; }
}

function renderRanking(list, id, limit, full, showPoule) { 
    if (full === undefined) full = false;
    if (showPoule === undefined) showPoule = false;
    const el = document.getElementById(id); 
    if(!el) return; 
    
    let sorted = list.slice();
    if(rankSort === 'bp') {
         sorted.sort(function(a,b) { return (b.bp||0) - (a.bp||0); });
    } else if (rankSort === 'bc') {
         sorted.sort(function(a,b) { return (a.bc||0) - (b.bc||0); });
    } else {
         sorted = sortRankFFHG(list, activeSeason);
    }
    
    let rankOffset = 0; 
    const winN = limit < 0 ? -limit : 0;
    if (winN === 0 && limit < 99) sorted = sorted.slice(0, limit);

    let rankArrows = {};
    if (rankSort === 'pts') {
        try {
            const store = JSON.parse(localStorage.getItem('lynx_rank_moves') || '{}');
            const key = activeSeason + '|' + id;
            const cur = sorted.map(function(t) { return normalize(t.team); });
            let ent = store[key];
            if (!ent || !Array.isArray(ent.prev) || ent.prev.length !== cur.length) {
                ent = { prev: cur, arrows: {} };
            } else if (JSON.stringify(ent.prev) !== JSON.stringify(cur)) {
                const ar = {};
                cur.forEach(function(tm, i) { 
                    const j = ent.prev.indexOf(tm); 
                    if (j >= 0 && j !== i) ar[tm] = j > i ? 'up' : 'down'; 
                });
                ent = { prev: cur, arrows: ar };
            }
            rankArrows = ent.arrows || {};
            store[key] = ent;
            localStorage.setItem('lynx_rank_moves', JSON.stringify(store));
        } catch (e) {}
    }

    if (winN > 0) {
        const iL = sorted.findIndex(function(t) { return normalize(t.team).includes('valence'); });
        if (iL >= 0) { 
            const start = Math.max(0, Math.min(iL - Math.floor(winN / 2), Math.max(0, sorted.length - winN))); 
            rankOffset = start; 
            sorted = sorted.slice(start, start + winN); 
        }
    }

    const bgPts = rankSort === 'pts' ? 'bg-gray-100 dark:bg-gray-700 font-black' : 'text-gray-700 dark:text-gray-300';
    const bgBp = rankSort === 'bp' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 font-black' : 'hidden md:table-cell';
    const bgBc = rankSort === 'bc' ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 font-black' : 'hidden md:table-cell';

    el.innerHTML = sorted.map(function(t, i) { 
        const isL = normalize(t.team).includes('valence'); 
        const total = sorted.length;
        const mvA = rankArrows[normalize(t.team)];
        const arrowHtml = mvA === 'up' ? ' <span class="text-green-500">▲</span>' : mvA === 'down' ? ' <span class="text-red-500">▼</span>' : '';
        const fmtZ = getFormat(activeSeason);
        const poSpots = (fmtZ.playoffSpots || 8);
        const mtSpots = (fmtZ.maintienSpots || 0);
        const zonesOn = rankSort === 'pts' && full;
        const inPlayoff = zonesOn && i < poSpots;
        const inMaintien = zonesOn && mtSpots > 0 && i >= total - mtSpots;
        const zoneBg = inMaintien ? 'background:rgba(239,68,68,0.07)' : (inPlayoff ? 'background:rgba(16,185,129,0.07)' : '');
        const borderSep = zonesOn && i === poSpots && i < total ? 'border-top:3px solid #10b981' : (zonesOn && mtSpots > 0 && i === total - mtSpots && i > 0 ? 'border-top:3px solid #ef4444' : '');
        const style = isL ? '' : (zoneBg + ';' + borderSep);
        const pouleBadge = showPoule ? '<td class="p-3"><span class="text-[10px] font-black px-2 py-1 rounded text-white ' + (t.poule === 'A' ? 'bg-lynx-dark' : 'bg-lynx-red') + '">' + (t.poule || '?') + '</span></td>' : '';
        const row = '<td class="p-3 font-bold whitespace-nowrap">' + (i + 1 + rankOffset) + arrowHtml + '</td>' +
            pouleBadge +
            '<td class="p-3 flex items-center gap-2"><img src="' + getLogo(t.team) + '" class="w-5 h-5 object-contain"> <span class="truncate max-w-[120px] md:max-w-none cursor-pointer hover:text-lynx-red" onclick="try { openTeamDetail(\'' + xmlEsc(t.team) + '\'); } catch(e) {}">' + t.team + '</span>' + honorBadges(t.team) + '</td>' +
            '<td class="p-3 text-center ' + bgPts + '">' + t.pts + '</td>' +
            '<td class="p-3 text-center text-gray-500">' + t.mj + '</td>'; 
        const xtra = full ? '<td class="p-3 text-center ' + bgBp + '">' + t.bp + '</td>' +
            '<td class="p-3 text-center ' + bgBc + '">' + t.bc + '</td>' +
            '<td class="p-3 text-center font-bold ' + (t.bp-t.bc>0?'text-green-500':'text-red-500') + '">' + (t.bp-t.bc>0?'+':'') + (t.bp-t.bc) + '</td>' : ''; 
        return '<tr class="border-b dark:border-gray-700 ' + (isL?'bg-red-50 dark:bg-red-900/20':'') + '"' + (style ? ' style="' + style + '"' : '') + '>' + row + xtra + '</tr>'; 
    }).join(''); 
}

function renderRankingGlobal(listA, listB) { 
    const hasPoules = seasonHasPoules(activeSeason);
    const poulesC = document.getElementById('ranking-poules-container');
    const generalC = document.getElementById('ranking-general-container');
    const toggle = document.getElementById('ranking-view-toggle');
    const genTitle = document.getElementById('ranking-general-title');
    if (hasPoules) {
        const pcol = document.getElementById('ranking-poule-col'); 
        if (pcol) pcol.style.display = '';
        if (poulesC) poulesC.classList.remove('hidden');
        if (toggle) toggle.classList.remove('hidden');
        if (generalC) generalC.classList.add('hidden');
        renderRanking(listA, 'ranking-table-body-A', 99, true, false);
        renderRanking(listB, 'ranking-table-body-B', 99, true, false);
        const listGen = listA.concat(listB);
        renderRanking(listGen, 'ranking-table-body-general', 99, true, true);
    } else {
        const pcol = document.getElementById('ranking-poule-col'); 
        if (pcol) pcol.style.display = 'none';
        if (poulesC) poulesC.classList.add('hidden');
        if (toggle) toggle.classList.add('hidden');
        if (generalC) generalC.classList.remove('hidden');
        if (genTitle) genTitle.textContent = 'Classement General (Championnat)';
        const listGen = listA.concat(listB);
        renderRanking(listGen, 'ranking-table-body-general', 99, true, false);
    }
}

function normPlayerKey(s) { 
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); 
}

function parsePlayerPhotos(text) {
    const map = {};
    String(text || '').split(/\r?\n/).forEach(function(line) {
        const i = line.indexOf('=');
        if (i < 1) return;
        const name = line.slice(0, i).trim(), url = line.slice(i + 1).trim();
        if (name && /^https?:\/\//i.test(url)) map[normPlayerKey(name)] = url;
    });
    return map;
}

function playerPhotoOf(txt) {
    if (!txt) return null;
    const nm = String(txt).replace(/^n[°o]?\s*\d+\s*/i, '').replace(/\(.*?\)/g, '').trim();
    if (!nm) return null;
    return playerPhotos[normPlayerKey(nm)] || null;
}

function renderRoster(list) {
    livePlayerStats().then(function(res) {
        const auto = res ? res.byName : null;
        const autoOf = function(p, kind) { 
            const r = auto && auto.get(normalize(p.name)); 
            return r ? (kind === 'g' ? (r.g || 0) : (r.a || 0)) : 0; 
        };
        const statOf = function(p, kind) { 
            const imp = Number(kind === 'g' ? p.goals : p.assists) || 0; 
            const au = autoOf(p, kind); 
            return (au > imp && au <= imp + 3) ? { v: au, auto: true } : { v: imp, auto: false }; 
        };
        
        const tbody = document.getElementById('roster-table-body-skaters');
        if (!tbody) return;
        if (!list.length) { 
            tbody.innerHTML = '<tr><td colspan="7" class="p-4 text-center text-gray-400 italic">Aucun joueur importe pour cette saison.</td></tr>'; 
            return; 
        }
        
        tbody.innerHTML = list.map(function(p) { 
            const G = statOf(p, 'g'), A = statOf(p, 'a'); 
            const cell = function(x) { return x.auto ? '<span title="Depuis les matchs archives (auto)">' + x.v + ' [AUTO]</span>' : x.v; }; 
            const photoImg = playerPhotoOf(p.name) ? '<img src="' + playerPhotoOf(p.name) + '" alt="" class="w-7 h-7 rounded-full object-cover inline-block align-middle mr-1 border border-gray-300 dark:border-gray-600">' : '';
            return '<tr class="border-b dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer player-row" data-id="' + p.id + '">' +
                '<td class="p-3 text-lynx-red font-bold">' + (p.number||'#') + '</td>' +
                '<td class="p-3 font-bold">' + photoImg + p.name + leagueBadgeOf(p.name) + '</td>' +
                '<td class="p-3 text-xs uppercase text-gray-500 hidden md:table-cell">' + p.position.substring(0,3) + '</td>' +
                '<td class="p-3 text-center text-gray-500">' + cell(G) + '</td>' +
                '<td class="p-3 text-center text-gray-500">' + cell(A) + '</td>' +
                '<td class="p-3 font-black text-center">' + (G.v + A.v) + '</td>' +
                '<td class="p-3 text-center text-xs text-red-400 font-bold">' + (p.penalties||0) + '</td>' +
                '</tr>'; 
        }).join('');

        document.querySelectorAll('.player-row').forEach(function(r) {
            r.onclick = function() {
                const p = list.find(function(x) { return x.id === r.dataset.id; });
                openPlayerModal(p, true);
            };
        });
    }).catch(function() {});
}

function renderLeagueLeaders() { 
    const body = document.getElementById('league-leaders-body'); 
    if(!body) return;
    const sorted = leaguePlayers.filter(function(p) { return p.season === activeSeason; }); 
    sorted.sort(function(a,b) { return (Number(b[leagueSort])||0) - (Number(a[leagueSort])||0); }); 
    
    body.innerHTML = sorted.slice(0,10).map(function(p, i) { 
        const isValence = normalize(p.team).includes('valence'); 
        const rowClass = isValence ? 'bg-red-100 dark:bg-red-900/40 text-lynx-red font-bold border-l-4 border-lynx-red' : 'hover:bg-gray-50 dark:hover:bg-gray-800'; 
        return '<tr class="border-b dark:border-gray-700 cursor-pointer league-player-row ' + rowClass + '" data-idx="' + i + '">' +
            '<td class="p-3 font-bold ' + (isValence ? 'text-lynx-red' : 'text-gray-500') + '">' + (i+1) + '</td>' +
            '<td class="p-3 font-bold">' + p.name + '</td>' +
            '<td class="p-3 text-xs flex items-center gap-2"><img src="' + getLogo(p.team) + '" class="w-4 h-4 object-contain"> ' + p.team + '</td>' +
            '<td class="p-3 text-center font-black bg-gray-100 dark:bg-gray-700/50 rounded">' + p.pts + '</td>' +
            '<td class="p-3 text-center hidden md:table-cell ' + (leagueSort==='goals'?'font-bold text-black dark:text-white':'text-gray-600 dark:text-gray-400') + '">' + p.goals + '</td>' +
            '<td class="p-3 text-center hidden md:table-cell ' + (leagueSort==='assists'?'font-bold text-black dark:text-white':'text-gray-600 dark:text-gray-400') + '">' + p.assists + '</td>' +
            '<td class="p-3 text-center text-xs text-gray-400">' + p.mj + '</td>' +
            '</tr>'; 
    }).join('');
    
    document.querySelectorAll('.league-player-row').forEach(function(r) {
        r.onclick = function() {
            const p = sorted[r.dataset.idx];
            openPlayerModal(p, false);
        };
    });
}

let _pstatsCache = { t: 0, v: null };
const cleanPName = function(s) { return String(s || '').replace(/^assist\.?\s*/i, '').replace(/^N°\s*\d+\s*/i, '').split('(')[0].trim(); };

function livePlayerStats() {
    if (_pstatsCache.v && Date.now() - _pstatsCache.t < 3 * 60 * 1000) return Promise.resolve(_pstatsCache.v);
    return dbFetchCol('live-reports').then(function(rawDocs) {
        rawDocs = rawDocs || [];
        const seenMatchIds = new Set();
        const reps = [];
        
        rawDocs.forEach(function(d) {
            const rep = d.data;
            if (!rep || !Array.isArray(rep.events)) return;
            const matchId = d.id;
            if (seenMatchIds.has(matchId)) return;
            seenMatchIds.add(matchId);
            
            const m = (allMatches || []).find(function(x) { return String(x.id) === String(matchId); });
            const season = m ? m.season : (rep.season || activeSeason);
            if (String(season) !== String(activeSeason)) return;
            
            reps.push(Object.assign({}, rep, { matchId: matchId, season: season }));
        });

        const byName = new Map();
        const ensure = function(nm, team) { 
            const k = normalize(nm); 
            if (!k) return null; 
            if (!byName.has(k)) byName.set(k, { name: nm, teams: new Set(), g: 0, a: 0, mvp: 0, perGame: new Map() }); 
            const r = byName.get(k); 
            if (team) r.teams.add(team); 
            return r; 
        };
        const addPt = function(nm, team, matchId, kind) { 
            const r = ensure(nm, team); 
            if (!r) return; 
            const cur = r.perGame.get(matchId) || { p: 0 }; 
            if (kind === 'g') r.g++; else r.a++; 
            r.perGame.set(matchId, { p: cur.p + 1 }); 
        };

        reps.forEach(function(rep) {
            const hT = rep.homeTeam || '', aT = rep.awayTeam || '';
            const matchId = rep.matchId;
            (rep.events || []).forEach(function(e) {
                if (!e || e.ty !== 'BUT' || !e.who) return;
                const team = e.side === 'H' ? hT : (e.side === 'A' ? aT : '');
                addPt(cleanPName(String(e.who).split('(')[0]), team, matchId, 'g');
                const m = String(e.who).match(/\(([^)]*)\)/);
                if (m) m[1].split(',').forEach(function(part) { addPt(cleanPName(part), team, matchId, 'a'); });
            });
            (Array.isArray(rep.mvps) ? rep.mvps : []).forEach(function(mv) { 
                const mp = String(mv).match(/\(([^)]*)\)/); 
                const r = ensure(cleanPName(String(mv).split('(')[0]), mp ? mp[1] : ''); 
                if (r) r.mvp++; 
            });
        });

        byName.forEach(function(r) {
            const myTeams = Array.from(r.teams).map(function(t) { return normalize(t); }).filter(Boolean);
            const tMatchIds = [];
            reps.forEach(function(rep) { 
                const hN = normalize(rep.homeTeam), aN = normalize(rep.awayTeam); 
                if (myTeams.some(function(t) { return t === hN || t === aN; })) tMatchIds.push(rep.matchId); 
            });
            let streak = 0;
            for (let j = tMatchIds.length - 1; j >= 0; j--) { 
                const gg = r.perGame.get(tMatchIds[j]); 
                if (gg && gg.p > 0) streak++; else break; 
            }
            let f3 = 0, f5 = 0;
            for (let j = Math.max(0, tMatchIds.length - 3); j < tMatchIds.length; j++) f3 += (r.perGame.get(tMatchIds[j]) || { p: 0 }).p;
            for (let j = Math.max(0, tMatchIds.length - 5); j < tMatchIds.length; j++) f5 += (r.perGame.get(tMatchIds[j]) || { p: 0 }).p;
            r.streak = streak; 
            r.f3 = f3; 
            r.f5 = f5; 
            r.games = tMatchIds.length;
        });
        const out = { reps: reps.length, byName: byName };
        _pstatsCache = { t: Date.now(), v: out };
        return out;
    }).catch(function() { return { reps: 0, byName: new Map() }; });
}

function liveGoalieStats() {
    return dbFetchCol('live-reports').then(function(rawDocs) {
        rawDocs = rawDocs || [];
        const seenMatchIds = new Set();
        const reps = [];
        rawDocs.forEach(function(d) {
            const rep = d.data;
            if (!rep || !Array.isArray(rep.events)) return;
            const matchId = d.id;
            if (seenMatchIds.has(matchId)) return;
            seenMatchIds.add(matchId);
            const m = (allMatches || []).find(function(x) { return String(x.id) === String(matchId); });
            const season = m ? m.season : (rep.season || activeSeason);
            if (String(season) !== String(activeSeason)) return;
            reps.push(Object.assign({}, rep, { matchId: matchId, season: season }));
        });
        
        const byName = new Map();
        const ensure = function(nm) { 
            const k = normalize(nm); 
            if (!k) return null; 
            if (!byName.has(k)) byName.set(k, { name: nm, mje: 0, v: 0, dprl: 0, d: 0, blan: 0, bc: 0, shots: 0 }); 
            return byName.get(k); 
        };
        (roster || []).filter(function(p) { return p.isGoalie && p.season === activeSeason; }).forEach(function(g) { ensure(g.name); });
        
        reps.forEach(function(rep) {
            const gh = Number(rep.scoreHome) || 0, gaT = Number(rep.scoreAway) || 0;
            const conceded = { H: [], A: [] };
            (rep.events || []).forEach(function(e) { if (e && e.ty === 'BUT' && e.gkA) conceded[e.side === 'A' ? 'H' : 'A'].push(e.gkA); });
            const noSub = !(rep.events || []).some(function(e) { return e && e.ty === 'REMPLACANT'; });
            [['H', Array.isArray(rep.gksH) ? rep.gksH : [], Number(rep.shotsA) || 0, gh, gaT, conceded.H],
             ['A', Array.isArray(rep.gksA) ? rep.gksA : [], Number(rep.shotsH) || 0, gaT, gh, conceded.A']].forEach(function(item) {
                const side = item[0], dressed = item[1], sa = item[2], my = item[3], opp = item[4], cgo = item[5];
                const seen = new Map();
                dressed.concat(cgo).forEach(function(nm) { 
                    const k = normalize(nm); 
                    if (k && !seen.has(k)) seen.set(k, nm); 
                });
                seen.forEach(function(nm) { const g = ensure(nm); if (g) g.mje++; });
                const uniqC = Array.from(new Set(cgo.map(normalize)));
                const single = dressed.length === 1 ? dressed[0] : (dressed.length === 0 && uniqC.length === 1 ? cgo[0] : null);
                if (single) {
                    const g = ensure(single); 
                    if (!g) return;
                    g.bc += opp; 
                    g.shots += sa;
                    if (opp === 0 && noSub) g.blan++;
                    if (my > opp) g.v++; else if (my < opp) { if (rep.isProl) g.dprl++; else g.d++; }
                } else {
                    cgo.forEach(function(nm) { const g = ensure(nm); if (g) g.bc++; });
                }
            });
        });
        return byName;
    }).catch(function() { return new Map(); });
}

function leagueBadgeOf(name) {
    try {
        const key = normalize(name);
        const list = (leaguePlayers || []).filter(function(x) { return x.season === activeSeason; }).sort(function(a, b) { return (Number(b.pts) || 0) - (Number(a.pts) || 0); });
        const i = list.findIndex(function(x) { return normalize(x.name) === key; });
        if (i < 0 || i > 9) return '';
        const bestL = list.findIndex(function(x) { return normalize(String(x.team || '')).includes('valence'); });
        const ico = i === 0 ? '1er' : i === 1 ? '2e' : i === 2 ? '3e' : (i === bestL ? 'L' : '');
        return ' <span class="text-[10px] font-black ' + (ico ? 'text-amber-500' : 'text-gray-400') + '" title="' + (i + 1) + 'e pointeur">' + (ico || (i + 1) + 'e') + '</span>';
    } catch (e) { return ''; }
}

function fillPlayerExtra(p, isLynx) {
    const el = document.getElementById('pm-extra');
    if (!el) return;
    try {
        const key = normalize(p.name);
        const amLynx = isLynx || normalize(String(p.team || '')).includes('valence');
        const seasonList = (leaguePlayers || []).filter(function(x) { return x.season === activeSeason; }).sort(function(a, b) { return (Number(b.pts) || 0) - (Number(a.pts) || 0); });
        const rank = seasonList.findIndex(function(x) { return normalize(x.name) === key; });
        const lynxBest = seasonList.findIndex(function(x) { return normalize(String(x.team || '')).includes('valence'); });
        
        livePlayerStats().then(function(st) {
            const rec = st ? st.byName.get(key) : null;
            if (p.isGoalie) {
                const kv = function(l, v) { return '<div class="text-center bg-gray-50 dark:bg-gray-800 rounded-lg p-2"><div class="text-[9px] uppercase font-bold text-gray-400">' + l + '</div><div class="font-black text-sm">' + v + '</div></div>'; };
                liveGoalieStats().then(function(gkMap) {
                    const gkAuto = gkMap.get(normalize(p.name)) || null;
                    let gkAutoHtml = '';
                    if (gkAuto && (gkAuto.mje || gkAuto.bc)) {
                        const pctA = gkAuto.shots > 0 ? (Math.round((gkAuto.shots - gkAuto.bc) / gkAuto.shots * 1000) / 10).toString().replace('.', ',') + ' %' : null;
                        gkAutoHtml = '<div class="bg-gray-50 dark:bg-gray-800 rounded-xl p-3 text-sm space-y-1 mt-2"><div class="text-[10px] uppercase font-bold text-gray-400">Matchs archives</div><div>MJ <strong>' + gkAuto.mje + '</strong> · BC <strong>' + gkAuto.bc + '</strong>' + (pctA ? ' · % arrets ≈ <strong>' + pctA + '</strong>' : '') + (gkAuto.blan ? ' · <strong>' + gkAuto.blan + '</strong> blanchissages' : '') + '</div><div class="text-gray-500">Bilan : <strong>' + gkAuto.v + ' V</strong> · ' + gkAuto.dprl + ' D-PR · ' + gkAuto.d + ' D</div></div>';
                    }
                    el.innerHTML = '<div class="grid grid-cols-4 gap-2">' + kv('MJE', p.mje || 0) + kv('V', p.v || 0) + kv('D-PR', p.dprl || 0) + kv('D', p.d || 0) + kv('Blanchissages', p.blan || 0) + kv('BC', p.bc || 0) + kv('Moyenne', (typeof p.moy === 'number' && isFinite(p.moy)) ? p.moy.toFixed(2).replace('.', ',') : '-') + kv('% arrets', (typeof p.pct === 'number' && isFinite(p.pct)) ? p.pct.toFixed(2).replace('.', ',') + '%' : '-') + '</div>' + gkAutoHtml + (rec && rec.mvp ? '<p class="text-sm text-gray-500">Joueur du match : <strong>' + rec.mvp + '</strong> fois</p>' : '');
                });
                return;
            }
            const bits = [];
            if (rank >= 0) bits.push('<div class="text-center text-sm font-bold ' + (rank < 3 || rank === lynxBest ? 'text-amber-500' : 'text-gray-500') + '">' + (rank + 1) + 'e pointeur de la ligue</div>');
            if (rec && (rec.g || rec.a || rec.mvp)) bits.push('<div class="bg-gray-50 dark:bg-gray-800 rounded-xl p-3 text-sm space-y-1"><div class="text-[10px] uppercase font-bold text-gray-400">Matchs en direct</div><div>Buts <strong>' + rec.g + '</strong> · Assists <strong>' + rec.a + '</strong> — <strong>' + (rec.g + rec.a) + ' pts</strong> en ' + rec.games + ' matchs</div></div>');
            el.innerHTML = bits.join('');
        }).catch(function() {});
    } catch (e) { console.warn('fillPlayerExtra', e); el.innerHTML = ''; }
}

function openPlayerModal(p, isLynx) {
    document.getElementById('pm-name').textContent = p.name; 
    document.getElementById('pm-team-badge').textContent = isLynx ? 'Valence (Lynx)' : p.team;
    const pmPh = playerPhotoOf(p.name);
    const pmAv = document.getElementById('pm-avatar-placeholder');
    if (pmAv) { 
        if (pmPh) { 
            pmAv.innerHTML = '<img src="' + pmPh + '" alt="" class="w-full h-full object-cover rounded-full">'; 
            pmAv.style.overflow = 'hidden'; 
        } else { 
            pmAv.textContent = isLynx ? (p.number || '#') : p.name.charAt(0); 
        } 
    }
    
    const isGk = !!p.isGoalie;
    const pmGrid = document.getElementById('pm-stats-grid');
    if (pmGrid) pmGrid.style.display = isGk ? 'none' : '';
    document.getElementById('pm-goals').textContent = p.goals || 0; 
    document.getElementById('pm-assists').textContent = p.assists; 
    document.getElementById('pm-points').textContent = (p.goals||0)+(p.assists||0); 
    if(p.pts) document.getElementById('pm-points').textContent = p.pts;
    document.getElementById('pm-pen').textContent = (p.penalties || '0') + 'm'; 
    
    const stats = {
        goals: p.goals || 0,
        assists: p.assists || 0,
        pts: (p.goals||0) + (p.assists||0),
        mj: p.mj || 14,
        ratio: ((p.goals||0) + (p.assists||0)) / (p.mj || 1)
    };
    if(p.pts) stats.pts = p.pts;

    const maxValues = { goals: 25, assists: 30, pts: 50, mj: 26, ratio: 2.5 };
    
    document.getElementById('pm-radar-chart').innerHTML = isGk ? '' : generateRadarChart(p, null, stats, null, maxValues);
    const pmRadBox = document.getElementById('pm-radar-chart').parentElement;
    if (pmRadBox) pmRadBox.style.display = isGk ? 'none' : '';
    const pmEx = document.getElementById('pm-extra');
    if (pmEx) pmEx.innerHTML = '';
    try { fillPlayerExtra(p, isLynx); } catch (e) {}

    toggleModal('player-modal', true); 
}

function renderLeaders(list) {
    livePlayerStats().then(function(st) {
        const auto = st ? st.byName : null;
        const merged = list.map(function(p) { 
            const r = auto && auto.get(normalize(p.name)); 
            const realG = Number(p.goals) || 0;
            const realA = Number(p.assists) || 0;
            const autoG = r ? r.g : 0;
            const autoA = r ? r.a : 0;
            const g = (autoG > realG && autoG <= realG + 3) ? autoG : realG;
            const a = (autoA > realA && autoA <= realA + 3) ? autoA : realA;
            return Object.assign({}, p, { goals: g, assists: a, gAuto: g > realG, aAuto: a > realA }); 
        });
        const topPointer = merged.slice().sort(function(a,b){ return ((b.goals||0)+(b.assists||0))-((a.goals||0)+(a.assists||0)); })[0];
        const topScorer = merged.slice().sort(function(a,b){ return (b.goals||0)-(a.goals||0); })[0];
        const topPen = list.slice().sort(function(a,b){ return (b.penalties||0)-(a.penalties||0); })[0];
        let html = '';
        const card = function(icon, title, name, val, colorClass) { return '<div class="flex flex-col items-center p-4 border rounded ' + colorClass + ' text-center shadow-sm"><div class="text-3xl mb-1">' + icon + '</div><div class="text-[10px] uppercase font-bold opacity-70">' + title + '</div><div class="font-bold text-base truncate w-full">' + name + '</div><div class="font-black text-xl">' + val + '</div></div>'; };
        if(topScorer) html += card('🥅', 'Top Buteur', topScorer.name, (topScorer.goals||0) + (topScorer.gAuto ? ' [AUTO]' : ''), 'bg-blue-50 dark:bg-blue-900/20 border-blue-200');
        if(topPointer) html += card('👑', 'Top Pointeur', topPointer.name, ((topPointer.goals||0)+(topPointer.assists||0)) + ((topPointer.gAuto || topPointer.aAuto) ? ' [AUTO]' : ''), 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200');
        if(topPen) html += card('🤬', 'Bad Boy', topPen.name, (topPen.penalties||0)+' min', 'bg-red-50 dark:bg-red-900/20 border-red-200');
        const leadersEl = document.getElementById('player-leaders-list');
        if (leadersEl) leadersEl.innerHTML = html;
    }).catch(function() {});
}

function renderUsefulLinks() { 
    const container = document.getElementById('useful-links-container'); 
    const listAdmin = document.getElementById('admin-links-list'); 
    if(!container || !listAdmin) return;
    if(!usefulLinks || usefulLinks.length === 0) { 
        container.innerHTML = '<div class="col-span-3 text-center text-xs text-gray-400 italic">Aucun lien configure</div>'; 
        listAdmin.innerHTML = '<div class="text-xs text-gray-400 italic">Aucun lien</div>'; 
        return; 
    } 
    container.innerHTML = usefulLinks.map(function(l) {
        let domain = ""; try { domain = new URL(l.url).hostname; } catch(e){}
        const favicon = domain ? 'https://www.google.com/s2/favicons?domain=' + domain + '&sz=32' : '';
        return '<a href="' + l.url + '" data-url="' + xmlEsc(l.url) + '" data-name="' + xmlEsc(l.name) + '" class="p-3 bg-gray-100 dark:bg-gray-800 rounded hover:bg-blue-50 dark:hover:bg-blue-900/30 transition text-center truncate flex items-center justify-center gap-2 border border-transparent hover:border-blue-200">' + (favicon ? '<img src="' + favicon + '" class="w-4 h-4 rounded-sm">' : '') + '<span class="truncate">' + l.name + '</span></a>';
    }).join('');
    container.querySelectorAll('a[data-url]').forEach(function(a) { 
        a.addEventListener('click', function(e) { 
            if (e.metaKey || e.ctrlKey || e.shiftKey) return; 
            e.preventDefault(); 
            try { openLinkSheet(a.dataset.url, a.dataset.name); } catch (err) { window.open(a.dataset.url, '_blank'); } 
        }); 
    });
    listAdmin.innerHTML = usefulLinks.map(function(l, i) { return '<div class="flex justify-between items-center bg-white dark:bg-gray-700 p-2 rounded text-sm shadow-sm"><div class="truncate flex-1"><span class="font-bold">' + l.name + '</span> <span class="text-xs text-gray-400 mx-1">' + l.url + '</span></div><button class="text-red-500 hover:text-red-700 ml-2 delete-link-btn" data-idx="' + i + '"><i class="fa-solid fa-trash"></i></button></div>'; }).join(''); 
    document.querySelectorAll('.delete-link-btn').forEach(function(b) { 
        b.onclick = function() { 
            appConfirm('Supprimer ce lien ?', function() { 
                const newLinks = usefulLinks.slice(); 
                newLinks.splice(b.dataset.idx, 1); 
                setDoc(doc(db, basePath + '/settings/general'), { links: newLinks }, {merge:true}); 
            }); 
        }; 
    }); 
}
