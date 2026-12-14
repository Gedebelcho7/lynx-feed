// ===== CARTES DE MATCH : absents, carte de match, dernier résultat enrichi, forme, calendrier Lynx, défilement vers le prochain match =====

// v2.18 : ligne « absents » pour la carte du prochain match
function absencesForCard(m) {
    try {
        const ts = new Date(m.date).getTime();
        const h = absencesAt(m.homeTeam, ts), a = absencesAt(m.awayTeam, ts);
        const parts = [];
        if (h.length) parts.push(xmlEsc(m.homeTeam) + ' : ' + h.map(x => xmlEsc(x.name) + (String(x.pos) === 'G' ? ' (G)' : '')).join(', '));
        if (a.length) parts.push(xmlEsc(m.awayTeam) + ' : ' + a.map(x => xmlEsc(x.name) + (String(x.pos) === 'G' ? ' (G)' : '')).join(', '));
        return parts.length ? `<div class="mt-1 text-[11px] font-bold text-amber-600 dark:text-amber-400" title="Absents déclarés — le modèle ajuste le pronostic en conséquence">❌ Absents — ${parts.join(' · ')} <span class="text-gray-400">(pris en compte par le modèle)</span></div>` : '';
    } catch (e) { return ''; }
}

function renderMatchCard(m, id, isDone, rankingCtx=[]) { 
    const el = document.getElementById(id); 
    if(!el) return; 
    if(!m) { 
        el.innerHTML = '<p class="text-gray-500 italic text-center">Aucune donnée</p>'; 
        if(id === 'upcoming-match-content') {
             const btn = document.getElementById('btn-ask-bot-h2h');
             if(btn) btn.classList.add('hidden');
        }
        return; 
    } 
    const dtmCard = new Date(m.date); 
    const tTxtCard = (dtmCard.getHours() || dtmCard.getMinutes()) ? ' · ' + dtmCard.getHours() + 'h' + String(dtmCard.getMinutes()).padStart(2, '0') : ''; 
    const date = new Date(m.date).toLocaleDateString('fr-FR', {day:'numeric', month:'short'}) + tTxtCard; 
    const valid = isMatchFinished(m); 
    const w = valid && ((normalize(m.homeTeam).includes('valence') && m.scoreHome>m.scoreAway) || (!normalize(m.homeTeam).includes('valence') && m.scoreAway>m.scoreHome)); 
    const col = valid ? (w ? 'text-green-500' : 'text-red-500') : 'text-gray-900 dark:text-white'; 
    const displayScore = valid ? `${m.scoreHome}-${m.scoreAway}` : 'VS'; 
    // v2.33 : repli si une URL de logo est morte (site reconstruit, hotlink refusé…) — un monogramme
    // propre à la place de l'image cassée, sans toucher à getLogo ni à la base des logos.
    const logoFallback = (team) => `this.onerror=null;this.src='https://ui-avatars.com/api/?name=${encodeURIComponent(String(team || '?').substring(0, 2).toUpperCase())}&background=6B7280&color=fff&bold=true'`;
    const isDerby = ['villard', 'lyon'].some(d => (normalize(m.homeTeam).includes(d) && !normalize(m.homeTeam).includes('valence')) || (normalize(m.awayTeam).includes(d) && !normalize(m.awayTeam).includes('valence')));
    let extraHtml = ''; 
    if(!isDone && rankingCtx.length > 0) { 
        const hTeam = rankingCtx.find(t => normalize(t.team) === normalize(m.homeTeam)); 
        const aTeam = rankingCtx.find(t => normalize(t.team) === normalize(m.awayTeam)); 
        if(hTeam && aTeam) { 
            const hPts = hTeam.pts || 1; const aPts = aTeam.pts || 1; const total = hPts + aPts; const hPct = (hPts/total)*100; 
            const dotsOf = (f) => String(f || '').split('').map(c => `<span class="form-dot ${c === 'V' || c === 'v' ? 'form-win' : (c === 'D' || c === 'd' ? 'form-loss' : 'form-draw')}" title="${c}"></span>`).join('') || '<span class="text-[10px] text-gray-400">—</span>';
            extraHtml = `<div class="w-full mt-3 px-4"><div class="flex justify-between text-[10px] font-bold uppercase text-gray-500 mb-1"><span>Forme (5 derniers)</span></div><div class="flex justify-between items-center text-[11px] font-bold mb-2"><span class="flex items-center gap-1"><img src="${getLogo(m.homeTeam)}" class="w-4 h-4 object-contain" onerror="${logoFallback(m.homeTeam)}">${dotsOf(hTeam.form)}</span><span class="flex items-center gap-1">${dotsOf(aTeam.form)}<img src="${getLogo(m.awayTeam)}" class="w-4 h-4 object-contain" onerror="${logoFallback(m.awayTeam)}"></span></div><div class="flex justify-between text-[10px] font-bold uppercase text-gray-500 mb-1"><span>Force (Pts)</span></div><div class="flex h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden"><div class="bg-lynx-red h-full" style="width: ${hPct}%"></div><div class="bg-blue-500 h-full" style="width: ${100-hPct}%"></div></div><div class="flex justify-between text-[10px] font-bold mt-1"><span>${hPts} pts</span><span>${aPts} pts</span></div></div>`; 
        } 
    } 
    // v2.60 : prono sur la carte du prochain match — vainqueur + score le plus probable, même source que le dossier avant-match (prono gelé du calendrier, repli modèle maison)
    let pronoCardHtml = '';
    if (!isDone && id === 'upcoming-match-content') {
        try {
            const playedC = (allMatches || []).filter(x => x && x.season === activeSeason && isMatchFinished(x));
            let expS = null, expDr = false, expWn = null;
            const gkF = (typeof seasonHasPoules === 'function' && seasonHasPoules(activeSeason)) ? (m.poule || 'B').toUpperCase() : '';
            const fcF = getForecast(activeSeason);
            const grpF = fcF && fcF.groups ? fcF.groups[gkF] : null;
            const pF = grpF && grpF.preds ? grpF.preds.find(x => x.match && (x.match.id === m.id || (x.match.date === m.date && normalize(x.match.homeTeam) === normalize(m.homeTeam) && normalize(x.match.awayTeam) === normalize(m.awayTeam)))) : null;
            if (pF && pF.expScore) { expS = pF.expScore; expDr = !!pF.expDraw; expWn = pF.expWinner || null; }
            else if (playedC.length >= 3 && typeof predictMatch === 'function') { const pmC = predictMatch(buildPoolModel(playedC), m.homeTeam, m.awayTeam, new Date(m.date).getTime()); expS = pmC.expScore; expDr = !!pmC.expDraw; expWn = pmC.expWinner; }
            if (expS) {
                const tieC = !!(expDr && expS[0] === expS[1]);
                const wnC = tieC ? (expWn === 'A' ? m.awayTeam : m.homeTeam) : (expS[0] > expS[1] ? m.homeTeam : m.awayTeam);
                const scC = tieC ? (expWn === 'A' ? [expS[0], expS[1] + 1] : [expS[0] + 1, expS[1]]) : expS;
                const colC = normalize(wnC).includes('valence') ? 'text-lynx-red' : 'text-gray-500 dark:text-gray-300';
                pronoCardHtml = `<div class="mt-2 text-[11px] font-bold text-gray-500 dark:text-gray-300">🔮 Prono : <span class="${colC} font-black">${xmlEsc(wnC)} ${scC[0]} – ${scC[1]}</span>${expDr ? ' <span class="text-gray-400">a.p.</span>' : ''}</div>`;
            }
        } catch (eC60) { console.warn('prono carte', eC60); }
    }
    // v2.66 : duel des gardiens probables — n°1 de chaque équipe (meilleur % d'arrêts, puis MJ) sur la carte du prochain match
    let gkDuelHtml = '';
    if (!isDone && id === 'upcoming-match-content') {
        try {
            const gkOf = (t) => (leagueGoalies || []).filter(q => q && String(q.season) === String(activeSeason) && normalize(String(q.team || '')) === normalize(t)).sort((a, b) => ((Number(b.pct) || 0) * 1000 + (Number(b.mj) || 0)) - ((Number(a.pct) || 0) * 1000 + (Number(a.mj) || 0)))[0] || null;
            const g1 = gkOf(m.homeTeam), g2 = gkOf(m.awayTeam);
            if (g1 && g2) {
                const cellG = (g) => `<div class="flex-1 text-center min-w-0"><div class="text-[11px] font-black truncate ${normalize(g.team).includes('valence') ? 'text-lynx-red' : ''}">${xmlEsc(g.name || '?')}</div><div class="text-[10px] text-gray-500 dark:text-gray-400">${(typeof g.pct === 'number' && isFinite(g.pct)) ? g.pct.toFixed(1).replace('.', ',') + ' % arrêts' : '—'} · ${g.mj || 0} MJ${g.blan ? ' · ' + g.blan + ' blan(s)' : ''}</div></div>`;
                gkDuelHtml = `<div class="mt-2 text-[11px] font-bold text-gray-500 dark:text-gray-300">🥅 Duel des gardiens<div class="flex items-stretch gap-2 mt-0.5">${cellG(g1)}<div class="self-center text-[10px] font-black text-gray-400">VS</div>${cellG(g2)}</div></div>`;
            }
        } catch (eGk66) { console.warn('duel gardiens', eGk66); }
    }
    // v2.66 : records en danger — série à égaler (calendrier) + course des pointeurs/buteurs (ligue), remplissage après rendu
    if (!isDone && id === 'upcoming-match-content') {
        (async () => {
            try {
                const lines = [];
                let S = null; try { S = await seasonLiveStats(); } catch (eS) {}
                (S && S.teams ? [m.homeTeam, m.awayTeam] : []).forEach(nm => {
                    const t = (S.teams || []).find(x => normalize(x.name) === normalize(nm));
                    if (!t) return;
                    if (t.streak >= 2 && t.streak === t.bestW) lines.push(nm + ' peut égaler sa meilleure série de la saison (' + t.bestW + ' victoires d\'affilée)');
                    else if (t.streak >= 2 && t.streak === t.bestW - 1) lines.push(nm + ' vise une ' + t.streak + 'e victoire de suite — record en vue (' + t.bestW + ')');
                });
                const lp = (leaguePlayers || []).filter(p => p && p.season === activeSeason);
                const mkRace = (field, lab) => {
                    const sorted = [...lp].sort((a, b) => (Number(b[field]) || 0) - (Number(a[field]) || 0));
                    const iL = sorted.findIndex(p => normalize(p.team || '').includes('valence') && (Number(p[field]) || 0) > 0);
                    if (iL > 0 && iL <= 5) { const gap = (Number(sorted[iL - 1][field]) || 0) - (Number(sorted[iL][field]) || 0); lines.push(sorted[iL].name + ' à ' + (gap || 1) + ' ' + lab + ' du ' + (iL === 1 ? 'podium' : iL + 'e') + ' (' + sorted[iL - 1].name + ', ' + sorted[iL - 1][field] + ')'); }
                };
                mkRace('pts', 'pt(s)');
                mkRace('goals', 'but(s)');
                const box = document.getElementById('next-records-box');
                if (box && lines.length) box.innerHTML = lines.slice(0, 3).map(l => `<div class="text-[11px] font-bold text-gray-500 dark:text-gray-300">🏅 ${xmlEsc(l)}</div>`).join('');
            } catch (eR66) { console.warn('records en danger', eR66); }
        })();
    }
    el.innerHTML = `<div class="text-center w-full"><div class="text-xs text-gray-400 mb-2 font-bold">${date}${isDerby ? ' <span class="ml-1 text-[10px] font-black uppercase bg-lynx-red text-white rounded-full px-2 py-0.5 align-middle">🏒 Derby</span>' : ''}</div><div class="flex justify-center items-center gap-4 mb-2"><img src="${getLogo(m.homeTeam)}" class="w-10 h-10 object-contain" onerror="${logoFallback(m.homeTeam)}"><div class="text-2xl font-black ${col}">${displayScore}</div><img src="${getLogo(m.awayTeam)}" class="w-10 h-10 object-contain" onerror="${logoFallback(m.awayTeam)}"></div>${!isDone ? `<button class="open-h2h btn-secondary text-[10px] py-1 px-2 rounded" data-home="${m.homeTeam}" data-away="${m.awayTeam}">Face-à-Face</button>` : ''}${extraHtml}${!isDone && id === 'upcoming-match-content' && oddsNextHtmlForCard ? oddsNextHtmlForCard : ''}${!isDone && id === 'upcoming-match-content' && pronoCardHtml ? pronoCardHtml : ''}${!isDone && id === 'upcoming-match-content' && gkDuelHtml ? gkDuelHtml : ''}${!isDone && id === 'upcoming-match-content' ? '<div id="next-records-box" class="mt-2 space-y-0.5"></div>' : ''}${(!isDone && id === 'upcoming-match-content' && scorerPickCache) ? `<div class="mt-2 text-[11px] font-bold text-gray-500 dark:text-gray-300">🎯 Buteur pressenti : <span class="text-lynx-red font-black">${xmlEsc(scorerPickCache.name)}</span></div>` : ''}${(!isDone && id === 'upcoming-match-content') ? absencesForCard(m) : ''}</div>`; 
}

function _normalizeDateStr(v) {
    if (!v) return '';
    const s = String(v).trim();
    const fr = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/);
    if (fr) return fr[3] + '-' + fr[2].padStart(2, '0') + '-' + fr[1].padStart(2, '0');
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    try {
        const d = new Date(s);
        if (!isNaN(d)) return d.toISOString().slice(0, 10);
    } catch(e) {}
    return s.slice(0, 10);
}

// v2.31 / v2.32 : ENRICHISSEMENT DU DERNIER RÉSULTAT (Timeline, buteurs, tirs cadrés)
async function enrichLatestResult(m) {
    const el = document.getElementById('latest-result-content');
    if (!el || !m || !isMatchFinished(m)) return;
    try {
        const reps = (await dbFetchCol('live-reports')).map(d => ({ ...d.data, _id: d.id }));
        
        // 1. Utilisation prioritaire de repForMatch (si disponible) pour récupérer l'ID exact
        let repId = typeof repForMatch === 'function' ? repForMatch(m) : '';
        let rep = repId ? reps.find(r => r._id === repId) : null;

        // 2. Fallback robuste par correspondance d'équipes et de date si non trouvé par ID
        if (!rep) {
            const mKey = (a, b) => normalize(a) + '|' + normalize(b);
            const mDateStr = _normalizeDateStr(m.date);
            rep = reps.find(r => {
                if (!r) return false;
                const rDateStr = _normalizeDateStr(r.date || r.dateRencontre);
                const teamsMatch = mKey(r.homeTeam, r.awayTeam) === mKey(m.homeTeam, m.awayTeam) || 
                                   mKey(r.awayTeam, r.homeTeam) === mKey(m.homeTeam, m.awayTeam);
                return teamsMatch && (!mDateStr || !rDateStr || mDateStr === rDateStr);
            });
        }

        // 3. Dernier fallback par noms d'équipes stricts
        if (!rep) {
            const mKey = (a, b) => normalize(a) + '|' + normalize(b);
            rep = reps.find(r => r && (
                mKey(r.homeTeam, r.awayTeam) === mKey(m.homeTeam, m.awayTeam) || 
                mKey(r.awayTeam, r.homeTeam) === mKey(m.homeTeam, m.awayTeam)
            ));
        }

        if (!rep) {
            const fin = allMatches.filter(x => x.season === activeSeason && (!x.type || x.type === 'Saison') && isMatchFinished(x) && x.scoreHome != null && x.scoreAway != null);
            let v = 0, nn = 0, dd = 0;
            fin.forEach(x => { 
                const lv = normalize(x.homeTeam).includes('valence'); 
                const av = normalize(x.awayTeam).includes('valence'); 
                if (!lv && !av) return; 
                const my = lv ? x.scoreHome : x.scoreAway, oo = lv ? x.scoreAway : x.scoreHome; 
                if (my > oo) v++; else if (my < oo) dd++; else nn++; 
            });
            el.insertAdjacentHTML('beforeend', `<div class="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700 w-full text-center"><span class="text-[11px] font-bold text-gray-600 dark:text-gray-300">Bilan de la saison : <span class="text-green-600">${v} V</span> · ${nn} N · <span class="text-red-500">${dd} D</span></span><div class="text-[10px] text-gray-400 italic mt-1">Tiers, buteurs et joueur du match s'affichent ici après un match suivi en direct.</div></div>`);
            return;
        }

        const lynxHome = normalize(m.homeTeam).includes('valence');
        const my = lynxHome ? m.scoreHome : m.scoreAway, opp = lynxHome ? m.scoreAway : m.scoreHome;
        const verdict = my > opp ? { txt: 'VICTOIRE', cls: 'bg-green-500' } : (my < opp ? { txt: 'DÉFAITE', cls: 'bg-red-500' } : { txt: 'NUL', cls: 'bg-gray-500' });
        
        const perT = rep.perT || [];
        const perPair = (x) => { 
            if (Array.isArray(x)) return [Number(x[0]) || 0, Number(x[1]) || 0]; 
            const s = String(x || '').split('-'); 
            return [Number(s[0]) || 0, Number(s[1]) || 0]; 
        };
        const tiers = perT.length ? `<div class="flex justify-center gap-2 mt-3 flex-wrap">` + [[0, 'T1'], [1, 'T2'], [2, 'T3']].map(p => `<span class="text-[10px] font-bold bg-gray-100 dark:bg-gray-800 rounded-full px-2 py-1">${p[1]} <span class="text-lynx-red">${perPair(perT[p[0]])[0]}-${perPair(perT[p[0]])[1]}</span></span>`).join('') + (rep.isProl ? `<span class="text-[10px] font-bold bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 rounded-full px-2 py-1">prolong.</span>` : '') + `</div>` : '';

        const lynxSide = lynxHome ? 'H' : 'A';

        // Fonction d'identification robuste pour savoir si un événement appartient à Valence
        const isLynxEvent = (e) => {
            if (!e) return false;
            const sideStr = String(e.side || '').toUpperCase();
            const teamStr = String(e.team || e.teamName || '').toLowerCase();
            const isHomeEv = sideStr === 'H' || sideStr === 'HOME' || sideStr === 'DOMICILE';
            const isAwayEv = sideStr === 'A' || sideStr === 'AWAY' || sideStr === 'EXTERIEUR';
            
            if (teamStr.includes('valence') || teamStr.includes('lynx')) {
                return lynxHome ? isHomeEv || !isAwayEv : isAwayEv || !isHomeEv;
            }
            return lynxHome ? isHomeEv : isAwayEv;
        };

        // Nettoyage des noms (retire le "N° 17" et les parenthèses d'assists)
        const cleanName = (whoStr) => {
            if (!whoStr) return '';
            const s = String(whoStr).replace(/\s+/g, ' ').trim();
            const noNum = s.replace(/^n\s*°?\s*\d+\s*/i, '').trim();
            return noNum.split('(')[0].trim();
        };

        // ===== TIMELINE AVEC TIRS EN GRIS CLAIR (#9CA3AF) =====
        let tl = '';
        try {
            const evs = [...(rep.events || [])].filter(e => e && (e.ty || e.type || e.action));
            if (evs.length) {
                const minOf = (e) => {
                    const timeStr = String(e.time || e.temps || e.minute || '');
                    const match = timeStr.match(/(\d{1,2}):?(\d{2})?/);
                    if (match) return Number(match[1]);
                    const anyMatch = timeStr.match(/(\d+)/);
                    return anyMatch ? Number(anyMatch[1]) : 0;
                };
                const maxMin = Math.max(60, ...evs.map(minOf).filter(m => m > 0)) + 1;
                const px = (min) => (Math.max(0, Math.min(1, min / maxMin)) * 100).toFixed(2);
                let inner = '';

                // Lignes des fins de tiers
                [[20, 'Fin T1'], [40, 'Fin T2'], [60, 'Fin T3']].forEach(t => {
                    if (t[0] < maxMin) inner += `<div class="absolute top-0 bottom-0 w-px bg-gray-300 dark:bg-gray-600" style="left:${px(t[0])}%" title="${t[1]}"></div>`;
                });

                const _lane = {};
                evs.forEach(e => {
                    const min = minOf(e);
                    const who = cleanName(e.who);
                    const timeStr = xmlEsc(String(e.time || e.temps || ''));
                    const _pos = px(min);
                    const _ty = String(e.ty || e.type || e.action || '').toUpperCase().trim();
                    const mine = isLynxEvent(e);
                    
                    const isGoal = _ty.startsWith('BUT');
                    const isShot = /TIR|SHOT|CADRE/i.test(_ty);
                    const isPen = /PEN|PUN|SANCTION/i.test(_ty);

                    if (!isGoal && !isShot && !isPen) return;

                    const _laneId = (isGoal || isShot) ? (mine ? 'haut' : 'bas') : 'milieu';
                    const _off = (_lane[_laneId + '@' + _pos] || 0) * 6;
                    _lane[_laneId + '@' + _pos] = (_lane[_laneId + '@' + _pos] || 0) + 1;

                    if (isGoal) {
                        inner += `<div class="absolute -translate-x-1/2 ${mine ? 'top-0' : 'bottom-0'}" style="left:calc(${_pos}% + ${_off}px)" title="${mine ? 'But Lynx' : 'But adverse'} – ${xmlEsc(who)} (${timeStr})"><div class="w-3 h-3 rounded-full ring-2 ring-white dark:ring-gray-900 ${mine ? 'bg-lynx-red' : 'bg-sky-700'}"></div></div>`;
                    } else if (isShot) {
                        // TIRS EN GRIS CLAIR (#9CA3AF)
                        inner += `<div class="absolute -translate-x-1/2 ${mine ? 'top-0' : 'bottom-0'}" style="left:calc(${_pos}% + ${_off}px);opacity:0.7" title="${mine ? 'Tir Lynx' : 'Tir adverse'} – ${xmlEsc(who)} (${timeStr})"><div class="w-2 h-2 rounded-full bg-[#9CA3AF]"></div></div>`;
                    } else if (isPen) {
                        inner += `<div class="absolute -translate-x-1/2 top-1/2 -mt-1" style="left:calc(${_pos}% + ${_off}px)" title="Pénalité ${xmlEsc(who)} (${timeStr})"><div class="w-2 h-2 rotate-45 bg-amber-500"></div></div>`;
                    }
                });

                tl = `<div class="mt-3 relative h-12 w-full max-w-md mx-auto"><div class="absolute top-1/2 left-0 right-0 h-0.5 bg-gray-200 dark:bg-gray-700 -translate-y-1/2"></div>${inner}</div><div class="flex justify-between items-center text-[9px] text-gray-400 font-bold max-w-md mx-auto gap-2"><span>0'</span><span>🏒 Lynx (haut) · adversaire (bas) · ◸ pénalités · ⬤ tirs</span><span>${maxMin - 1}'</span></div>`;
            }
        } catch (e) { console.warn('Timeline error:', e); }

        // Affichage des tirs totaux si disponibles dans le rapport
        const shotsHtml = (rep.shotsH != null && rep.shotsA != null) ? `<div class="mt-2 text-[11px] text-gray-500 font-bold">🎯 Tirs cadrés : ${lynxHome ? rep.shotsH + ' - ' + rep.shotsA : rep.shotsA + ' - ' + rep.shotsH}</div>` : '';

        // ===== BUTEURS DE LYNX =====
        const scorers = [...(rep.events || [])]
            .filter(e => e && String(e.ty || e.type || '').toUpperCase().trim().startsWith('BUT') && e.who && isLynxEvent(e))
            .map(e => {
                const name = cleanName(e.who);
                const time = e.time || e.temps ? ' (' + (e.time || e.temps) + ')' : '';
                const situ = e.sit === 'SUP' ? ' SN' : e.sit === 'INF' ? ' IN' : '';
                return name + time + situ;
            })
            .filter(Boolean);

        const scorersHtml = scorers.length ? `<div class="mt-2 text-[11px] text-gray-600 dark:text-gray-300 font-bold">🏒 Buts Lynx : ${scorers.map(xmlEsc).join(' · ')}</div>` : '';
        const mvp = (Array.isArray(rep.mvps) ? rep.mvps : []).filter(Boolean);
        const mvpHtml = mvp.length ? `<div class="mt-1 text-[11px] font-bold text-purple-500 dark:text-purple-300">✴ Joueur du match : ${mvp.map(xmlEsc).join(' et ')}</div>` : '';

        el.insertAdjacentHTML('beforeend', `<div class="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700 w-full text-center"><span class="inline-block text-[10px] font-black text-white px-3 py-1 rounded-full ${verdict.cls}">${verdict.txt}</span>${tl}${shotsHtml}${tiers}${scorersHtml}${mvpHtml}</div>`);
    } catch (e) { console.warn('enrichLatestResult error:', e); }
}

function renderForm(doneMatches) { 
    const el = document.getElementById('home-team-form'); 
    const advancedEl = document.getElementById('home-advanced-stats');
    
    if(!doneMatches.length) { 
        el.innerHTML = '<span class="text-xs text-gray-400">-</span>'; 
        if(advancedEl) advancedEl.innerHTML = '';
        return; 
    } 
    
    let formHtml = doneMatches.slice(-5).map(m => { 
        const isVal = normalize(m.homeTeam).includes('valence'); 
        const s = isVal ? m.scoreHome : m.scoreAway; 
        const o = isVal ? m.scoreAway : m.scoreHome; 
        let cls = 'form-draw'; 
        if(s > o) cls = 'form-win'; else if (s < o) cls = 'form-loss'; 
        return `<span class="form-dot ${cls}" title="${m.homeTeam} vs ${m.awayTeam}: ${m.scoreHome}-${m.scoreAway}"></span>`; 
    }).join(''); 

    let currentStreak = 0;
    let streakType = null;
    
    for(let i = doneMatches.length - 1; i >= 0; i--) {
        const m = doneMatches[i];
        const isVal = normalize(m.homeTeam).includes('valence');
        const s = isVal ? m.scoreHome : m.scoreAway; 
        const o = isVal ? m.scoreAway : m.scoreHome;
        const res = s > o ? 'W' : (s < o ? 'L' : 'D');
        
        if (res === 'D') break;
        
        if (streakType === null) {
            streakType = res;
            currentStreak = 1;
        } else if (streakType === res) {
            currentStreak++;
        } else {
            break;
        }
    }

    if (currentStreak > 1) {
         const typeText = streakType === 'W' ? 'Victoires' : 'Défaites';
         const typeColor = streakType === 'W' ? 'text-green-600 bg-green-100 border-green-200' : 'text-red-600 bg-red-100 border-red-200';
         const icon = streakType === 'W' ? '🔥' : '🥶';
         formHtml += `<span class="ml-3 text-[10px] font-black px-2 py-0.5 rounded border ${typeColor}">Série: ${currentStreak} ${typeText} ${icon}</span>`;
    }
    
    el.innerHTML = formHtml;

    if(advancedEl) {
        let homeWins = 0, homeLosses = 0, awayWins = 0, awayLosses = 0;
        doneMatches.forEach(m => {
             const isHome = normalize(m.homeTeam).includes('valence');
             const s = isHome ? m.scoreHome : m.scoreAway; 
             const o = isHome ? m.scoreAway : m.scoreHome;
             if (s > o) {
                 if (isHome) homeWins++; else awayWins++;
             } else if (s < o) {
                 if (isHome) homeLosses++; else awayLosses++;
             }
        });

        advancedEl.innerHTML = `
            <div class="flex justify-around mt-3 pt-3 border-t border-gray-100 dark:border-gray-700">
                <div class="text-center px-2">
                    <div class="text-[9px] uppercase font-bold text-gray-400 mb-0.5 flex items-center justify-center"><i class="fa-solid fa-house mr-1"></i>À Dom</div>
                    <div class="text-xs font-black bg-gray-50 dark:bg-gray-800 px-2 py-1 rounded"><span class="text-green-500">${homeWins}V</span> - <span class="text-red-500">${homeLosses}D</span></div>
                </div>
                <div class="text-center px-2">
                    <div class="text-[9px] uppercase font-bold text-gray-400 mb-0.5 flex items-center justify-center"><i class="fa-solid fa-bus mr-1"></i>À L'Ext</div>
                    <div class="text-xs font-black bg-gray-50 dark:bg-gray-800 px-2 py-1 rounded"><span class="text-green-500">${awayWins}V</span> - <span class="text-red-500">${awayLosses}D</span></div>
                </div>
            </div>
        `;
    }
}

function firstReturnIdx(ms) {
    const seen = new Set();
    for (let i = 0; i < ms.length; i++) {
        const k = [normalize(ms[i].homeTeam), normalize(ms[i].awayTeam)].sort().join('|');
        if (seen.has(k)) return i;
        seen.add(k);
    }
    return -1;
}

const retourMarkerHtml = `<div class="flex items-center gap-2 my-2"><div class="flex-1 border-t-2 border-dashed border-lynx-red/60"></div><span class="text-[10px] font-black uppercase tracking-widest text-lynx-red whitespace-nowrap">↩ Début de la phase retour</span><div class="flex-1 border-t-2 border-dashed border-lynx-red/60"></div></div>`;

function renderLynxCal(list) {
    const el = document.getElementById('lynx-matches-list');
    const rIdx = firstReturnIdx(list);
    el.innerHTML = list.length ? list.map((m, i) => (i === rIdx ? retourMarkerHtml : '') + generateMatchRow(m, true)).join('') : "Empty";
    if(window.attachQuickScoreEvents) window.attachQuickScoreEvents();
    markNextMatchRow(el, list);
}

function markNextMatchRow(container, matches) {
    if (!container) return;
    container.querySelectorAll('[data-next-match]').forEach(r => r.removeAttribute('data-next-match'));
    const now = Date.now();
    const next = (matches || []).filter(m => m && !isMatchFinished(m) && (new Date(m.date).getTime() || 0) + 3 * 3600e3 > now).sort((a, b) => new Date(a.date) - new Date(b.date))[0];
    if (next && next.id) { const row = container.querySelector(`[data-id="${next.id}"]`); if (row) row.setAttribute('data-next-match', '1'); }
}

function scrollSectionToNextMatch(sectionId) {
    try {
        const sec = document.getElementById(sectionId);
        const row = sec ? sec.querySelector('[data-next-match="1"]') : null;
        if (!row) return;
        const go = () => {
            try {
                const top = row.getBoundingClientRect().top + window.scrollY - 130;
                window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
            } catch (e) { row.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
        };
        setTimeout(go, 150); setTimeout(go, 900);
    } catch (e) {}
}
