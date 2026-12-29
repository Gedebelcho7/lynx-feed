// ===== MOTEUR DE PRONOSTICS : Poisson, absents, Monte-Carlo, cotes, jauge, prévisions =====
        // (le commentaire « IMPORT HANDLERS » hérité du monolithe est un orphelin : il précède ici le moteur, à deleter si gênant)
        // --- IMPORT HANDLERS ---
        // ==================== MOTEUR DE PRÉDICTION (Poisson + forme + dom/ext) ====================
        const factorial = (n) => { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
        const poissonPmf = (lambda, k) => Math.exp(-lambda) * Math.pow(lambda, k) / factorial(k);

        function buildPoolModel(matches) {
            const st = {};
            const lastTs = matches.length ? Math.max(...matches.map(m => new Date(m.date).getTime() || 0)) : 0;
            matches.forEach(m => {
                const ageW = Math.max(0, (lastTs - (new Date(m.date).getTime() || lastTs)) / (7 * 24 * 3600e3));
                const w = Math.pow(0.92, ageW); // décroissance temporelle : un match perd 8 % de poids par semaine
                const acc = (team, gf, ga, isHome) => {
                    const k = normalize(team);
                    if (!st[k]) st[k] = { team, homeGF: 0, homeGA: 0, homeM: 0, homeN: 0, awayGF: 0, awayGA: 0, awayM: 0, awayN: 0, form: [], lastTs: 0 };
                    const s = st[k];
                    if (isHome) { s.homeGF += w * gf; s.homeGA += w * ga; s.homeM += w; s.homeN++; } else { s.awayGF += w * gf; s.awayGA += w * ga; s.awayM += w; s.awayN++; }
                    const ts = new Date(m.date).getTime() || 0;
                    if (ts > (s.lastTs || 0)) s.lastTs = ts;
                    s.form.push(matchPoints(isHome ? gf : ga, isHome ? ga : gf, m.isProl));
                };
                acc(m.homeTeam, m.scoreHome, m.scoreAway, true);
                acc(m.awayTeam, m.scoreAway, m.scoreHome, false);
            });
            const n = matches.length || 1;
            return { stats: st, nowTs: lastTs, avgHomeGF: matches.reduce((s, m) => s + (m.scoreHome || 0), 0) / n, avgAwayGF: matches.reduce((s, m) => s + (m.scoreAway || 0), 0) / n };
        }

        // v2.18 : facteur absence — absents/blessés déclarés en Admin (blessés, suspendus).
        // JAMAIS appliqué à une date déjà passée : le backtest rejoue l'historique à l'identique,
        // la fiabilité mesurée et les badges des matchs joués restent purs.
        function absencesAt(teamName, ts) {
            const t = normalize(teamName || '');
            if (!t || !Array.isArray(absentPlayers) || !absentPlayers.length) return [];
            const dt = (ts != null && !isNaN(new Date(ts))) ? new Date(ts) : new Date();
            const day = dt.toISOString().slice(0, 10);
            return absentPlayers.filter(a => a && normalize(a.team) === t && String(a.from || '') <= day && (!a.to || String(a.to) >= day));
        }
        function absenceShare(teamName, playerName) {
            const t = normalize(teamName || ''), pn = normalize(playerName || '');
            if (!pn) return null;
            let tot = 0, mine = 0;
            (leaguePlayers || []).forEach(p => {
                if (String(p.season) !== String(activeSeason)) return;
                if (normalize(String(p.team || '')) !== t) return;
                const pts = Number(p.pts) || 0;
                tot += pts;
                if (normalize(String(p.name || '')) === pn) mine += pts;
            });
            if (!tot) return null;
            return Math.min(0.45, mine / tot); // part des points de l'équipe portée par ce joueur
        }
        function absenceAdj(teamName, matchTs) {
            if (!matchTs || isNaN(new Date(matchTs)) || new Date(matchTs).getTime() < Date.now()) return { att: 1, gk: false, n: 0 };
            const act = absencesAt(teamName, matchTs);
            if (!act.length) return { att: 1, gk: false, n: 0 };
            let share = 0, gk = false;
            act.forEach(a => {
                if (String(a.pos) === 'G') { gk = true; return; }
                const s = absenceShare(a.team, a.name);
                share += (s != null) ? s : 0.15; // joueur inconnu en base → part forfaitaire raisonnable
            });
            return { att: Math.max(0.6, 1 - Math.min(0.4, share)), gk, n: act.length };
        }
        function predictMatch(model, homeTeam, awayTeam, matchTs) {
            const st = model.stats;
            const h = st[normalize(homeTeam)], a = st[normalize(awayTeam)];
            // Forces attaque/défense, distinctes à domicile vs à l'extérieur
            const hAtt = h && h.homeM ? h.homeGF / h.homeM : model.avgHomeGF;
            const hDef = h && h.homeM ? h.homeGA / h.homeM : model.avgAwayGF;
            const aAtt = a && a.awayM ? a.awayGF / a.awayM : model.avgAwayGF;
            const aDef = a && a.awayM ? a.awayGA / a.awayM : model.avgHomeGF;
            // Forme sur les 5 derniers matchs (0 à 1)
            const formFactor = (s) => { const f = s ? s.form.slice(-5) : []; return f.length ? f.reduce((x, y) => x + y, 0) / (f.length * 3) : 0.5; };
            const fh = formFactor(h), fa = formFactor(a);
            const lamH0 = Math.max(0.15, ((hAtt + aDef) / 2) * (0.85 + 0.3 * fh));
            const lamA0 = Math.max(0.15, ((aAtt + hDef) / 2) * (0.85 + 0.3 * fa));
            // Fatigue : une équipe qui a joué il y a moins de 30 h (back-to-back) voit son attaque réduite de 10 %
            const lamH = (matchTs && h && h.lastTs && (matchTs - h.lastTs) < 30 * 3600e3) ? lamH0 * 0.9 : lamH0;
            const lamA = (matchTs && a && a.lastTs && (matchTs - a.lastTs) < 30 * 3600e3) ? lamA0 * 0.9 : lamA0;
            // v2.18 : facteur absence — attaque réduite selon la part de points des absents,
            // attaque adverse facilitée de 12 % si le gardien titulaire manque à l'appel.
            const adjH = absenceAdj(homeTeam, matchTs), adjA = absenceAdj(awayTeam, matchTs);
            const lamHF = lamH * adjH.att * (adjA.gk ? 1.12 : 1);
            const lamAF = lamA * adjA.att * (adjH.gk ? 1.12 : 1);
            let pH = 0, pA = 0, pT = 0, best = { p: 0, s: [0, 0] };
            for (let i = 0; i <= 9; i++) for (let j = 0; j <= 9; j++) {
                const p = poissonPmf(lamHF, i) * poissonPmf(lamAF, j);
                if (i > j) pH += p; else if (j > i) pA += p; else pT += p;
                if (p > best.p) best = { p, s: [i, j] };
            }
            // Prolongation : répartition selon la forme relative
            const otHc = Math.min(0.75, Math.max(0.25, 0.5 + (fh - fa) * 0.3));
            const pHomeWin = pH + pT * otHc, pAwayWin = pA + pT * (1 - otHc);
            const eH = 3 * pH + 2 * (pT * otHc) + 1 * (pT * (1 - otHc));
            const eA = 3 * pA + 2 * (pT * (1 - otHc)) + 1 * (pT * otHc);
            // Confiance selon le volume de données des deux équipes
            const sample = Math.min(h ? (h.homeN || h.homeM) : 0, a ? (a.awayN || a.awayM) : 0);
            const conf = Math.max(0.2, Math.min(0.95, 0.25 + 0.13 * sample));
            // v2.18 : jamais de nul au pronostic — si le score le plus probable est un nul, on le garde comme
            // score de fin de temps réglementaire et on désigne un vainqueur en prolongation.
            const expDraw = best.s[0] === best.s[1];
            const expWinner = pHomeWin >= pAwayWin ? 'H' : 'A';
            // v2.22 : probabilités détaillées pour le barème FFHG des scénarios (V=3, V-prol=2, D-prol=1, D=0)
            return { pHomeWin, pAwayWin, pT, pH, pA, otHc, expScore: best.s, expDraw, expWinner, ePts: [eH, eA], conf, absN: adjH.n + adjA.n, lamH: lamHF, lamA: lamAF };
        }

        // v2.43 : score AFFICHÉ — jamais d'égalité. Si le score le plus probable est un nul, il vaut pour la
        // fin du temps réglementaire : le vainqueur prédit (expWinner, probas + forme en prolongation) reçoit
        // le but de la victoire. « 2–2 ap » devient « 3–2 ap ». Les statistiques (backtest, exact) continuent
        // d'utiliser l'expScore brut : seul l'affichage change.
        function displayScore(p) {
            const s = (p && p.expScore) ? [p.expScore[0], p.expScore[1]] : [0, 0];
            if (p && p.expDraw && s[0] === s[1]) { if (p.expWinner === 'A') s[1] += 1; else s[0] += 1; }
            return s;
        }

        function backtestModel(season, poules) {
            // Rejoue chaque match déjà joué avec SEULEMENT les données antérieures → mesure la fiabilité réelle
            const done = allMatches.filter(m => m.season === season && isMatchFinished(m) && (!m.type || m.type === 'Saison')).sort((a, b) => new Date(a.date) - new Date(b.date));
            if (done.length < 8) return { acc: null, sample: 0, hist: {} };
            const hist = {};
            let correct = 0, total = 0;
            for (let i = 6; i < done.length; i++) {
                const m = done[i];
                const g = poules ? (m.poule || 'B').toUpperCase() : '';
                const prior = done.slice(0, i).filter(x => (poules ? (x.poule || 'B').toUpperCase() : '') === g);
                if (prior.length < 3) continue;
                const model = buildPoolModel(prior);
                const p = predictMatch(model, m.homeTeam, m.awayTeam, new Date(m.date).getTime());
                hist[m.id] = { s: p.expScore, pH: p.pHomeWin, pA: p.pAwayWin, d: p.expDraw, w: p.expWinner };
                const actual = m.scoreHome > m.scoreAway ? 'H' : (m.scoreAway > m.scoreHome ? 'A' : null);
                if (!actual) continue;
                total++;
                if ((p.pHomeWin >= p.pAwayWin ? 'H' : 'A') === actual) correct++;
            }
            return { acc: total >= 4 ? correct / total : null, sample: total, hist };
        }

        function monteCarlo(agg, preds, spots, n) {
            const res = {};
            if (!preds.length) { Object.keys(agg).forEach(k => res[k] = 1); return res; }
            const counts = {};
            for (let s = 0; s < n; s++) {
                const pts = {};
                Object.entries(agg).forEach(([k, a]) => { pts[k] = a.cur; });
                preds.forEach(p => {
                    const homeWins = Math.random() < p.pHomeWin;
                    const winner = homeWins ? p.match.homeTeam : p.match.awayTeam;
                    const loser = homeWins ? p.match.awayTeam : p.match.homeTeam;
                    const ot = Math.random() < 0.4;
                    const wk = normalize(winner), lk = normalize(loser);
                    pts[wk] = (pts[wk] || 0) + (ot ? 2 : 3);
                    if (ot) pts[lk] = (pts[lk] || 0) + 1;
                });
                Object.entries(pts).sort((a, b) => b[1] - a[1]).slice(0, spots).forEach(([k]) => { counts[k] = (counts[k] || 0) + 1; });
            }
            Object.keys(counts).forEach(k => res[k] = counts[k] / n);
            return res;
        }

        function computeForecast(season) {
            const poules = seasonHasPoules(season);
            const spots = getFormat(season).playoffSpots || 8;
            const groups = poules ? ['A', 'B'] : [''];
            const groupsOut = {};
            const projections = {};
            const bt = backtestModel(season, poules);
            groups.forEach(g => {
                const all = allMatches.filter(m => m.season === season && (!m.type || m.type === 'Saison') && (!poules || (m.poule || 'B').toUpperCase() === g));
                const played = all.filter(m => isMatchFinished(m));
                if (!played.length) return;
                const model = buildPoolModel(played);
                const csvRows = (poules ? (g === 'A' ? rankingA : rankingB) : [...rankingA, ...rankingB]).filter(r => r.season === season);
                const curRank = computeLiveRanking(season, poules ? g : 'B', csvRows);
                const agg = {};
                curRank.forEach(t => { agg[normalize(t.team)] = { team: t.team, cur: t.pts || 0, mj: t.mj || 0, exp: 0, remM: 0 }; });
                played.forEach(m => [m.homeTeam, m.awayTeam].forEach(t => { const k = normalize(t); if (!agg[k]) agg[k] = { team: t, cur: 0, mj: 0, exp: 0, remM: 0 }; }));
                const rem = all.filter(m => !isMatchFinished(m));
                const preds = [];
                rem.forEach(m => {
                    const p = predictMatch(model, m.homeTeam, m.awayTeam, new Date(m.date).getTime());
                    preds.push({ match: m, ...p });
                    const hA = agg[normalize(m.homeTeam)], aA = agg[normalize(m.awayTeam)];
                    if (hA) { hA.exp += p.ePts[0]; hA.remM++; }
                    if (aA) { aA.exp += p.ePts[1]; aA.remM++; }
                });
                const pPO = monteCarlo(agg, preds, spots, 400);
                const table = Object.values(agg).map(a => ({ ...a, projPts: a.cur + a.exp, minPts: a.cur, maxPts: a.cur + 3 * a.remM, pPO: pPO[normalize(a.team)] || 0 })).sort((x, y) => y.projPts - x.projPts || (y.cur - x.cur));
                groupsOut[g] = { table, preds };
                table.forEach(t => projections[normalize(t.team)] = { expectedPts: t.projPts, remaining: t.remM, cur: t.cur });
            });
            return { groups: groupsOut, reliability: bt.acc, backtestSample: bt.sample, histPreds: bt.hist || {}, projections };
        }

        let forecastCache = { key: '', data: null };
        // v2.22 : les prévisions ne se recalculent qu'à la JOURNÉE complète (demande d'Ugo) — rentrer un match
        // d'une journée en cours ne fait plus bouger les prévisions des autres matchs du même jour.
        function doneJourneesCount(season) {
            const ms = (allMatches || []).filter(m => m && m.season === season && (!m.type || m.type === 'Saison'));
            const groups = {};
            ms.forEach(m => { const k = m.journee || ('d:' + String(m.date || '').slice(0, 10)); (groups[k] = groups[k] || []).push(m); });
            let done = 0;
            Object.values(groups).forEach(g => {
                // une journée est « complète » quand tous ses matchs ont un score — ou quand un match sans score
                // date de plus de 21 jours (reporté sans reprogrammation : il ne doit pas figer les prévisions)
                if (g.every(m => isMatchFinished(m) || (!isMatchFinished(m) && m.date && (Date.now() - new Date(m.date).getTime()) > 21 * 864e5))) done++;
            });
            return done;
        }
        function getForecast(season) {
            const doneCount = allMatches.filter(m => m.season === season && isMatchFinished(m)).length;
            const doneJ = doneJourneesCount(season);
            const key = season + '|' + doneJ + '|' + JSON.stringify(seasonFormats[season] || {});
            if (forecastCache.key === key && forecastCache.data) return forecastCache.data;
            let data = null;
            try { if (doneCount >= 4) data = computeForecast(season); } catch (e) { console.error('Forecast error', e); data = null; }
            forecastCache = { key, data };
            return data;
        }

        // ==================== v2.21 : stats avancées & visuels (Monte-Carlo accueil, buts attendus, fiabilité, heatmap, radar) ====================
        let liveProbModel = null; // modèle de saison en cache pour la jauge de probabilité en direct
        function poissonSample(l) { if (!(l > 0)) return 0; const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; }

        // ⚽ Marché des buts sur la carte du prochain match (Poisson du site — 0 IA)
        function renderGoalsMarket(m) {
            try {
                const el = document.getElementById('upcoming-match-content');
                if (!el || !m) return;
                const played = allMatches.filter(x => x.season === activeSeason && (!x.type || x.type === 'Saison') && isMatchFinished(x));
                if (played.length < 3) return;
                // v2.33b : estimations AVANT-match uniquement (jamais de match postérieur à la rencontre dans
                // le modèle) — même philosophie que le pronostic gelé du calendrier.
                const t0M = new Date(m.date).getTime();
                const inPouleM = seasonHasPoules(activeSeason) ? (x) => (x.poule || 'B').toUpperCase() === (m.poule || 'B').toUpperCase() : () => true;
                const priorM = allMatches.filter(x => x.season === activeSeason && (!x.type || x.type === 'Saison') && isMatchFinished(x) && new Date(x.date).getTime() < t0M && inPouleM(x));
                const p = predictMatch(buildPoolModel(priorM.length >= 3 ? priorM : played), m.homeTeam, m.awayTeam, t0M);
                const lamT = (p.lamH || 0) + (p.lamA || 0);
                if (!(lamT > 0.2)) return;
                let cum = 0; for (let k = 0; k <= 5; k++) cum += poissonPmf(lamT, k);
                const over = Math.round((1 - cum) * 100);
                const btts = Math.round((1 - Math.exp(-(p.lamH || 0))) * (1 - Math.exp(-(p.lamA || 0))) * 100);
                el.insertAdjacentHTML('beforeend', `<div class="mt-2 text-[11px] font-bold text-gray-500 dark:text-gray-300 text-center" title="Modèle Poisson du site (attaque/défense, forme, domicile/extérieur)">⚽ Buts attendus : ${lamT.toFixed(1).replace('.', ',')} · +5,5 buts : <span class="text-lynx-red">${over} %</span> · Les deux marquent : <span class="text-lynx-red">${btts} %</span></div>`);
            } catch (e) {}
        }

        // 🏆 + 🎯 Monte-Carlo playoffs & courbe de fiabilité sur l'accueil (réutilise le moteur de prévisions, en cache)
        function updateHomeForecast() {
            try {
                const poEl = document.getElementById('home-playoffs-odds');
                const rlEl = document.getElementById('home-reliability-svg');
                if (!poEl && !rlEl) return;
                const fc = getForecast(activeSeason);
                if (poEl) {
                    let html = '';
                    if (fc && fc.groups) {
                        const poules = seasonHasPoules(activeSeason);
                        const grp = fc.groups[poules ? 'B' : ''] || Object.values(fc.groups)[0];
                        const row = grp && grp.table ? grp.table.find(t => normalize(t.team).includes('valence')) : null;
                        if (row && row.pPO != null) {
                            const pct = Math.round((row.pPO || 0) * 100);
                            const pos = grp.table.indexOf(row) + 1;
                            // v2.66 : tendance live — delta vs la dernière mesure gardée sur l'appareil
                            let dTxt = '', dCls = 'text-gray-400';
                            try {
                                const dayT = new Date().toISOString().slice(0, 10);
                                let hist = {}; try { hist = JSON.parse(localStorage.getItem('lynx_ppo_hist') || '{}'); } catch (eH) {}
                                const snT = String(activeSeason);
                                const prev = hist[snT] || null;
                                if (prev && prev.day !== dayT && typeof prev.pct === 'number') {
                                    const dP = pct - prev.pct;
                                    dTxt = (dP >= 0 ? '+' : '') + dP + ' % vs le ' + prev.day.slice(8) + '/' + prev.day.slice(5, 7);
                                    dCls = dP > 0 ? 'text-green-600' : (dP < 0 ? 'text-red-500' : 'text-gray-400');
                                }
                                if (!prev || prev.day !== dayT) { hist[snT] = { day: dayT, pct }; try { localStorage.setItem('lynx_ppo_hist', JSON.stringify(hist)); } catch (eH2) {} }
                            } catch (eT66) {}
                            html = `<div class="mt-3 pt-2 border-t border-gray-200 dark:border-gray-700"><div class="text-[9px] uppercase font-bold text-gray-400 tracking-wider text-center mb-1">🏆 Probabilité de playoffs — saison jouée 400 fois par le modèle</div><div class="flex items-center justify-center gap-4"><div class="text-3xl font-black tabular-nums ${pct >= 50 ? 'text-green-600' : 'text-amber-500'}">${pct} %</div><div class="text-[11px] text-gray-500 dark:text-gray-300">position projetée : <b>${pos}e</b><br>total projeté : <b>~${Math.round(row.projPts)} pts</b> (${row.remM} match(s) restant(s))</div></div>${dTxt ? `<div class="text-[11px] font-black text-center mt-1 ${dCls}">${dTxt}</div>` : ''}<div class="mt-2 h-2 rounded-full overflow-hidden bg-gray-200 dark:bg-gray-700 max-w-sm mx-auto"><div class="h-full bg-green-500 transition-all duration-700" style="width:${pct}%"></div></div></div>`;
                        }
                    }
                    poEl.innerHTML = html;
                }
                if (rlEl) {
                    let html = '';
                    const hist = fc && fc.histPreds ? fc.histPreds : null;
                    if (hist) {
                        const done = allMatches.filter(m => m.season === activeSeason && isMatchFinished(m) && (!m.type || m.type === 'Saison')).sort((a, b) => new Date(a.date) - new Date(b.date));
                        const pts = []; let ok = 0, tot = 0;
                        done.forEach(m => {
                            const h = hist[m.id];
                            if (!h) return;
                            const actual = m.scoreHome > m.scoreAway ? 'H' : (m.scoreAway > m.scoreHome ? 'A' : null);
                            if (!actual) return;
                            tot++;
                            if ((h.pH >= h.pA ? 'H' : 'A') === actual) ok++;
                            if (tot >= 4) pts.push({ n: tot, pct: Math.round(100 * ok / tot) });
                        });
                        if (pts.length >= 3) {
                            const W = 560, H = 120, padL = 32, padR = 44, padT = 12, padB = 16;
                            const fx = (n) => padL + (n - 1) / Math.max(1, pts.length - 1) * (W - padL - padR);
                            const fy = (p) => padT + (100 - p) / 100 * (H - padT - padB);
                            let g = `<line x1="${padL}" y1="${fy(50).toFixed(1)}" x2="${W - padR}" y2="${fy(50).toFixed(1)}" stroke="rgba(128,128,128,0.35)" stroke-dasharray="3 3"/><text x="${padL - 5}" y="${(fy(50) + 3).toFixed(1)}" font-size="9" text-anchor="end" fill="#9CA3AF">50 %</text><line x1="${padL}" y1="${fy(100).toFixed(1)}" x2="${W - padR}" y2="${fy(100).toFixed(1)}" stroke="rgba(128,128,128,0.15)" stroke-dasharray="3 3"/><text x="${padL - 5}" y="${(fy(100) + 3).toFixed(1)}" font-size="9" text-anchor="end" fill="#9CA3AF">100 %</text>`;
                            g += `<path d="${pts.map((p, i) => (i ? 'L' : 'M') + fx(p.n).toFixed(1) + ' ' + fy(p.pct).toFixed(1)).join(' ')}" fill="none" stroke="#D90429" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
                            pts.forEach(p => { g += `<circle cx="${fx(p.n).toFixed(1)}" cy="${fy(p.pct).toFixed(1)}" r="3" fill="#D90429"><title>Après ${p.n} matchs rejoués : ${p.pct} % de vainqueurs corrects</title></circle>`; });
                            const last = pts[pts.length - 1];
                            g += `<text x="${(fx(last.n) + 5).toFixed(1)}" y="${(fy(last.pct) + 3).toFixed(1)}" font-size="10" font-weight="900" fill="#D90429">${last.pct} %</text>`;
                            html = `<div class="mt-3 pt-2 border-t border-gray-200 dark:border-gray-700"><div class="text-[9px] uppercase font-bold text-gray-400 tracking-wider text-center mb-1">🎯 Fiabilité du modèle, match après match (backtest sans triche)</div><svg viewBox="0 0 ${W} ${H}" class="w-full h-auto">${g}</svg></div>`;
                        }
                    }
                    rlEl.innerHTML = html;
                }
            } catch (e) { console.warn('updateHomeForecast', e); }
        }

        // 🕸️ Radar comparé du Face-à-Face (5 axes, saison en cours)
        function teamSeasonMetrics(team) {
            const nk = normalize(team);
            const ms = allMatches.filter(m => m.season === activeSeason && (!m.type || m.type === 'Saison') && isMatchFinished(m) && (normalize(m.homeTeam) === nk || normalize(m.awayTeam) === nk));
            let bp = 0, bc = 0, pts = 0;
            ms.forEach(m => { const h = normalize(m.homeTeam) === nk; bp += h ? m.scoreHome : m.scoreAway; bc += h ? m.scoreAway : m.scoreHome; pts += matchPoints(h ? m.scoreHome : m.scoreAway, h ? m.scoreAway : m.scoreHome, m.isProl); });
            const n = ms.length || 1;
            const last5 = ms.slice(-5);
            let f5 = 0; last5.forEach(m => { const h = normalize(m.homeTeam) === nk; f5 += matchPoints(h ? m.scoreHome : m.scoreAway, h ? m.scoreAway : m.scoreHome, m.isProl); });
            return { n: ms.length, att: bp / n, def: bc / n, pts: pts / n, f5: last5.length ? f5 / (last5.length * 3) : 0.5, diff: (bp - bc) / n };
        }
        function renderH2HRadar(tA, tB) {
            const host = document.getElementById('h2h-radar');
            if (!host) return;
            try {
                if (!tA || !tB) { host.innerHTML = ''; return; }
                const A = teamSeasonMetrics(tA), B = teamSeasonMetrics(tB);
                if (!A.n || !B.n) { host.innerHTML = ''; return; }
                const axes = [['Attaque', A.att, B.att], ['Défense', -A.def, -B.def], ['Forme (5)', A.f5, B.f5], ['Rendement', A.pts, B.pts], ['Diff. buts', A.diff, B.diff]];
                const R = 82, cx = 110, cy = 108;
                const pt = (i, v) => { const ang = -Math.PI / 2 + i * 2 * Math.PI / axes.length; return [cx + Math.cos(ang) * R * v, cy + Math.sin(ang) * R * v]; };
                let g = '';
                [0.25, 0.5, 0.75, 1].forEach(r => { g += `<polygon points="${axes.map((_, i) => pt(i, r).map(x => x.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="rgba(128,128,128,0.25)"/>`; });
                axes.forEach((ax, i) => { const p = pt(i, 1.22); g += `<text x="${p[0].toFixed(1)}" y="${p[1].toFixed(1)}" font-size="9" font-weight="bold" text-anchor="middle" fill="#9CA3AF">${ax[0]}</text>`; });
                const sc = (raw, i) => { if (i === 2) return Math.max(0.08, Math.min(0.98, raw)); const pair = [axes[i][1], axes[i][2]]; const lo = Math.min(pair[0], pair[1], 0), hi = Math.max(pair[0], pair[1], 0.001); return 0.15 + 0.75 * (raw - lo) / ((hi - lo) || 1); };
                const poly = (vals, col) => `<polygon points="${vals.map((v, i) => pt(i, v).map(x => x.toFixed(1)).join(',')).join(' ')}" fill="${col}" fill-opacity="0.22" stroke="${col}" stroke-width="2"/>`;
                g += poly(axes.map((ax, i) => sc(ax[1], i)), '#D90429') + poly(axes.map((ax, i) => sc(ax[2], i)), '#0369A1');
                host.innerHTML = `<div class="mt-5 pt-4 border-t border-gray-200 dark:border-gray-700"><div class="text-[9px] uppercase font-bold text-gray-400 tracking-wider text-center mb-1">🕸️ Radar comparé (saison en cours)</div><div class="flex justify-center gap-4 text-[10px] font-bold mb-1"><span class="text-lynx-red">■ ${xmlEsc(tA)}</span><span class="text-sky-700 dark:text-sky-400">■ ${xmlEsc(tB)}</span></div><svg viewBox="0 0 220 220" class="w-full max-w-[340px] mx-auto h-auto">${g}</svg></div>`;
            } catch (e) { host.innerHTML = ''; }
        }

        // ⏱️ Heatmap : quand les Lynx marquent (et encaissent), par tranche de 10 min — depuis les rapports live
        async function renderGoalsTiming() {
            const el = document.getElementById('chart-goals-timing');
            if (!el) return;
            try {
                // v2.33 : source = lvLiveReportsClean (module 22) — un rapport par match, événements dédoublonnés.
                // Avant, les doublons gonflaient la heatmap (« 619 buts » au lieu de ~40).
                const reps = ((typeof lvLiveReportsClean === 'function') ? (await lvLiveReportsClean()).kept.map(k => Object.assign({}, k.rep, { events: k.events, _id: k.id })) : (await dbFetchCol('live-reports')).map(d => Object.assign({}, d.data, { _id: d.id })))
                    .filter(r => r && Array.isArray(r.events) && r.date && (!r.season || String(r.season) === String(activeSeason)));
                const buckets = Array.from({ length: 7 }, () => ({ f: 0, c: 0 }));
                const bIdx = (min) => Math.max(0, Math.min(6, Math.floor(min / 10)));
                reps.forEach(r => {
                    const lynxHome = normalize(r.homeTeam || '').includes('valence');
                    (r.events || []).forEach(e => {
                        if (!e || !e.time) return;
                        const mm = String(e.time).match(/(\d+)/);
                        if (!mm) return;
                        const bucketIdx = bIdx(Number(mm[1]));
                        if (e.ty === 'BUT') {
                            buckets[bucketIdx][(e.side === 'H') === lynxHome ? 'f' : 'c']++;
                        } else if (e.ty === 'TIR') {
                            buckets[bucketIdx].s = (buckets[bucketIdx].s || 0) + 1;
                        }
                    });
                });
                const totF = buckets.reduce((s, b) => s + b.f, 0), totC = buckets.reduce((s, b) => s + b.c, 0), totS = buckets.reduce((s, b) => s + (b.s || 0), 0);
                if (!totF && !totC) { el.innerHTML = '<div class="text-xs text-gray-400 italic text-center py-4">Aucun but enregistré dans les matchs suivis en direct — la heatmap se remplira au fil des matchs.</div>'; return; }
                
const maxV = Math.max(1, ...buckets.map(b => Math.max(b.f, b.c)));
const maxS = Math.max(1, ...buckets.map(b => b.s || 0));

const W = 560;
const H = 170;
const padL = 26;
const padB = 28;
const bw = (W - padL - 12) / 7;

const shotH = totS > 0 ? (H - padB - 6) * 0.15 : 0;
                
                
                let g = '';
                buckets.forEach((b, i) => {
                    const x = padL + i * bw;
                    // v2.23 : Ajouter les tirs en arrière-plan (petits points gris clair)
                    if (b.s && b.s > 0 && totS > 0) {
                        const sh = Math.min(shotH, (H - padB - 6) * b.s / maxS);
                        const yShot = H - padB - sh;
                        for (let j = 0; j < Math.min(b.s, 5); j++) {
                            const offset = j * 3;
                            g += `<circle cx="${(x + bw / 2 + offset - 6).toFixed(1)}" cy="${(yShot + j * 2).toFixed(1)}" r="1.5" fill="#E5E7EB" opacity="0.6"><title>Tirs : ${b.s}</title></circle>`;
                        }
                        if (b.s > 5) {
                            g += `<text x="${(x + bw / 2).toFixed(1)}" y="${(yShot - 2).toFixed(1)}" font-size="8" text-anchor="middle" fill="#9CA3AF">+${b.s}</text>`;
                        }
                    }
                    const hf = (H - padB - 6) * b.f / maxV, hc = (H - padB - 6) * b.c / maxV;
                   
                    g += `<rect x="${(x + 2).toFixed(1)}" y="${(H - padB - hf).toFixed(1)}" width="${(bw / 2 - 3).toFixed(1)}" height="${Math.max(0, hf).toFixed(1)}" fill="#D90429" rx="2"><title>Buts Lynx ${i === 6 ? '60 min et +' : i * 10 + '-' + (i * 10 + 10) + ' min'} : ${b.f}</title></rect>`;
                    g += `<rect x="${(x + bw / 2 + 1).toFixed(1)}" y="${(H - padB - hc).toFixed(1)}" width="${(bw / 2 - 3).toFixed(1)}" height="${Math.max(0, hc).toFixed(1)}" fill="#64748B" rx="2"><title>Buts encaissés : ${b.c}</title></rect>`;
                    g += `<text x="${(x + bw / 2).toFixed(1)}" y="${H - padB + 12}" font-size="9" text-anchor="middle" fill="#9CA3AF">${i === 6 ? '60+' : i * 10}</text>`;
                });
                g += `<line x1="${padL}" y1="${H - padB}" x2="${W - 12}" y2="${H - padB}" stroke="rgba(128,128,128,0.4)"/>`;
                const legend = '<div class="flex justify-center gap-4 text-[10px] font-bold text-gray-500 mt-1"><span><span class="inline-block w-2.5 h-2.5 rounded-sm" style="background:#D90429"></span> Buts Lynx (' + totF + ')</span><span><span class="inline-block w-2.5 h-2.5 rounded-sm" style="background:#64748B"></span> Buts encaissés (' + totC + ')</span>' + (totS > 0 ? '<span><span class="inline-block w-2.5 h-2.5 rounded-full" style="background:#E5E7EB"></span> Tirs (' + totS + ')</span>' : '') + '</div>';
                el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto">${g}</svg>` + legend;
            } catch (e) { console.warn('renderGoalsTiming', e); }
        }

        // Pronostic à afficher sur une ligne de calendrier : à venir = modèle actuel ; joué = pronostic rejoué avant-match
        // v2.22 : filet de sécurité — prédiction d'un match JOUÉ recalculée à la volée (uniquement avec les matchs
        // d'AVANT, sans tricher) quand elle manque au backtest : le badge 🔮 reste affiché quoi qu'il arrive
        // (cache figé par une journée avec un match reporté, match recréé/restauré, import…).
        const pastPredMemo = new Map();
        function pastPredOnTheFly(m) {
            try {
                const key = activeSeason + '|' + doneJourneesCount(activeSeason);
                const hit = pastPredMemo.get(m.id);
                if (hit && hit.key === key) return hit.val;
                const t0 = new Date(m.date).getTime();
                const inPoule = seasonHasPoules(m.season) ? (x) => (x.poule || 'B').toUpperCase() === (m.poule || 'B').toUpperCase() : () => true;
                const prior = (allMatches || []).filter(x => x && x.season === m.season && (!x.type || x.type === 'Saison') && isMatchFinished(x) && new Date(x.date).getTime() < t0 && inPoule(x));
                if (prior.length < 3) return null;
                const p = predictMatch(buildPoolModel(prior), m.homeTeam, m.awayTeam, t0);
                const actW = m.scoreHome > m.scoreAway ? 'H' : (m.scoreAway > m.scoreHome ? 'A' : null);
                const val = { past: true, s: p.expScore, pct: Math.round(Math.max(p.pHomeWin, p.pAwayWin) * 100), exact: p.expScore[0] === m.scoreHome && p.expScore[1] === m.scoreAway, right: !!actW && (p.pHomeWin >= p.pAwayWin ? 'H' : 'A') === actW, draw: !!p.expDraw, w: p.expWinner };
                pastPredMemo.set(m.id, { key, val });
                return val;
            } catch (e) { return null; }
        }
        function getMatchPredInfo(m) {
            try {
                if (!m || m.season !== activeSeason || (m.type && m.type !== 'Saison')) return null;
                const fc = getForecast(activeSeason);
                if (!fc) return null;
                if (isMatchFinished(m)) {
                    const h = (fc.histPreds || {})[m.id];
                    if (!h) return pastPredOnTheFly(m); // v2.22 : une prédiction jouée ne disparaît jamais
                    const exact = h.s[0] === m.scoreHome && h.s[1] === m.scoreAway;
                    const predW = h.pH >= h.pA ? 'H' : 'A';
                    const actW = m.scoreHome > m.scoreAway ? 'H' : (m.scoreAway > m.scoreHome ? 'A' : null);
                    return { past: true, s: h.s, pct: Math.round(Math.max(h.pH, h.pA) * 100), exact, right: !!actW && predW === actW, draw: !!h.d, w: h.w };
                }
                const gk = seasonHasPoules(activeSeason) ? (m.poule || 'B').toUpperCase() : '';
                const grp = fc.groups[gk];
                if (!grp || !grp.preds) return null;
                const p = grp.preds.find(x => x.match && (x.match.id === m.id || (x.match.date === m.date && x.match.homeTeam === m.homeTeam && x.match.awayTeam === m.awayTeam)));
                if (!p) return null;
                return { past: false, s: p.expScore, pct: Math.round(Math.max(p.pHomeWin, p.pAwayWin) * 100), fiab: Math.round((fc.reliability || 0.5) * p.conf * 100), draw: !!p.expDraw, w: p.expWinner };
            } catch (e) { return null; }
        }

        function renderForecasts(forecast) {
            const wrap = document.getElementById('forecasts-content');
            const relWrap = document.getElementById('forecast-reliability');
            if (!wrap) return;
            if (!forecast || !Object.keys(forecast.groups).length) {
                if (relWrap) relWrap.innerHTML = '';
                wrap.innerHTML = '<div class="bg-white/70 dark:bg-dark-card/70 p-6 rounded-xl shadow-xl text-center text-gray-500 italic">Pas encore assez de résultats joués pour lancer les prévisions (quelques matchs requis).</div>';
                return;
            }
            const acc = forecast.reliability;
            if (relWrap) {
                relWrap.innerHTML = `
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-2">
                    <div class="bg-white/70 dark:bg-dark-card/70 p-4 rounded-xl shadow-xl border-l-4 ${acc ? (acc >= 0.55 ? 'border-green-500' : 'border-yellow-500') : 'border-gray-400'}">
                        <div class="text-[10px] uppercase font-bold text-gray-500 mb-1">Fiabilité du modèle (backtest sur les matchs déjà joués)</div>
                        <div class="flex items-center gap-3"><span class="text-3xl font-black ${acc ? (acc >= 0.55 ? 'text-green-500' : 'text-yellow-500') : 'text-gray-400'}">${acc ? Math.round(acc * 100) + '%' : '—'}</span>
                        <span class="text-xs text-gray-500">${forecast.backtestSample ? 'Vainqueur correctement prédit sur ' + forecast.backtestSample + ' matchs rejoués (Poisson + forme + dom/ext).' : 'Moins de 8 matchs joués : fiabilité pas encore mesurable.'}</span></div>
                    </div>
                    <div class="bg-white/70 dark:bg-dark-card/70 p-4 rounded-xl shadow-xl border-l-4 border-lynx-red">
                        <div class="text-[10px] uppercase font-bold text-gray-500 mb-1">Barème appliqué (D1 & D2)</div>
                        <div class="text-xs text-gray-600 dark:text-gray-300 font-semibold">Victoire : 3 pts (2 après prolong./TAB) &bull; Défaite : 0 pt (1 après prolong./TAB)</div>
                    </div>
                </div>`;
            }
            try { renderModelStatus(forecast); } catch (e) {} // v2.26 : carte transparence du modèle (journée de recalcul, fiabilité par journée)
            const poules = seasonHasPoules(activeSeason);
            let html = '';
            Object.entries(forecast.groups).forEach(([g, gr]) => {
                const title = poules ? (g === 'A' ? 'Poule A' : 'Poule B') : 'Championnat';
                html += `<div class="bg-white/70 dark:bg-dark-card/70 p-4 md:p-6 rounded-xl shadow-xl">
                    <h3 class="text-xl font-bold mb-4 flex items-center"><i class="fa-solid fa-chart-line mr-2 text-lynx-red"></i> Projection Finale — ${title}</h3>
                    <div class="overflow-x-auto"><table class="w-full text-left text-sm md:text-base">
                        <thead class="ranking-header"><tr>
                            <th class="p-3 rounded-tl-lg">#</th><th class="p-3">Équipe</th>
                            <th class="p-3 text-center">Pts</th><th class="p-3 text-center">Projeté</th>
                            <th class="p-3 text-center hidden md:table-cell">Min–Max</th><th class="p-3 text-center hidden md:table-cell">Reste</th>
                            <th class="p-3 text-center rounded-tr-lg" title="Probabilité de finir en zone playoff (Monte-Carlo)">Playoffs</th>
                        </tr></thead>
                        <tbody class="divide-y dark:divide-gray-700">
                        ${gr.table.map((t, i) => {
                            const isL = normalize(t.team).includes('valence');
                            const ppo = Math.round((t.pPO || 0) * 100);
                            const totalT = gr.table.length;
                            const fmtZ = getFormat(activeSeason);
                            const poS = fmtZ.playoffSpots || 8;
                            const mtS = fmtZ.maintienSpots || 0;
                            const inPO = i < poS;
                            const inMT = mtS > 0 && i >= totalT - mtS;
                            const zStyle = isL ? '' : (inMT ? 'background:rgba(239,68,68,0.07);' : (inPO ? 'background:rgba(16,185,129,0.07);' : ''));
                            const zBorder = (i === poS && i < totalT) ? 'border-top:3px solid #10b981;' : ((mtS > 0 && i === totalT - mtS && i > 0) ? 'border-top:3px solid #ef4444;' : '');
                            return `<tr class="${isL ? 'bg-red-50 dark:bg-red-900/20' : ''}"${(zStyle || zBorder) ? ` style="${zStyle}${zBorder}"` : ''}>
                                <td class="p-3 font-bold">${i + 1}</td>
                                <td class="p-3 flex items-center gap-2"><img src="${getLogo(t.team)}" class="w-5 h-5 object-contain" onerror="this.style.display='none'"><span class="truncate max-w-[120px] md:max-w-none">${t.team}</span></td>
                                <td class="p-3 text-center font-bold">${t.cur}</td>
                                <td class="p-3 text-center font-black ${isL ? 'text-lynx-red' : ''}">${Math.round(t.projPts)}</td>
                                <td class="p-3 text-center text-xs text-gray-500 hidden md:table-cell">${t.minPts}–${t.maxPts}</td>
                                <td class="p-3 text-center text-xs text-gray-500 hidden md:table-cell">${t.remM}</td>
                                <td class="p-3">
                                    <div class="flex items-center gap-2"><div class="flex-1 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden"><div class="h-full ${ppo >= 70 ? 'bg-green-500' : (ppo >= 35 ? 'bg-yellow-500' : 'bg-red-500')}" style="width:${ppo}%"></div></div><span class="text-xs font-bold w-9 text-right">${ppo}%</span></div>
                                </td>
                            </tr>`;
                        }).join('')}
                        </tbody></table></div>
                </div>`;
                if (gr.preds && gr.preds.length) {
                    html += `<div class="bg-white/70 dark:bg-dark-card/70 p-4 md:p-6 rounded-xl shadow-xl">
                        <h3 class="text-xl font-bold mb-4 flex items-center"><i class="fa-solid fa-crosshairs mr-2 text-lynx-red"></i> Pronostics du modèle — ${title} (${gr.preds.length} matchs restants)</h3>
                        <div class="space-y-2">
                        ${[...gr.preds].sort((a, b) => new Date(a.match.date) - new Date(b.match.date)).map(p => {
                            const pw = Math.round(p.pHomeWin * 100);
                            const isLynx = normalize(p.match.homeTeam).includes('valence') || normalize(p.match.awayTeam).includes('valence');
                            const fiab = Math.round((acc || 0.5) * p.conf * 100);
                            const ds = displayScore(p);
                            const apWin = p.expDraw ? (p.expWinner === 'A' ? p.match.awayTeam : p.match.homeTeam) : null;
                            return `<div class="flex flex-wrap items-center gap-2 p-2 rounded-lg ${isLynx ? 'bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-900/40' : 'bg-gray-50 dark:bg-gray-800/50'} text-sm">
                                <span class="text-[10px] text-gray-400 font-bold w-16 hidden md:inline">${new Date(p.match.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</span>
                                <span class="flex-1 min-w-[90px] text-right truncate font-bold">${p.match.homeTeam}</span>
                                <span class="text-xs text-gray-400 font-black">vs</span>
                                <span class="flex-1 min-w-[90px] truncate font-bold">${p.match.awayTeam}</span>
                                <span class="font-mono text-xs bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded font-bold" title="Score le plus probable${p.expDraw ? ' — égalité au temps réglementaire, victoire de ' + apWin + ' en prolongation' : ''}">${ds[0]}–${ds[1]}${p.expDraw ? ' <span class="text-[9px] text-gray-400 font-bold">ap</span>' : ''}</span>
                                <div class="w-20 md:w-28 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden flex"><div class="h-full bg-blue-500" style="width:${pw}%"></div><div class="h-full bg-red-500" style="width:${100 - pw}%"></div></div>
                                <span class="text-[10px] font-bold w-16 text-right">${pw}% / ${100 - pw}%</span>
                                <span class="text-[9px] w-16 text-right ${fiab >= 55 ? 'text-green-600 font-bold' : 'text-gray-400'}" title="Fiabilité = justesse du modèle (backtest) × volume de données des équipes">Fiab. ${fiab}%</span>
                            </div>`;
                        }).join('')}
                        </div>
                    </div>`;
                }
            });
            wrap.innerHTML = html || '<div class="text-center text-gray-400 italic p-4">Aucune donnée.</div>';
            try { duelInit(); } catch (e) {} // v2.67 : section « Duel des modèles »
        }

        // ==================== v2.67 : DUEL DES MODÈLES (Poisson vs IA interne vs Plan de Match) ====================
        // Trois modèles évalués sur les MÊMES matchs finis de la saison, même barème :
        // - Poisson : le moteur du site, rejoué rétroactivement (prior ≥ 3 matchs, comme la fiabilité affichée).
        // - Plan de Match : pronos saisis À LA MAIN par l’Admin (Firestore manual-picks) — ignorés si absents.
        // - IA interne : analyses du bot (bot-history) attribuées automatiquement au match suivant le plus proche.
        let duelPicks = null, duelPicksLoaded = false, duelBotUsed = false, duelPickMap = {};

        function duelKey(m) { return m.id || (String(m.date) + '|' + normalize(m.homeTeam) + '|' + normalize(m.awayTeam)); }
        function duelDocId(k) { let h = 0; for (let i = 0; i < k.length; i++) { h = ((h * 31) + k.charCodeAt(i)) | 0; } return 'd' + (h >>> 0).toString(36); }
        function duelFmtD(d) { return String(d || '').slice(5, 10).split('-').reverse().join('/'); }

        async function duelLoadPicks() {
            if (duelPicksLoaded) return;
            duelPicksLoaded = true;
            try {
                // v2.72 : stockage dans settings/general (déjà autorisé en écriture par les règles) — la collection dédiée manual-picks pouvait être refusée
                const sd = await getDoc(doc(db, `${basePath}/settings/general`));
                duelPicks = (sd.exists() && Array.isArray(sd.data().duelPicks)) ? sd.data().duelPicks : [];
            } catch (e) {
                duelPicks = [];
                try { const box0 = document.getElementById('duel-models-content'); if (box0) box0.innerHTML = '<div class="text-xs text-red-500">Lecture des pronos Plan de Match impossible : ' + ((e && e.message) || e) + '</div>'; } catch (e2) {}
            }
            duelBotUsed = true;
            try { duelRenderTable(); } catch (e) {}
        }

        function duelInit() {
            const host = document.getElementById('forecasts-content');
            if (!host) return;
            let sec = document.getElementById('duel-models-section');
            if (!sec) {
                sec = document.createElement('div');
                sec.id = 'duel-models-section';
                sec.className = 'mt-6';
                sec.innerHTML = `<div class="bg-white/70 dark:bg-dark-card/70 p-4 md:p-6 rounded-xl shadow-xl border-t-4 border-purple-500">
                    <h3 class="text-xl font-bold mb-2 flex items-center"><i class="fa-solid fa-scale-balanced mr-2 text-purple-500"></i> ⚔️ Duel des modèles — qui pronostique le mieux ?</h3>
                    <p class="text-xs text-gray-500 mb-4">Évalués sur les mêmes matchs finis de la saison, même barème : le moteur Poisson du site (rejoué rétroactivement), l’IA interne (analyses attribuées automatiquement, approximatif) et tes pronos « Plan de Match » saisis à la main en % de chance de victoire (ignorés si absents). Aucun de ces scores ne modifie le modèle du site.</p>
                    <div id="duel-models-content" class="text-sm">Chargement…</div>
                </div>`;
                host.parentNode.insertBefore(sec, host.nextSibling);
                // v2.73 : délégation d'événements sur la section — les boutons du formulaire n'existent qu'après
                // duelRenderTable, donc les addEventListener directs posés ici ne s'accrochaient jamais (clic sans effet)
                sec.addEventListener('click', (ev) => {
                    const t = ev && ev.target;
                    if (!t || !t.id) return;
                    if (t.id === 'duel-pick-save') { duelSavePick(); return; }
                    if (t.id === 'duel-csv-go') { try { duelImportCsv((document.getElementById('duel-csv-text') || {}).value); } catch (e) {} }
                    if (t.id === 'duel-ia-go') { try { const selIa = document.getElementById('duel-ia-match'); if (typeof lynxIaRun === 'function') lynxIaRun(true, selIa ? selIa.value : ''); else if (typeof showToast === 'function') showToast('Analyse IA indisponible : mets aussi le module 31 à jour.'); } catch (e) {} } // v2.77 : match au choix
                    if (t.id === 'duel-ia-fix') { // v2.83 : régénérer l'analyse IA en lui signalant ses erreurs
                        try {
                            const selIa = document.getElementById('duel-ia-match');
                            const rep = window.prompt('Quelles erreurs de la dernière analyse IA faut-il corriger ? (classement faux, équipe mal placée, joueur cité à tort, score irréaliste…)\nLe bot relit le classement officiel à jour et corrige explicitement ces points.', '');
                            if (rep && rep.trim()) {
                                if (typeof lynxIaRun === 'function') lynxIaRun(true, selIa ? selIa.value : '', rep.trim());
                                else if (typeof showToast === 'function') showToast('Analyse IA indisponible : mets aussi le module 31 à jour (v2.83 ou plus).');
                            }
                        } catch (e) {}
                    }
                    if (t.id === 'duel-ia-all') { // v2.78b : le lot = la prochaine journée seulement, l'une après l'autre
                        try {
                            const lot = (typeof duelNextLot === 'function') ? duelNextLot() : [];
                            if (!lot.length) { if (typeof showToast === 'function') showToast('Aucun match à venir à analyser.'); return; }
                            const go = () => { duelIaBatch(lot.map(m => duelKey(m))); };
                            if (typeof appConfirm === 'function') appConfirm('Lancer ' + lot.length + ' analyse(s) IA pour la prochaine journée ? (la suivante démarre quand la précédente est terminée)', go);
                            else go();
                        } catch (e) {}
                    }
                });
                sec.addEventListener('change', (ev) => {
                    const t = ev && ev.target;
                    if (!t || t.id !== 'duel-pick-match') return;
                    const p = (duelPickMap || {})[t.value];
                    const pc = document.getElementById('duel-pick-pct'), sd = document.getElementById('duel-pick-side');
                    if (pc) pc.value = p && p.pct != null ? p.pct : '';
                    if (sd) sd.value = p && p.side ? p.side : 'H';
                });
            }
            duelLoadPicks();
        }

        function duelAttrBot(list) { // v2.74 : liste passée en paramètre (matchs finis ou à venir) — v2.75 : attribution robuste
            const out = {};
            try {
                const hist = (typeof botHistory !== 'undefined' && botHistory) ? botHistory.slice(0, 200).slice().sort((a, b) => (new Date(b.date).getTime() || 0) - (new Date(a.date).getTime() || 0)) : []; // v2.76 : la plus récente d'abord — une analyse relancée remplace l'ancienne
                if (!hist.length) return out;
                const done = (list || []).filter(m => new Date(m.date).getTime() > 0);
                hist.forEach(h => {
                    try {
                        const txt = String(h.analysis || h.content || '');
                        const ts = new Date(h.date).getTime() || 0;
                        if (!txt || !ts) return;
                        const nTxt = normalize(txt);
                        const allSc = [...nTxt.matchAll(/(\d{1,2})\s*[–\-—]\s*(\d{1,2})/g)].filter(m2 => parseInt(m2[1], 10) <= 30 && parseInt(m2[2], 10) <= 30); // v2.76 : positions calculées sur le texte normalisé (toutes alignées entre elles)
                        if (!allSc.length) return;
                        // v2.81 : fenêtre normale (match dans les 10 jours après l'analyse) OU match reporté (daté avant l'analyse mais pas joué, jusqu'à 30 jours avant)
                        const cand = done.filter(m => { const mt = new Date(m.date).getTime(); const teams = nTxt.includes(normalize(m.homeTeam)) || nTxt.includes(normalize(m.awayTeam)); if (!teams) return false; if (mt > ts) return (mt - ts) < 10 * 24 * 3600e3; return !isMatchFinished(m) && (ts - mt) < 30 * 24 * 3600e3; });
                        if (!cand.length) return;
                        // v2.75 : si plusieurs matchs possibles, on garde ceux dont les DEUX équipes sont citées, puis le plus proche
                        let sel2 = cand.filter(m => nTxt.includes(normalize(m.homeTeam)) && nTxt.includes(normalize(m.awayTeam)));
                        if (!sel2.length) sel2 = cand;
                        if (sel2.length > 1) { const d0 = Math.min(...sel2.map(m => new Date(m.date).getTime())); sel2 = sel2.filter(m => new Date(m.date).getTime() === d0); }
                        if (sel2.length !== 1) return;
                        const m = sel2[0], k = duelKey(m);
                        if (out[k]) return;
                        const iH = nTxt.indexOf(normalize(m.homeTeam)), iA = nTxt.indexOf(normalize(m.awayTeam));
                        // v2.76 : le score retenu est celui qui COLLE le plus à une mention d'équipe le précédant
                        // (le verdict « Valence 4-3 Épinal »), pas un chiffre isolé du milieu (scénarios « nul 2-2 »,
                        // séries, classements) qui polluait l'extraction. Égalité de distance → on prend le plus tardif.
                        const tail0 = Math.max(0, nTxt.length - 800);
                        let tailSc = allSc.filter(m2 => m2.index >= tail0);
                        if (!tailSc.length) tailSc = allSc.slice(-1);
                        const nH = normalize(m.homeTeam), nA = normalize(m.awayTeam);
                        const distBefore = (m2) => {
                            const before = nTxt.slice(0, m2.index);
                            const p1 = before.lastIndexOf(nH), p2 = before.lastIndexOf(nA);
                            const d1 = p1 >= 0 ? m2.index - (p1 + nH.length) : Infinity;
                            const d2 = p2 >= 0 ? m2.index - (p2 + nA.length) : Infinity;
                            return Math.min(d1, d2);
                        };
                        let sm = null, bestD = Infinity;
                        tailSc.forEach(m2 => { const d = distBefore(m2); if (d <= bestD) { bestD = d; sm = m2; } });
                        if (bestD > 80) sm = tailSc[tailSc.length - 1]; // aucune mention d'équipe collée → score de conclusion
                        const firstMention = Math.min(...[iH, iA].filter(i => i >= 0));
                        if (!sm) sm = allSc.find(m2 => m2.index > firstMention) || allSc[0];
                        const g1 = parseInt(sm[1], 10), g2 = parseInt(sm[2], 10);
                        // v2.76b : l'orientation suit la mention d'équipe la plus proche AVANT le score
                        // (« Valence 4-3 Épinal » → domicile en premier), pas la première mention du texte entier
                        const beforeS = nTxt.slice(0, sm.index);
                        const p1 = beforeS.lastIndexOf(nH), p2 = beforeS.lastIndexOf(nA);
                        if (p1 < 0 && p2 < 0 && iH < 0 && iA < 0) return;
                        const homeFirst = (p1 >= 0 || p2 >= 0) ? p1 >= p2 : (iH >= 0 && (iA < 0 || iH < iA));
                        out[k] = homeFirst ? { hs: g1, as: g2 } : { hs: g2, as: g1 };
                    } catch (e) {}
                });
            } catch (e) {}
            return out;
        }

        async function duelSavePick() { // v2.69 : Plan de Match = % de chance de victoire (pour domicile ou extérieur)
            try {
                if (adminPassHash && !adminUnlocked()) return;
                const sel = document.getElementById('duel-pick-match');
                const pcEl = document.getElementById('duel-pick-pct'), sdEl = document.getElementById('duel-pick-side');
                if (!sel || !sel.value || !pcEl) return;
                const pct = parseInt(pcEl.value, 10);
                if (isNaN(pct) || pct < 0 || pct > 100) { alert('Saisis un pourcentage de victoire entre 0 et 100.'); return; }
                const side = sdEl && sdEl.value === 'A' ? 'A' : 'H';
                const m = allMatches.find(x => duelKey(x) === sel.value);
                if (!m) return;
                const payload = { matchKey: duelKey(m), matchId: m.id || '', date: m.date, homeTeam: m.homeTeam, awayTeam: m.awayTeam, pct, side, updated: new Date().toISOString() };
                duelPicks = (duelPicks || []).filter(p => p.matchKey !== payload.matchKey);
                duelPicks.push(payload);
                await setDoc(doc(db, `${basePath}/settings/general`), { duelPicks }, { merge: true }); // v2.72
                duelRenderTable();
                try { if (typeof showToast === 'function') showToast('Prono Plan de Match enregistré ✅'); } catch (e) {}
            } catch (e) { alert('Erreur : ' + (e && e.message || e)); }
        }

        function duelParseCsvLine(l) { return l.split(';').map(s => s.trim().replace(/^"|"$/g, '')); } // v2.68

        async function duelImportCsv(raw) { // v2.70 : pronos Plan de Match collés en brut — ajoute les absents, remplace les existants
            try {
                if (adminPassHash && !adminUnlocked()) return;
                const txt = String(raw || '').replace(/^\uFEFF/, '');
                const rows = txt.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(duelParseCsvLine);
                if (!rows.length) return;
                if (rows[0][0] && /date/i.test(rows[0][0]) && !/^\d/.test(rows[0][0])) rows.shift(); // entête facultative
                let added = 0, replaced = 0; const skip = [];
                if (!duelPicks) duelPicks = [];
                for (const r of rows) {
                    if (r.length < 4) { skip.push(r.join(';') + ' (ligne incomplète : 5 colonnes attendues)'); continue; }
                    const d = r[0], h = r[1], a = r[2];
                    const pct = Math.round(parseFloat(String(r[3]).replace(',', '.')) * 10) / 10; // v2.71 : décimales acceptées (58.33 ou 58,33)
                    const rawSide = (r[4] || '').toLowerCase();
                    const side = /^(e|a|ext|exterieur|extérieur|2)$/.test(rawSide) ? 'A' : 'H'; // vide, D ou H = domicile
                    if (!h || !a || isNaN(pct) || pct < 0 || pct > 100) { skip.push(r.join(';') + ' (% invalide : nombre de 0 à 100 attendu)'); continue; }
                    const nmKey = (s) => normalize(s).replace(/[^a-z0-9]/g, ''); // v2.71 : matching souple (tirets, espaces, noms partiels)
                    const nmMatch = (x, y) => { const a2 = nmKey(x), b2 = nmKey(y); return !!a2 && !!b2 && (a2 === b2 || (a2.length >= 4 && b2.includes(a2)) || (b2.length >= 4 && a2.includes(b2))); };
                    const cand = allMatches.filter(m => m.season === activeSeason && nmMatch(m.homeTeam, h) && nmMatch(m.awayTeam, a));
                    let mm = /^\d{2}\/\d{2}\/\d{4}$/.test(d) ? new Date(d.split('/').reverse().join('-') + 'T00:00:00').getTime() : new Date(d + 'T00:00:00').getTime();
                    let sel = cand;
                    if (cand.length > 1 && !isNaN(mm)) { const f = cand.filter(m => Math.abs(new Date(m.date).getTime() - mm) <= 36 * 3600e3); if (f.length) sel = f; }
                    if (sel.length !== 1) { skip.push(`${h} vs ${a} (${cand.length ? 'plusieurs matchs possibles, précise la date' : 'match introuvable : vérifie les noms'})`); continue; }
                    const m = sel[0], k = duelKey(m);
                    const payload = { matchKey: k, matchId: m.id || '', date: m.date, homeTeam: m.homeTeam, awayTeam: m.awayTeam, pct, side, updated: new Date().toISOString(), import: 'csv' };
                    const had = duelPicks.some(p => p.matchKey === k);
                    duelPicks = duelPicks.filter(p => p.matchKey !== k);
                    duelPicks.push(payload);
                    had ? replaced++ : added++;
                }
                if (added || replaced) await setDoc(doc(db, `${basePath}/settings/general`), { duelPicks }, { merge: true }); // v2.72
                duelRenderTable();
                let msg = `CSV importé : ${added} prono(s) ajouté(s), ${replaced} remplacé(s).`;
                if (skip.length && !added && !replaced) msg += '\n\nTout a été refusé : les noms ne correspondent pas au calendrier du site. Vérifie l’orthographe exacte des équipes sur la page Calendrier, et que ces matchs y figurent bien.';
                if (skip.length) msg += '\nLignes ignorées :\n- ' + skip.slice(0, 12).join('\n- ') + (skip.length > 12 ? `\n… et ${skip.length - 12} autre(s)` : '');
                alert(msg);
            } catch (e) { alert('Erreur import CSV : ' + (e && e.message || e)); }
        }

        function duelNextLot() { // v2.80 : le lot = la journée du PROCHAIN MATCH DE VALENCE (un match reporté ne peut plus la détourner)
            const ups = allMatches.filter(m => m.season === activeSeason && (!m.type || m.type === 'Saison') && !isMatchFinished(m)).sort((a, b) => new Date(a.date) - new Date(b.date));
            if (!ups.length) return [];
            const anchor = ups.find(m => normalize(m.homeTeam).includes('valence') || normalize(m.awayTeam).includes('valence')) || ups[0];
            if (anchor.journee != null && anchor.journee !== '') {
                const lot = ups.filter(m => String(m.journee) === String(anchor.journee));
                if (lot.length) return lot;
            }
            return ups.filter(m => Math.abs(new Date(m.date).getTime() - new Date(anchor.date).getTime()) <= 4 * 864e5); // repli : créneau de 4 jours autour du match
        }

        function duelIaBatch(keys) { // v2.80 : file d'analyses IA gérée ici (plus de dépendance à la version du module 31) — la suivante part quand la précédente est archivée, ou après 3 min de silence
            const runNext = () => {
                if (!keys || !keys.length) { try { if (typeof showToast === 'function') showToast('✅ Toutes les analyses IA sont lancées.'); } catch (e) {} return; }
                const k = keys.shift();
                const before = (typeof botHistory !== 'undefined' && botHistory) ? botHistory.length : 0;
                try { if (typeof lynxIaRun === 'function') lynxIaRun(true, k); else if (typeof showToast === 'function') showToast('Analyse IA indisponible : mets aussi le module 31 à jour (v2.77 ou plus).'); } catch (e) {}
                let tries = 0;
                const poll = () => {
                    tries++;
                    const now = (typeof botHistory !== 'undefined' && botHistory) ? botHistory.length : 0;
                    if (now > before || tries > 36) setTimeout(runNext, 5000);
                    else setTimeout(poll, 5000);
                };
                setTimeout(poll, 15000);
            };
            runNext();
        }

        function duelRenderTable() {
            const box = document.getElementById('duel-models-content');
            if (!box) return;
            try {
                const done = allMatches.filter(m => m.season === activeSeason && (!m.type || m.type === 'Saison') && isMatchFinished(m)).sort((a, b) => new Date(a.date) - new Date(b.date));
                const upcoming = allMatches.filter(m => m.season === activeSeason && (!m.type || m.type === 'Saison') && !isMatchFinished(m)).sort((a, b) => new Date(a.date) - new Date(b.date));
                duelPickMap = {}; (duelPicks || []).forEach(p => { if (p && p.matchKey) duelPickMap[p.matchKey] = p; });
                const botMap = duelAttrBot(done);
                const models = {
                    poi: { label: '📊 Moteur Poisson (site)', n: 0, w: 0, x: 0, gap: 0 },
                    pm: { label: '✍️ Plan de Match (manuel)', n: 0, w: 0, x: 0, gap: 0 },
                    bot: { label: '🤖 IA interne (site)', n: 0, w: 0, x: 0, gap: 0 }
                };
                const sgn = (x) => x > 0 ? 1 : (x < 0 ? -1 : 0);
                const rows = [];
                done.forEach(m => {
                    const k = duelKey(m);
                    let pP = null; try { const p = pastPredOnTheFly(m); pP = p ? { s: p.s, w: p.w } : null; } catch (e) {} // v2.74 : w = vainqueur selon les probabilités
                    const pk = duelPickMap[k];
                    const pM = pk && isValidScore(pk.hs) && isValidScore(pk.as) ? { s: [Number(pk.hs), Number(pk.as)] } : (pk && pk.pct != null ? { pct: Number(pk.pct), side: pk.side === 'A' ? 'A' : 'H' } : null);
                    const b = botMap[k];
                    const pB = b ? [b.hs, b.as] : null;
                    const act = [Number(m.scoreHome), Number(m.scoreAway)];
                    rows.push({ d: m.date, h: m.homeTeam, a: m.awayTeam, act, pP, pM, pB, at: !!(pk && pk.at) });
                    if (pP) { // v2.74 : vainqueur jugé sur les probabilités (comme la carte fiabilité), plus le signe du score type
                        const st = models.poi;
                        st.n++;
                        const actSgn = sgn(act[0] - act[1]);
                        if ((pP.w === 'H' ? 1 : -1) === actSgn) st.w++;
                        if (pP.s[0] === act[0] && pP.s[1] === act[1]) st.x++;
                        st.gap += Math.abs((pP.s[0] - pP.s[1]) - (act[0] - act[1]));
                    }
                    if (pB) {
                        const st = models.bot;
                        st.n++;
                        if (sgn(pB[0] - pB[1]) === sgn(act[0] - act[1])) st.w++;
                        if (pB[0] === act[0] && pB[1] === act[1]) st.x++;
                        st.gap += Math.abs((pB[0] - pB[1]) - (act[0] - act[1]));
                    }
                    if (pM) { // v2.69 : Plan de Match = % de victoire (score accepté pour les vieux pronos)
                        const st = models.pm;
                        st.n++;
                        const actSgn = sgn(act[0] - act[1]);
                        if (pM.s) {
                            if (sgn(pM.s[0] - pM.s[1]) === actSgn) st.w++;
                            if (pM.s[0] === act[0] && pM.s[1] === act[1]) st.x++;
                            st.gap += Math.abs((pM.s[0] - pM.s[1]) - (act[0] - act[1]));
                        } else {
                            const ps = (pM.side === 'H' ? 1 : -1) * (pM.pct > 50 ? 1 : (pM.pct < 50 ? -1 : 0));
                            if (ps === actSgn) st.w++;
                            const outPct = actSgn === 0 ? 50 : (actSgn === (pM.side === 'H' ? 1 : -1) ? 100 : 0);
                            st.gap += Math.abs(pM.pct - outPct);
                        }
                    }
                });
                const pc = (x, n) => n ? Math.round(x / n * 100) + ' %' : '—';
                let th = '<div class="overflow-x-auto"><table class="w-full text-left text-xs md:text-sm"><thead class="ranking-header"><tr><th class="p-2 rounded-tl-lg">Modèle</th><th class="p-2 text-center">Pronos comptés</th><th class="p-2 text-center">Vainqueur correct</th><th class="p-2 text-center">Score exact</th><th class="p-2 text-center rounded-tr-lg">Écart moyen</th></tr></thead><tbody class="divide-y dark:divide-gray-700">';
                Object.entries(models).forEach(([mk, st]) => {
                    const unit = mk === 'pm' ? ' pts de %' : ' but(s)';
                    th += `<tr><td class="p-2 font-bold whitespace-nowrap">${st.label}</td><td class="p-2 text-center">${st.n}</td><td class="p-2 text-center font-bold ${st.n && st.w / st.n >= 0.5 ? 'text-green-500' : ''}">${st.n ? st.w + ' / ' + st.n + ' (' + pc(st.w, st.n) + ')' : '—'}</td><td class="p-2 text-center">${st.n ? st.x + ' (' + pc(st.x, st.n) + ')' : '—'}</td><td class="p-2 text-center">${st.n ? (st.gap / st.n).toFixed(1) + unit : '—'}</td></tr>`;
                });
                th += '</tbody></table></div>';
                th += '<p class="text-[10px] text-gray-400 mt-2">Dans le détail : <span class="text-green-500 font-bold">vert = score exact</span>, <span class="text-orange-500 font-bold">orange = bon vainqueur</span>, gris = vainqueur manqué. Vainqueur correct : bon gagnant prédit — pour Poisson, jugé sur les probabilités comme la carte fiabilité (score type nul = vainqueur désigné en prolongation) ; pour Plan de Match, celui dont le % dépasse 50. Écart moyen : différence de buts prédite vs réelle ; pour Plan de Match, écart du % avec le résultat (0 si perdu, 100 si gagné, 50 si nul), en points. Chaque modèle n’est compté que là où il a un prono (Poisson : au moins 3 matchs de recul, IA : texte avec un score clair attribué, Plan de Match : % saisi à la main).</p>';
                if (done.length) {
                    const cellCls = (pr, act) => (pr[0] === act[0] && pr[1] === act[1]) ? 'text-green-500 font-black' : (Math.sign(pr[0] - pr[1]) === Math.sign(act[0] - act[1]) ? 'text-orange-500 font-bold' : 'text-gray-500'); // v2.76 : vert = score exact, orange = bon vainqueur, gris = manqué
                    const cell = (pr, act) => pr ? `<span class="${cellCls(pr, act)}">${pr[0]}–${pr[1]}</span>` : '<span class="text-gray-400">—</span>';
                    const cellPm = (pr, act) => !pr ? '<span class="text-gray-400">—</span>' : (pr.s ? cell(pr.s, act) : `<span class="${(pr.side === 'H' ? 1 : -1) * (pr.pct > 50 ? 1 : (pr.pct < 50 ? -1 : 0)) === sgn(act[0] - act[1]) ? 'text-green-500 font-bold' : 'text-gray-500'}">${pr.pct} % (${pr.side === 'H' ? 'dom' : 'ext'})</span>`);
                    th += `<details class="mt-3"><summary class="text-xs font-bold cursor-pointer text-gray-500">Détail match par match (${done.length})</summary><div class="mt-2">${rows.map(r => `<div class="text-xs flex flex-wrap gap-x-3 gap-y-0.5 justify-between border-b border-gray-100 dark:border-gray-800 py-1"><span class="font-semibold">${duelFmtD(r.d)} — ${r.h} vs ${r.a}</span><span>réel <b>${r.act[0]}–${r.act[1]}</b> · Poisson ${cell(r.pP && r.pP.s, r.act)} · Plan ${cellPm(r.pM, r.act)} · IA ${cell(r.pB, r.act)}</span></div>`).join('')}</div></details>`;
                }
                if (done.length) { // v2.75 : résumé par équipe (matchs avec vainqueur uniquement)
                    const tStat = {};
                    rows.forEach(r => { [r.h, r.a].forEach(t => { const k2 = normalize(t); if (!tStat[k2]) tStat[k2] = { name: t, poi: { n: 0, w: 0 }, pm: { n: 0, w: 0 }, bot: { n: 0, w: 0 } }; }); });
                    rows.forEach(r => {
                        const actSgn = sgn(r.act[0] - r.act[1]);
                        if (actSgn === 0) return;
                        const winH = actSgn === 1;
                        const chk = (t, isHome, pr, kind) => {
                            const T = tStat[normalize(t)];
                            if (!T || !pr) return;
                            let pw = null;
                            if (kind === 'poi') pw = pr.w === 'H';
                            else if (kind === 'pm') pw = pr.s ? (pr.s[0] > pr.s[1]) === isHome : (pr.pct === 50 ? null : ((pr.pct > 50) === isHome));
                            else pw = (pr[0] > pr[1]) === isHome;
                            if (pw === null) return;
                            T[kind].n++;
                            if (pw === winH) T[kind].w++;
                        };
                        chk(r.h, true, r.pP, 'poi'); chk(r.a, false, r.pP, 'poi');
                        chk(r.h, true, r.pM, 'pm'); chk(r.a, false, r.pM, 'pm');
                        chk(r.h, true, r.pB, 'bot'); chk(r.a, false, r.pB, 'bot');
                    });
                    const tRows = Object.values(tStat).sort((a, b) => a.name.localeCompare(b.name));
                    th += `<details class="mt-2"><summary class="text-xs font-bold cursor-pointer text-gray-500">Résumé par équipe (matchs avec vainqueur uniquement)</summary><div class="mt-2 overflow-x-auto"><table class="w-full text-left text-xs"><thead><tr><th class="p-2">Équipe</th><th class="p-2 text-center">Poisson</th><th class="p-2 text-center">Plan de Match</th><th class="p-2 text-center">IA</th></tr></thead><tbody class="divide-y dark:divide-gray-700">${tRows.map(T => `<tr><td class="p-2 font-semibold">${T.name}</td><td class="p-2 text-center">${T.poi.n ? T.poi.w + '/' + T.poi.n : '—'}</td><td class="p-2 text-center">${T.pm.n ? T.pm.w + '/' + T.pm.n : '—'}</td><td class="p-2 text-center">${T.bot.n ? T.bot.w + '/' + T.bot.n : '—'}</td></tr>`).join('')}</tbody></table></div></details>`;
                }
                if (done.length) { // v2.76 : concordance entre modèles, profils par contexte, courbe cumulée et verdict
                    const predSgn = (r, kind) => kind === 'poi' ? (r.pP ? (r.pP.w === 'H' ? 1 : -1) : null) : (kind === 'pm' ? (r.pM ? (r.pM.s ? sgn(r.pM.s[0] - r.pM.s[1]) : (r.pM.pct === 50 ? 0 : (r.pM.pct > 50 ? 1 : -1) * (r.pM.side === 'H' ? 1 : -1))) : null) : (r.pB ? sgn(r.pB[0] - r.pB[1]) : null));
                    const lbl = { poi: 'Poisson', pm: 'Plan de Match', bot: 'IA' };
                    // Concordance : quand deux modèles (ou les 3) donnent le même vainqueur, ont-ils souvent raison ?
                    const conc = {}; let a3 = { n: 0, w: 0 };
                    rows.forEach(r => {
                        const actS = sgn(r.act[0] - r.act[1]);
                        if (actS === 0) return;
                        const ps = { poi: predSgn(r, 'poi'), pm: predSgn(r, 'pm'), bot: predSgn(r, 'bot') };
                        [['poi', 'pm'], ['poi', 'bot'], ['pm', 'bot']].forEach(([x, y]) => {
                            if (ps[x] == null || ps[y] == null) return;
                            const C = conc[x + '|' + y] = conc[x + '|' + y] || { ok: { n: 0, w: 0 }, ko: { n: 0, w: 0 } };
                            const B = ps[x] === ps[y] ? C.ok : C.ko;
                            B.n++; if (ps[x] === actS) B.w++;
                        });
                        const vs = [ps.poi, ps.pm, ps.bot];
                        if (vs.every(v => v != null) && new Set(vs).size === 1) { a3.n++; if (vs[0] === actS) a3.w++; }
                    });
                    const pct2 = (S) => S.n ? Math.round(S.w / S.n * 100) + ' %' : '—';
                    let concHtml = '';
                    Object.entries(conc).forEach(([pk, C]) => {
                        const [x, y] = pk.split('|');
                        if (!C.ok.n && !C.ko.n) return;
                        concHtml += `<div class="text-xs py-0.5"><b>${lbl[x]} + ${lbl[y]}</b> d’accord sur le vainqueur : <b>${C.ok.w}/${C.ok.n}</b> corrects (${pct2(C.ok)}) · en désaccord : ${C.ko.w}/${C.ko.n} (${pct2(C.ko)})</div>`;
                    });
                    if (a3.n) concHtml += `<div class="text-xs py-0.5"><b>Les 3 modèles unanimes</b> : <b>${a3.w}/${a3.n}</b> corrects (${pct2(a3)}) — quand ils sont tous du même avis, le signal est fort.</div>`;
                    // Profils par contexte : qui prédit le mieux quels matchs ?
                    const ctxs = {
                        val: { label: 'Matchs de Valence', f: (r) => normalize(r.h).includes('valence') || normalize(r.a).includes('valence') },
                        ser: { label: 'Matchs serrés (écart final de 1)', f: (r) => Math.abs(r.act[0] - r.act[1]) === 1 },
                        lar: { label: 'Matchs larges (écart final de 3 ou plus)', f: (r) => Math.abs(r.act[0] - r.act[1]) >= 3 }
                    };
                    const stat = {}, glob = {};
                    ['poi', 'pm', 'bot'].forEach(mk => { glob[mk] = { n: 0, w: 0 }; Object.keys(ctxs).forEach(ck => { (stat[ck] = stat[ck] || {})[mk] = { n: 0, w: 0 }; }); });
                    rows.forEach(r => {
                        const actS = sgn(r.act[0] - r.act[1]);
                        if (actS === 0) return;
                        ['poi', 'pm', 'bot'].forEach(mk => {
                            const p = predSgn(r, mk);
                            if (p == null) return;
                            glob[mk].n++; if (p === actS) glob[mk].w++;
                            Object.entries(ctxs).forEach(([ck, c]) => { if (c.f(r)) { stat[ck][mk].n++; if (p === actS) stat[ck][mk].w++; } });
                        });
                    });
                    const fmtS = (S) => S.n ? S.w + '/' + S.n + ' (' + Math.round(S.w / S.n * 100) + ' %)' : '—';
                    const rankable = ['poi', 'pm', 'bot'].filter(mk => glob[mk].n >= 4);
                    const best = rankable.slice().sort((a, b) => glob[b].w / glob[b].n - glob[a].w / glob[a].n)[0];
                    const worst = rankable.slice().sort((a, b) => glob[a].w / glob[a].n - glob[b].w / glob[b].n)[0];
                    let verdict = '';
                    if (best) {
                        const bestIn = (ck) => ['poi', 'pm', 'bot'].filter(mk => stat[ck][mk].n >= 3).sort((a, b) => stat[ck][b].w / stat[ck][b].n - stat[ck][a].w / stat[ck][a].n)[0];
                        verdict += `<p class="text-xs mt-2"><b>Verdict :</b> meilleur modèle tous matchs confondus : <b>${lbl[best]}</b> (${fmtS(glob[best])})` + (worst && worst !== best ? ` · à la traîne pour l’instant : <b>${lbl[worst]}</b> (${fmtS(glob[worst])})` : '') + '. ';
                        Object.entries(ctxs).forEach(([ck, c]) => { const b2 = bestIn(ck); if (b2) verdict += `Sur <b>${c.label.toLowerCase()}</b>, c’est ${lbl[b2]} qui mène (${fmtS(stat[ck][b2])}). `; });
                        verdict += '</p>';
                    }
                    const profHtml = `<div class="overflow-x-auto"><table class="w-full text-left text-xs"><thead><tr><th class="p-2">Contexte</th><th class="p-2 text-center">Poisson</th><th class="p-2 text-center">Plan de Match</th><th class="p-2 text-center">IA</th></tr></thead><tbody class="divide-y dark:divide-gray-700"><tr><td class="p-2 font-semibold">Tous les matchs</td><td class="p-2 text-center">${fmtS(glob.poi)}</td><td class="p-2 text-center">${fmtS(glob.pm)}</td><td class="p-2 text-center">${fmtS(glob.bot)}</td></tr>` + Object.entries(ctxs).map(([ck, c]) => `<tr><td class="p-2 font-semibold">${c.label}</td><td class="p-2 text-center">${fmtS(stat[ck].poi)}</td><td class="p-2 text-center">${fmtS(stat[ck].pm)}</td><td class="p-2 text-center">${fmtS(stat[ck].bot)}</td></tr>`).join('') + '</tbody></table></div>';
                    // Courbe : % cumulé de vainqueurs corrects, prono après prono (comme la courbe de fiabilité)
                    const cur76 = { poi: { n: 0, w: 0 }, pm: { n: 0, w: 0 }, bot: { n: 0, w: 0 } };
                    const series = { poi: [], pm: [], bot: [] };
                    rows.forEach(r => {
                        const actS = sgn(r.act[0] - r.act[1]);
                        if (actS === 0) return;
                        ['poi', 'pm', 'bot'].forEach(mk => { const p = predSgn(r, mk); if (p == null) return; cur76[mk].n++; if (p === actS) cur76[mk].w++; if (cur76[mk].n >= 4) series[mk].push({ x: cur76[mk].n, y: Math.round(cur76[mk].w / cur76[mk].n * 100) }); });
                    });
                    const colr = { poi: '#D90429', pm: '#7C3AED', bot: '#2563EB' };
                    const W = 560, H = 140, padL = 30, padR = 46, padT = 12, padB = 18;
                    const maxX = Math.max(1, ...Object.values(series).map(s2 => s2.length));
                    const fx = (x) => padL + (x - 1) / Math.max(1, maxX - 1) * (W - padL - padR);
                    const fy = (p) => padT + (100 - p) / 100 * (H - padT - padB);
                    let g76 = `<line x1="${padL}" y1="${fy(50).toFixed(1)}" x2="${W - padR}" y2="${fy(50).toFixed(1)}" stroke="rgba(128,128,128,0.35)" stroke-dasharray="3 3"/><text x="${padL - 5}" y="${(fy(50) + 3).toFixed(1)}" font-size="9" text-anchor="end" fill="#9CA3AF">50 %</text><line x1="${padL}" y1="${fy(100).toFixed(1)}" x2="${W - padR}" y2="${fy(100).toFixed(1)}" stroke="rgba(128,128,128,0.15)" stroke-dasharray="3 3"/><text x="${padL - 5}" y="${(fy(100) + 3).toFixed(1)}" font-size="9" text-anchor="end" fill="#9CA3AF">100 %</text>`;
                    Object.entries(series).forEach(([mk, s2]) => {
                        if (s2.length < 2) return;
                        g76 += `<path d="${s2.map((p, i) => (i ? 'L' : 'M') + fx(p.x).toFixed(1) + ' ' + fy(p.y).toFixed(1)).join(' ')}" fill="none" stroke="${colr[mk]}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
                        const last = s2[s2.length - 1];
                        g76 += `<text x="${(fx(last.x) + 4).toFixed(1)}" y="${(fy(last.y) + 3).toFixed(1)}" font-size="10" font-weight="900" fill="${colr[mk]}">${last.y} %</text>`;
                    });
                    const hasCurve = Object.values(series).some(s2 => s2.length >= 2);
                    const legend = `<div class="flex justify-center gap-4 text-[10px] font-bold mt-1">${Object.entries(colr).map(([mk, c2]) => `<span style="color:${c2}">■ ${lbl[mk]}</span>`).join('')}</div>`;
                    th += `<details class="mt-2"><summary class="text-xs font-bold cursor-pointer text-gray-500">⚖️ Concordance, profils et courbe des modèles</summary><div class="mt-2 space-y-1">${concHtml || '<div class="text-xs text-gray-400 italic">Pas encore assez de matchs avec plusieurs pronos pour mesurer la concordance.</div>'}${verdict}${profHtml}${hasCurve ? `<svg viewBox="0 0 ${W} ${H}" class="w-full max-w-[560px] mx-auto h-auto mt-2">${g76}</svg>${legend}<div class="text-[10px] text-gray-400 text-center">% cumulé de vainqueurs corrects, prono après prono (un modèle entre dans la courbe après 4 pronos comptés)</div>` : ''}</div></details>`;
                }
                const pend = upcoming.filter(m => duelPickMap[duelKey(m)]);
                th += `<p class="text-xs mt-3 ${pend.length ? 'text-gray-600 dark:text-gray-300' : 'text-gray-400'}"><b>Pronos Plan de Match en attente</b> (comptabilisés dès que le match est joué) : ${pend.length ? pend.map(m => { const p = duelPickMap[duelKey(m)]; return `${duelFmtD(m.date)} ${m.homeTeam}–${m.awayTeam} : ${p.pct != null ? p.pct + ' % (' + (p.side === 'A' ? m.awayTeam : m.homeTeam) + ')' : p.hs + '–' + p.as}`; }).join(' · ') : 'aucun'}</p>`;
                const iaMap = duelAttrBot(upcoming); // v2.74 : analyses IA déjà publiées pour des matchs à venir
                const iaPend = upcoming.filter(m => iaMap[duelKey(m)]);
                th += `<p class="text-xs mt-1 ${iaPend.length ? 'text-gray-600 dark:text-gray-300' : 'text-gray-400'}"><b>Pronos IA en attente</b> (analyses publiées avant le match, comptabilisées dès qu’il est joué) : ${iaPend.length ? iaPend.map(m => `${duelFmtD(m.date)} ${m.homeTeam}–${m.awayTeam} : ${iaMap[duelKey(m)].hs}–${iaMap[duelKey(m)].as}`).join(' · ') : 'aucun — lance une analyse du face-à-face, elle apparaîtra ici'}</p>`;
                try { // v2.75 : diagnostic IA
                    const nAna = (typeof botHistory !== 'undefined' && botHistory) ? botHistory.filter(h => /\d{1,2}\s*[–\-—]\s*\d{1,2}/.test(String(h.analysis || h.content || ''))).length : 0;
                    if (nAna && !Object.keys(botMap).length && !iaPend.length) th += `<p class="text-[10px] text-gray-400 mt-1">${nAna} analyse(s) IA en base, aucune attribuable automatiquement (score absent, ambigu ou plusieurs matchs possibles).</p>`;
                } catch (e) {}
                if (upcoming.length) { // v2.77/81 : pronos des 3 modèles — le prochain match des Lynx toujours en tête, les vieux reportés écartés du bloc
                    const iaUp = duelAttrBot(upcoming);
                    const valNext = upcoming.find(m => normalize(m.homeTeam).includes('valence') || normalize(m.awayTeam).includes('valence'));
                    const fut = upcoming.filter(m => m !== valNext && new Date(m.date).getTime() > Date.now() - 36 * 3600e3);
                    const nxt = (valNext ? [valNext] : []).concat(fut).slice(0, 6);
                    const dash = '<span class="text-gray-400">—</span>';
                    th += `<details class="mt-3" open><summary class="text-xs font-bold cursor-pointer text-gray-500">🔮 Pronos des 3 modèles — prochains matchs</summary><div class="mt-2">` + nxt.map(m => {
                        let pi = null; try { pi = getMatchPredInfo(m); } catch (e) {}
                        const pk = duelPickMap[duelKey(m)];
                        const ia = iaUp[duelKey(m)];
                        const pmTxt = pk ? (pk.pct != null ? pk.pct + ' % (' + (pk.side === 'A' ? 'ext' : 'dom') + ')' : pk.hs + '–' + pk.as) : null;
                        return `<div class="text-xs flex flex-wrap gap-x-3 gap-y-0.5 justify-between border-b border-gray-100 dark:border-gray-800 py-1"><span class="font-semibold">${duelFmtD(m.date)} — ${m.homeTeam} vs ${m.awayTeam}</span><span>Poisson ${pi && pi.s ? `<b>${pi.s[0]}–${pi.s[1]}</b> <span class="text-gray-400">(${pi.pct} %)</span>` : dash} · Plan ${pmTxt ? `<b>${pmTxt}</b>` : dash} · IA ${ia ? `<b>${ia.hs}–${ia.as}</b>` : dash}</span></div>`;
                    }).join('') + `</div><p class="text-[10px] text-gray-400 mt-1">Poisson : score le plus probable du moteur du site (% de victoire). Plan de Match : ton prono manuel. IA : verdict extrait de la dernière analyse du bot. Un « — » = prono pas encore fait ; il s'affiche dès qu'une analyse est publiée ou que tu saisis ton %.</p></details>`;
                }
                const adm = (!adminPassHash || adminUnlocked());
                if (adm) {
                    let opts = '<option value="">— choisir un match —</option>';
                    upcoming.forEach(m => { opts += `<option value="${duelKey(m)}">${duelFmtD(m.date)} — ${m.homeTeam} vs ${m.awayTeam}</option>`; });
                    done.filter(m => !duelPickMap[duelKey(m)]).forEach(m => { opts += `<option value="${duelKey(m)}">${duelFmtD(m.date)} — ${m.homeTeam} vs ${m.awayTeam} (à rattraper)</option>`; });
                    th += `<div class="mt-4 p-3 rounded-lg border border-dashed border-gray-300 dark:border-gray-600"><div class="text-xs font-bold uppercase text-gray-500 mb-2">Saisie « Plan de Match » — Admin déverrouillé</div><div class="flex flex-wrap items-center gap-2"><select id="duel-pick-match" class="text-xs p-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white/80 dark:bg-dark-card/80 max-w-full">${opts}</select><input id="duel-pick-pct" type="number" min="0" max="100" placeholder="%" class="w-16 text-xs p-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white/80 dark:bg-dark-card/80"><select id="duel-pick-side" class="text-xs p-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white/80 dark:bg-dark-card/80"><option value="H">% pour le domicile</option><option value="A">% pour l’extérieur</option></select><button id="duel-pick-save" class="text-xs font-bold px-3 py-2 rounded-lg bg-purple-600 text-white hover:bg-purple-700">Enregistrer</button></div><p class="text-[10px] text-gray-400 mt-2">Choisis un match (à venir, ou déjà joué « à rattraper » pour recenser tes pronos passés), saisis ton % de chance de victoire et l’équipe à laquelle il s’applique (domicile par défaut), enregistre. Le duel se met à jour tout seul à chaque match fini.</p><div class="mt-3 pt-2 border-t border-gray-200 dark:border-gray-700"><div class="flex flex-wrap items-center gap-2"><select id="duel-ia-match" class="text-xs p-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white/80 dark:bg-dark-card/80 max-w-full flex-1 min-w-[200px]"><option value="">⭐ Prochain match des Lynx</option>${upcoming.map(m => `<option value="${duelKey(m)}">${duelFmtD(m.date)} — ${m.homeTeam} vs ${m.awayTeam}${(normalize(m.homeTeam).includes('valence') || normalize(m.awayTeam).includes('valence')) ? ' ⭐' : ''}</option>`).join('')}</select><button id="duel-ia-go" class="text-xs font-bold px-3 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700">🤖 Lancer l’analyse IA</button><button id="duel-ia-all" class="text-xs font-bold px-3 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">⚡ Analyser la prochaine journée (${duelNextLot().length} matchs)</button><button id="duel-ia-fix" class="text-xs font-bold px-3 py-2 rounded-lg bg-amber-500 text-white hover:bg-amber-600" title="Relance l'analyse IA du match choisi en lui signalant ses erreurs (classement faux, joueur inventé…) pour qu'il se corrige">🛠️ Corriger &amp; relancer</button></div><p class="text-[10px] text-gray-400 mt-1">Par défaut : le prochain match de Valence (l’analyse de la veille vise celui-là). Tu peux choisir n’importe quel match à venir, ou lancer le lot de la prochaine journée : les analyses partent l’une après l’autre, la suivante quand la précédente est terminée. Une nouvelle analyse remplace l’ancienne dans le duel. « Corriger & relancer » : liste les erreurs de la dernière analyse (ex. « Épinal est 14e, pas 3e »), le bot repart des données officielles à jour et se corrige.</p></div><div class="mt-3 pt-2 border-t border-gray-200 dark:border-gray-700"><div class="text-xs font-bold uppercase text-gray-500 mb-1">Import CSV (ajoute les pronos absents, remplace ceux qui existent déjà)</div><textarea id="duel-csv-text" rows="4" placeholder="Colle ici tes lignes :&#10;19/12/2026;Valence;Epinal;65;D&#10;02/01/2027;Epinal;Valence;35;E" class="w-full text-xs p-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white/80 dark:bg-dark-card/80 font-mono"></textarea><button id="duel-csv-go" class="mt-2 text-xs font-bold px-3 py-2 rounded-lg bg-purple-600 text-white hover:bg-purple-700">Importer</button><p class="text-[10px] text-gray-400 mt-1">Colle les lignes brutes, séparateur point-virgule, entête facultative :<br><code>date;domicile;exterieur;pct;pour</code><br>« pct » = ton % de chance de victoire (0 à 100). « pour » = D (domicile) ou E (extérieur), colonne facultative : vide ou D ou H = domicile. Date en jj/mm/aaaa (ou aaaa-mm-jj). Les noms d’équipes sont reconnus souplement (accents et majuscules ignorés) ; une ligne introuvable ou ambiguë est ignorée et listée à la fin.</p></div></div>`;
                } else {
                    th += '<div class="mt-4 text-xs text-gray-500 italic">Saisie des pronos « Plan de Match » réservée à l’Admin déverrouillé.</div>';
                }
                box.innerHTML = th;
            } catch (e) { box.innerHTML = '<div class="text-xs text-gray-400 italic">Duel des modèles indisponible.</div>'; }
        }

        // ==================== v2.26 : TRANSPARENCE DU MODÈLE (demande d'Ugo) ====================
        // Le modèle se recalcule à chaque journée complète (cache de getForecast). Ici on l'affiche
        // noir sur blanc : journée de recalcul, matchs pris en compte, et fiabilité JOURNÉE PAR
        // JOURNÉE, réutilisée depuis le backtest déjà calculé (zéro recalcul supplémentaire).
        function modelReliabilityByJournee(forecast, season) {
            try {
                const hist = (forecast && forecast.histPreds) || {};
                const done = allMatches.filter(m => m.season === season && isMatchFinished(m) && (!m.type || m.type === 'Saison'));
                const jStat = {};
                let total = 0, correct = 0;
                done.forEach(m => {
                    const h = hist[m.id];
                    if (!h) return;
                    const actual = Number(m.scoreHome) > Number(m.scoreAway) ? 'H' : (Number(m.scoreAway) > Number(m.scoreHome) ? 'A' : null);
                    if (!actual) return;
                    const jk = m.journee ? 'J' + m.journee : 'du ' + String(m.date || '').slice(5, 10);
                    const st = jStat[jk] = jStat[jk] || { c: 0, t: 0 };
                    st.t++; total++;
                    const pred = ((h.pH != null ? h.pH : 0) >= (h.pA != null ? h.pA : 0)) ? 'H' : 'A';
                    if (pred === actual) { st.c++; correct++; }
                });
                const perJ = Object.entries(jStat).map(([j, st]) => ({ j, c: st.c, t: st.t, acc: st.c / st.t }));
                return { total, correct, acc: total >= 4 ? correct / total : null, perJ };
            } catch (e) { return { total: 0, correct: 0, acc: null, perJ: [] }; }
        }
        function renderModelStatus(forecast) {
            try {
                const relWrap = document.getElementById('forecast-reliability');
                if (!relWrap || !forecast) return;
                const old = document.getElementById('model-status-card');
                if (old) old.remove();
                const jDone = doneJourneesCount(activeSeason);
                const playedN = allMatches.filter(m => m.season === activeSeason && isMatchFinished(m)).length;
                const rj = modelReliabilityByJournee(forecast, activeSeason);
                const last3 = rj.perJ.slice(-3);
                const t3 = last3.reduce((s, x) => s + x.t, 0), c3 = last3.reduce((s, x) => s + x.c, 0);
                const l3 = t3 ? Math.round(c3 / t3 * 100) : null;
                const chips = rj.perJ.slice(-6).map(x => `<span class="inline-flex flex-col items-center px-2 py-1 rounded-lg ${x.acc >= 0.5 ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300' : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'}" title="${xmlEsc(String(x.j))} : ${x.c} vainqueur(s) bien prédit(s) sur ${x.t} matchs rejoués"><span class="text-[9px] font-bold uppercase">${xmlEsc(String(x.j))}</span><span class="text-xs font-black tabular-nums">${Math.round(x.acc * 100)} %</span></span>`).join('');
                relWrap.insertAdjacentHTML('beforeend', `
                <div id="model-status-card" class="bg-white/70 dark:bg-dark-card/70 p-4 rounded-xl shadow-xl border-l-4 border-blue-500 mt-2">
                    <div class="text-[10px] uppercase font-bold text-gray-500 mb-1">🧠 État du modèle — transparence totale</div>
                    <div class="text-xs text-gray-600 dark:text-gray-300 font-semibold mb-2">Recalculé après la <b>journée ${jDone}</b> (${playedN} matchs joués pris en compte) · les pronostics ne bougent plus au milieu d'une journée, seulement quand elle est complète.</div>
                    <div class="flex flex-wrap items-center gap-2">${chips || '<span class="text-[11px] text-gray-400 italic">Pas encore assez de journées rejouées pour détailler la fiabilité journée par journée.</span>'}</div>
                    ${l3 != null ? `<div class="text-[11px] text-gray-500 mt-2">Fiabilité sur les 3 dernières journées : <b>${l3} %</b>${rj.acc != null ? ' · depuis le début de la saison : <b>' + Math.round(rj.acc * 100) + ' %</b> (' + rj.correct + '/' + rj.total + ' matchs rejoués)' : ''}</div>` : ''}
                </div>`);
            } catch (e) {}
        }
