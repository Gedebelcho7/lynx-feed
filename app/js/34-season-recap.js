// ===== SAISON — CONDENSÉ MENSUEL (v2.44) =====
        // Idée (08/12) : un onglet « Saison » = condensé GRAND et CLAIR de la saison, à l'instant T et mois par
        // mois, pour retracer l'évolution (progressions, chutes, forme) et résumer le mois écoulé + le mois à venir.
        //  - Onglet « Général » : classement avec flèches d'évolution vs mois précédent, progression/chute du mois,
        //    changements dans le top 5, titres du mois (attaque, défense, équipe du mois, série, plus large victoire),
        //    top 5 joueurs du mois (déroulés archivés) + top 5 gardiens (import Admin), récap du mois précédent
        //    avec évolution vs le mois d'avant, barre de progression de la saison.
        //  - Onglet « Lynx » : graphique de position au fil des mois, évolution des points, magic numbers (top 4 et
        //    playoffs), place min/max atteignable, classement projeté fin de saison, forme, série, plus large
        //    victoire/défaite, dom/ext, radar 6 axes relatif à la ligue, top 4 joueurs, gardiens, buts/tirs/pénalités
        //    du mois (déroulés), et la liste des prévisions du mois validées (✅/🎯/❌/⏳) par le modèle.
        //  - Bouton « 📸 Image du mois » : récap mensuel en image téléchargeable (réutilise les briques du module 09).
        // Injection 100 % JS (onglet bureau + option mobile + section) : aucun HTML statique à modifier.
        // Briques réutilisées : normalize + xmlEsc + isMatchFinished + getLogo (06), activeSeason + allMatches (03),
        // getFormat + sortRankFFHG + matchPoints (07), playerLiveStats (08), vcRender/vcTxt/vcPanel/vcSection/
        // vcEmblem/vcBar/vcSave (09), getMatchPredInfo (18), leagueGoalies (temps réel 30), dbFetchCol (02).

        const srState = { tab: 'general', view: 'now', reps: { at: 0, v: [] }, ctx: null };

        const srIsLynx = (n) => { const s = normalize(n || ''); return s.includes('valence') || s.includes('lynx'); };
        const srF1 = (x) => (Math.round((Number(x) || 0) * 10) / 10).toFixed(1).replace('.', ',');
        const srEsc = (s) => xmlEsc(String(s == null ? '' : s));

        // Dates du calendrier en jj/mm/aaaa — on accepte aussi l'ISO par prudence
        function srParseFr(s) {
            const t = String(s || '').trim();
            let p = t.match(/^(\d{1,2})[\/\.\-](\d{1,2})[\/\.\-](\d{4})/);
            if (p) { const d = new Date(+p[3], +p[2] - 1, +p[1]); return isNaN(d.getTime()) ? null : d; }
            p = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
            if (p) { const d = new Date(+p[1], +p[2] - 1, +p[3]); return isNaN(d.getTime()) ? null : d; }
            const d2 = new Date(t);
            return isNaN(d2.getTime()) ? null : d2;
        }
        const srTsOf = (m) => { const d = srParseFr(m && m.date); return d ? d.getTime() : 0; };
        const srMKey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
        function srMonthLbl(key) {
            const p = String(key || '').split('-');
            if (p.length !== 2) return key || '?';
            const d = new Date(+p[0], +p[1] - 1, 1);
            let s = d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
            return s.charAt(0).toUpperCase() + s.slice(1);
        }
        const srMonthShort = (key) => { const p = String(key || '').split('-'); if (p.length !== 2) return key; const d = new Date(+p[0], +p[1] - 1, 1); return d.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', ''); };

        // La poule des Lynx si la saison en a deux (D2 2026-2027 : poules A/B)
        function srPoule() {
            try {
                if (!seasonHasPoules(activeSeason)) return null;
                const m = (allMatches || []).find(x => x && x.season === activeSeason && (srIsLynx(x.homeTeam) || srIsLynx(x.awayTeam)));
                return String((m && m.poule) || 'B').toUpperCase();
            } catch (e) { return null; }
        }
        function srMatches() {
            const pl = srPoule();
            const all = (allMatches || []).filter(m => m && m.season === activeSeason && (!m.type || m.type === 'Saison')
                && (!pl || String(m.poule || '').toUpperCase() === pl));
            const played = all.filter(m => isMatchFinished(m) && srTsOf(m) > 0).sort((a, b) => srTsOf(a) - srTsOf(b));
            return { all, played, upcoming: all.filter(m => !isMatchFinished(m)) };
        }
        function srMonths(ms) {
            const set = new Set();
            (ms || []).forEach(m => { const ts = srTsOf(m); if (ts > 0) set.add(srMKey(new Date(ts))); });
            return [...set].sort();
        }
        const srEndOfMonth = (key) => { const p = String(key).split('-'); return new Date(+p[0], +p[1], 1).getTime() - 1; };

        // --- Tableau au barème FFHG (V 3 / Vp 2 / N 1 / Dp 1 / D 0) sur une liste de matchs ---
        function srTable(ms) {
            const tab = {};
            (ms || []).forEach(m => {
                const th = m.homeTeam || '?', ta = m.awayTeam || '?';
                const sh = Number(m.scoreHome) || 0, sa = Number(m.scoreAway) || 0;
                const ph = matchPoints(sh, sa, m.isProl), pa = matchPoints(sa, sh, m.isProl);
                const mk = (t) => { const k = normalize(t); if (!tab[k]) tab[k] = { team: t, pts: 0, mj: 0, v: 0, vp: 0, n: 0, dp: 0, d: 0, bp: 0, bc: 0 }; return tab[k]; };
                const h = mk(th), a = mk(ta);
                h.pts += ph; a.pts += pa;
                const bump = (r, pts, gf, ga) => { r.mj++; r.bp += gf; r.bc += ga; if (pts === 3) r.v++; else if (pts === 2) r.vp++; else if (pts === 0) r.d++; else if (m.isProl) r.dp++; else r.n++; };
                bump(h, ph, sh, sa); bump(a, pa, sa, sh);
            });
            return Object.values(tab);
        }
        const srRank = (ms) => sortRankFFHG(srTable(ms), activeSeason);
        const srPosOf = (rows, key) => { const i = rows.findIndex(r => normalize(r.team) === key); return i < 0 ? null : i + 1; };

        // --- Forme, série, records, dom/ext (sur les matchs joués, triés par date) ---
        function srForm(played, team, n) {
            const k = normalize(team);
            const ms = (played || []).filter(m => normalize(m.homeTeam) === k || normalize(m.awayTeam) === k).slice(-n);
            return ms.map(m => {
                const home = normalize(m.homeTeam) === k;
                const gf = home ? Number(m.scoreHome) || 0 : Number(m.scoreAway) || 0;
                const ga = home ? Number(m.scoreAway) || 0 : Number(m.scoreHome) || 0;
                const p = matchPoints(gf, ga, m.isProl);
                const res = p === 3 ? 'V' : p === 2 ? 'Vp' : p === 0 ? 'D' : (m.isProl ? 'Dp' : 'N');
                return { res, gf, ga, opp: home ? m.awayTeam : m.homeTeam, home, date: m.date };
            });
        }
        function srStreak(played, team) {
            const f = srForm(played, team, 30);
            if (!f.length) return null;
            const cat = (r) => (r === 'V' || r === 'Vp') ? 'V' : (r === 'D' || r === 'Dp') ? 'D' : 'N';
            const c0 = cat(f[f.length - 1].res);
            let r = 0;
            for (let i = f.length - 1; i >= 0; i--) { if (cat(f[i].res) !== c0) break; r++; }
            return { c: c0, r };
        }
        function srBiggest(played, team) {
            const k = normalize(team);
            let bw = null, bl = null;
            (played || []).forEach(m => {
                const home = normalize(m.homeTeam) === k;
                if (!home && normalize(m.awayTeam) !== k) return;
                const gf = home ? Number(m.scoreHome) || 0 : Number(m.scoreAway) || 0;
                const ga = home ? Number(m.scoreAway) || 0 : Number(m.scoreHome) || 0;
                const rec = { gf, ga, opp: home ? m.awayTeam : m.homeTeam, date: m.date, home, diff: gf - ga };
                if (gf > ga && (!bw || rec.diff > bw.diff)) bw = rec;
                if (ga > gf && (!bl || ga - gf > bl.diff)) bl = { ...rec, diff: ga - gf };
            });
            return { bw, bl };
        }
        function srDomExt(played, team) {
            const k = normalize(team);
            const o = { h: { m: 0, pts: 0, gf: 0, ga: 0 }, a: { m: 0, pts: 0, gf: 0, ga: 0 } };
            (played || []).forEach(m => {
                const home = normalize(m.homeTeam) === k;
                if (!home && normalize(m.awayTeam) !== k) return;
                const gf = home ? Number(m.scoreHome) || 0 : Number(m.scoreAway) || 0;
                const ga = home ? Number(m.scoreAway) || 0 : Number(m.scoreHome) || 0;
                const r = home ? o.h : o.a;
                r.m++; r.pts += matchPoints(gf, ga, m.isProl); r.gf += gf; r.ga += ga;
            });
            return o;
        }

        // --- Snapshots mensuels : classement cumulé à la fin de chaque mois + positions des Lynx ---
        function srSnaps(played, months) {
            const snaps = [];
            months.forEach((key, i) => {
                const end = srEndOfMonth(key);
                const rows = srRank(played.filter(m => srTsOf(m) <= end));
                const lynx = rows.find(r => srIsLynx(r.team)) || null;
                snaps.push({ key, rows, pos: lynx ? srPosOf(rows, normalize(lynx.team)) : null, pts: lynx ? lynx.pts : 0 });
            });
            return snaps;
        }
        const srDeltaMap = (prevRows, curRows) => {
            const d = {};
            (curRows || []).forEach((r, i) => {
                const j = (prevRows || []).findIndex(x => normalize(x.team) === normalize(r.team));
                if (j >= 0) d[normalize(r.team)] = j - i; // > 0 : gagné des places
            });
            return d;
        };

        // --- Déroulés archivés (cache 2 min) ---
        async function srLoadReports(force) {
            if (!force && srState.reps.v.length && Date.now() - srState.reps.at < 120000) return srState.reps.v;
            let reps = [];
            try {
                reps = (await dbFetchCol('live-reports')).map(d => ({ ...(d.data || {}), _id: d.id }))
                    .filter(r => r && Array.isArray(r.events) && String(r.date || '').slice(0, 10))
                    .filter(r => String(r.homeTeam || '').trim() && String(r.awayTeam || '').trim()
                        && r.homeTeam !== 'Domicile' && r.awayTeam !== 'Visiteur')
                    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
            } catch (e) { reps = []; }
            srState.reps = { at: Date.now(), v: reps };
            return reps;
        }

        // Statistiques d'un mois depuis les déroulés : joueurs (buts/points), duos, Lynx (buts, tirs, pénalités)
        function srMonthStats(reps, key) {
            const ms = (reps || []).filter(r => String(r.date || '').slice(0, 7) === String(key));
            const T = {};
            const teamOf = (nm) => { const k = normalize(nm || '?'); if (!T[k]) T[k] = { key: k, name: nm || '?', players: {}, duos: {} }; return T[k]; };
            const lynx = { gFor: 0, gAg: 0, shots: 0, shotsAg: 0, penN: 0, penMin: 0, penNag: 0, matches: [] };
            const parseSc = (who) => { try { if (typeof parseScorer === 'function') return parseScorer(who); } catch (e) {} return { g: String(who || '').trim(), a: null, as: [] }; };
            const durMin = (e) => {
                let d = Number(e.dur);
                if (!d || d <= 0) d = 2;
                if (d > 15) d = d / 60;
                return Math.round(d);
            };
            ms.forEach(rep => {
                const dIso = String(rep.date || '').slice(0, 10);
                const isHL = srIsLynx(rep.homeTeam), isAL = srIsLynx(rep.awayTeam);
                if (!isHL && !isAL) {
                    (rep.events || []).forEach(e => {
                        if (!e || String(e.ty || '').toUpperCase().indexOf('BUT') !== 0 || /\bcsc\b/i.test(String(e.who || ''))) return;
                        const t = teamOf(e.side === 'A' ? rep.awayTeam : rep.homeTeam);
                        const sc = parseSc(e.who);
                        const per = (nm) => { const k2 = normalize(nm); if (!k2) return null; if (!t.players[k2]) t.players[k2] = { name: nm, g: 0, a: 0, pts: 0, seq: [] }; return t.players[k2]; };
                        const p1 = per(sc.g); if (p1) { p1.g++; p1.pts++; p1.seq.push(dIso); }
                        (sc.as || []).forEach(nm2 => {
                            if (!nm2 || normalize(nm2) === normalize(sc.g)) return;
                            const p2 = per(nm2); if (p2) { p2.a++; p2.pts++; }
                        });
                        if (sc.g && sc.a) t.duos[sc.g + ' → ' + sc.a] = (t.duos[sc.g + ' → ' + sc.a] || 0) + 1;
                        
                    });
                    return;
                }
                lynx.matches.push(rep);
                (rep.events || []).forEach(e => {
                    if (!e) return;
                    const ty = String(e.ty || '').toUpperCase();
                    let side = e.side === 'A' ? 'A' : 'H';
                    const csc = /\bcsc\b/i.test(String(e.who || ''));
                    if (ty.indexOf('BUT') === 0) {
                        const effSide = csc ? (side === 'H' ? 'A' : 'H') : side;
                        const forLynx = (effSide === 'H') === isHL;
                        if (forLynx) lynx.gFor++; else lynx.gAg++;
                        if (csc) return;
                        const t = teamOf(forLynx ? (isHL ? rep.homeTeam : rep.awayTeam) : (isHL ? rep.awayTeam : rep.homeTeam));
                        const sc = parseSc(e.who);
                        const per = (nm) => { const k2 = normalize(nm); if (!k2) return null; if (!t.players[k2]) t.players[k2] = { name: nm, g: 0, a: 0, pts: 0, seq: [] }; return t.players[k2]; };
                        const p1 = per(sc.g); if (p1) { p1.g++; p1.pts++; p1.seq.push(dIso); }
                        (sc.as || []).forEach(nm2 => { if (!nm2 || normalize(nm2) === normalize(sc.g)) return; const p2 = per(nm2); if (p2) { p2.a++; p2.pts++; } });
                        if (sc.g && sc.a) t.duos[sc.g + ' → ' + sc.a] = (t.duos[sc.g + ' → ' + sc.a] || 0) + 1;
                    } else if (ty.indexOf('SANCTION') === 0 || ty === 'PEN' || ty === 'PUN') {
                        const mn = durMin(e);
                        if ((side === 'H') === isHL) { lynx.penN++; lynx.penMin += mn; } else { lynx.penNag++; }
                    } else if (ty.indexOf('TIR') === 0) {
                        if ((side === 'H') === isHL) lynx.shots++; else lynx.shotsAg++;
                    }
                });
            });
            const players = [];
            Object.values(T).forEach(t => Object.values(t.players).forEach(p => players.push({ ...p, team: t.name })));
            players.sort((a, b) => b.pts - a.pts || b.g - a.g);
            const duos = [];
            Object.values(T).forEach(t => Object.entries(t.duos).forEach(([label, n2]) => duos.push({ label, n: n2, team: t.name })));
            duos.sort((a, b) => b.n - a.n);
            return { n: ms.length, players, duos, lynx };
        }

        // --- Résumé d'un mois côté classement (points pris, meilleure équipe, série) ---
        function srMonthRankSummary(played, key) {
            const ms = (played || []).filter(m => srMKey(new Date(srTsOf(m))) === key);
            const rows = srTable(ms).map(r => ({ ...r })).sort((a, b) => b.pts - a.pts || (b.bp - b.bc) - (a.bp - a.bc));
            return { ms, rows };
        }

        // v2.45 : « buteur en feu » — qui finit le mois le plus fort (buts sur les 7 derniers jours du mois)
        function srHotPlayers(ms2, n) {
            let last = '';
            ((ms2 && ms2.players) || []).forEach(p => (p.seq || []).forEach(d => { if (d > last) last = d; }));
            if (!last) return [];
            const cut = new Date(+last.slice(0, 4), +last.slice(5, 7) - 1, +last.slice(8, 10) - 6);
            const cutK = cut.getFullYear() + '-' + String(cut.getMonth() + 1).padStart(2, '0') + '-' + String(cut.getDate()).padStart(2, '0');
            return (ms2.players || []).map(p => ({ name: p.name, team: p.team, g: p.g || 0, last7: (p.seq || []).filter(d => d >= cutK).length }))
                .sort((a, b) => b.last7 - a.last7 || b.g - a.g).slice(0, n);
        }

        // v2.45 : « équipe de la semaine » — l'équipe qui prend le plus de points semaine par semaine (lundi → dimanche)
        function srWeekTeams(played, key) {
            const ms = (played || []).filter(m => srMKey(new Date(srTsOf(m))) === key);
            const wk = {};
            ms.forEach(m => {
                const d = new Date(srTsOf(m));
                const mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
                const k = mon.getFullYear() + '-' + String(mon.getMonth() + 1).padStart(2, '0') + '-' + String(mon.getDate()).padStart(2, '0');
                (wk[k] = wk[k] || []).push(m);
            });
            return Object.keys(wk).sort().map(k => {
                const rows = srTable(wk[k]).map(r => ({ ...r })).sort((a, b) => b.pts - a.pts || (b.bp - b.bc) - (a.bp - a.bc) || b.bp - a.bp);
                const endD = new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10) + 6);
                return { start: k, end: endD.getFullYear() + '-' + String(endD.getMonth() + 1).padStart(2, '0') + '-' + String(endD.getDate()).padStart(2, '0'),
                    team: rows[0] ? rows[0].team : null, pts: rows[0] ? rows[0].pts : 0, mj: wk[k].length };
            });
        }
        const srDayFr = (k) => (k || '').slice(8, 10) + '/' + (k || '').slice(5, 7);

        // v2.47 : bilan d'une équipe sur UN mois (V-N-D, points, buts)
        function srMonthBilan(played, team, key) {
            const k = normalize(team);
            const ms = (played || []).filter(m => srMKey(new Date(srTsOf(m))) === key && (normalize(m.homeTeam) === k || normalize(m.awayTeam) === k));
            const o = { m: ms.length, pts: 0, v: 0, vp: 0, n: 0, dp: 0, d: 0, gf: 0, ga: 0 };
            ms.forEach(m => {
                const home = normalize(m.homeTeam) === k;
                const gf = home ? Number(m.scoreHome) || 0 : Number(m.scoreAway) || 0;
                const ga = home ? Number(m.scoreAway) || 0 : Number(m.scoreHome) || 0;
                const p = matchPoints(gf, ga, m.isProl);
                o.pts += p; o.gf += gf; o.ga += ga;
                if (p === 3) o.v++; else if (p === 2) o.vp++; else if (p === 0) o.d++; else if (m.isProl) o.dp++; else o.n++;
            });
            return o;
        }

        // ============================ RENDU HTML ============================
        const srBadge = (res) => {
            const c = { V: 'bg-green-600', Vp: 'bg-green-500', N: 'bg-gray-500', Dp: 'bg-amber-500', D: 'bg-red-600' }[res] || 'bg-gray-500';
            return '<span class="inline-flex items-center justify-center w-7 h-7 rounded-full text-white text-[11px] font-black ' + c + '">' + res + '</span>';
        };
        const srDeltaTxt = (d) => {
            if (d == null || !d) return '<span class="text-gray-400">·</span>';
            return d > 0 ? '<span class="text-green-500 font-black">▲' + d + '</span>' : '<span class="text-red-500 font-black">▼' + Math.abs(d) + '</span>';
        };
        const srCard = (icon, title, inner, cls) => '<div class="bg-white dark:bg-gray-800 rounded-2xl shadow p-4 md:p-5 ' + (cls || '') + '">'
            + '<h3 class="text-sm font-black uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-3">' + icon + ' ' + title + '</h3>' + inner + '</div>';
        const srBig = (val, lab, cls) => '<div class="text-center px-2 py-3 bg-white dark:bg-gray-800 rounded-2xl shadow">'
            + '<div class="text-3xl md:text-4xl font-black ' + (cls || 'text-lynx-red') + '">' + val + '</div>'
            + '<div class="text-[10px] md:text-xs uppercase font-bold text-gray-500 dark:text-gray-400 mt-1">' + lab + '</div></div>';

        function srRankTable(rows, delta, lynxKey) {
            const trs = rows.map((r, i) => {
                const k = normalize(r.team);
                const isL = k === lynxKey;
                const lg = typeof getLogo === 'function' ? getLogo(r.team) : null;
                return '<tr class="' + (isL ? 'bg-red-50 dark:bg-red-900/20 font-black' : '') + ' border-b border-gray-100 dark:border-gray-700/50">'
                    + '<td class="px-2 py-2 text-center ' + (i < 4 ? 'text-green-600' : '') + '">' + (i + 1) + '</td>'
                    + '<td class="px-2 py-2">' + (lg ? '<img src="' + lg + '" class="inline w-5 h-5 mr-2 align-middle" onerror="this.style.display=\'none\'">' : '') + srEsc(r.team) + '</td>'
                    + '<td class="px-2 py-2 text-center">' + r.mj + '</td>'
                    + '<td class="px-2 py-2 text-center font-black">' + r.pts + '</td>'
                    + '<td class="px-2 py-2 text-center">' + (r.bp - r.bc > 0 ? '+' : '') + (r.bp - r.bc) + '</td>'
                    + '<td class="px-2 py-2 text-center">' + srDeltaTxt(delta ? delta[k] : null) + '</td></tr>';
            }).join('');
            return '<div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-[10px] uppercase text-gray-400 border-b-2 border-gray-200 dark:border-gray-600">'
                + '<th class="px-2 py-1">#</th><th class="px-2 py-1 text-left">Équipe</th><th class="px-2 py-1">MJ</th><th class="px-2 py-1">Pts</th><th class="px-2 py-1">Diff</th><th class="px-2 py-1">Év.</th>'
                + '</tr></thead><tbody>' + trs + '</tbody></table></div>';
        }

        // Graphique de position des Lynx au fil des mois (SVG)
        function srPosChartSVG(snaps, teamCount, playoffSpots) {
            const n = snaps.length;
            if (!n) return '';
            const W = 680, H = 190, L = 46, R = 640, T = 24, B = 150;
            const x = (i) => n === 1 ? (L + R) / 2 : L + i * ((R - L) / (n - 1));
            const y = (p) => T + ((p - 1) / Math.max(1, teamCount - 1)) * (B - T);
            const pts = snaps.map((s, i) => (s.pos ? x(i) + ',' + y(s.pos) : null)).filter(Boolean).join(' ');
            const lineY = (p, color, lab) => '<line x1="' + L + '" y1="' + y(p) + '" x2="' + R + '" y2="' + y(p) + '" stroke="' + color + '" stroke-width="1" stroke-dasharray="5 4" opacity="0.6"/>'
                + '<text x="' + (L - 6) + '" y="' + (y(p) + 4) + '" font-size="10" fill="' + color + '" text-anchor="end" font-weight="700">' + lab + '</text>';
            let g = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="w-full" style="max-height:220px">';
            g += lineY(1, '#9CA3AF', '1re');
            if (playoffSpots && playoffSpots < teamCount) g += lineY(playoffSpots, '#F59E0B', playoffSpots + 'e');
            g += '<polyline points="' + pts + '" fill="none" stroke="#D90429" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>';
            snaps.forEach((s, i) => {
                if (!s.pos) return;
                g += '<circle cx="' + x(i) + '" cy="' + y(s.pos) + '" r="5" fill="#D90429" stroke="#fff" stroke-width="2"/>';
                g += '<text x="' + x(i) + '" y="' + (y(s.pos) - 11) + '" font-size="12" font-weight="900" fill="#D90429" text-anchor="middle">' + s.pos + '</text>';
                g += '<text x="' + x(i) + '" y="' + (B + 22) + '" font-size="10" fill="#9CA3AF" text-anchor="middle" font-weight="700">' + srMonthShort(s.key) + '</text>';
            });
            g += '</svg>';
            return g;
        }

        // Radar 6 axes relatif à la ligue (SVG) — valeurs 0..1 calculées côté appelant
        function srRadarSVG(vals, labels, avg) {
            const C = 120, R0 = 86, N = vals.length;
            const pt = (i, v) => { const a = -Math.PI / 2 + i * 2 * Math.PI / N; return [C + Math.cos(a) * R0 * v, C + Math.sin(a) * R0 * v]; };
            const poly = (arr, stroke, fill, dash) => {
                const p = arr.map((v, i) => pt(i, Math.max(0.04, v)).map(z => z.toFixed(1)).join(',')).join(' ');
                return '<polygon points="' + p + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="2.5" stroke-linejoin="round"' + (dash ? ' stroke-dasharray="5 4"' : '') + '/>';
            };
            let g = '<svg viewBox="0 0 240 250" class="mx-auto" style="max-width:300px">';
            for (let ring = 1; ring <= 4; ring++) {
                const p = vals.map((_, i) => pt(i, ring / 4).map(z => z.toFixed(1)).join(',')).join(' ');
                g += '<polygon points="' + p + '" fill="none" stroke="rgba(156,163,175,0.35)" stroke-width="1"/>';
            }
            vals.forEach((_, i) => { const [ex, ey] = pt(i, 1); g += '<line x1="' + C + '" y1="' + C + '" x2="' + ex.toFixed(1) + '" y2="' + ey.toFixed(1) + '" stroke="rgba(156,163,175,0.35)" stroke-width="1"/>'; });
            g += poly(avg || vals.map(() => 0.5), '#9CA3AF', 'rgba(156,163,175,0.10)', true);
            g += poly(vals, '#D90429', 'rgba(217,4,41,0.30)');
            vals.forEach((v, i) => {
                const a = -Math.PI / 2 + i * 2 * Math.PI / N;
                const lx = C + Math.cos(a) * (R0 + 18), ly = C + Math.sin(a) * (R0 + 16);
                g += '<text x="' + lx.toFixed(1) + '" y="' + (ly + 4).toFixed(1) + '" font-size="10" font-weight="900" fill="#6B7280" text-anchor="middle">' + labels[i] + '</text>';
            });
            g += '</svg>';
            return g;
        }

        // ============================ ONGLET GÉNÉRAL ============================
        async function srRenderGeneral(C) {
            const { played, months, effKey, snaps, teamCount, playoffSpots, reps } = C;
            const idx = months.indexOf(effKey);
            const snap = snaps[idx] || snaps[snaps.length - 1];
            const prevSnap = idx > 0 ? snaps[idx - 1] : null;
            const delta = srDeltaMap(prevSnap ? prevSnap.rows : null, snap.rows);
            const lynx = snap.rows.find(r => srIsLynx(r.team)) || null;
            const lynxKey = lynx ? normalize(lynx.team) : '';
            const cur = snap.rows.find(r => normalize(r.team) === lynxKey);
            const curPos = lynxKey ? srPosOf(snap.rows, lynxKey) : null;
            const prevPos = prevSnap && lynxKey ? srPosOf(prevSnap.rows, lynxKey) : null;

            // Progression de la saison
            const totalM = played.length + C.upcoming.length;
            const pct = totalM ? Math.round(played.length / totalM * 100) : 0;

            // Progression / chute du mois (sur les équipes présentes aux deux snapshots)
            let upT = null, dnT = null;
            Object.entries(delta).forEach(([k, d]) => {
                if (!upT || d > upT.d) { const r = snap.rows.find(x => normalize(x.team) === k); if (r) upT = { team: r.team, d }; }
                if (!dnT || d < dnT.d) { const r = snap.rows.find(x => normalize(x.team) === k); if (r) dnT = { team: r.team, d }; }
            });

            // Changements notables dans le top 5
            let top5Txt = '<p class="text-sm text-gray-500 dark:text-gray-400">Aucun changement dans le top 5 ce mois-ci.</p>';
            if (prevSnap) {
                const top5 = snap.rows.slice(0, 5).map(r => normalize(r.team));
                const top5p = prevSnap.rows.slice(0, 5).map(r => normalize(r.team));
                const ent = top5.filter(k => !top5p.includes(k)).map(k => (snap.rows.find(r => normalize(r.team) === k) || {}).team);
                const srt = top5p.filter(k => !top5.includes(k)).map(k => (prevSnap.rows.find(r => normalize(r.team) === k) || {}).team);
                if (ent.length || srt.length) {
                    top5Txt = '<div class="text-sm space-y-1">'
                        + (ent.length ? '<p>🟢 <b>Entrent dans le top 5 :</b> ' + ent.map(srEsc).join(', ') + '</p>' : '')
                        + (srt.length ? '<p>🔴 <b>Sortent du top 5 :</b> ' + srt.map(srEsc).join(', ') + '</p>' : '') + '</div>';
                }
            }

            // Titres du mois (stats du mois seulement)
            const mr = srMonthRankSummary(played, effKey);
            const best = mr.rows[0] || null;
            const att = [...mr.rows].sort((a, b) => b.bp - a.bp)[0] || null;
            const def = [...mr.rows].filter(r => r.mj > 0).sort((a, b) => a.bc - b.bc)[0] || null;
            const big = mr.ms.length ? (() => { let b = null; mr.ms.forEach(m => { const d = Math.abs((Number(m.scoreHome) || 0) - (Number(m.scoreAway) || 0)); if (!b || d > b.d) b = { d, m }; }); return b; })() : null;

            // Joueurs du mois (déroulés) + gardiens (import Admin)
            const ms2 = srMonthStats(reps, effKey);
            const topP = ms2.players.slice(0, 5);
            let gkRows = [];
            try { gkRows = (leagueGoalies || []).filter(g => g.season === activeSeason).sort((a, b) => (Number(b.pct) || 0) - (Number(a.pct) || 0)).slice(0, 5); } catch (e) { gkRows = []; }

            // Récap du mois précédent + évolution vs mois N-1
            let recapHtml = '<p class="text-sm text-gray-500 dark:text-gray-400">C’est le premier mois de matchs de la saison.</p>';
            if (idx > 0) {
                const prevKey = months[idx - 1];
                const mp = srMonthRankSummary(played, prevKey);
                const mp2 = idx > 1 ? srMonthRankSummary(played, months[idx - 2]) : null;
                const ptsOf = (rows, k) => { const r = rows.find(x => normalize(x.team) === k); return r ? r.pts : 0; };
                const top3 = mp.rows.slice(0, 3).map(r => {
                    const d = mp2 ? r.pts - ptsOf(mp2.rows, normalize(r.team)) : null;
                    return '<li class="flex items-center justify-between gap-2"><span>' + srEsc(r.team) + '</span><span class="font-black whitespace-nowrap">' + r.pts + ' pts'
                        + (d != null && d !== 0 ? ' <span class="' + (d > 0 ? 'text-green-500' : 'text-red-500') + '">(' + (d > 0 ? '+' : '') + d + ' vs ' + srMonthShort(months[idx - 2]) + ')</span>' : '') + '</span></li>';
                }).join('') || '<li>Aucun match archivé ce mois-là.</li>';
                const pms = srMonthStats(reps, prevKey);
                const pTop = pms.players[0];
                recapHtml = '<div class="grid md:grid-cols-2 gap-4 text-sm">'
                    + '<div><p class="font-bold mb-1">Classement du mois (' + srMonthLbl(prevKey) + ') :</p><ul class="space-y-1">' + top3 + '</ul></div>'
                    + '<div><p class="font-bold mb-1">À retenir :</p>'
                    + '<p>🥇 Meilleur joueur : <b>' + (pTop ? srEsc(pTop.name) + ' (' + pTop.pts + ' pts, ' + srEsc(pTop.team) + ')' : 'données de déroulés insuffisantes') + '</b></p>'
                    + (mp.rows[0] ? '<p>🔥 Équipe du mois : <b>' + srEsc(mp.rows[0].team) + '</b> (' + mp.rows[0].pts + ' pts en ' + mp.rows[0].mj + ' matchs)</p>' : '')
                    + '<p>🏒 Lynx : ' + (() => { const lm = mp.ms.filter(m => srIsLynx(m.homeTeam) || srIsLynx(m.awayTeam)); let p2 = 0; lm.forEach(m => { const h = srIsLynx(m.homeTeam); const gf = h ? Number(m.scoreHome) || 0 : Number(m.scoreAway) || 0, ga = h ? Number(m.scoreAway) || 0 : Number(m.scoreHome) || 0; p2 += matchPoints(gf, ga, m.isProl); }); return lm.length + ' match(s), ' + p2 + ' pts'; })() + '</p>'
                    + '</div></div>';
            }

            const chipLbl = C.view === 'now' ? 'à l’instant T' : srMonthLbl(effKey);
            let html = '';
            html += '<h3 class="text-xs font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">🏁 La saison ' + activeSeason + ' — tout cumulé depuis le début</h3>';
            html += '<div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">'
                + srBig(pct + ' %', 'saison jouée · ' + played.length + '/' + totalM + ' matchs')
                + srBig(totalM - played.length, 'matchs restants', 'text-gray-800 dark:text-gray-100')
                + srBig(curPos != null ? curPos : '—', 'place des Lynx' + (prevPos && curPos && prevPos !== curPos ? (curPos < prevPos ? ' (▲' + (prevPos - curPos) + ')' : ' (▼' + (curPos - prevPos) + ')') : ''))
                + srBig(cur ? cur.pts : '—', 'points des Lynx' + (cur ? ' en ' + cur.mj + ' mj' : ''));
            html += '</div>';
            html += '<div class="bg-white dark:bg-gray-800 rounded-2xl shadow p-4 mb-3"><div class="flex justify-between text-xs font-bold text-gray-500 mb-1"><span>Début de saison</span><span>' + pct + ' %</span><span>Fin de saison régulière</span></div>'
                + '<div class="h-4 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden"><div class="h-full bg-lynx-red rounded-full" style="width:' + pct + '%"></div></div></div>';
            // v2.47 : bandeau « le mois » bien séparé du cumul saison
            const curM = srMonthRankSummary(played, effKey);
            const lxM = curM.rows.find(r => srIsLynx(r.team)) || null;
            const prevKeyM = idx > 0 ? months[idx - 1] : null;
            const lxPrevM = prevKeyM ? (srMonthRankSummary(played, prevKeyM).rows.find(r => srIsLynx(r.team)) || null) : null;
            const dm = (lxM && lxPrevM) ? lxM.pts - lxPrevM.pts : null;
            const hotM = ms2.players[0] || null;
            html += '<h3 class="text-xs font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">📅 ' + (effKey === srMKey(new Date()) ? 'Le mois en cours —' : 'Le mois de') + ' ' + srMonthLbl(effKey) + '</h3>';
            html += '<div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">'
                + srBig(lxM ? lxM.pts : '—', 'points des Lynx ce mois' + (lxM ? ' en ' + lxM.mj + ' match' + (lxM.mj > 1 ? 's' : '') : ''), dm != null && dm > 0 ? 'text-green-600' : dm != null && dm < 0 ? 'text-red-600' : 'text-lynx-red')
                + srBig(curM.ms.length, 'matchs de ligue ce mois', 'text-gray-800 dark:text-gray-100')
                + srBig(best ? best.pts + ' pts' : '—', 'équipe du mois' + (best ? ' : ' + best.team : ''), 'text-gray-800 dark:text-gray-100')
                + srBig(hotM ? hotM.g + ' b · ' + hotM.pts + ' pts' : '—', 'joueur du mois' + (hotM ? ' : ' + hotM.name : ''), 'text-gray-800 dark:text-gray-100');
            html += '</div>';

            html += '<div class="grid lg:grid-cols-2 gap-4">';
            html += srCard('🏆', 'Classement — cumulé ' + chipLbl + ' <span class="normal-case font-normal">(Év. = évolution vs ' + (prevSnap ? srMonthLbl(prevSnap.key) : '—') + ')</span>', srRankTable(snap.rows, delta, lynxKey));
            html += srCard('📈', 'Mouvements du mois',
                '<div class="grid grid-cols-2 gap-3 text-center">'
                + '<div class="rounded-xl p-3 bg-green-50 dark:bg-green-900/20"><div class="text-2xl">🚀</div><div class="font-black text-sm mt-1">' + (upT ? srEsc(upT.team) : '—') + '</div><div class="text-xs text-gray-500">' + (upT && upT.d > 0 ? '+' + upT.d + ' place' + (upT.d > 1 ? 's' : '') : '—') + '</div></div>'
                + '<div class="rounded-xl p-3 bg-red-50 dark:bg-red-900/20"><div class="text-2xl">🪂</div><div class="font-black text-sm mt-1">' + (dnT && dnT.d < 0 ? srEsc(dnT.team) : '—') + '</div><div class="text-xs text-gray-500">' + (dnT && dnT.d < 0 ? dnT.d + ' place' + (dnT.d < -1 ? 's' : '') : '—') + '</div></div>'
                + '</div><div class="mt-3">' + top5Txt + '</div>');
            html += srCard('🏅', 'Titres du mois — ' + chipLbl,
                '<ul class="text-sm space-y-2">'
                + '<li>🔥 <b>Équipe du mois :</b> ' + (best ? srEsc(best.team) + ' (' + best.pts + ' pts en ' + best.mj + ' matchs)' : '—') + '</li>'
                + '<li>🎯 <b>Meilleure attaque :</b> ' + (att ? srEsc(att.team) + ' (' + att.bp + ' buts)' : '—') + '</li>'
                + '<li>🛡️ <b>Meilleure défense :</b> ' + (def ? srEsc(def.team) + ' (' + def.bc + ' buts encaissés)' : '—') + '</li>'
                + (big ? '<li>💥 <b>Plus large victoire :</b> ' + srEsc(big.m.homeTeam) + ' ' + big.m.scoreHome + ' – ' + big.m.scoreAway + ' ' + srEsc(big.m.awayTeam) + ' (' + big.d + ' buts d’écart, le ' + srEsc(big.m.date) + ')</li>' : '')
                + '</ul>');
            html += srCard('🥊', 'La série en cours — cumulé ' + chipLbl,
                snap.rows.map(r => { const st = srStreak(played, r.team); return st && st.r >= 3 ? '<p class="text-sm">' + (st.c === 'V' ? '🟢' : st.c === 'D' ? '🔴' : '⚪') + ' <b>' + srEsc(r.team) + '</b> : ' + st.r + ' ' + (st.c === 'V' ? 'victoires' : st.c === 'D' ? 'défaites' : 'sans défaite') + ' de suite</p>' : ''; }).filter(Boolean).join('') || '<p class="text-sm text-gray-500">Aucune série de 3 ou plus en cours.</p>');
            html += '</div>';

            html += '<div class="grid lg:grid-cols-2 gap-4 mt-4">';
            const plHtml = topP.length ? '<ol class="text-sm space-y-1">' + topP.map((p, i) => '<li class="flex justify-between gap-2"><span>' + (i + 1) + '. <b>' + srEsc(p.name) + '</b> <span class="text-gray-400">(' + srEsc(p.team) + ')</span></span><span class="whitespace-nowrap font-bold">' + p.g + ' b · ' + p.a + ' a · ' + p.pts + ' pts</span></li>').join('') + '</ol>'
                + (ms2.duos[0] ? '<p class="text-xs text-gray-500 mt-2">🤝 Meilleur duo du mois : ' + srEsc(ms2.duos[0].label) + ' (' + ms2.duos[0].n + 'x)</p>' : '')
                : '<p class="text-sm text-gray-500">Aucun déroulé archivé ce mois-là — lance le collecteur pour récupérer les matchs manquants.</p>';
            html += srCard('🥇', 'Top 5 joueurs du mois (déroulés archivés)', plHtml);
            const gkHtml = gkRows.length ? '<ol class="text-sm space-y-1">' + gkRows.map((g, i) => '<li class="flex justify-between gap-2"><span>' + (i + 1) + '. <b>' + srEsc(g.name) + '</b> <span class="text-gray-400">(' + srEsc(g.team || '?') + ')</span></span><span class="whitespace-nowrap font-bold">' + (g.pct != null ? Number(g.pct).toFixed(1).replace('.', ',') + ' % d’arrêts' : '') + (g.moy != null ? ' · ' + Number(g.moy).toFixed(2).replace('.', ',') + ' but/match' : '') + '</span></li>').join('') + '</ol>'
                : '<p class="text-sm text-gray-500">Gardiens non importés — passe par l’Admin → Import FFHG (onglet gardiens) pour alimenter cette liste.</p>';
            html += srCard('🧤', 'Top 5 gardiens (saison — import Admin)', gkHtml);
            html += '</div>';

            // v2.45 : équipe de la semaine + buteur en feu du mois
            const hot = srHotPlayers(ms2, 3);
            const hotHtml = hot.length ? hot.map((p, i) => '<p class="text-sm' + (i === 0 ? ' text-base' : '') + '">'
                + (i === 0 ? '🔥 ' : '<span class="text-gray-400">' + (i + 1) + '.</span> ')
                + '<b>' + srEsc(p.name) + '</b> <span class="text-gray-400">(' + srEsc(p.team) + ')</span> — '
                + p.g + ' but' + (p.g > 1 ? 's' : '') + ' ce mois, dont <b class="text-lynx-red">' + p.last7 + '</b> sur les 7 derniers jours</p>').join('')
                : '<p class="text-sm text-gray-500">Aucun but archivé ce mois-ci — le collecteur de déroulés remplira cette carte.</p>';
            const wks = srWeekTeams(played, effKey);
            const wkHtml = wks.length ? wks.map((w, i) => {
                const isL = srIsLynx(w.team || '');
                const lastW = i === wks.length - 1;
                return '<p class="text-sm' + (isL ? ' font-bold' : '') + '"><span class="text-gray-500">Semaine du ' + srDayFr(w.start) + ' au ' + srDayFr(w.end) + ' :</span> '
                    + (isL ? '🦊 ' : '') + '<b>' + srEsc(w.team || '—') + '</b> <span class="text-gray-500">(' + w.mj + ' match' + (w.mj > 1 ? 's' : '') + ', ' + w.pts + ' pts)</span>'
                    + (lastW ? ' <span class="text-[10px] uppercase font-black text-lynx-red">← en cours</span>' : '') + '</p>';
            }).join('') : '<p class="text-sm text-gray-500">Aucun match au calendrier ce mois-ci.</p>';
            html += '<div class="grid lg:grid-cols-2 gap-4 mt-4">';
            html += srCard('📅', 'Équipe de la semaine — ' + chipLbl, wkHtml);
            html += srCard('🔥', 'Buteur en feu du mois — ' + chipLbl, hotHtml);
            html += '</div>';

            html += '<div class="mt-4">' + srCard('🗓️', 'Récap du mois précédent — et évolution vs celui d’avant', recapHtml) + '</div>';
            return html;
        }

        // ============================ ONGLET LYNX ============================
        async function srRenderLynx(C) {
            const { played, upcoming, months, effKey, snaps, teamCount, playoffSpots, reps } = C;
            const idx = months.indexOf(effKey);
            const snap = snaps[idx] || snaps[snaps.length - 1];
            const lynx = snap.rows.find(r => srIsLynx(r.team)) || null;
            if (!lynx) return '<p class="text-sm text-gray-500">Les Lynx n’apparaissent pas encore dans les matchs de la saison.</p>';
            const lynxKey = normalize(lynx.team);
            const expG = Math.max(1, (teamCount - 1) * 2);
            const rem = Math.max(0, expG - lynx.mj);
            const form = srForm(played, lynx.team, 5);
            const streak = srStreak(played, lynx.team);
            const big = srBiggest(played, lynx.team);
            const de = srDomExt(played, lynx.team);
            const remHome = upcoming.filter(m => normalize(m.homeTeam) === lynxKey).length;
            const remAway = upcoming.filter(m => normalize(m.awayTeam) === lynxKey).length;

            // Magic numbers (formule du module 23 : points max de l'équipe de coupure - points Lynx + 1)
            const sorted = [...snap.rows].sort((a, b) => b.pts - a.pts);
            const magicOf = (n) => (sorted[n] ? sorted[n].pts + (expG - sorted[n].mj) * 3 - lynx.pts + 1 : null);
            const mnTop4 = magicOf(4), mnPO = magicOf(playoffSpots);
            const mnBlock = (lab, mn, done) => mn == null ? '' : (mn <= 0
                ? '<div class="text-center flex-1"><div class="text-green-500 font-black text-xl">✅ ' + done + '</div></div>'
                : '<div class="text-center flex-1"><div class="text-4xl font-black text-lynx-red">' + mn + '</div><div class="text-[10px] uppercase font-bold text-gray-500 mt-1">' + lab + '</div>'
                + '<div class="text-[11px] text-gray-400 mt-1">≈ ' + Math.ceil(mn / 3) + ' victoire' + (Math.ceil(mn / 3) > 1 ? 's' : '') + ' · reste ' + rem + ' match' + (rem > 1 ? 's' : '') + '</div></div>');

            // Place min / max atteignable (calcul rapide, sans départages)
            const maxPtsL = lynx.pts + rem * 3;
            const minPlace = 1 + snap.rows.filter(r => normalize(r.team) !== lynxKey && r.pts > maxPtsL).length;
            const maxPlace = 1 + snap.rows.filter(r => normalize(r.team) !== lynxKey && (r.pts + Math.max(0, expG - r.mj) * 3) > lynx.pts).length;

            // Classement projeté fin de saison (rythme de points actuel)
            const proj = snap.rows.map(r => ({ ...r, rem2: Math.max(0, expG - r.mj), proj: r.pts + Math.max(0, expG - r.mj) * (r.mj > 0 ? r.pts / r.mj : 0) }))
                .sort((a, b) => b.proj - a.proj || b.pts - a.pts);
            const projPos = proj.findIndex(r => normalize(r.team) === lynxKey) + 1;
            const curPos = srPosOf(snap.rows, lynxKey);
            const projRows = proj.map((r, i) => {
                const isL = normalize(r.team) === lynxKey;
                const p0 = srPosOf(snap.rows, normalize(r.team));
                const d = p0 - (i + 1);
                return '<tr class="' + (isL ? 'bg-red-50 dark:bg-red-900/20 font-black' : '') + ' border-b border-gray-100 dark:border-gray-700/50">'
                    + '<td class="px-2 py-1.5 text-center">' + (i + 1) + '</td><td class="px-2 py-1.5">' + srEsc(r.team) + '</td>'
                    + '<td class="px-2 py-1.5 text-center">' + r.pts + '</td><td class="px-2 py-1.5 text-center font-black">' + Math.round(r.proj) + '</td>'
                    + '<td class="px-2 py-1.5 text-center">' + (d > 0 ? '<span class="text-green-500">▲' + d + '</span>' : d < 0 ? '<span class="text-red-500">▼' + (-d) + '</span>' : '·') + '</td></tr>';
            }).join('');

            // Joueurs & gardiens
            let plLynx = [];
            try { const pls = await playerLiveStats(); const t = pls && pls.teams[lynxKey]; if (t) plLynx = t.players.slice(0, 4); } catch (e) {}
            let gks = [];
            try { gks = (leagueGoalies || []).filter(g => g.season === activeSeason && normalize(g.team || '') === lynxKey); } catch (e) {}
            let gkTop = [];
            try { gkTop = (leagueGoalies || []).filter(g => g.season === activeSeason).sort((a, b) => (Number(b.pct) || 0) - (Number(a.pct) || 0)).slice(0, 3); } catch (e) {}

            // Stats du mois depuis les déroulés
            const ms2 = srMonthStats(reps, effKey);
            const lx = ms2.lynx;

            // Prévisions du mois, validées par les résultats
            const monthMs = played.concat(upcoming).filter(m => srMKey(new Date(srTsOf(m))) === effKey).sort((a, b) => srTsOf(a) - srTsOf(b));
            let preds = [];
            if (typeof getMatchPredInfo === 'function') {
                preds = monthMs.map(m => { let p = null; try { p = getMatchPredInfo(m); } catch (e) {} return { m, p }; });
            }
            const done = preds.filter(x => x.p && isMatchFinished(x.m));
            const okN = done.filter(x => x.p.right).length;
            const exN = done.filter(x => x.p.exact).length;
            const predRows = preds.map(({ m, p }) => {
                const d = srEsc(m.date);
                const sc = isMatchFinished(m) ? '<b>' + m.scoreHome + ' – ' + m.scoreAway + '</b>' + (m.isProl ? ' <span class="text-[10px] text-gray-400">ap</span>' : '') : '<span class="text-gray-400">à venir</span>';
                const pr = p && p.s ? p.s[0] + ' – ' + p.s[1] + (p.draw ? ' ap' : '') : '—';
                const ico = !isMatchFinished(m) ? '⏳' : !p ? '❓' : p.exact ? '🎯' : p.right ? '✅' : '❌';
                const cls = !isMatchFinished(m) ? '' : !p ? '' : p.exact ? 'bg-green-50 dark:bg-green-900/20' : p.right ? 'bg-green-50/50 dark:bg-green-900/10' : 'bg-red-50 dark:bg-red-900/20';
                return '<tr class="' + cls + ' border-b border-gray-100 dark:border-gray-700/50"><td class="px-2 py-1.5 whitespace-nowrap">' + d + '</td>'
                    + '<td class="px-2 py-1.5">' + srEsc(m.homeTeam) + ' <span class="text-gray-400">–</span> ' + srEsc(m.awayTeam) + '</td>'
                    + '<td class="px-2 py-1.5 text-center whitespace-nowrap">' + sc + '</td><td class="px-2 py-1.5 text-center whitespace-nowrap">' + pr + '</td>'
                    + '<td class="px-2 py-1.5 text-center">' + ico + '</td></tr>';
            }).join('');

            // Radar : axes relatif à la ligue sur le classement cumulé
            const stats = snap.rows.map(r => {
                const f5 = srForm(played, r.team, 5).reduce((s2, x) => s2 + matchPoints(x.gf, x.ga, x.res === 'Vp' || x.res === 'Dp'), 0);
                const dxe = srDomExt(played, r.team);
                return { k: normalize(r.team), att: r.bp / Math.max(1, r.mj), def: r.bc / Math.max(1, r.mj), form: f5, dom: dxe.h.m ? dxe.h.pts / dxe.h.m : 0, ext: dxe.a.m ? dxe.a.pts / dxe.a.m : 0, diff: (r.bp - r.bc) / Math.max(1, r.mj) };
            });
            const axisRaw = (k2, f) => { const s = stats.find(x => x.k === k2); return s ? f(s) : 0; };
            const normArr = ['att', 'def', 'form', 'dom', 'ext', 'diff'].map(f => {
                const vs = stats.map(s => s[f]);
                const mn2 = Math.min(...vs), mx2 = Math.max(...vs);
                return (k2) => { const v = axisRaw(k2, (s) => s[f]); return mx2 - mn2 < 1e-9 ? 0.5 : (v - mn2) / (mx2 - mn2); };
            });
            const nrmDef = (f) => { const vs = stats.map(s => s[f]); const mn2 = Math.min(...vs), mx2 = Math.max(...vs); return mx2 - mn2 < 1e-9 ? 0.5 : (v) => 1 - ((v - mn2) / (mx2 - mn2)); };
            const lynxVals = [normArr[0](lynxKey), nrmDef('def')(axisRaw(lynxKey, (s) => s.def)), normArr[2](lynxKey), normArr[3](lynxKey), normArr[4](lynxKey), normArr[5](lynxKey)];
            const axisAvg = (fn) => { let s2 = 0; snap.rows.forEach(r => { s2 += fn(normalize(r.team)); }); return s2 / Math.max(1, snap.rows.length); };
            const avgVals = [axisAvg(normArr[0]), axisAvg((k2) => nrmDef('def')(axisRaw(k2, (s) => s.def))), axisAvg(normArr[2]), axisAvg(normArr[3]), axisAvg(normArr[4]), axisAvg(normArr[5])];
            

            // v2.47 : deux bandeaux bien séparés — LE MOIS choisi, puis LA SAISON
            const isCurM = effKey === srMKey(new Date());
            const curM = srMonthRankSummary(played, effKey);
            const lxM = curM.rows.find(r => srIsLynx(r.team)) || null;
            const prevKeyM = idx > 0 ? months[idx - 1] : null;
            const lxPrevM = prevKeyM ? (srMonthRankSummary(played, prevKeyM).rows.find(r => srIsLynx(r.team)) || null) : null;
            const dm = (lxM && lxPrevM) ? lxM.pts - lxPrevM.pts : null;
            const bl = lxM ? srMonthBilan(played, lxM.team, effKey) : null;
            const pSaison = Math.round(lynx.mj / expG * 100);

            let html = '';
            html += '<h3 class="text-xs font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">📅 ' + (isCurM ? 'Le mois en cours —' : 'Le mois de') + ' ' + srMonthLbl(effKey)
                + (dm != null ? ' · ' + (dm > 0 ? '↗ mieux que ' : dm < 0 ? '↘ moins bien que ' : '= comme ') + srMonthShort(prevKeyM) : '') + '</h3>';
            html += '<div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">'
                + srBig(lxM ? lxM.pts : '—', 'points pris ce mois' + (lxM ? ' en ' + lxM.mj + ' match' + (lxM.mj > 1 ? 's' : '') : ''), dm != null && dm > 0 ? 'text-green-600' : dm != null && dm < 0 ? 'text-red-600' : 'text-lynx-red')
                + srBig(bl ? (bl.v + bl.vp) + 'V · ' + bl.n + 'N · ' + (bl.d + bl.dp) + 'D' : '—', 'bilan du mois')
                + srBig(bl ? bl.gf + ' – ' + bl.ga : '—', 'buts du mois (pour – contre)')
                + srBig(lxPrevM ? lxPrevM.pts + ' pts' : '—', 'le mois d’avant' + (prevKeyM ? ' (' + srMonthShort(prevKeyM) + ')' : ''));
            html += '</div>';
            html += '<h3 class="text-xs font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">🏁 La saison ' + activeSeason + ' — tout cumulé depuis le début</h3>';
            html += '<div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">'
                + srBig(lynx.pts, 'points en ' + lynx.mj + ' matchs')
                + srBig(curPos != null ? curPos + (projPos && projPos !== curPos ? ' <span class="text-base text-gray-400">→ ' + projPos + 'ᵉ proj.</span>' : '') : '', 'place actuelle')
                + srBig(rem, 'matchs restants (sur ' + expG + ') · ' + pSaison + ' % joué', 'text-gray-800 dark:text-gray-100')
                + srBig(streak ? streak.r + ' ' + (streak.c === 'V' ? '🟢' : streak.c === 'D' ? '🔴' : '⚪') : '—', 'série en cours');
            html += '</div>';

            html += '<div class="grid lg:grid-cols-2 gap-4">';
            html += srCard('📊', 'Position des Lynx — mois par mois', srPosChartSVG(snaps, teamCount, playoffSpots)
                + '<div class="flex flex-wrap gap-1 mt-2">' + snaps.map(s => '<span class="text-[10px] px-2 py-1 rounded-lg bg-gray-100 dark:bg-gray-700 font-bold">' + srMonthShort(s.key) + ' : ' + (s.pos || '—') + '<span class="text-gray-400"> · ' + s.pts + ' pts</span></span>').join('') + '</div>');
            html += srCard('🎯', 'Magic numbers — à X matchs de la fin',
                '<div class="flex gap-2 items-stretch">' + mnBlock('pts devant la 5ᵉ place (top 4)', mnTop4, 'Top 4 assuré !') + mnBlock('pts devant la ' + (playoffSpots + 1) + 'ᵉ place (playoffs)', mnPO, 'Playoffs assuré !') + '</div>'
                + '<p class="text-xs text-gray-500 mt-3 text-center">Places <b class="text-green-600">' + minPlace + '</b> à <b class="text-red-600">' + maxPlace + '</b> encore atteignables (calcul rapide, hors départages).</p>');
            html += '</div>';

            html += '<div class="grid lg:grid-cols-2 gap-4 mt-4">';
            html += srCard('🔮', 'Classement projeté fin de saison (rythme de points actuel)',
                '<div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-[10px] uppercase text-gray-400 border-b-2 border-gray-200 dark:border-gray-600"><th class="px-2 py-1">#</th><th class="px-2 py-1 text-left">Équipe</th><th class="px-2 py-1">Pts</th><th class="px-2 py-1">Proj.</th><th class="px-2 py-1">Év.</th></tr></thead><tbody>' + projRows + '</tbody></table></div>'
                + '<p class="text-[11px] text-gray-400 mt-2">Projection simple : rythme de points actuel gardé sur les matchs restants. Le modèle complet reste dans l’onglet Prono.</p>');
            html += srCard('🕸️', 'Radar de l’équipe — relatif à la ligue', srRadarSVG(lynxVals, ['ATQ', 'DÉF', 'FORME', 'DOM', 'EXT', 'DIFF'], avgVals)
                + '<p class="text-xs text-gray-500 text-center mt-1">Rouge : Lynx · Gris : moyenne de la ligue. 100 % = meilleur de la ligue sur l’axe (défense inversée).</p>');
            html += '</div>';

            const formHtml = form.length ? '<div class="flex flex-wrap gap-2 items-center">' + form.map(f => '<div class="text-center">' + srBadge(f.res) + '<div class="text-[10px] text-gray-400 mt-1">' + f.gf + '–' + f.ga + '</div></div>').join('') + '</div>'
                + '<p class="text-xs text-gray-500 mt-2">' + form.map(f => (f.home ? 'vs' : '@') + ' ' + srEsc(f.opp)).join(' · ') + '</p>' : '<p class="text-sm text-gray-500">Aucun match joué.</p>';
            html += '<div class="grid lg:grid-cols-3 gap-4 mt-4">';
            html += srCard('📈', 'La forme — 5 derniers', formHtml);
            html += srCard('💥', 'Records de la saison',
                '<ul class="text-sm space-y-2">'
                + (big.bw ? '<li>✅ <b>Plus large victoire :</b> ' + big.bw.gf + '–' + big.bw.ga + ' ' + (big.bw.home ? 'vs' : '@') + ' ' + srEsc(big.bw.opp) + ' <span class="text-gray-400">(' + srEsc(big.bw.date) + ')</span></li>' : '')
                + (big.bl ? '<li>❌ <b>Plus lourde défaite :</b> ' + big.bl.gf + '–' + big.bl.ga + ' ' + (big.bl.home ? 'vs' : '@') + ' ' + srEsc(big.bl.opp) + ' <span class="text-gray-400">(' + srEsc(big.bl.date) + ')</span></li>' : '')
                + '</ul>');
            html += srCard('🏠', 'Domicile / Extérieur',
                '<div class="grid grid-cols-2 gap-3 text-center text-sm">'
                + '<div class="rounded-xl p-3 bg-gray-50 dark:bg-gray-700/40"><div class="text-2xl mb-1">🏠</div><div class="font-black">' + de.h.m + ' matchs</div><div class="text-xs text-gray-500">' + de.h.pts + ' pts · ' + srF1(de.h.m ? de.h.pts / de.h.m : 0) + '/match</div><div class="text-[11px] text-gray-400 mt-1">' + remHome + ' à venir</div></div>'
                + '<div class="rounded-xl p-3 bg-gray-50 dark:bg-gray-700/40"><div class="text-2xl mb-1">✈️</div><div class="font-black">' + de.a.m + ' matchs</div><div class="text-xs text-gray-500">' + de.a.pts + ' pts · ' + srF1(de.a.m ? de.a.pts / de.a.m : 0) + '/match</div><div class="text-[11px] text-gray-400 mt-1">' + remAway + ' à venir</div></div>'
                + '</div>');
            html += '</div>';

            html += '<div class="grid lg:grid-cols-2 gap-4 mt-4">';
            let plL = plLynx.length ? '<ol class="text-sm space-y-1">' + plLynx.map((p, i) => '<li class="flex justify-between gap-2"><span>' + (i + 1) + '. <b>' + srEsc(p.name) + '</b></span><span class="whitespace-nowrap font-bold">' + p.g + ' b · ' + p.a + ' a · ' + p.pts + ' pts <span class="' + (p.form5 > p.prev5 ? 'text-green-500' : p.form5 < p.prev5 ? 'text-red-500' : 'text-gray-400') + '">🔥' + p.form5 + '</span></span></li>').join('') + '</ol>'
                + '<p class="text-[11px] text-gray-400 mt-2">🔥 = points sur les 5 derniers matchs archivés.</p>'
                : '<p class="text-sm text-gray-500">Statistiques joueurs dispo dès que des déroulés des Lynx sont archivés (collecteur).</p>';
            const hotL = srHotPlayers(ms2, 1)[0];
            if (hotL && normalize(hotL.team) === lynxKey) plL += '<p class="text-sm mt-2 pt-2 border-t border-gray-100 dark:border-gray-700">🔥 <b>Buteur en feu :</b> ' + srEsc(hotL.name) + ' — ' + hotL.g + ' but' + (hotL.g > 1 ? 's' : '') + ' ce mois, dont ' + hotL.last7 + ' sur les 7 derniers jours</p>';
            html += srCard('⭐', 'Top 4 joueurs Lynx (déroulés archivés)', plL);
            const gkL = gks.length ? gks.map(g => '<p class="text-sm">🧤 <b>' + srEsc(g.name) + '</b> · ' + (g.pct != null ? Number(g.pct).toFixed(1).replace('.', ',') + ' % arrêts' : '') + (g.moy != null ? ' · ' + Number(g.moy).toFixed(2).replace('.', ',') + ' but/match' : '') + (g.blan != null ? ' · ' + g.blan + ' blanchissages' : '') + '</p>').join('')
                : (gkTop.length ? '<p class="text-sm text-gray-500 mb-1">Gardiens Lynx non importés — top 3 de la ligue :</p>' + gkTop.map(g => '<p class="text-sm">🧤 <b>' + srEsc(g.name) + '</b> (' + srEsc(g.team || '?') + ') · ' + (g.pct != null ? Number(g.pct).toFixed(1).replace('.', ',') + ' %' : '') + '</p>').join('') : '<p class="text-sm text-gray-500">Gardiens non importés (Admin → Import FFHG).</p>');
            html += srCard('🧤', 'Gardiens', gkL);
            html += '</div>';

            html += '<div class="mt-4">' + srCard('🧮', 'Le mois de ' + srMonthLbl(effKey) + ' — buts, tirs, pénalités (déroulés archivés)',
                '<div class="grid grid-cols-2 md:grid-cols-5 gap-3 text-center">'
                + '<div class="rounded-xl p-3 bg-gray-50 dark:bg-gray-700/40"><div class="text-2xl font-black">' + lx.gFor + '</div><div class="text-[10px] uppercase text-gray-500 font-bold">buts marqués</div></div>'
                + '<div class="rounded-xl p-3 bg-gray-50 dark:bg-gray-700/40"><div class="text-2xl font-black">' + lx.gAg + '</div><div class="text-[10px] uppercase text-gray-500 font-bold">buts encaissés</div></div>'
                + '<div class="rounded-xl p-3 bg-gray-50 dark:bg-gray-700/40"><div class="text-2xl font-black">' + (lx.shots || '—') + '</div><div class="text-[10px] uppercase text-gray-500 font-bold">tirs (déroulés)</div></div>'
                + '<div class="rounded-xl p-3 bg-gray-50 dark:bg-gray-700/40"><div class="text-2xl font-black">' + (lx.penN || '—') + '</div><div class="text-[10px] uppercase text-gray-500 font-bold">pénalités' + (lx.penMin ? ' · ' + lx.penMin + ' min' : '') + '</div></div>'
                + '<div class="rounded-xl p-3 bg-gray-50 dark:bg-gray-700/40"><div class="text-2xl font-black">' + ms2.n + '</div><div class="text-[10px] uppercase text-gray-500 font-bold">déroulés archivés</div></div>'
                + '</div>'
                + (ms2.n === 0 ? '<p class="text-xs text-gray-400 mt-2">Aucun déroulé archivé ce mois-ci : les tirs et pénalités viendront avec la collecte des matchs manquants.</p>' : '')
                + '</div>');

            // v2.48 : la « météo de la forme » — synthèse par tiers de temps depuis les déroulés (module 35)
            if (typeof thAggregate === 'function' && typeof thStory === 'function' && typeof thLeague === 'function') {
                try {
                    const aggT = thAggregate(reps, lynxKey);
                    const stT = thStory(aggT, thLeague(reps));
                    html += '<div class="mt-4">' + srCard('🌡️', 'La météo de la forme — par tiers de temps, toute la saison',
                        '<div class="mb-3">' + stT.badge + '</div>'
                        + '<ul class="text-sm space-y-2">' + stT.phrases.slice(0, 4).map(p => '<li>' + p + '</li>').join('') + '</ul>'
                        + (typeof thSwitch === 'function' ? '<button onclick="thSwitch()" class="mt-3 bg-lynx-red hover:bg-red-700 text-white text-xs font-bold px-3 py-2 rounded-lg transition">⏱️ Ouvrir la heat map complète (tirs, pénalités, mois par mois)</button>' : '')
                        + '</div>');
                } catch (e) {}
            }

            html += '<div class="mt-4">' + srCard('🔮', 'Prévisions du modèle — ' + srMonthLbl(effKey) + ' ' + (done.length ? '(validées : ' + okN + '/' + done.length + ' bon vainqueur' + (exN ? ' · ' + exN + ' score exact 🎯' : '') + ')' : ''),
                preds.length ? '<div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-[10px] uppercase text-gray-400 border-b-2 border-gray-200 dark:border-gray-600"><th class="px-2 py-1 text-left">Date</th><th class="px-2 py-1 text-left">Match</th><th class="px-2 py-1">Score réel</th><th class="px-2 py-1">Prono</th><th class="px-2 py-1">—</th></tr></thead><tbody>' + predRows + '</tbody></table></div>'
                + '<p class="text-[11px] text-gray-400 mt-2">🎯 score exact · ✅ bon vainqueur · ❌ raté · ⏳ à venir. Pronos du modèle Poisson (attaque, défense, forme, dom/ext, absents).</p>'
                : '<p class="text-sm text-gray-500">Aucun match au calendrier pour ce mois.</p>')
                + '</div>';
            return html;
        }

        // ============================ IMAGE RÉCAP DU MOIS ============================
        async function srShareCard(C) {
            if (typeof vcRender !== 'function' || typeof vcSave !== 'function') { appAlert('Les briques d’image (module 09) ne sont pas chargées sur cette page.'); return; }
            const { played, months, effKey, snaps, teamCount, playoffSpots, reps } = C;
            const idx = months.indexOf(effKey);
            const snap = snaps[idx] || snaps[snaps.length - 1];
            const prevSnap = idx > 0 ? snaps[idx - 1] : null;
            const lynx = snap.rows.find(r => srIsLynx(r.team));
            if (!lynx) { appAlert('Pas encore de données Lynx pour faire l’image.'); return; }
            const lynxKey = normalize(lynx.team);
            const curPos = srPosOf(snap.rows, lynxKey);
            const prevPos = prevSnap ? srPosOf(prevSnap.rows, lynxKey) : null;
            const expG = Math.max(1, (teamCount - 1) * 2);
            const rem = Math.max(0, expG - lynx.mj);
            const sorted = [...snap.rows].sort((a, b) => b.pts - a.pts);
            const magicOf = (n) => (sorted[n] ? sorted[n].pts + (expG - sorted[n].mj) * 3 - lynx.pts + 1 : null);
            const mnTop4 = magicOf(4), mnPO = magicOf(playoffSpots);
            const form = srForm(played, lynx.team, 5);
            const streak = srStreak(played, lynx.team);
            const big = srBiggest(played, lynx.team);
            const de = srDomExt(played, lynx.team);
            const ms2 = srMonthStats(reps, effKey);
            const lx = ms2.lynx;
            const mr = srMonthRankSummary(played, effKey);
            const best = mr.rows[0] || null;
            const att = [...mr.rows].sort((a, b) => b.bp - a.bp)[0] || null;
            const def = [...mr.rows].filter(r => r.mj > 0).sort((a, b) => a.bc - b.bc)[0] || null;
            const prevMr = prevSnap ? srMonthRankSummary(played, prevSnap.key) : null;
            const prevMr2 = idx > 1 ? srMonthRankSummary(played, months[idx - 2]) : null;
            const ptsOf = (rows, k) => { const r = (rows || []).find(x => normalize(x.team) === k); return r ? r.pts : 0; };

            const cv = await vcRender(async (ctx) => {
                let y = 0;
                await vcEmblem(ctx, 'Valence', 82, 62, 20);
                vcTxt(ctx, 'LYNX DATA HUB — RÉCAP ' + (C.view === 'now' ? 'À L’INSTANT T' : 'DU MOIS'), 116, 70, 24, '#F9FAFB', 900, 'left', 700);
                vcTxt(ctx, (C.view === 'now' ? 'Saison ' + activeSeason : srMonthLbl(effKey) + ' · saison ' + activeSeason), VC_W - 60, 68, 15, '#9CA3AF', 700, 'right', 400);
                y = 122;
                // Héro : classement
                y = vcSection(ctx, y, '🏆', 'CLASSEMENT — CUMULÉ ' + (C.view === 'now' ? 'À L’INSTANT T' : 'FIN ' + srMonthLbl(effKey).toUpperCase()));
                const nRows = Math.min(snap.rows.length, 10);
                vcPanel(ctx, y - 10, nRows * 30 + 26);
                y += 8;
                snap.rows.slice(0, 10).forEach((r, i) => {
                    const isL = normalize(r.team) === lynxKey;
                    if (isL) { ctx.beginPath(); rr(ctx, 64, y - 18, VC_W - 128, 26, 8); ctx.fillStyle = 'rgba(217,4,41,0.30)'; ctx.fill(); }
                    vcTxt(ctx, String(i + 1), 84, y, 15, i < 4 ? '#4ADE80' : '#9CA3AF', 900, 'left');
                    vcTxt(ctx, String(r.team).slice(0, 26), 116, y, 15, isL ? '#FCA5A5' : '#E5E7EB', isL ? 900 : 600, 'left', 380);
                    vcTxt(ctx, r.mj + ' mj', 560, y, 13, '#6B7280', 600, 'left');
                    vcTxt(ctx, r.pts + ' pts', 700, y, 15, '#F9FAFB', 900, 'right');
                    const dif = r.bp - r.bc;
                    vcTxt(ctx, (dif > 0 ? '+' : '') + dif, 810, y, 13, dif > 0 ? '#4ADE80' : dif < 0 ? '#F87171' : '#6B7280', 700, 'right');
                    if (prevSnap) {
                        const j = prevSnap.rows.findIndex(x => normalize(x.team) === normalize(r.team));
                        const d = j >= 0 ? j - i : null;
                        if (d) vcTxt(ctx, d > 0 ? '▲' + d : '▼' + (-d), 860, y, 13, d > 0 ? '#4ADE80' : '#F87171', 900, 'right');
                    }
                    y += 30;
                });
                y += 14;
                // Lynx : bilan
                y = vcSection(ctx, y, '🦊', 'LES LYNX — ' + (curPos ? curPos + 'ᵉ PLACE' : '—') + (prevPos && curPos && prevPos !== curPos ? '  (' + (curPos < prevPos ? '▲ +' : '▼ -') + Math.abs(prevPos - curPos) + ' vs ' + srMonthShort(prevSnap ? prevSnap.key : '') + ')' : ''));
                vcPanel(ctx, y - 10, 184);
                y += 10;
                vcBar(ctx, 90, y, 640, 30, lynx.mj / expG, '#D90429', 'Saison parcourue', lynx.mj + '/' + expG + ' matchs');
                vcBar(ctx, 90, y + 40, 640, 30, snap.rows.length ? lynx.pts / (snap.rows[0].pts || 1) : 0, '#F59E0B', 'Points (relatif au 1er)', lynx.pts + ' pts');
                const mnT = mnTop4 != null && mnTop4 > 0 ? mnTop4 + ' pts du top 4 (≈ ' + Math.ceil(mnTop4 / 3) + ' V)' : 'Top 4 assuré ✅';
                const mnP = mnPO != null && mnPO > 0 ? mnPO + ' pts des playoffs (≈ ' + Math.ceil(mnPO / 3) + ' V)' : 'Playoffs assuré ✅';
                vcTxt(ctx, '🎯 ' + mnT, 90, y + 106, 15, '#E5E7EB', 800, 'left', 540);
                vcTxt(ctx, '🏒 ' + mnP, 90, y + 132, 15, '#E5E7EB', 800, 'left', 540);
                vcTxt(ctx, '🗓️ Reste ' + rem + ' match' + (rem > 1 ? 's' : '') + ' à jouer sur ' + expG + ' · saison parcourue à ' + Math.round(lynx.mj / expG * 100) + ' %', 90, y + 158, 15, '#FCA5A5', 800, 'left', 540);
                y += 184;
                // Forme + série + dom/ext
                y = vcSection(ctx, y, '📈', 'FORME · SÉRIE · DOM/EXT');
                vcPanel(ctx, y - 10, 108);
                const fx = 100;
                form.forEach((f, i) => {
                    const bx = fx + i * 74;
                    ctx.beginPath(); rr(ctx, bx, y - 2, 56, 56, 12);
                    ctx.fillStyle = f.res === 'V' ? '#16A34A' : f.res === 'Vp' ? '#22C55E' : f.res === 'N' ? '#6B7280' : f.res === 'Dp' ? '#F59E0B' : '#DC2626';
                    ctx.fill();
                    vcTxt(ctx, f.res, bx + 28, y + 26, 20, '#fff', 900, 'center');
                    vcTxt(ctx, f.gf + '–' + f.ga, bx + 28, y + 46, 11, 'rgba(255,255,255,0.85)', 700, 'center');
                });
                vcTxt(ctx, streak ? 'Série : ' + streak.r + ' ' + (streak.c === 'V' ? 'victoire' + (streak.r > 1 ? 's' : '') : streak.c === 'D' ? 'défaite' + (streak.r > 1 ? 's' : '') : 'sans défaite') + ' de suite' : '—', 560, y + 14, 15, '#E5E7EB', 800, 'left', 560);
                vcTxt(ctx, '🏠 ' + de.h.pts + ' pts en ' + de.h.m + ' à domicile · ✈️ ' + de.a.pts + ' pts en ' + de.a.m + ' à l’extérieur', 560, y + 40, 14, '#9CA3AF', 700, 'left', 580);
                if (big.bw) vcTxt(ctx, '✅ Plus large victoire : ' + big.bw.gf + '–' + big.bw.ga + ' ' + (big.bw.home ? 'vs ' : '@ ') + String(big.bw.opp).slice(0, 22), 560, y + 66, 13, '#D1D5DB', 700, 'left', 580);
                if (big.bl) vcTxt(ctx, '❌ Plus lourde défaite : ' + big.bl.gf + '–' + big.bl.ga + ' ' + (big.bl.home ? 'vs ' : '@ ') + String(big.bl.opp).slice(0, 22), 560, y + 90, 13, '#D1D5DB', 700, 'left', 580);
                y += 122;
                // Titres du mois
                y = vcSection(ctx, y, '🏅', 'LE MOIS — TITRES ET JOUEURS');
                vcPanel(ctx, y - 10, 220);
                y += 12;
                vcTxt(ctx, '🔥 Équipe du mois : ' + (best ? String(best.team).slice(0, 24) + ' (' + best.pts + ' pts en ' + best.mj + ' matchs)' : '—'), 100, y, 15, '#F9FAFB', 800, 'left', 500);
                vcTxt(ctx, '🎯 Meilleure attaque : ' + (att ? String(att.team).slice(0, 18) + ' (' + att.bp + ' b)' : '—'), 640, y, 15, '#F9FAFB', 800, 'left', 480);
                y += 30;
                vcTxt(ctx, '🛡️ Meilleure défense : ' + (def ? String(def.team).slice(0, 18) + ' (' + def.bc + ' b)' : '—'), 100, y, 15, '#F9FAFB', 800, 'left', 500);
                vcTxt(ctx, '🦊 Lynx ce mois : ' + lx.gFor + ' buts marqués · ' + lx.gAg + ' encaissés' + (lx.penN ? ' · ' + lx.penN + ' pén. (' + lx.penMin + ' min)' : ''), 640, y, 14, '#FCA5A5', 800, 'left', 480);
                y += 30;
                const tp = ms2.players.slice(0, 3);
                vcTxt(ctx, '🥇 Joueurs du mois (déroulés) :', 100, y, 14, '#9CA3AF', 800, 'left', 500);
                y += 24;
                if (tp.length) tp.forEach((p, i) => { vcTxt(ctx, (i + 1) + '. ' + String(p.name).slice(0, 20) + ' (' + String(p.team).slice(0, 12) + ')', 120, y, 13, '#E5E7EB', i === 0 ? 900 : 600, 'left', 330); vcTxt(ctx, p.g + ' b · ' + p.a + ' a · ' + p.pts + ' pts', 450, y, 13, '#F9FAFB', 800, 'right'); if (i < 2) y += 22; });
                else vcTxt(ctx, 'Déroulés insuffisants ce mois-ci', 120, y, 13, '#6B7280', 600, 'left', 500);
                y += 20;
                // v2.45 : buteur en feu + équipe de la semaine
                const hot2 = srHotPlayers(ms2, 1)[0];
                if (hot2) vcTxt(ctx, '🔥 Buteur en feu : ' + String(hot2.name).slice(0, 22) + ' (' + String(hot2.team).slice(0, 14) + ') — ' + hot2.g + ' buts ce mois, ' + hot2.last7 + ' sur les 7 derniers jours', 100, y, 13, '#FCA5A5', 800, 'left', 640);
                y += 24;
                const wks2 = srWeekTeams(played, effKey);
                const lw2 = wks2[wks2.length - 1];
                if (lw2 && lw2.team) vcTxt(ctx, '📅 Équipe de la semaine (du ' + srDayFr(lw2.start) + ' au ' + srDayFr(lw2.end) + ') : ' + String(lw2.team).slice(0, 22) + ' — ' + lw2.pts + ' pts en ' + lw2.mj + ' match' + (lw2.mj > 1 ? 's' : ''), 100, y, 13, '#FCA5A5', 800, 'left', 640);
                y += 20;
                // Évolution vs mois précédent
                if (prevMr) {
                    y = vcSection(ctx, y, '📊', 'ÉVOLUTION — MOIS PRÉCÉDENT (' + srMonthLbl(prevSnap.key).toUpperCase() + ')');
                    vcPanel(ctx, y - 10, prevMr.rows.length ? 118 : 60);
                    y += 12;
                    if (prevMr.rows.length) {
                        prevMr.rows.slice(0, 3).forEach((r, i) => {
                            const d = prevMr2 ? r.pts - ptsOf(prevMr2.rows, normalize(r.team)) : null;
                            vcTxt(ctx, (i + 1) + '. ' + String(r.team).slice(0, 24), 100, y, 14, '#E5E7EB', 700, 'left', 380);
                            vcTxt(ctx, r.pts + ' pts' + (d != null && d !== 0 ? '  (' + (d > 0 ? '+' : '') + d + ' vs ' + srMonthShort(months[idx - 2] || '') + ')' : ''), 560, y, 14, d == null || d === 0 ? '#9CA3AF' : d > 0 ? '#4ADE80' : '#F87171', 800, 'left');
                            y += 26;
                        });
                    } else vcTxt(ctx, 'Aucun match archivé ce mois-là.', 100, y, 14, '#6B7280', 600, 'left');
                    y += 30;
                }
                vcTxt(ctx, 'lynx-feed · données calendrier + déroulés FFHG archivés · barème V 3 / Vp 2 / N 1 / Dp 1', VC_W / 2, y + 6, 11, '#4B5563', 600, 'center', VC_W - 160);
                y += 30;
                return y;
            });
            vcSave(cv, 'recap-' + (C.view === 'now' ? 'saison' : effKey) + '.png', 'sr-card-preview');
        }

        // ============================ ORCHESTRATION ============================
        async function srRenderAll(force) {
            const box = document.getElementById('sr-content');
            if (!box) return;
            box.innerHTML = '<p class="text-sm text-gray-500 py-6 text-center">⏳ Calcul des snapshots mensuels…</p>';
            let C;
            try {
                const M = srMatches();
                const months = srMonths(M.played);
                const reps = await srLoadReports(force);
                const snaps = srSnaps(M.played, months);
                const playoffSpots = (getFormat(activeSeason) || {}).playoffSpots || 8;
                const teamCount = Math.max(1, snaps.length ? snaps[snaps.length - 1].rows.length : 0);
                // Mois affiché : choix d'Ugo, sinon le mois courant s'il a des matchs, sinon le dernier mois joué
                let effKey = srState.view;
                if (effKey === 'now') {
                    const cur = srMKey(new Date());
                    effKey = months.includes(cur) || srMonths(M.upcoming).includes(cur) ? cur : (months[months.length - 1] || cur);
                }
                C = { played: M.played, upcoming: M.upcoming, months, effKey, snaps, teamCount, playoffSpots, reps, view: srState.view };
                srState.ctx = C;
            } catch (e) {
                box.innerHTML = '<p class="text-sm text-red-500">Erreur du calcul : ' + srEsc(e && e.message || e) + '</p>';
                return;
            }
            // Chips de navigation par mois
            const chips = document.getElementById('sr-chips');
            if (chips) {
                const mk = (v, lbl) => '<button data-view="' + v + '" class="sr-chip px-3 py-1.5 rounded-full text-xs font-bold transition '
                    + (srState.view === v ? 'bg-lynx-red text-white shadow' : 'bg-white dark:bg-gray-700 text-gray-600 dark:text-gray-300') + '">' + lbl + '</button>';
                chips.innerHTML = mk('now', '⚡ Instant T') + C.months.map(k => mk(k, srMonthLbl(k))).join('');
                chips.querySelectorAll('.sr-chip').forEach(b => { b.onclick = () => { srState.view = b.dataset.view; srRenderAll(); }; });
            }
            // Onglets
            const tG = document.getElementById('sr-tab-general'), tL = document.getElementById('sr-tab-lynx');
            if (tG && tL) {
                tG.className = 'px-4 py-2 rounded-lg text-sm font-bold transition ' + (srState.tab === 'general' ? 'bg-lynx-red text-white' : 'bg-white dark:bg-gray-700 text-gray-600 dark:text-gray-300');
                tL.className = 'px-4 py-2 rounded-lg text-sm font-bold transition ' + (srState.tab === 'lynx' ? 'bg-lynx-red text-white' : 'bg-white dark:bg-gray-700 text-gray-600 dark:text-gray-300');
            }
            try {
                box.innerHTML = srState.tab === 'lynx' ? await srRenderLynx(C) : await srRenderGeneral(C);
            } catch (e) {
                box.innerHTML = '<p class="text-sm text-red-500">Erreur du rendu : ' + srEsc(e && e.message || e) + '</p>';
            }
        }

        function srSwitch() {
            document.querySelectorAll('.main-nav-tab').forEach(x => x.classList.remove('active'));
            document.querySelectorAll('.main-content-section').forEach(x => x.classList.remove('active'));
            const btn = document.querySelector('.main-nav-tab[data-content="season-recap"]');
            const sec = document.getElementById('season-recap');
            if (btn) btn.classList.add('active');
            if (sec) sec.classList.add('active');
            const sel = document.getElementById('mobile-nav-select');
            if (sel) sel.value = 'season-recap';
            srRenderAll();
            try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
        }

        function ensureSeasonRecapUI() {
            if (document.getElementById('season-recap')) return;
            const main = document.querySelector('main');
            const refTab = document.querySelector('.main-nav-tab[data-content="live-match"]');
            const mobRef = document.querySelector('#mobile-nav-select option[value="live-match"]');
            if (!main || !refTab || !mobRef || typeof dbFetchCol !== 'function') { setTimeout(ensureSeasonRecapUI, 700); return; }
            const sec = document.createElement('section');
            sec.id = 'season-recap'; sec.className = 'main-content-section';
            sec.innerHTML = '<div class="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4">'
                + '<h2 class="text-2xl md:text-3xl font-black">📊 Saison <span class="text-lynx-red">— Le condensé</span></h2>'
                + '<div class="flex gap-2">'
                + '<button id="sr-share" class="bg-lynx-red hover:bg-red-700 text-white text-xs font-bold px-3 py-2 rounded-lg transition" title="Génère l’image récap du mois affiché (téléchargement + aperçu)"><i class="fa-solid fa-camera mr-1"></i>Image du mois</button>'
                + '<button id="sr-refresh" class="bg-white dark:bg-gray-700 text-gray-600 dark:text-gray-200 text-xs font-bold px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 transition"><i class="fa-solid fa-rotate mr-1"></i>Actualiser</button>'
                + '</div></div>'
                + '<div id="sr-chips" class="flex flex-wrap gap-2 mb-4"></div>'
                + '<div class="flex gap-2 mb-4"><button id="sr-tab-general" class="px-4 py-2 rounded-lg text-sm font-bold">🏆 Général</button>'
                + '<button id="sr-tab-lynx" class="px-4 py-2 rounded-lg text-sm font-bold">🦊 Lynx</button></div>'
                + '<div id="sr-content"></div>'
                + '<div id="sr-card-preview" class="mt-3"></div>';
            main.appendChild(sec);
            const btn = document.createElement('button');
            btn.className = 'main-nav-tab'; btn.dataset.content = 'season-recap';
            btn.innerHTML = '<i class="fa-solid fa-chart-line mr-2"></i>Saison';
            btn.onclick = srSwitch;
            refTab.parentElement.insertBefore(btn, refTab);
            const opt = document.createElement('option');
            opt.value = 'season-recap'; opt.textContent = '📊 Saison';
            mobRef.parentElement.insertBefore(opt, mobRef);
            const sel2 = document.getElementById('mobile-nav-select');
            if (sel2) sel2.addEventListener('change', (e) => { if (e.target.value === 'season-recap') srSwitch(); });
            document.getElementById('sr-tab-general').onclick = () => { srState.tab = 'general'; srRenderAll(); };
            document.getElementById('sr-tab-lynx').onclick = () => { srState.tab = 'lynx'; srRenderAll(); };
            document.getElementById('sr-refresh').onclick = () => { srState.reps.at = 0; srRenderAll(true); };
            document.getElementById('sr-share').onclick = () => { if (srState.ctx) srShareCard(srState.ctx); else srRenderAll(true).then(() => { if (srState.ctx) srShareCard(srState.ctx); }); };
        }
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(ensureSeasonRecapUI, 1100));
        else setTimeout(ensureSeasonRecapUI, 1100);
