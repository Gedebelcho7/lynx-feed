// ===== TEMPES — HEAT MAP BUTS / TIRS / PÉNALITÉS PAR TIERS DE TEMPS (v2.48) =====
        // Idée (08/12) : savoir QUAND l'équipe frappe et quand elle flanche. Les déroulés archivés portent chaque
        // événement avec son chrono (t en secondes) : on agrège par tiers (1ᵉʳ / 2ᵉ / 3ᵉ / prol) et par mois.
        //  - Heat maps « buts marqués » et « buts encaissés » mois par mois (lignes = tiers, couleur = intensité) ;
        //  - La pression au tir (pour / contre) par tiers, la discipline (pénalités, minutes) ;
        //  - Les TENDANCES : 1ʳᵉ moitié de saison vs 2ᵉ (↗ forme, ↘ fatigue possible), et comparaison à la
        //    distribution de la ligue (« 34 % de vos buts viennent en 3ᵉ tiers contre 30 % en moyenne ») ;
        //  - La « météo de forme » : synthèse automatique en phrases + badge global, destinée à être lue d'un coup d'œil.
        // Tout est calculé depuis les déroulés archivés (le collecteur les ramène) : aucune saisie manuelle.
        // Briques réutilisées : normalize + xmlEsc (06), activeSeason (03), getReportSeason (08), dbFetchCol (02),
        // getLogo (06), appAlert (04). Injection 100 % JS (onglet bureau + option mobile + section), comme 33/34.

        const thState = { team: null, at: 0, reps: [] };

        const thIsLynx = (n) => { const s = normalize(n || ''); return s.includes('valence') || s.includes('lynx'); };

        // Tiers : 0 = 1ᵉʳ (0–20 min), 1 = 2ᵉ, 2 = 3ᵉ, 3 = prolong/TAB ; -1 = chrono absent
        function thPeriod(t) {
            const s = Number(t) || 0;
            if (s <= 0) return -1;
            if (s >= 3600) return 3;
            if (s >= 2400) return 2;
            if (s >= 1200) return 1;
            return 0;
        }
        const thPLbl = ['1ᵉʳ tiers', '2ᵉ tiers', '3ᵉ tiers', 'Prol.'];
        const thEsc = (s) => xmlEsc(String(s == null ? '' : s));

        async function thLoad(force) {
            if (!force && thState.reps.length && Date.now() - thState.at < 120000) return thState.reps;
            let reps = [];
            try {
                // v2.50 : source dédoublonnée quand elle existe (lvLiveReportsClean, module 22) — sinon repli direct
                reps = ((typeof lvLiveReportsClean === 'function') ? (await lvLiveReportsClean()).kept.map(k => Object.assign({}, k.rep, { events: k.events, _id: k.id })) : (await dbFetchCol('live-reports')).map(d => ({ ...(d.data || {}), _id: d.id })))
                    .filter(r => r && Array.isArray(r.events) && String(r.date || '').slice(0, 10))
                    .filter(r => (r.homeTeam || '').trim() && (r.awayTeam || '').trim()
                        && r.homeTeam !== 'Domicile' && r.awayTeam !== 'Visiteur')
                    .filter(r => getReportSeason(r) === String(activeSeason))
                    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
            } catch (e) { reps = []; }
            thState.reps = reps; thState.at = Date.now();
            return reps;
        }

        // Agrège tous les matchs d'une équipe : un enregistrement par match, puis on somme comme on veut
        function thAggregate(reps, teamKey) {
            const matches = [];
            (reps || []).forEach(rep => {
                const isH = normalize(rep.homeTeam) === teamKey, isA = normalize(rep.awayTeam) === teamKey;
                if (!isH && !isA) return;
                const m = { date: String(rep.date).slice(0, 10), mk: String(rep.date).slice(0, 7), opp: isH ? rep.awayTeam : rep.homeTeam,
                    gf: [0, 0, 0, 0], ga: [0, 0, 0, 0], sf: [0, 0, 0, 0], sa: [0, 0, 0, 0], pen: [0, 0, 0, 0], pm: [0, 0, 0, 0] };
                (rep.events || []).forEach(ev => {
                    if (!ev) return;
                    const p = thPeriod(ev.t);
                    if (p < 0) return;
                    const ty = String(ev.ty || '').toUpperCase();
                    const side = ev.side === 'A' ? 'A' : 'H';
                    if (ty.indexOf('BUT') === 0) {
                        const csc = /\bcsc\b/i.test(String(ev.who || ''));
                        const effSide = csc ? (side === 'H' ? 'A' : 'H') : side;
                        if ((effSide === 'H') === isH) m.gf[p]++; else m.ga[p]++;
                    } else if (ty === 'TIR') {
                        if ((side === 'H') === isH) m.sf[p]++; else m.sa[p]++;
                    } else if (ty.indexOf('SANCTION') === 0) {
                        if ((side === 'H') === isH) {
                            m.pen[p]++;
                            let d = Number(ev.dur); if (!isFinite(d) || d <= 0) d = 2;
                            m.pm[p] += d <= 15 ? d : Math.round(d / 60);
                        }
                    }
                });
                matches.push(m);
            });
            return { n: matches.length, matches };
        }
        const thSum = (ms, from, to, field) => {
            const out = [0, 0, 0, 0]; let tot = 0;
            (ms || []).slice(from, to).forEach(m => m[field].forEach((v, i) => { out[i] += v; tot += v; }));
            return { per: out, tot };
        };
        // Distribution de la ligue (tous les déroulés, les deux équipes de chaque match)
        function thLeague(reps) {
            const out = [0, 0, 0, 0]; let n = 0;
            (reps || []).forEach(rep => (rep.events || []).forEach(ev => {
                if (!ev) return;
                const p = thPeriod(ev.t);
                if (p < 0) return;
                if (String(ev.ty || '').toUpperCase().indexOf('BUT') === 0) { out[p]++; n++; }
            }));
            return { per: out, tot: n };
        }

        // v2.50 : badge météo exploitable hors de l’onglet (texte brut + couleur) — mêmes règles que thStory
        function thWeatherTxt(agg, league) {
            const n = agg.n, h = Math.floor(n / 2);
            if (n < 2) return { emoji: '⏳', label: 'en cours de mesure (pas assez de déroulés)', col: '#9CA3AF' };
            const gfA = thSum(agg.matches, 0, h, 'gf'), gfB = thSum(agg.matches, h, n, 'gf');
            const gaA = thSum(agg.matches, 0, h, 'ga'), gaB = thSum(agg.matches, h, n, 'ga');
            const saA = thSum(agg.matches, 0, h, 'sa'), saB = thSum(agg.matches, h, n, 'sa');
            const trend3 = gaA.tot ? Math.round((saB.per[2] - saA.per[2]) / Math.max(1, saA.per[2]) * 100) : 0;
            const gfUp = gfA.tot ? Math.round((gfB.tot - gfA.tot) / Math.max(1, gfA.tot) * 100) : 0;
            const gaUp = gaA.tot ? Math.round((gaB.tot - gaA.tot) / Math.max(1, gaA.tot) * 100) : 0;
            if (n >= 6) {
                if (gfUp >= 10 && gaUp <= 5) return { emoji: '☀️', label: 'montante — la forme grimpe, ça marque de plus en plus', col: '#34D399' };
                if (trend3 >= 20 || (gaUp >= 15 && gfUp < 0)) return { emoji: '🌡️', label: 'sous pression en fin de match — fatigue possible en 3ᵉ tiers', col: '#F87171' };
                if (gfUp <= -10 && gaUp >= 10) return { emoji: '🌧️', label: 'baisse de régime — la 2ᵉ moitié est plus difficile', col: '#FB923C' };
                return { emoji: '🌤️', label: 'stable — l’équipe tient son niveau d’un bout à l’autre', col: '#60A5FA' };
            }
            return { emoji: '⏳', label: 'en cours de mesure (' + n + ' déroulés, ça se précise à 6)', col: '#9CA3AF' };
        }
        // v2.50 : croisement des tempes — « qui marque quand » (indicateur de lecture, PAS le modèle Poisson)
        function thClash(aggA, aggB, nameA, nameB, league) {
            if (typeof thSum !== 'function' || !aggA || !aggB || aggA.n < 2 || aggB.n < 2) return null;
            const pct = (ag, f) => { const s = thSum(ag.matches, 0, ag.n, f); return s.tot ? s.per.map(v => v / s.tot * 100) : null; };
            const mA = pct(aggA, 'gf'), cA = pct(aggA, 'ga'), mB = pct(aggB, 'gf'), cB = pct(aggB, 'ga');
            if (!mA || !cA || !mB || !cB) return null;
            const lp = (league && league.tot) ? league.per.map(v => v / league.tot * 100) : [25, 25, 27, 12];
            // chaud = là où « l’équipe marque beaucoup » croise « l’adversaire encaisse beaucoup » (vs sa ligue)
            const heatA = [0, 1, 2, 3].map(i => (mA[i] / Math.max(8, lp[i])) * (cB[i] / Math.max(8, lp[i])));
            const heatB = [0, 1, 2, 3].map(i => (mB[i] / Math.max(8, lp[i])) * (cA[i] / Math.max(8, lp[i])));
            const bestOf = (arr) => { let b = -1, bv = 1; for (let i = 0; i < 3; i++) if (arr[i] > bv) { bv = arr[i]; b = i; } return b; };
            const tA9 = bestOf(heatA), tB9 = bestOf(heatB);
            const hotT = [0, 1, 2].reduce((b, i) => (heatA[i] + heatB[i] > heatA[b] + heatB[b] ? i : b), 0);
            const tl = ['1ᵉʳ', '2ᵉ', '3ᵉ'];
            const lines = [];
            if (tA9 >= 0) lines.push('Le but de ' + nameA + ' devrait arriver dans le ' + tl[tA9] + ' tiers : elle marque ' + Math.round(mA[tA9]) + ' % de ses buts là, et ' + nameB + ' encaisse ' + Math.round(cB[tA9]) + ' % des siens sur ce tiers.');
            if (tB9 >= 0) lines.push('Côté ' + nameB + ' : danger dans le ' + tl[tB9] + ' tiers (' + Math.round(mB[tB9]) + ' % de ses buts là, ' + nameA + ' encaisse ' + Math.round(cA[tB9]) + ' %).');
            lines.push('Le tiers le plus chaud du match : le ' + tl[hotT] + ' — c’est là que les deux tempes se croisent le plus.');
            // v2.51 : parts de buts attendus par tiers (somme = 1) pour le chrono graphique de l’image avant-match
            const sumA9 = heatA[0] + heatA[1] + heatA[2] + heatA[3] || 1;
            const sumB9 = heatB[0] + heatB[1] + heatB[2] + heatB[3] || 1;
            return { lines, hotT, shareA: heatA.map(v => v / sumA9), shareB: heatB.map(v => v / sumB9) };
        }
        // v2.52 : profil de style d’une équipe, déduit des distributions par tiers (lecture, pas calcul)
        function thProfile(agg, league) {
            if (!agg || agg.n < 2) return [];
            const pct = (f) => { const s = thSum(agg.matches, 0, agg.n, f); return s.tot ? s.per.map(v => v / s.tot * 100) : null; };
            const gf = pct('gf'), ga = pct('ga'), pe = pct('pen');
            if (!gf || !ga) return [];
            const out = [];
            const lp = (league && league.tot) ? league.per.map(v => v / league.tot * 100) : [25, 25, 27, 12];
            let bi = 0; [1, 2].forEach(i => { if (gf[i] > gf[bi]) bi = i; });
            if (gf[bi] >= lp[bi] + 5) out.push('machine du ' + ['1ᵉʳ', '2ᵉ', '3ᵉ'][bi] + ' tiers en attaque');
            let wi = 0; [1, 2].forEach(i => { if (ga[i] > ga[wi]) wi = i; });
            if (ga[wi] >= lp[wi] + 8) out.push('fragile en ' + ['début de match', 'cours de 2ᵉ tiers', 'fin de match'][wi]);
            const h9 = Math.floor(agg.n / 2);
            const gfB = thSum(agg.matches, h9, agg.n, 'gf'), gfA = thSum(agg.matches, 0, h9, 'gf');
            const gaB = thSum(agg.matches, h9, agg.n, 'ga'), gaA = thSum(agg.matches, 0, h9, 'ga');
            const upGf = gfA.tot ? Math.round((gfB.tot - gfA.tot) / Math.max(1, gfA.tot) * 100) : 0;
            const upGa = gaA.tot ? Math.round((gaB.tot - gaA.tot) / Math.max(1, gaA.tot) * 100) : 0;
            if (agg.n >= 6 && upGa >= 15 && upGf <= 0) out.push('décroche dans la 2ᵉ moitié des matchs');
            if (pe && pe[2] >= Math.max(40, lp[2] + 10)) out.push('tend sous pression en fin de match');
            else if (pe && pe[0] <= 20) out.push('disciplinée en début de match');
            if (!out.length) out.push('profil équilibré, sans temps fort marqué');
            return out;
        }
        // v2.52 : « match type » HYPOTHÉTIQUE d’une équipe — moyennes des déroulés archivés, pas un vrai match
        function thTypical(agg, reps, teamKey) {
            if (!agg || agg.n < 2) return null;
            const avg = (f) => { const s = thSum(agg.matches, 0, agg.n, f); return s.per.map(v => v / agg.n); };
            const gf = avg('gf'), ga = avg('ga'), pe = avg('pen'), sf = avg('sf');
            const cnt = {};
            (reps || []).forEach(rep => {
                const isH = normalize(rep.homeTeam) === teamKey, isA = normalize(rep.awayTeam) === teamKey;
                if (!isH && !isA) return;
                (rep.events || []).forEach(ev => {
                    if (!ev || String(ev.ty || '').toUpperCase().indexOf('BUT') !== 0) return;
                    const p = thPeriod(ev.t); if (p < 0 || p > 2) return;
                    const csc = /\bcsc\b/i.test(String(ev.who || ''));
                    if (!(((ev.side === 'H') === isH) !== csc)) return; // but crédité à l’équipe seulement
                    const nm = String(ev.who || '').replace(/\s*\(.*\)\s*/, '').trim();
                    if (nm && !/csc/i.test(nm)) cnt[nm] = (cnt[nm] || 0) + 1;
                });
            });
            const scorer = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0] || null;
            // Les fautes : joueur le plus pénalisé de l’équipe
            const pc = {};
            (reps || []).forEach(rep => {
                const repIsH = normalize(rep.homeTeam) === teamKey, repIsA = normalize(rep.awayTeam) === teamKey;
                if (!repIsH && !repIsA) return;
                (rep.events || []).forEach(ev => {
                    if (!ev || String(ev.ty || '').toUpperCase().indexOf('SANCTION') !== 0) return;
                    if ((ev.side === 'H') !== repIsH) return; // pénalité prise par l’équipe
                    const nm = String(ev.who || '').replace(/\s*\(.*\)\s*/, '').trim();
                    if (nm) pc[nm] = (pc[nm] || 0) + 1;
                });
            });
            const badBoy = Object.entries(pc).sort((a, b) => b[1] - a[1])[0] || null;
            const evs = [];
            // v2.53 : minutes distinctes couloir par couloir — fini les points superposés sur la même ligne
            const slotOf = (k, tot) => Math.round((k + 1) * 1200 / (tot + 1));
            for (let p = 0; p < 3; p++) {
                const nGf = Math.round(gf[p]), nGa = Math.round(ga[p]);
                const nPe = pe[p] >= 0.5 ? Math.round(pe[p]) : 0;
                for (let i = 0; i < nGf; i++) evs.push({ t: p * 1200 + slotOf(i, nGf), ty: 'BUT', side: 'H', who: scorer ? scorer[0] : 'L’équipe' });
                for (let i = 0; i < nGa; i++) evs.push({ t: Math.min(1199, p * 1200 + slotOf(i, nGa) + 30), ty: 'BUT', side: 'A', who: 'Adversaire' });
                for (let i = 0; i < nPe; i++) evs.push({ t: Math.min(1199, p * 1200 + slotOf(i, nPe) + 60), ty: 'SANCTION', side: 'H' });
            }
            evs.sort((a, b) => a.t - b.t);
            return {
                evs, n: agg.n,
                scoreF: Math.round(gf[0] + gf[1] + gf[2]), scoreA: Math.round(ga[0] + ga[1] + ga[2]),
                shots: Math.round(sf[0] + sf[1] + sf[2]),
                pens: Math.round(pe[0] + pe[1] + pe[2]),
                scorer: scorer ? scorer[0] : null, badBoy: badBoy ? badBoy[0] : null
            };
        }
        // ============ RENDU ============
        // v2.56 : les pénalités comme signal de pression — ce qui se passe autour des punitions (déroulés archivés)
        function thPressCard(reps, teamKey) {
            const res = { pp: 0, pk: 0, late: 0, lateO: 0, nPen: 0, afterGa: 0, n: 0 };
            (reps || []).forEach(rep => {
                if (!rep || !Array.isArray(rep.events)) return;
                const isH = normalize(rep.homeTeam) === teamKey, isA = normalize(rep.awayTeam) === teamKey;
                if (!isH && !isA) return;
                res.n++;
                const evs = (rep.events || []).filter(Boolean);
                const pens = evs.filter(e => String(e.ty || '').toUpperCase().indexOf('SANCTION') === 0).map(e => {
                    const dN = Number(e.dur);
                    const dSec = (dN > 15) ? dN : ((isFinite(dN) && dN > 0 ? dN : 2) * 60); // dur ≤ 15 = minutes, sinon secondes
                    return { t: Number(e.t) || 0, e: dSec, mine: (e.side === 'H') === isH };
                }).filter(p => p.t < 3900);
                res.nPen += pens.filter(p => p.mine).length;
                res.late += pens.filter(p => p.mine && p.t >= 2400).length;
                res.lateO += pens.filter(p => !p.mine && p.t >= 2400).length;
                evs.forEach(ev => {
                    if (String(ev.ty || '').toUpperCase().indexOf('BUT') !== 0) return;
                    const csc = /\bcsc\b/i.test(String(ev.who || ''));
                    const forUs = (((ev.side === 'H') === isH) !== csc);
                    const t9 = Number(ev.t) || 0;
                    const active = pens.find(p => t9 > p.t && t9 <= p.t + p.e);
                    if (active) { if (!active.mine && forUs) res.pp++; else if (active.mine && !forUs) res.pk++; }
                    if (!forUs) {
                        const after = pens.find(p => p.mine && t9 > p.t + p.e && t9 <= p.t + p.e + 120);
                        if (after) res.afterGa++;
                    }
                });
            });
            return res;
        }
        // v2.54 : buteurs pressentis (déroulés archivés de la saison + étoiles MVP) et passés (face-à-face) —
        // fonction GLOBALE, utilisée par l'image avant-match (09), le dossier VS (15) et l'article preview (25).
        async function thScorersPack(tA, tB) {
            const reps = (typeof thLoad === 'function') ? await thLoad() : [];
            const oA = { press: {}, past: {}, mvp: {} }, oB = { press: {}, past: {}, mvp: {} };
            const keyOf = (t) => { const n = normalize(t || ''); if (!n) return null; if (n === normalize(tA) || normalize(tA).includes(n) || n.includes(normalize(tA))) return 'A'; if (n === normalize(tB) || normalize(tB).includes(n) || n.includes(normalize(tB))) return 'B'; return null; };
            (reps || []).forEach(rep => {
                if (!rep || !Array.isArray(rep.events)) return;
                const kH = keyOf(rep.homeTeam), kA2 = keyOf(rep.awayTeam);
                if (!kH && !kA2) return;
                const isH2H = !!(kH && kA2);
                (rep.events || []).forEach(ev => {
                    if (!ev || String(ev.ty || '').toUpperCase().indexOf('BUT') !== 0) return;
                    const kOwn = (ev.side === 'H') ? kH : kA2;
                    if (!kOwn) return;
                    const csc = /\bcsc\b/i.test(String(ev.who || ''));
                    const kSc = csc ? ((ev.side === 'H') ? kA2 : kH) : kOwn; // but contre son camp : crédit inversé
                    if (!kSc) return;
                    const nm = String(ev.who || '').replace(/\(assist[^)]*\)/gi, '').replace(/\s*\(.*\)\s*/, '').replace(/\s+/g, ' ').trim();
                    if (!nm || /csc/i.test(nm)) return;
                    oSc(kSc).press[nm] = (oSc(kSc).press[nm] || 0) + 1;
                    if (isH2H) oSc(kSc).past[nm] = (oSc(kSc).past[nm] || 0) + 1;
                });
                (Array.isArray(rep.mvps) ? rep.mvps : []).forEach(mv => {
                    const par = String(mv || '').match(/\(([^)]*)\)/);
                    const nm = String(mv || '').split('(')[0].replace(/\s+/g, ' ').trim();
                    if (!nm) return;
                    const tIn = par ? par[1] : '';
                    let k = null;
                    if (tIn) k = keyOf(tIn); // l'équipe du MVP est notée entre parenthèses
                    else if (kH && !kA2) k = 'A' === kH ? 'A' : (kH === 'B' ? 'B' : null);
                    else if (kA2 && !kH) k = kA2;
                    if (k) oSc(k).mvp[nm] = (oSc(k).mvp[nm] || 0) + 1;
                });
            });
            function oSc(k) { return k === 'A' ? oA : oB; }
            const top = (m, n) => Object.entries(m).sort((x, y) => y[1] - x[1]).slice(0, n).map(e => e[0]);
            const build = (o) => ({
                press: top(o.press, 3).map(nm => ({ name: nm, goals: o.press[nm], mvp: o.mvp[nm] || 0 })),
                past: top(o.past, 3).map(nm => ({ name: nm, goals: o.past[nm] })),
                mvps: top(o.mvp, 2).map(nm => ({ name: nm, n: o.mvp[nm] }))
            });
            return { A: build(oA), B: build(oB) };
        }
        const thCard = (icon, title, inner, cls, tip) => '<div class="bg-white dark:bg-gray-800 rounded-2xl shadow p-4 md:p-5 ' + (cls || '') + '">'
            + '<h3 class="text-sm font-black uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-3"' + (tip ? ' title="' + thEsc(tip) + '"' : '') + '>' + icon + ' ' + title + '</h3>' + inner + '</div>';

        function thHeatMap(ms, field, color, months) {
            const s = thSum(ms, 0, ms.length, field);
            const tot = Math.max(1, s.tot);
            const mx = Math.max(1, ...s.per);
            const head = '<tr><th class="px-2 py-1 text-left text-[10px] uppercase text-gray-400" title="T1 = minutes 0 à 20 · T2 = 20 à 40 · T3 = 40 à 60 · Prol. = prolongation (t.a.b. inclus)">Tiers</th>'
                + months.map(mk => '<th class="px-1 py-1 text-[10px] uppercase text-gray-400">' + thEsc(mk.slice(5) + '/' + mk.slice(2, 4)) + '</th>').join('')
                + '<th class="px-2 py-1 text-[10px] uppercase text-gray-400">Total</th></tr>';
            const rows = thPLbl.map((lbl, p) => {
                const cells = months.map(mk => {
                    const sm = thSum(ms.filter(x => x.mk === mk), 0, ms.length, field);
                    const v = sm.per[p];
                    const a = Math.min(0.92, v / mx * 0.85 + (v > 0 ? 0.12 : 0));
                    return '<td class="px-1 py-1 text-center"><div class="rounded-lg py-1.5 text-xs font-black ' + (v > 0 ? 'text-white' : 'text-gray-400') + '"'
                        + ' style="background:' + (v > 0 ? 'rgba(' + color + ',' + a.toFixed(2) + ')' : 'rgba(107,114,128,0.10)') + '">' + (v || '·') + '</div></td>';
                }).join('');
                const pct = Math.round(s.per[p] / tot * 100);
                return '<tr><td class="px-2 py-1 text-xs font-bold whitespace-nowrap">' + lbl + '</td>' + cells
                    + '<td class="px-2 py-1 text-center font-black">' + s.per[p] + ' <span class="text-[10px] font-bold text-gray-400">' + pct + ' %</span></td></tr>';
            }).join('');
            return '<div class="overflow-x-auto"><table class="w-full text-xs"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>';
        }

        function thTrend(h1, h2) {
            if (!h1) return '<span class="text-gray-400 text-[11px]">nouveau</span>';
            const d = Math.round((h2 - h1) / Math.max(1, h1) * 100);
            if (Math.abs(d) < 15) return '<span class="text-gray-400 text-[11px]">stable</span>';
            return d > 0 ? '<span class="text-green-600 text-[11px] font-black">↗ +' + d + ' %</span>' : '<span class="text-red-600 text-[11px] font-black">↘ ' + d + ' %</span>';
        }

        // La synthèse en phrases + le badge météo
        function thStory(agg, league) {
            const n = agg.n, h = Math.floor(n / 2);
            const gfA = thSum(agg.matches, 0, h, 'gf'), gfB = thSum(agg.matches, h, n, 'gf');
            const gaA = thSum(agg.matches, 0, h, 'ga'), gaB = thSum(agg.matches, h, n, 'ga');
            const sfA = thSum(agg.matches, 0, h, 'sf'), sfB = thSum(agg.matches, h, n, 'sf');
            const saA = thSum(agg.matches, 0, h, 'sa'), saB = thSum(agg.matches, h, n, 'sa');
            const peA = thSum(agg.matches, 0, h, 'pen'), peB = thSum(agg.matches, h, n, 'pen');
            const gf = thSum(agg.matches, 0, n, 'gf'), ga = thSum(agg.matches, 0, n, 'ga');
            const pct = (arr, i) => Math.round(arr.tot > 0 ? arr.per[i] / arr.tot * 100 : 0);
            const lgpct = (i) => Math.round(league.tot > 0 ? league.per[i] / league.tot * 100 : 0);
            const phrases = [];
            // Le moment fort et le point faible
            let bestP = 0, worstP = 0;
            [0, 1, 2, 3].forEach(p => { if (gf.per[p] > gf.per[bestP]) bestP = p; if (ga.per[p] > ga.per[worstP]) worstP = p; });
            if (gf.tot > 0) phrases.push('🎯 Moment fort : <b>' + thPLbl[bestP] + '</b> (' + pct(gf, bestP) + ' % des buts marqués, ligue : ' + lgpct(bestP) + ' %).');
            if (ga.tot > 0 && pct(ga, worstP) >= 35) phrases.push('⚠️ Point sensible : <b>' + thPLbl[worstP] + '</b> concentre ' + pct(ga, worstP) + ' % des buts encaissés (ligue : ' + lgpct(worstP) + ' %).');
            // Tendances (2ᵉ moitié vs 1ʳᵉ)
            if (n >= 6) {
                phrases.push('🔥 Offensivité par tiers (2ᵉ moitié vs 1ʳᵉ) : T1 ' + thTrend(gfA.tot ? gfA.per[0] : 0, gfB.per[0]) + ' · T2 ' + thTrend(gfA.tot ? gfA.per[1] : 0, gfB.per[1]) + ' · T3 ' + thTrend(gfA.tot ? gfA.per[2] : 0, gfB.per[2]) + '.');
                phrases.push('🛡️ Buts encaissés par tiers (2ᵉ vs 1ʳᵉ) : T1 ' + thTrend(gaA.tot ? gaA.per[0] : 0, gaB.per[0]) + ' · T2 ' + thTrend(gaA.tot ? gaA.per[1] : 0, gaB.per[1]) + ' · T3 ' + thTrend(gaA.tot ? gaA.per[2] : 0, gaB.per[2]) + '.');
                phrases.push('🎯 Tirs subis en 3ᵉ : ' + thTrend(saA.per[2], saB.per[2]) + ' · tirs cadrés 3ᵉ : ' + thTrend(sfA.per[2], sfB.per[2]) + '.');
                phrases.push('🟨 Pénalités par tiers (2ᵉ vs 1ʳᵉ) : T1 ' + thTrend(peA.per[0], peB.per[0]) + ' · T2 ' + thTrend(peA.per[1], peB.per[1]) + ' · T3 ' + thTrend(peA.per[2], peB.per[2]) + '.');
            } else phrases.push('<span class="text-gray-400">Tendances : ' + n + ' déroulé(s) seulement — ça se précise dès 6 matchs archivés.</span>');
            // Badge météo
            let badge = '<span class="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-black bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300">🌡️ Météo : en cours de mesure</span>';
            const trend3 = gaA.tot ? Math.round((saB.per[2] - saA.per[2]) / Math.max(1, saA.per[2]) * 100) : 0;
            const gfUp = gfA.tot ? Math.round((gfB.tot - gfA.tot) / Math.max(1, gfA.tot) * 100) : 0;
            const gaUp = gaA.tot ? Math.round((gaB.tot - gaA.tot) / Math.max(1, gaA.tot) * 100) : 0;
            if (n >= 6) {
                if (gfUp >= 10 && gaUp <= 5) badge = '<span class="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-black bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300">☀️ Météo : montante — la forme grimpe, ça marque de plus en plus</span>';
                else if (trend3 >= 20 || (gaUp >= 15 && gfUp < 0)) badge = '<span class="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-black bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300">🌡️ Météo : sous pression en fin de match — possible fatigue à surveiller</span>';
                else if (gfUp <= -10 && gaUp >= 10) badge = '<span class="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-black bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300">🌧️ Météo : baisse de régime — la 2ᵉ moitié est plus difficile</span>';
                else badge = '<span class="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-black bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300">🌤️ Météo : stable — l’équipe tient son niveau</span>';
            }
            return { phrases, badge };
        }

        async function thRenderAll(force) {
            const box = document.getElementById('th-content');
            if (!box) return;
            box.innerHTML = '<p class="text-sm text-gray-500 py-6 text-center">⏳ Lecture des déroulés archivés…</p>';
            const reps = await thLoad(force).catch(() => []);
            // Équipes disponibles (Lynx d'abord), triées par nombre de déroulés
            const cnt = {};
            reps.forEach(r => { [r.homeTeam, r.awayTeam].forEach(t => { const k = normalize(t); if (k) cnt[k] = (cnt[k] || { name: t, n: 0 }); cnt[k].n++; }); });
            const teams = Object.values(cnt).sort((a, b) => (thIsLynx(b.name) ? 1 : 0) - (thIsLynx(a.name) ? 1 : 0) || b.n - a.n);
            if (!thState.team && teams.length) thState.team = normalize(teams.find(t => thIsLynx(t.name)) ? teams.find(t => thIsLynx(t.name)).name : (teams[0] ? teams[0].name : ''));
            const chips = document.getElementById('th-teams');
            if (chips) {
                chips.innerHTML = teams.map(t => { const k = normalize(t.name); return '<button data-k="' + thEsc(k) + '" class="th-team px-3 py-1.5 rounded-full text-xs font-bold transition '
                    + (k === thState.team ? 'bg-lynx-red text-white shadow' : 'bg-white dark:bg-gray-700 text-gray-600 dark:text-gray-300') + '">' + (thIsLynx(t.name) ? '🦊 ' : '') + thEsc(t.name) + ' <span class="opacity-60">' + t.n + '</span></button>'; }).join('');
                chips.querySelectorAll('.th-team').forEach(b => { b.onclick = () => { thState.team = b.dataset.k; thRenderAll(); }; });
            }
            const teamName = (cnt[thState.team] || {}).name || '?';
            const agg = thAggregate(reps, thState.team);
            const months = [...new Set(agg.matches.map(m => m.mk))].sort();
            const league = thLeague(reps);
            const st = thStory(agg, league);
            const gf = thSum(agg.matches, 0, agg.n, 'gf'), ga = thSum(agg.matches, 0, agg.n, 'ga');
            const sf = thSum(agg.matches, 0, agg.n, 'sf'), sa = thSum(agg.matches, 0, agg.n, 'sa');
            const pe = thSum(agg.matches, 0, agg.n, 'pen'), pm = thSum(agg.matches, 0, agg.n, 'pm');
            const lg = typeof getLogo === 'function' ? getLogo(teamName) : null;
            let html = '';
            html += '<div class="flex items-center justify-between flex-wrap gap-2 mb-4">'
                + '<div>' + (lg ? '<img src="' + lg + '" class="inline w-8 h-8 mr-2 align-middle" onerror="this.style.display=\'none\'">' : '')
                + '<span class="text-lg font-black">' + thEsc(teamName) + '</span> <span class="text-xs text-gray-400">— ' + agg.n + ' déroulé(s) archivé(s)</span></div>'
                + st.badge + '</div>';
            if (!agg.n) {
                box.innerHTML = '<p class="text-sm text-gray-500">Aucun déroulé archivé pour cette équipe — lance le collecteur pour alimenter la heat map.</p>';
                return;
            }
            const prof9 = thProfile(agg, league);
            if (prof9.length) html += '<div class="mb-3 text-xs font-bold text-gray-500 dark:text-gray-400">🔎 Profil de style : ' + prof9.map(p9 => '<span class="bg-white dark:bg-gray-700 rounded-full px-2 py-1 mr-1 inline-block">' + thEsc(p9) + '</span>').join('') + '</div>';
            html += '<div class="grid lg:grid-cols-2 gap-4">';
            html += thCard('🔥', 'Quand on marque — buts par tiers, mois par mois', thHeatMap(agg.matches, 'gf', '217,4,41', months), null,
                'Chaque case : buts marqués dans ce tiers de temps, ce mois-là. Plus c’est foncé, plus l’équipe a été dangereuse sur cette période. La colonne Total donne la saison entière avec le % de buts marqués dans chaque tiers.');
            html += thCard('🛡️', 'Quand on subit — buts encaissés par tiers', thHeatMap(agg.matches, 'ga', '59,130,246', months), null,
                'Pareil, mais pour les buts encaissés : une ligne foncée en 3ᵉ tiers ou en prolongation signale une équipe qui finit ses matchs difficilement.');
            html += '</div>';
            html += '<div class="grid lg:grid-cols-2 gap-4 mt-4">';
            html += thCard('🎯', 'La pression au tir — pour, par tiers', thHeatMap(agg.matches, 'sf', '245,158,11', months), null,
                'Tirs cadrés obtenus par tiers : montre si l’équipe met la pression tôt ou tard. Un 3ᵉ tiers chargé = une équipe qui pousse jusqu’au bout.')
                + '<p class="text-[11px] text-gray-400 mt-2">Total saison : ' + sf.tot + ' tirs cadrés · T1 ' + sf.per[0] + ' · T2 ' + sf.per[1] + ' · T3 ' + sf.per[2] + (sf.per[3] ? ' · prol ' + sf.per[3] : '') + '</p>';
            html += thCard('🧱', 'La pression au tir — contre, par tiers', thHeatMap(agg.matches, 'sa', '107,114,128', months), null,
                'Tirs cadrés subis par tiers : une montée sur la saison en 3ᵉ tiers peut signaler de la fatigue ou une défense qui décroche en fin de match.')
                + '<p class="text-[11px] text-gray-400 mt-2">Total saison : ' + sa.tot + ' tirs subis · T1 ' + sa.per[0] + ' · T2 ' + sa.per[1] + ' · T3 ' + sa.per[2] + (sa.per[3] ? ' · prol ' + sa.per[3] : '') + '</p>';
            html += '</div>';
            const typ9 = thTypical(agg, reps, thState.team);
            if (typ9) {
                const dots9 = typ9.evs.map(e9 => {
                    const l9 = Math.min(99.2, Math.max(0, e9.t / 3600 * 100));
                    if (e9.ty === 'BUT') return '<div class="absolute w-3 h-3 rounded-full ' + (e9.side === 'H' ? 'bg-red-600' : 'bg-blue-500') + '" style="left:' + l9 + '%;top:' + (e9.side === 'H' ? 'calc(20% - 6px)' : 'calc(80% - 6px)') + '" title="' + (e9.side === 'H' ? 'But marqué' : 'But encaissé') + ' — minute ' + Math.floor(e9.t / 60) + '"></div>';
                    return '<div class="absolute w-2.5 h-2.5 bg-amber-500 rotate-45" style="left:' + l9 + '%;top:calc(50% - 5px)" title="Pénalité — minute ' + Math.floor(e9.t / 60) + '"></div>';
                }).join('');
                html += '<div class="mt-4">' + thCard('🎭', 'Son match type — HYPOTHÉTIQUE (ce match n’a pas eu lieu)',
                    '<div class="flex items-center gap-3 mb-3"><span class="text-2xl font-black tabular-nums">' + typ9.scoreF + ' – ' + typ9.scoreA + '</span>'
                    + '<span class="text-[10px] text-gray-400 uppercase">score moyen typique · reconstruit depuis ' + typ9.n + ' déroulés archivés</span></div>'
                    + '<div class="relative h-16 bg-gray-100 dark:bg-gray-700/60 rounded-lg mb-1">'
                    + '<div class="absolute left-[25%] top-0 bottom-0 border-l border-dashed border-gray-300 dark:border-gray-600"></div>'
                    + '<div class="absolute left-[50%] top-0 bottom-0 border-l border-dashed border-gray-300 dark:border-gray-600"></div>'
                    + '<div class="absolute left-[75%] top-0 bottom-0 border-l border-dashed border-gray-300 dark:border-gray-600"></div>'
                    + '<div class="absolute top-[20%] left-0 right-0 border-t border-gray-200 dark:border-gray-600/40"></div>'
                    + '<div class="absolute top-[80%] left-0 right-0 border-t border-gray-200 dark:border-gray-600/40"></div>'
                    + dots9 + '</div>'
                    + '<div class="flex justify-between text-[9px] text-gray-400 mb-2"><span>0’</span><span>20’</span><span>40’</span><span>60’</span></div>'
                    + '<p class="text-[11px] text-gray-400">🔴 buts marqués (couloir du haut) · 🔵 buts encaissés (couloir du bas) · ◆ pénalités (au centre) — ≈ ' + typ9.shots + ' tirs cadrés par match'
                    + (typ9.scorer ? ' · buteur le plus fréquent : <b>' + thEsc(typ9.scorer) + '</b>' : '')
                    + (typ9.badBoy ? ' · <b>' + thEsc(typ9.badBoy) + '</b> prend le plus de pénalités' : '')
                    + ' · les minuteurs sont reconstitués : c’est une illustration des moyennes, pas un pronostic.</p>') + '</div>';
            }
            html += '<div class="grid lg:grid-cols-2 gap-4 mt-4">';
            html += thCard('🟨', 'La discipline — pénalités par tiers',
                thHeatMap(agg.matches, 'pen', '234,88,12', months), null,
                'Pénalités prises par tiers : beaucoup de pénalités en 3ᵉ tiers = une équipe qui tend, ou qui est obligée de fauter en fin de match.')
                + '<p class="text-[11px] text-gray-400 mt-2">' + pe.tot + ' pénalités · ' + pm.tot + ' minutes · 3ᵉ tiers : ' + pe.per[2] + ' pén. (' + pm.per[2] + ' min)</p>';
            try { // v2.56 : la punition qui coûte — pression autour des pénalités
                const pc9 = thPressCard(reps, thState.team);
                if (pc9.n >= 2) {
                    html += thCard('⚔️', 'La punition qui coûte — pénalités et pression',
                        '<ul class="text-sm space-y-2">'
                        + '<li>🔢 ' + pc9.nPen + ' pénalité' + (pc9.nPen > 1 ? 's' : '') + ' prise' + (pc9.nPen > 1 ? 's' : '') + ' sur ' + pc9.n + ' déroulés (dont ' + pc9.late + ' dans le 3ᵉ tiers' + (pc9.lateO ? ', contre ' + pc9.lateO + ' pour les adversaires' : '') + ').</li>'
                        + '<li>⚡ ' + pc9.pp + ' but' + (pc9.pp > 1 ? 's' : '') + ' marqué' + (pc9.pp > 1 ? 's' : '') + ' en supériorité numérique (pendant une punition adverse) · ' + pc9.pk + ' encaissé' + (pc9.pk > 1 ? 's' : '') + ' en infériorité.</li>'
                        + '<li>😴 ' + pc9.afterGa + ' but' + (pc9.afterGa > 1 ? 's' : '') + ' encaissé' + (pc9.afterGa > 1 ? 's' : '') + ' dans les 2 minutes suivant la fin d\'une de nos punitions — le retour de pénalité, moment classique de désorganisation.</li>'
                        + '</ul>'
                        + '<p class="text-[11px] text-gray-400 mt-3">Les pénalités racontent la pression : qui fait la faute, quand, et ce qui en découle. Avec peu de déroulés, à lire comme une indication, pas un verdict.</p>');
                }
            } catch (eP9) {}
            html += thCard('📖', 'Ce que ça raconte', '<ul class="text-sm space-y-2">' + st.phrases.map(p => '<li>' + p + '</li>').join('') + '</ul>'
                + '<p class="text-[11px] text-gray-400 mt-3">Tendances = 2ᵉ moitié des matchs archivés comparée à la 1ʳᵉ. ↗ peut vouloir dire forme qui monte ; ↘ ou ↗ sur les buts subis/tirs subis en 3ᵉ peut signaler de la fatigue. Avec peu de déroulés, à lire comme une indication, pas un verdict. Ces tempes n’alimentent pas encore le modèle de prono : c’est un indicateur de lecture, pas un facteur de calcul.</p>');
            html += '</div>';
            box.innerHTML = html;
        }


        function thSwitch() {
            document.querySelectorAll('.main-nav-tab').forEach(x => x.classList.remove('active'));
            document.querySelectorAll('.main-content-section').forEach(x => x.classList.remove('active'));
            const btn = document.querySelector('.main-nav-tab[data-content="tempo-heat"]');
            const sec = document.getElementById('tempo-heat');
            if (btn) btn.classList.add('active');
            if (sec) sec.classList.add('active');
            const sel = document.getElementById('mobile-nav-select');
            if (sel) sel.value = 'tempo-heat';
            thRenderAll();
            try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
        }

        function ensureTempoUI() {
            if (document.getElementById('tempo-heat')) return;
            const main = document.querySelector('main');
            const refTab = document.querySelector('.main-nav-tab[data-content="live-match"]');
            const mobRef = document.querySelector('#mobile-nav-select option[value="live-match"]');
            if (!main || !refTab || !mobRef || typeof dbFetchCol !== 'function') { setTimeout(ensureTempoUI, 700); return; }
            const sec = document.createElement('section');
            sec.id = 'tempo-heat'; sec.className = 'main-content-section';
            sec.innerHTML = '<div class="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4">'
                + '<h2 class="text-2xl md:text-3xl font-black">⏱️ Tempes <span class="text-lynx-red">— Quand on frappe, quand on flanche</span></h2>'
                + '<button id="th-refresh" class="bg-white dark:bg-gray-700 text-gray-600 dark:text-gray-200 text-xs font-bold px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 transition"><i class="fa-solid fa-rotate mr-1"></i>Actualiser</button>'
                + '</div>'
                + '<p class="text-xs text-gray-500 dark:text-gray-400 mb-3">Buts, tirs cadrés et pénalités par tiers de temps, mois par mois — d’après les déroulés archivés. Ça révèle les fins de match solides ou fragiles, et les tendances de forme ou de fatigue.</p>'
                + '<button id="th-help-btn" class="mb-3 block text-xs font-black text-lynx-red underline">📖 Comment lire cette page ? (clique ici)</button>'
                + '<div id="th-help" class="hidden mb-4 text-sm bg-white dark:bg-gray-800 rounded-2xl shadow p-4 space-y-2 text-gray-600 dark:text-gray-300">'
                + '<p><b>Les tiers :</b> un match se joue en trois tiers temps de 20 minutes (T1, T2, T3), plus la prolongation éventuelle. Ici on regarde ce que chaque équipe fait dans chaque tiers.</p>'
                + '<p><b>Les heat maps :</b> chaque colonne est un mois, chaque ligne un tiers. Plus la case est foncée, plus l’équipe a marqué, encaissé, tiré ou pris de pénalités dans ce tiers ce mois-là. La colonne « Total » donne la saison entière, avec le pourcentage par tiers.</p>'
                + '<p><b>Les tendances ↗/↘ :</b> la 2ᵉ moitié des matchs archivés comparée à la 1ʳᵉ. ↗ sur les buts marqués = la forme monte. ↗ sur les buts encaissés ou les tirs subis en 3ᵉ tiers = l’équipe finit ses matchs plus difficilement (possible fatigue). ↘ = baisse de régime.</p>'
                + '<p><b>La météo :</b> ☀️ montante · 🌤️ stable · 🌧️ baisse de régime · 🌡️ sous pression en fin de match. Ça résume toutes les tendances en un seul badge.</p>'
                + '<p><b>À quoi ça sert :</b> repérer les périodes où l’équipe est dangereuse ou fragile, anticiper quand le but risque de tomber, et suivre la forme au-delà des points du classement.</p>'
                + '</div>'
                + '<div id="th-teams" class="flex flex-wrap gap-2 mb-4"></div>'
                + '<div id="th-content"></div>';
            main.appendChild(sec);
            const btn = document.createElement('button');
            btn.className = 'main-nav-tab'; btn.dataset.content = 'tempo-heat';
            btn.innerHTML = '<i class="fa-solid fa-stopwatch mr-2"></i>Tempes';
            btn.onclick = thSwitch;
            refTab.parentElement.insertBefore(btn, refTab);
            const opt = document.createElement('option');
            opt.value = 'tempo-heat'; opt.textContent = '⏱️ Tempes de jeu';
            mobRef.parentElement.insertBefore(opt, mobRef);
            const sel2 = document.getElementById('mobile-nav-select');
            if (sel2) sel2.addEventListener('change', (e) => { if (e.target.value === 'tempo-heat') thSwitch(); });
            document.getElementById('th-refresh').onclick = () => { thState.at = 0; thRenderAll(true); };
            const hb = document.getElementById('th-help-btn');
            if (hb) hb.onclick = () => { const hp = document.getElementById('th-help'); if (hp) hp.classList.toggle('hidden'); };
        }
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(ensureTempoUI, 1300));
        else setTimeout(ensureTempoUI, 1300);
