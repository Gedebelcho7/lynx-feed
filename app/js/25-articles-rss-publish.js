// ===== ARTICLES AUTO + NOTIFICATIONS + FLUX RSS (publication GitHub Pages) =====
        let seenNewsIds = null;
        const newsNotifEnabled = () => { try { return typeof Notification !== 'undefined' && Notification.permission === 'granted' && localStorage.getItem('lynx_notif') === '1'; } catch (e) { return false; } };
        function notifyNewArticles(docs) {
            try {
                if (seenNewsIds === null) { seenNewsIds = new Set(docs.map(d => d.id)); return; }
                // v2.83 : jamais de notification pour une actu vieille de plus de 48 h (article re-publié,
                // corrigé, ou re-détecté par le flux) — on marque vu, on ne dérange pas.
                const fresh = docs.filter(d => !seenNewsIds.has(d.id)).filter(d => { const t = new Date(d.date || 0).getTime(); return t && Date.now() - t < 48 * 3600e3; });
                docs.forEach(d => seenNewsIds.add(d.id));
                if (!fresh.length || !newsNotifEnabled() || getNotifPrefs().articles === false) return;
                fresh.slice(0, 3).forEach(n => { new Notification('🏒 Lynx de Valence', { body: n.title, tag: n.id }); });
            } catch (e) { console.warn('notify', e); }
        }

        // --- Notifications actus presse (flux externes filtrés par le site lui-même, désactivables comme les autres) ---
        let seenRssIds = null;
        function notifyNewRssItems(items) {
            try {
                if (seenRssIds === null) { seenRssIds = new Set(items.map(i => i.id)); return; }
                // v2.83 : idem presse — pas de notification pour une actu de plus de 72 h
                const fresh = items.filter(i => !seenRssIds.has(i.id)).filter(i => { const t = new Date(i.pubDate || i.fetchedAt || 0).getTime(); return t && Date.now() - t < 72 * 3600e3; });
                items.forEach(i => seenRssIds.add(i.id));
                if (!fresh.length || !newsNotifEnabled() || getNotifPrefs().actus === false) return;
                fresh.slice(0, 3).forEach(i => { new Notification('🗞️ Actus Lynx', { body: (i.source ? i.source + ' — ' : '') + i.title, tag: i.id }); });
            } catch (e) { console.warn('notify rss', e); }
        }

        // --- Échos presse pour l'IA : sources citées sobrement, forums étiquetés comme avis, rumeurs à corroborer ---
        function buildPressContext(maxDays, maxItems, matchId) {
            try {
                const cutoff = Date.now() - (maxDays || 7) * 24 * 3600 * 1000;
                // v2.22 : échos presse collés à la main (collection press-clips) — affectés à un match précis
                // ou généraux ; ils passent en premier dans le contexte IA, avec la source.
                const clips = (pressClips || []).filter(c => c && c.title && (!c.matchId || (matchId && String(c.matchId) === String(matchId))) && (!c.date || isFinite(new Date(c.date).getTime())));
                const items = [...clips.map(c => ({ title: c.title, description: c.excerpt || '', source: c.source || 'presse (collé)' })),
                    ...rssItems.filter(i => i && i.title && new Date(i.pubDate).getTime() >= cutoff)].slice(0, maxItems || 8);
                if (!items.length) return '';
                return items.map(i => {
                    const src = i.source || 'presse';
                    const isForum = normalize(src).includes('forum');
                    return `- [${isForum ? 'FORUM | avis de supporters, PAS un fait' : 'PRESSE'} | ${src}] ${i.title}${i.description ? ' — ' + String(i.description).slice(0, 180) : ''}`;
                }).join('\n');
            } catch (e) { return ''; }
        }
        const PRESS_RULES = `RÈGLES PRESSE/FORUMS : cite la source sobrement dans la phrase (« selon le Dauphiné », « d'après Hockey Mag »), sans liste de références en fin d'article. Les items étiquetés FORUM sont des avis de supporters : présente-les comme tels (« une partie des supporters pense que… »), jamais comme des faits, et mets-les en parallèle des données factuelles du site. Une info présente chez UNE seule source reste attribuée et non confirmée (« selon X, à confirmer ») ; une rumeur ne peut être évoquée que si elle revient chez plusieurs sources indépendantes — et toujours comme rumeur, jamais comme certitude. En cas de contradiction avec les données internes du site, les données internes priment : ignore l'écho. Utilise ces échos avec parcimonie : quelques mentions suffisent.`;

        // --- Article auto : résultat d'un match des Lynx (déclenché après saisie d'un score) ---
        // --- Bilan des pronostics : compare chaque article de pronostic publié au résultat réel du match ---
        function predictionTrackRecord() {
            const rows = [];
            newsList.forEach(n => {
                if (n.kind !== 'preview' || !n.matchId || !n.pred) return;
                const m = allMatches.find(x => x.id === n.matchId);
                if (!m || m.scoreHome == null || m.scoreAway == null) return;
                const isHome = normalize(m.homeTeam).includes('valence');
                const lSc = isHome ? m.scoreHome : m.scoreAway;
                const oSc = isHome ? m.scoreAway : m.scoreHome;
                const pWin = Number(n.pred.pWin);
                if (!isFinite(pWin)) return;
                rows.push({ hit: (pWin >= 50) === (lSc > oSc), pWin, lSc, oSc, opp: isHome ? m.awayTeam : m.homeTeam, ih: isHome, prol: !!m.isProl, date: n.date });
            });
            rows.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
            const ok = rows.filter(r => r.hit).length;
            const homeRows = rows.filter(r => r.ih), awayRows = rows.filter(r => !r.ih);
            const okOf = (rs) => rs.filter(r => r.hit).length;
            return { rows, ok, ko: rows.length - ok, pct: rows.length ? Math.round(ok * 100 / rows.length) : null,
                home: { ok: okOf(homeRows), ko: homeRows.length - okOf(homeRows) }, away: { ok: okOf(awayRows), ko: awayRows.length - okOf(awayRows) } };
        }

        async function generateResultArticle(matchId) {
            try {
                if (!db || fbLoadFailed) return 'nodb';
                const m = allMatches.find(x => x.id === matchId);
                if (!m || m.scoreHome === null || m.scoreHome === undefined || m.scoreAway === null || m.scoreAway === undefined) return 'nomatch';
                if (!(normalize(m.homeTeam).includes('valence') || normalize(m.awayTeam).includes('valence'))) return 'nolynx';
                const docId = `auto_result_${hashId(matchId)}`;
                if (newsList.some(n => n.id === docId)) return 'exists';
                const isHome = normalize(m.homeTeam).includes('valence');
                const opp = isHome ? m.awayTeam : m.homeTeam;
                const lSc = isHome ? m.scoreHome : m.scoreAway;
                const oSc = isHome ? m.scoreAway : m.scoreHome;
                const win = lSc > oSc, prol = !!m.isProl;
                const phase = /playoff/i.test(m.type || '') ? 'Playoffs' : (/maintien/i.test(m.type || '') ? 'Poule de maintien' : 'Saison régulière');
                let rankTxt = '';
                if (!m.type || m.type === 'Saison') {
                    const poule = (m.poule || 'B').toUpperCase();
                    const csv = seasonHasPoules(activeSeason) ? (poule === 'A' ? rankingA : rankingB) : [...rankingA, ...rankingB];
                    const rk = computeLiveRanking(activeSeason, poule, csv.filter(r => r.season === activeSeason));
                    const sorted = sortRankFFHG(rk, activeSeason);
                    const idx = sorted.findIndex(t => normalize(t.team).includes('valence'));
                    if (idx >= 0) {
                        const t = sorted[idx];
                        const fmt = getFormat(activeSeason);
                        const poS = (fmt.playoffSpots || 8); // v2.17 : places PAR POULE (l'ancienne division par 2 confondait total et par poule)
                        const mtS = (fmt.maintienSpots || 0);
                        const zone = (mtS > 0 && idx >= sorted.length - mtS) ? 'en zone de poule de maintien' : (idx < poS ? 'en zone playoff' : 'hors zone playoff');
                        // v2.14 : mouvement de classement causé par CE match — on recalcule la position
                        // en retirant provisoirement le score du match (position d'avant), puis on compare.
                        let moveTxt = '';
                        try {
                            const keepH = m.scoreHome, keepA = m.scoreAway;
                            m.scoreHome = null; m.scoreAway = null;
                            const rk0 = computeLiveRanking(activeSeason, poule, csv.filter(r => r.season === activeSeason));
                            m.scoreHome = keepH; m.scoreAway = keepA;
                            const beforePos = [...rk0].sort((a3, b3) => b3.pts - a3.pts || (b3.bp - b3.bc) - (a3.bp - a3.bc)).findIndex(t3 => normalize(t3.team).includes('valence'));
                            if (beforePos >= 0 && beforePos !== idx) moveTxt = (idx < beforePos) ? `Les Lynx grimpent de la ${beforePos + 1}e à la ${idx + 1}e place grâce à ce match.` : `Les Lynx reculent de la ${beforePos + 1}e à la ${idx + 1}e place après ce match.`;
                        } catch (e) {}
                        rankTxt = `### Classement après le match\n${idx + 1}e de ${seasonHasPoules(activeSeason) ? 'la poule ' + poule : 'la Division 1'} avec **${t.pts} points** en ${t.mj} matchs (${t.bp} BP / ${t.bc} BC). Forme : ${(t.form || '').split('').join(' ') || '—'}. Position : ${zone}.${moveTxt ? ' ' + moveTxt : ''}\n\n`;
                    }
                }
                // Déroulé du match depuis le rapport live archivé en base (buts horodatés, assists, pénalités, sup/inf)
                let gameTxt = '';
                try {
                    const repSnap = await getDoc(doc(db, `${basePath}/live-reports/${matchId}`));
                    if (repSnap && repSnap.exists && repSnap.exists()) {
                        const rep = repSnap.data() || {};
                        const nm = s => s === 'H' ? (rep.homeTeam || 'Domicile') : (s === 'A' ? (rep.awayTeam || 'Visiteur') : '?');
                        const lines = [];
                        (rep.events || []).forEach(e => {
                            if (e.ty === 'BUT') lines.push('- But ' + nm(e.side) + ' à ' + (e.time || '') + (e.who ? ' — ' + e.who : '') + (e.sit === 'SUP' ? ' (en supériorité numérique)' : e.sit === 'INF' ? ' (but en infériorité !)' : ''));
                            else if (e.ty === 'SANCTION') lines.push('- Pénalité ' + nm(e.side) + ' à ' + (e.time || '') + (e.who ? ' — ' + e.who : ''));
                        });
                        // v2.14 : stats live enrichies pour l'IA (mêmes règles anti-invention : issues du relevé FFHG)
                        if (rep.shotsH != null || rep.shotsA != null) lines.push('- Tirs cadrés : ' + nm('H') + ' ' + (rep.shotsH || 0) + ' - ' + (rep.shotsA || 0) + ' ' + nm('A') + (rep.patinoire ? ' (patinoire : ' + rep.patinoire + ')' : ''));
                        if (rep.mvps && rep.mvps.length) lines.push('- Joueur du match : ' + rep.mvps.join(' et '));
                        // v2.16 : spécial teams de la saison (agrégat des matchs suivis en direct) — données vérifiées pour l'IA
                        try {
                            const stS = await specialTeamsSeason();
                            if (stS && (stS.ppChances || stS.pkChances)) lines.push('- Spécial teams de la saison (matchs suivis en direct, agrégat) : supériorité numérique ' + stS.ppGoals + ' but(s) sur ' + stS.ppChances + ' pénalités adverses' + (stS.ppPct != null ? ' (' + stS.ppPct + ' %)' : '') + ' ; infériorité numérique ' + (stS.pkPct != null ? stS.pkPct + ' % (' + stS.pkGa + ' but(s) encaissés sur ' + stS.pkChances + ' pénalités Lynx)' : 'non mesurée') + (stS.shGoals ? ' ; ' + stS.shGoals + ' but(s) marqués en infériorité' : '') + '.');
                        } catch (e) {}
                        if (lines.length) gameTxt = '### Déroulé du match (relevé live FFHG)\n' + lines.join('\n') + '\n\n';
                    }
                } catch (e) { console.warn('lecture rapport live', e); }
                // Notre pronostic vérifié : on compare ce que le site avait prédit (article de la veille) au résultat réel
                let pronTxt = '';
                try {
                    const prev = newsList.find(n => n.kind === 'preview' && n.matchId === matchId);
                    if (prev && prev.pred && prev.pred.pWin != null) {
                        const pWin = Number(prev.pred.pWin);
                        // v2.43 : jamais de nul affiché — le vainqueur prédit reçoit le but de la victoire (a.p.)
                        const dsp25 = (prev.pred && prev.pred.expScore) ? (function (p) { const s = [p.expScore[0], p.expScore[1]]; if (p.expDraw && s[0] === s[1]) { if (p.expWinner === 'A') s[1]++; else s[0]++; } return s.join('-') + (p.expDraw ? ' ap' : ''); })(prev.pred) : null;
                        const sc = dsp25 ? ' (score probable ' + dsp25 + ')' : '';
                        pronTxt += (pWin >= 50) === win
                            ? '✅ **Pronostic réussi** — la veille, le site donnait **' + pWin + ' %** de chances de victoire aux Lynx' + sc + '. Résultat : ' + lSc + '-' + oSc + '.\n\n'
                            : '❌ **Pronostic raté** — la veille, le site donnait **' + pWin + ' %** de chances de victoire aux Lynx' + sc + '. Résultat : ' + lSc + '-' + oSc + '. Le modèle devra en tirer les leçons.\n\n';
                    }
                    const tr = predictionTrackRecord();
                    if (tr.rows.length >= 2) pronTxt += 'Bilan des pronostics vérifiés : **' + tr.ok + ' réussis / ' + tr.ko + ' ratés** (' + tr.pct + ' %).';
                    if (pronTxt) pronTxt = '### Notre pronostic\n' + pronTxt + '\n';
                } catch (e) { console.warn('bilan pronostic', e); }
                // v2.22 : stats live de saison injectées dans le prompt (fiables, calculées par le site)
                let liveStatsTxt = '';
                try {
                    const S = await seasonLiveStats();
                    const L = S.lx, O = S.teams.find(t => normalize(t.name) === normalize(opp));
                    if (L && L.rep) liveStatsTxt = `Lynx : PP ${L.supG}/${L.ppOcc} (${L.ppOcc ? Math.round(L.supG / L.ppOcc * 100) : 0}%), PK tué ${L.penN ? Math.round((1 - L.infGa / L.penN) * 100) : 0}%, matchs serrés ${L.closeW}/${L.closeN}, temps de réponse moyen ${L.resp.length ? fmtMMSS(L.resp.reduce((s, v) => s + v, 0) / L.resp.length) : 'n/d'}, série en cours ${L.streak > 0 ? L.streak + ' victoires' : (L.streak < 0 ? (-L.streak) + ' défaites' : 'n/d')}, points réels ${L.realPts} vs mérités ${Math.round(L.xPts)}` + (O && O.rep ? ` | ${opp} : PP ${O.supG}/${O.ppOcc}, PK tué ${O.penN ? Math.round((1 - O.infGa / O.penN) * 100) : 0}%, matchs serrés ${O.closeW}/${O.closeN}` : '');
                } catch (e) {}
                const pressTxt = buildPressContext(5, 8, m.id); // échos presse récents + collés à la main : citation sobre
                let dayTxt = '';
                try { // v2.21 : contexte journée — les autres résultats du jour, pour situer l'impact au classement
                    const sameDay = allMatches.filter(x => x && x.id !== m.id && x.season === m.season && isMatchFinished(x) && (!x.type || x.type === 'Saison') && new Date(x.date).toDateString() === new Date(m.date).toDateString());
                    if (sameDay.length) dayTxt = sameDay.map(x => `- ${x.homeTeam} ${x.scoreHome}-${x.scoreAway}${x.isProl ? ' (ap)' : ''}`).join('\n');
                } catch (e) {}
                // v2.30 : titres variés (dont quelques-uns plus gais), choisis de façon stable par match, toujours factuels (score + adversaire)
                const pickTitle = (seed, arr) => arr[Math.abs([...String(seed)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)) % arr.length];
                const titlesWin = [
                    `Victoire des Lynx ${lSc}-${oSc} contre ${opp}`,
                    `Les Lynx laissent ${opp} sur le carreau (${lSc}-${oSc})`,
                    `Recette simple, trois points : ${opp} tombe ${lSc}-${oSc}`,
                    `Glace balayée : ${opp} repart bredouille (${lSc}-${oSc})`,
                    `Du travail bien fait : les Lynx disposent de ${opp} (${lSc}-${oSc})`,
                    `${opp} repart avec les regrets, les Lynx avec les points (${lSc}-${oSc})`,
                    `Encore une soirée qui finit bien : ${opp} s'incline ${lSc}-${oSc}`,
                    `Mission accomplie : les Lynx battent ${opp} ${lSc}-${oSc}`,
                    `La patinoire a tremblé, le tableau d'affichage a souri : ${lSc}-${oSc} face à ${opp}`,
                    `Trois points au compteur, zéro au vestiaire adverse : ${opp} chute ${lSc}-${oSc}`
                ];
                const titlesWinProl = [
                    `Victoire arrachée en prolongation : ${opp} craque (${lSc}-${oSc})`,
                    `Nuit longue, mais les Lynx l'arrachent face à ${opp} (${lSc}-${oSc} ap)`,
                    `Deux points à l'arraché : les Lynx ont eu plus de nerfs que ${opp} (${lSc}-${oSc} ap)`,
                    `Coeur et prolongation : les Lynx viennent à bout de ${opp} (${lSc}-${oSc} ap)`,
                    `Après le travail, la récompense : les Lynx ont eu le dernier mot face à ${opp} (${lSc}-${oSc} ap)`
                ];
                const titlesLoss = [
                    `Défaite des Lynx ${lSc}-${oSc} face à ${opp}`,
                    `Soirée noire : ${opp} s'impose ${lSc}-${oSc}`,
                    `Les Lynx trébuchent face à ${opp} (${lSc}-${oSc})`,
                    `Rien à se mettre sous la dent : ${opp} ${lSc}-${oSc}`,
                    `Soirée à oublier : les Lynx s'inclinent ${lSc}-${oSc} face à ${opp}`,
                    `Les points restent à ${opp} (${lSc}-${oSc})`,
                    `${opp} a mis la main dessus : les Lynx s'inclinent ${lSc}-${oSc}`
                ];
                const titlesLossProl = [
                    `Cruel : ${opp} vole les deux points en prolongation (${lSc}-${oSc})`,
                    `À un rien : les Lynx craquent en prolongation face à ${opp} (${lSc}-${oSc} ap)`,
                    `Prolongation fatale : les Lynx s'inclinent face à ${opp} (${lSc}-${oSc} ap)`,
                    `Deux points qui filent : ${opp} a eu le dernier mot (${lSc}-${oSc} ap)`
                ];
                const title = pickTitle(m.id || (m.date + opp), win ? (prol ? titlesWinProl : titlesWin) : (prol ? titlesLossProl : titlesLoss));
                const fallback = `Les Lynx de Valence ${win ? (prol ? 'arrachent la victoire' : 's\'imposent') : (prol ? 's\'inclinent au terme d\'une bataille serrée' : 's\'inclinent')} face à ${opp} sur le score de **${lSc} à ${oSc}**${prol ? ' après prolongation' : ''}. Match de ${phase.toLowerCase()}, saison ${activeSeason}.\n\n${gameTxt || ''}${rankTxt}${pronTxt ? pronTxt + '\n' : ''}`;
                let aiTxt = null;
                try {
                    aiTxt = await aiCompose(
                        `Rédige l'article du match de hockey : Lynx de Valence ${lSc}-${oSc} ${opp}${prol ? ' (après prolongation)' : ''}, ${phase}, le ${new Date(m.date).toLocaleDateString('fr-FR')} (saison ${activeSeason}).${m.note ? ' Note de match : ' + m.note : ''}\n\nContexte classement :\n${rankTxt || 'Classement non applicable (playoffs/maintien).'}\n\nAutres résultats du jour (contexte journée — sers-t'en pour dire sobrement ce que ce résultat change pour les Lynx au classement, sans rien inventer) :\n${dayTxt || 'aucun autre match joué ce jour — n\'en parle pas.'}\n\nStats live de saison (calculées par le site à partir des déroulés archivés — fiables, tu peux t\'en servir) :\n${liveStatsTxt || 'aucune disponible — n\'en parle pas.'}\n\nDéroulé réel du match (chronologie des buts et pénalités — SEULE source autorisée sur les joueurs) :\n${gameTxt || 'Déroulé détaillé NON DISPONIBLE : n\'évoque alors AUCUN buteur, AUCUN nom de joueur et AUCUNE action précise du match.'}\n\nVérification de notre pronostic (mentionne-la honnêtement dans l'article, réussi ou raté) :\n${pronTxt || 'Aucun pronostic n\'avait été publié pour ce match : n\'en parle pas.'}\n\nÉchos presse éventuels (citation sobre, 1 mention maximum, cf. règles presse/forums) :\n${pressTxt || 'aucun — n\'en parle pas.'}`,
                        `Tu es le rédacteur du site officiel des Lynx de Valence (hockey sur glace, France). Rédige un article de match vivant de 120 à 200 mots, en français, ton passionné, en Markdown sans titre ni heading. RÈGLE ABSOLUE — AUCUNE INVENTION : ne cite un joueur, un buteur, un temps de but, une assist ou un événement QUE s'il figure mot pour mot dans les données fournies (déroulé, classement, note de match). Si le déroulé est marqué NON DISPONIBLE, n'évoque aucun buteur ni aucune action précise et appuie-toi uniquement sur le score et le contexte. Ne fais aucune recherche internet et n'ajoute aucune donnée externe : les seules informations autorisées sont celles de ce message. Un article sobre mais exact vaut mille fois mieux qu'un article vivant mais faux.\n\n${PRESS_RULES}`
                    );
                } catch (e) { aiTxt = null; }
                const content = aiTxt ? aiTxt.trim() + '\n\n' + rankTxt + (pronTxt ? '\n' + pronTxt : '') : fallback;
                if (draftCapture) { draftCapture = { docId, sources: [opp, lSc + '-' + oSc, String(m.date || ''), rankTxt, gameTxt, pronTxt, dayTxt, pressTxt].filter(Boolean).join('\n'), payload: { title, content, date: new Date().toISOString(), auto: true, kind: 'result', matchId } }; return 'draft'; } // v2.22 : mode brouillon
                await setDoc(doc(db, `${basePath}/news/${docId}`), { title, content, date: new Date().toISOString(), auto: true, kind: 'result', matchId });
                return 'ok';
            } catch (e) { console.warn('generateResultArticle', e); return 'error'; }
        }

        // --- Article auto : pronostic du prochain match des Lynx ---
        async function generatePreviewArticle(force) {
            try {
                if (!db || fbLoadFailed) return 'nodb';
                if (!force && artLock('preview')) return 'locked'; // v2.21 : verrou 7 jours (le forçage manuel passe toujours)
                const now = new Date();
                const cands = allMatches.filter(m => !isMatchFinished(m) && (normalize(m.homeTeam).includes('valence') || normalize(m.awayTeam).includes('valence')) && new Date(m.date) >= now).sort((a, b) => new Date(a.date) - new Date(b.date));
                const m = cands[0];
                if (!m) return 'nomatch';
                const docId = `auto_preview_${hashId(m.id)}`;
                if (newsList.some(n => n.id === docId)) {
                    if (draftCapture) { /* v2.22 : brouillon — l'ancien article ne sera remplacé qu'à la publication */ }
                    else if (!force) return 'exists';
                    else { try { await deleteDoc(doc(db, `${basePath}/news/${docId}`)); } catch (e) {} }
                }
                const isHome = normalize(m.homeTeam).includes('valence');
                const opp = isHome ? m.awayTeam : m.homeTeam;
                let pred = null;
                try {
                    const fc = getForecast(activeSeason);
                    if (fc) {
                        const g = seasonHasPoules(activeSeason) ? (m.poule || 'B').toUpperCase() : '';
                        const grp = (fc.groups || {})[g];
                        if (grp && grp.preds) pred = grp.preds.find(p => p.match && (p.match.id === m.id || (p.match.homeTeam === m.homeTeam && p.match.date === m.date))) || null;
                    }
                } catch (e) { pred = null; }
                // Tendances internes : classement des 2 équipes, forme récente, confrontations directes
                let trendTxt = '';
                try {
                    const poule = (m.poule || 'B').toUpperCase();
                    const csv = seasonHasPoules(activeSeason) ? (poule === 'A' ? rankingA : rankingB) : [...rankingA, ...rankingB];
                    const rk = computeLiveRanking(activeSeason, poule, csv.filter(r => r.season === activeSeason));
                    const sorted = sortRankFFHG(rk, activeSeason);
                    const rankOf = (team) => { const i = sorted.findIndex(t => normalize(t.team).includes(normalize(team)) || normalize(team).includes(normalize(t.team))); if (i < 0) return null; const t = sorted[i]; const formFr = (f) => (f || '').split('').map(c => c === 'V' ? 'victoire' : c === 'D' ? 'défaite' : c === 'v' ? 'victoire en prolongation' : c === 'd' ? 'défaite en prolongation' : 'nul').join(', '); return `${i + 1}e (${t.pts} pts, ${t.mj} MJ, forme : ${formFr(t.form) || '—'})`; };
                    const lynxR = rankOf('Lynx de Valence'), oppR = rankOf(opp);
                    const played = allMatches.filter(x => x.season === activeSeason && isMatchFinished(x)).sort((a2, b2) => new Date(a2.date) - new Date(b2.date));
                    // v2.17 : rapprochement par nom bidirectionnel — le calendrier dit « Valence », le classement peut dire
                    // « Lynx de Valence » : la forme des Lynx restait VIDE et l'IA inventait des matchs à partir de la forme adverse.
                    const formOf = (team) => { const probe = normalize(team); const isTeam = (n) => { const nn = normalize(n); return nn === probe || probe.includes(nn) || nn.includes(probe); }; return played.filter(x => isTeam(x.homeTeam) || isTeam(x.awayTeam)).slice(-5).map(x => {
                        const ih = isTeam(x.homeTeam);
                        const my = ih ? x.scoreHome : x.scoreAway, ot = ih ? x.scoreAway : x.scoreHome;
                        const res = my > ot ? 'victoire' : my < ot ? 'défaite' : 'match nul';
                        return `${res} ${my}-${ot}${x.isProl ? ' après prolongation' : ''} ${ih ? 'à domicile face à ' + x.awayTeam : 'en déplacement à ' + x.homeTeam}`;
                    }).join(', '); };
                    const h2h = played.filter(x => (normalize(x.homeTeam).includes('valence') || normalize(x.awayTeam).includes('valence')) && (normalize(x.homeTeam).includes(normalize(opp)) || normalize(x.awayTeam).includes(normalize(opp)))).slice(-3);
                    const lines = [];
                    if (lynxR || oppR) lines.push(`**Classement (${seasonHasPoules(activeSeason) ? 'poule ' + poule : 'Division 1'})** — Lynx de Valence : ${lynxR || 'n/a'} · ${opp} : ${oppR || 'n/a'}.`);
                    const fL = formOf('Lynx de Valence'), fO = formOf(opp);
                    if (fL) lines.push(`**Forme récente des Lynx** — ${fL}.`);
                    if (fO) lines.push(`**Forme récente de ${opp}** — ${fO}.`);
                    if (h2h.length) lines.push('**Confrontations directes** : ' + h2h.map(x => `${x.homeTeam} ${x.scoreHome}-${x.scoreAway} ${x.awayTeam}`).join(' · ') + '.');
                    try {
                        const hot = await hotLynxPlayers(3);
                        if (hot.length) lines.push('**Joueurs Lynx en forme** (points sur les 3 derniers matchs suivis en direct) : ' + hot.map(p => `${p.name} (${p.pts} pt(s) : ${p.g} but(s), ${p.a} assist(s))`).join(' · ') + '.');
                    } catch (e) {}
                    // v2.54 : buteurs pressentis des deux équipes (déroulés archivés + étoiles MVP) nourrissent l'article
                    try {
                        const spk25 = (typeof thScorersPack === 'function') ? await thScorersPack('Lynx de Valence', opp) : null;
                        if (spk25) {
                            const lnm25 = (arr) => arr.map(p => `${p.name} (${p.goals} but(s)${p.mvp ? ', ' + p.mvp + ' fois joueur du match' : ''})`).join(' · ');
                            if (spk25.A.press.length) lines.push('**Buteurs pressentis des Lynx** (buts crédités dans les déroulés archivés du site, csc exclus) : ' + lnm25(spk25.A.press) + '.');
                            if (spk25.B.press.length) lines.push(`**Buteurs pressentis de ${opp}** : ` + lnm25(spk25.B.press) + '.');
                        }
                    } catch (e) {}
                    try {
                        const iLx = sorted.findIndex(t2 => normalize(t2.team).includes('valence'));
                        const rivals = iLx >= 0 ? sorted.filter((t2, i2) => i2 !== iLx && Math.abs(i2 - iLx) <= 2) : [];
                        const rivTxt = rivals.map(t2 => {
                            const lms = played.filter(x => normalize(x.homeTeam).includes(normalize(t2.team)) || normalize(x.awayTeam).includes(normalize(t2.team))).slice(-1)[0];
                            return `${t2.team} (${t2.pts || 0} pts)${lms ? ` : dernier match ${lms.homeTeam} ${lms.scoreHome}-${lms.scoreAway}${lms.isProl ? ' après prolongation' : ''} ${lms.awayTeam}` : ''}`;
                        }).join(' ; ');
                        if (rivTxt) lines.push(`**Concurrents directs au classement** — ${rivTxt}.`);
                    } catch (e) {}
                    // v2.22 : les scénarios du site (idéal / réaliste / probable / moyen / pire, avec probabilités) nourrissent l'avant-match
                    try {
                        const sc = computeScenariosData(allMatches, sorted);
                        if (sc && sc.list) {
                            const fmtSc = (s) => { const pT = s.prob != null ? ` (~${s.prob < 0.01 ? '<1' : Math.round(s.prob * 100)} % de chances)` : ''; const det = s.lines.map(l => l.mean ? `${l.m.homeTeam} - ${l.m.awayTeam} : ${(l.eH == null ? '?' : l.eH.toFixed(1))}-${(l.eA == null ? '?' : l.eA.toFixed(1))} pts attendus` : `${l.m.homeTeam} - ${l.m.awayTeam} : victoire de ${l.w}${l.ot ? ' après prolongation (2 pts - 1 pt)' : ''}`).join(' ; '); return `${s.lbl}${pT} : Lynx ${s.pos == null ? '?' : s.pos + (s.pos === 1 ? 'er' : 'e')} (${det})`; };
                            lines.push('**Scénarios sur les 10 prochains jours** (calcul du site, modèle interne — chiffres exacts, reprends-les tels quels si tu les cites) : ' + sc.list.map(fmtSc).join(' | ') + '.');
                        }
                    } catch (e) {}
                    trendTxt = lines.length ? '### Tendances d\'avant-match\n\n' + lines.join('\n\n') + '\n\n' : '';
                } catch (e) { trendTxt = ''; }
                let statsTxt;
                if (pred) {
                    const pWin = Math.round((isHome ? pred.pHomeWin : 1 - pred.pHomeWin) * 100);
                    // v2.43 : jamais de nul affiché — le vainqueur prédit reçoit le but de la victoire (a.p.)
                    const scRaw25 = isHome ? [pred.expScore[0], pred.expScore[1]] : [pred.expScore[1], pred.expScore[0]];
                    if (pred.expDraw && scRaw25[0] === scRaw25[1]) {
                        const lynxWins25 = (isHome && pred.expWinner === 'H') || (!isHome && pred.expWinner === 'A');
                        if (lynxWins25) scRaw25[0]++; else scRaw25[1]++;
                    }
                    const sc = scRaw25[0] + '-' + scRaw25[1];
                    const [sg, so] = sc.split('-');
                    const otTxt = pred.expDraw ? ' **après prolongation** (vainqueur désigné : ' + (pred.pHomeWin >= pred.pAwayWin ? (isHome ? 'les Lynx' : opp) : (isHome ? opp : 'les Lynx')) + ')' : '';
                    statsTxt = `Le modèle statistique du site (Poisson + forme + dom/ext) donne **${pWin} %** de chances de victoire aux Lynx, avec un score probable de **${sc}**${otTxt} (${sg} but(s) pour les Lynx - ${so} but(s) pour ${opp})${pred.pT != null ? ` et **${Math.round(pred.pT * 100)} %** de risque de filer en prolongation` : ''}.`;
                } else {
                    statsTxt = `Le modèle statistique du site n\'a pas encore assez de données pour trancher sur ce match.`;
                }
                // Pronostic structuré conservé avec l'article → l'article de résultat le vérifiera honnêtement
                const predSaved = pred ? { pWin: Math.round((isHome ? pred.pHomeWin : 1 - pred.pHomeWin) * 100), expScore: (isHome ? pred.expScore[0] + '-' + pred.expScore[1] : pred.expScore[1] + '-' + pred.expScore[0]) + (pred.expDraw ? ' ap' : '') } : null;
                // Bilan des pronostics passés : réussites, ratés, dernières erreurs — pour que le pronostiqueur en tienne compte
                let trackTxt = '';
                try {
                    const tr = predictionTrackRecord();
                    const fc = getForecast(activeSeason);
                    if (tr.rows.length) {
                        const misses = tr.rows.filter(r => !r.hit).slice(0, 3).map(r => 'contre ' + r.opp + ' (' + r.pWin + ' % donnés aux Lynx, défaite ' + r.lSc + '-' + r.oSc + (r.prol ? ' après prolongation' : '') + ')');
                        let splitTxt = '';
                        if (tr.home.ok + tr.home.ko + tr.away.ok + tr.away.ko >= 3 && (tr.home.ko > 0 || tr.away.ko > 0)) splitTxt = ` À domicile : ${tr.home.ok}✓/${tr.home.ko}✗ · en déplacement : ${tr.away.ok}✓/${tr.away.ko}✗.` + (tr.away.ko > tr.home.ko ? ' Le modèle pèche surtout à l\'extérieur : nuance les pronostics en déplacement.' : '');
                        trackTxt = `### Bilan des pronostics du site\n${tr.ok} pronostics réussis, ${tr.ko} ratés (${tr.pct} % de réussite) sur ${tr.rows.length} matchs vérifiés.` + splitTxt + (fc && fc.reliability ? ` Le backtest du modèle statistique donne ${(fc.reliability * 100).toFixed(0)} % de fiabilité sur les matchs déjà joués.` : '') + (misses.length ? `\nDerniers pronostics ratés : ${misses.join(' ; ')}. Tire-en les leçons : si les erreurs se répètent, nuance ton pronostic.\n\n` : '\n\n');
                    }
                } catch (e) { trackTxt = ''; }
                // v2.22 : stats live de saison injectées dans le prompt (fiables, calculées par le site)
                let liveStatsTxt = '';
                try {
                    const S = await seasonLiveStats();
                    const L = S.lx, O = S.teams.find(t => normalize(t.name) === normalize(opp));
                    if (L && L.rep) liveStatsTxt = `Lynx : forme ${L.form.slice(-5).join(' ') || 'n/d'}, buts/match ${L.mj ? (L.gf / L.mj).toFixed(2) : 'n/d'}, encaissés/match ${L.mj ? (L.ga / L.mj).toFixed(2) : 'n/d'}, PP ${L.supG}/${L.ppOcc}, PK tué ${L.penN ? Math.round((1 - L.infGa / L.penN) * 100) : 0}%, matchs serrés ${L.closeW}/${L.closeN}, série en cours ${L.streak > 0 ? L.streak + ' victoires' : (L.streak < 0 ? (-L.streak) + ' défaites' : 'n/d')}` + (O ? ` | ${opp} : forme ${O.form.slice(-5).join(' ') || 'n/d'}, buts/match ${O.mj ? (O.gf / O.mj).toFixed(2) : 'n/d'}, encaissés/match ${O.mj ? (O.ga / O.mj).toFixed(2) : 'n/d'}, PP ${O.supG}/${O.ppOcc}, PK tué ${O.penN ? Math.round((1 - O.infGa / O.penN) * 100) : 0}%, matchs serrés ${O.closeW}/${O.closeN}, meilleur buteur ${O.topScorer || 'n/d'} (${O.topScorerGoals || 0} buts)` : '');
                } catch (e) {}
                const pressTxt = buildPressContext(8, 8, m.id); // échos presse/forums récents + collés à la main
                const when = new Date(m.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
                const title = `Prochain match : ${isHome ? 'Lynx de Valence vs ' + opp : opp + ' vs Lynx de Valence'}`;
                const fallback = `Rendez-vous **${when}** ${isHome ? 'à domicile' : 'en déplacement'} ! Face à **${opp}**, les Lynx auront à cœur de continuer leur saison.\n\n${statsTxt}\n\n${trackTxt}${trendTxt}*Article généré automatiquement par le site.*`;
                let aiTxt = null;
                try {
                    aiTxt = await aiCompose(
                        `Rédige l'avant-match du prochain match des Lynx de Valence : ${m.homeTeam} vs ${m.awayTeam}, le ${when} (${isHome ? 'à domicile' : 'en déplacement'}), saison ${activeSeason}. Pronostic du modèle interne : ${statsTxt}\n\nDonnées internes du site :\n${trendTxt || 'aucune donnée interne disponible'}\n${liveStatsTxt ? 'Stats live de saison (calculées par le site — fiables) :\n' + liveStatsTxt + '\n\n' : ''}${trackTxt || ''}${pressTxt ? 'Échos presse et forums récents (citation sobre, cf. règles presse/forums) :\n' + pressTxt + '\n\n' : ''}Compare les deux équipes (forme, classement, forces et faiblesses, enjeux) en t'appuyant UNIQUEMENT sur les données internes fournies ci-dessus. ⚠️ Lis les étiquettes : « Forme récente de Nantes » parle de NANTES, « Concurrents directs au classement » liste le dernier match DE CHAQUE CONCURRENT (ex. « Caen : dernier match Caen 3-2 après prolongation Meudon » = un match DE CAEN contre Meudon, pas un match des Lynx) — n'attribue jamais ces matchs aux Lynx. Si un bilan de pronostics est fourni, mentionne-le en une phrase et montre que tu en tires les leçons (humilité si le modèle s'est trompé récemment). Rédige une analyse de 120 à 200 mots qui se termine par une phrase de pronostic claire qui reprend le pourcentage et le score du modèle sans jamais les contredire.`,
                        `Tu es le pronostiqueur du site officiel des Lynx de Valence (hockey sur glace, France). Rédige en français, ton passionné mais nuancé, en Markdown sans titre ni heading ni préambule. RÈGLE ABSOLUE — AUCUNE INVENTION : n'invente aucun nom de joueur, aucune blessure, aucune info d'actualité ou de mercato. Les seules données autorisées sont celles fournies dans le message (équipes, classement, forme, confrontations, modèle statistique). Une info manquante = on n'en parle pas. N'attribue JAMAIS à une équipe les résultats d'une autre : chaque donnée est étiquetée avec l'équipe qu'elle concerne, et elle ne concerne qu'elle — si la forme des Lynx n'est pas fournie, tu n'écris AUCUN résultat des Lynx.\n\nRÈGLES PRONOSTIC — Le score probable « X-Y » signifie TOUJOURS X buts pour les Lynx et Y buts pour l'adversaire : ne l'inverse jamais et ne le reformule pas dans l'autre sens. INTERDICTION DE CONTREDIRE LE MODÈLE : si le modèle donne moins de 50 % de chances de victoire aux Lynx, tu n'as pas le droit de prédire une victoire des Lynx comme issue probable, ni de l'espérer en conclusion. Ta dernière phrase de pronostic doit reprendre EXACTEMENT le pourcentage et le score probable du modèle, sans les arrondir ni les contredire (ex. : « le modèle donne 34 % de chances aux Lynx, score probable 2-3 — exploit possible, mais pas de favori »).\n\n${PRESS_RULES}`
                    );
                } catch (e) { aiTxt = null; }
                const content = aiTxt ? aiTxt.trim() + '\n\n' + statsTxt + '\n\n' + trackTxt + trendTxt + '*Article généré automatiquement par le site.*' : fallback;
                if (draftCapture) { draftCapture = { docId, sources: [when, opp, statsTxt, trackTxt, trendTxt, pressTxt].filter(Boolean).join('\n'), payload: { title, content, date: new Date().toISOString(), auto: true, kind: 'preview', matchId: m.id, pred: predSaved } }; return 'draft'; } // v2.22 : mode brouillon
                await setDoc(doc(db, `${basePath}/news/${docId}`), { title, content, date: new Date().toISOString(), auto: true, kind: 'preview', matchId: m.id, pred: predSaved });
                return 'ok';
            } catch (e) { console.warn('generatePreviewArticle', e); return 'error'; }
        }

        // Panorama de la poule : classement complet, formes, concurrents directs, résultats récents, top pointeurs.
        // Généré sur clic Admin — une version par mois (re-cliquer le même mois actualise l'article).
        async function generatePouleArticle() {
            try {
                if (!db || fbLoadFailed) return 'nodb';
                const hasPoules = seasonHasPoules(activeSeason);
                const rows = hasPoules ? computeLiveRanking(activeSeason, 'B', rankingB.filter(r => r.season === activeSeason)) : computeLiveRanking(activeSeason, 'A', [...rankingA, ...rankingB].filter(r => r.season === activeSeason));
                const sorted = sortRankFFHG(rows, activeSeason);
                const iL = sorted.findIndex(t => normalize(t.team).includes('valence'));
                if (!sorted.length || iL < 0) return 'nodata';
                const rankTxt = sorted.map((t, i) => `${i + 1}. ${t.team} — ${t.pts || 0} pts (${t.mj} MJ, forme : ${(t.form || '').split('').join(' ') || '—'})`).join('\n');
                const week = allMatches.filter(x => x.season === activeSeason && isMatchFinished(x) && (!x.type || x.type === 'Saison') && (Date.now() - new Date(x.date).getTime() < 8 * 24 * 3600e3)).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 12);
                const isLx = (x) => normalize(x.homeTeam).includes('valence') || normalize(x.awayTeam).includes('valence');
                const weekTxt = week.length ? week.map(x => `${isLx(x) ? '🦁 ' : ''}${x.homeTeam} ${x.scoreHome}-${x.scoreAway}${x.isProl ? ' (ap)' : ''} ${x.awayTeam}`).join(' · ') + ' — 🦁 = match des Lynx ; les autres matchs opposent des équipes adverses ENTRE ELLES' : 'aucun match joué sur les 7 derniers jours';
                const scorers = leaguePlayers.filter(p => p.season === activeSeason && (Number(p.pts) > 0 || Number(p.goals) > 0)).sort((a, b) => Number(b.pts) - Number(a.pts) || Number(b.goals) - Number(a.goals)).slice(0, 5);
                const scorersTxt = scorers.length ? scorers.map((p, i) => `${i + 1}. ${p.name} (${p.team}) — ${Number(p.pts) || 0} pts, ${Number(p.goals) || 0} buts`).join('\n') : 'stats joueurs non importées';
                const rivalsTxt = sorted.filter((t, i) => i !== iL && Math.abs(i - iL) <= 2).map(t => `${t.team} (${t.pts || 0} pts, forme : ${(t.form || '').split('').join(' ') || '—'})`).join(' · ');
                const statsTxt = `Classement ${hasPoules ? 'poule B' : 'Division 1'} (${activeSeason}) :\n${rankTxt}\n\nRésultats des 7 derniers jours : ${weekTxt}\n\nMeilleurs pointeurs ${hasPoules ? 'de la poule' : 'du championnat'} :\n${scorersTxt}\n\nConcurrents directs des Lynx : ${rivalsTxt || '—'}\n\nPosition des Lynx : ${iL + 1}e (${sorted[iL].pts || 0} pts, forme : ${(sorted[iL].form || '').split('').join(' ') || '—'}).`;
                const title = `Panorama ${hasPoules ? 'de la poule' : 'du championnat'} — ${new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}`;
                const fallback = `Voici le panorama ${hasPoules ? 'de la poule B' : 'du championnat de Division 1'} ${activeSeason}, compilé automatiquement depuis les données du site.\n\n${statsTxt}\n\n*Article généré automatiquement par le site.*`;
                let aiTxt = null;
                try {
                    aiTxt = await aiCompose(
                        `Rédige le panorama mensuel ${hasPoules ? 'de la poule B' : 'du championnat de Division 1 (poule unique)'} de hockey pour les supporters des Lynx de Valence (saison ${activeSeason}). Données internes du site (SEULE source autorisée) :\n\n${statsTxt}\n\nStructure attendue : ambiance générale ${hasPoules ? 'de la poule' : 'du championnat'}, situation des Lynx, concurrents directs à surveiller, résultats récents notables, meilleurs pointeurs, anticipation des enjeux à venir. 150 à 220 mots.`,
                        `Tu es le rédacteur du site officiel des Lynx de Valence (hockey sur glace, France). Rédige en français, ton passionné mais factuel, en Markdown sans titre ni heading ni préambule. RÈGLE ABSOLUE — AUCUNE INVENTION : n'invente aucun nom de joueur, aucune équipe, aucun score, aucune blessure ou rumeur. Les seules données autorisées sont celles fournies dans le message ; une info manquante n'est pas évoquée. RÈGLE ANTI-CONFUSION : chaque donnée est étiquetée par équipe — dans « Résultats des 7 derniers jours », seuls les matchs précédés de 🦁 sont des matchs DES LYNX ; tous les autres opposent des équipes adverses entre elles et ne concernent JAMAIS les Lynx. N'attribue jamais à Valence un match joué par une autre équipe, et ne décris jamais la saison comme terminée tant que le calendrier en cours n'est pas épuisé.\n\n${PRESS_RULES}`
                    );
                } catch (e) { aiTxt = null; }
                const content = aiTxt ? aiTxt.trim() + '\n\n' + statsTxt : fallback;
                const docId = `auto_poule_${hashId(activeSeason + '_' + new Date().toISOString().slice(0, 7))}`;
                if (draftCapture) { draftCapture = { docId, sources: statsTxt, payload: { title, content, date: new Date().toISOString(), auto: true, kind: 'poule' } }; return 'draft'; } // v2.22 : mode brouillon
                await setDoc(doc(db, `${basePath}/news/${docId}`), { title, content, date: new Date().toISOString(), auto: true, kind: 'poule' });
                return 'ok';
            } catch (e) { console.warn('generatePouleArticle', e); return 'error'; }
        }

        // Déclencheur paresseux : publie le pronostic si le prochain match Lynx est dans moins de 36h
        async function autoPreviewCheck() {
            try {
                if (!db || fbLoadFailed || !allMatches.length) return;
                const now = new Date();
                const next = allMatches.filter(m => !isMatchFinished(m) && (normalize(m.homeTeam).includes('valence') || normalize(m.awayTeam).includes('valence')) && (!m.type || m.type === 'Saison') && new Date(m.date) >= now && new Date(m.date) - now <= 36 * 3600 * 1000).sort((a, b) => new Date(a.date) - new Date(b.date))[0];
                if (!next) return;
                if (newsList.some(n => n.id === `auto_preview_${hashId(next.id)}`)) return;
                await generatePreviewArticle(false);
            } catch (e) { console.warn('autoPreviewCheck', e); }
        }

        // --- Publication intelligente des articles de résultat ---
        // Règle : l'article sort dès que les données du match sont complètes.
        // Complet = (match suivi en direct → rapport live archivé) OU (stats joueurs à jour :
        // les buts cumulés de l'effectif couvrent les buts marqués par les Lynx cette saison).
        // Sinon on attend que l'admin saisisse les stats, avec un délai max de 48h.
        let lastResultCheck = 0;
        const resultPublishedIds = new Set(); // évite de relancer l'IA pendant un flot de mises à jour (newsList pas encore rafraîchi)
        async function autoResultCheck() {
            try {
                if (!db || fbLoadFailed || !allMatches.length) return;
                const now = Date.now();
                if (now - lastResultCheck < 45000) return; // anti-spam (déclenché aussi par les snapshots)
                lastResultCheck = now;
                const isLynx = m => normalize(m.homeTeam).includes('valence') || normalize(m.awayTeam).includes('valence');
                const isH = m => normalize(m.homeTeam).includes('valence');
                const done = allMatches.filter(m => m.season === activeSeason && isMatchFinished(m) && isLynx(m));
                if (!done.length) return;
                const lynxGoalsSeason = done.reduce((s, m) => s + (isH(m) ? (m.scoreHome || 0) : (m.scoreAway || 0)), 0);
                const seasonRoster = roster.filter(p => p.season === activeSeason);
                const rosterGoals = seasonRoster.reduce((s, p) => s + (Number(p.goals) || 0), 0);
                const statsOk = !seasonRoster.length || rosterGoals + 1 >= lynxGoalsSeason; // +1 de tolérance : un but non attribuable (csc adverse) ne bloque pas la publication
                if (artLock('result')) return; // v2.21 : verrou 7 jours — pas de régénération automatique
                for (const m of done) {
                    const docId = `auto_result_${hashId(m.id)}`;
                    if (newsList.some(n => n.id === docId)) continue;
                    if (resultPublishedIds.has(m.id)) continue;
                    const end = new Date(m.date).getTime() + 2.25 * 3600 * 1000; // coup de sifflet final ~2h15 après le coup d'envoi
                    if (now < end) continue; // match pas encore joué (score saisi par avance)
                    if (now > end + 48 * 3600 * 1000) {
                        // v2.18 : garde anti-retour en arrière — un match joué il y a plus de 10 jours (saison
                        // passée sélectionnée, changement de saison, données chargées d'un coup) ne génère JAMAIS
                        // d'article auto : c'est ce qui avait créé une pile d'actus sur les scores de 2025-2026.
                        if (now - end > 10 * 24 * 3600 * 1000) { resultPublishedIds.add(m.id); continue; }
                        resultPublishedIds.add(m.id); await generateResultArticle(m.id); continue; // délai max dépassé : on publie avec ce qu'on a
                    }
                    if (statsOk) { resultPublishedIds.add(m.id); await generateResultArticle(m.id); continue; } // stats joueurs à jour : tout est prêt
                    let liveOk = false;
                    try { const rs = await getDoc(doc(db, `${basePath}/live-reports/${m.id}`)); liveOk = !!(rs && rs.exists && rs.exists()); } catch (e) {}
                    if (liveOk) { resultPublishedIds.add(m.id); await generateResultArticle(m.id); continue; } // match suivi en direct : le rapport a tout
                    // sinon : on attend que les stats joueurs soient saisies (l'article sortira au prochain relevé)
                }
            } catch (e) { console.warn('autoResultCheck', e); }
        }

        // --- Récap mensuel auto : publié au début du mois suivant, s'il y a eu au moins 2 matchs ---
        async function generateMonthArticle(force) {
            try {
                if (!db || fbLoadFailed) return 'nodb';
                const now = new Date();
                const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
                const monthKey = prev.getFullYear() + '-' + String(prev.getMonth() + 1).padStart(2, '0');
                const monthLabel = prev.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
                if (!force && artLock('month')) return 'locked'; // v2.21 : verrou 7 jours (le forçage manuel passe toujours)
                const docId = `auto_month_${hashId(activeSeason + '_' + monthKey)}`;
                if (newsList.some(n => n.id === docId) && !draftCapture) return 'exists';
                const start = new Date(prev.getFullYear(), prev.getMonth(), 1).getTime();
                const end = new Date(prev.getFullYear(), prev.getMonth() + 1, 1).getTime();
                const isLynx = m => normalize(m.homeTeam).includes('valence') || normalize(m.awayTeam).includes('valence');
                const isH = m => normalize(m.homeTeam).includes('valence');
                const monthMatches = allMatches.filter(m => m.season === activeSeason && isMatchFinished(m) && isLynx(m)).filter(m => { const t = new Date(m.date).getTime(); return t >= start && t < end; });
                if (monthMatches.length < 2) return 'nomonth';
                const w = monthMatches.filter(m => isH(m) ? m.scoreHome > m.scoreAway : m.scoreAway > m.scoreHome).length;
                const gf = monthMatches.reduce((s, m) => s + (isH(m) ? m.scoreHome : m.scoreAway), 0);
                const ga = monthMatches.reduce((s, m) => s + (isH(m) ? m.scoreAway : m.scoreHome), 0);
                const resTxt = monthMatches.map(m => `- ${new Date(m.date).toLocaleDateString('fr-FR')} : ${m.homeTeam} ${m.scoreHome}-${m.scoreAway} ${m.awayTeam}${m.isProl ? ' (après prolongation)' : ''}`).join('\n');
                // Bilan des pronostics du mois
                let pronTxt = '';
                try {
                    const tr = predictionTrackRecord();
                    const mRows = tr.rows.filter(r => r.date && new Date(r.date).getTime() >= start && new Date(r.date).getTime() < end);
                    if (mRows.length) {
                        const mok = mRows.filter(r => r.hit).length;
                        pronTxt = `\n\n### Nos pronostics du mois\n${mok} réussi${mok > 1 ? 's' : ''} / ${mRows.length - mok} raté${mRows.length - mok > 1 ? 's' : ''} sur les ${mRows.length} pronostics publiés.` + (tr.rows.length >= 3 ? ` Bilan de la saison : ${tr.ok}/${tr.rows.length} (${tr.pct} %).` : '');
                    }
                } catch (e) {}
                // Buteurs du mois depuis les rapports live archivés
                // v2.29 : appariement par fixture (équipes des matchs du mois) et non plus par date d'archivage
                // du rapport (qui mélangait toute la saison : « buteurs du mois » = comptage sa entière).
                let scorersTxt = '';
                try {
                    // v2.31 : LA DATE D'ABORD (date de rencontre, sinon date du rapport si elle tombe dans le mois),
                    // et l'appariement par adversaires seulement en DERNIER recours. Avant, deux rapports du même
                    // appariement « Valence | X » joués à des mois différents étaient tous les deux comptés (on
                    // rejoue contre les mêmes équipes à l'aller et au retour) : les buts du mois étaient surcomptés.
                    // v2.33 : source = lvLiveReportsClean (module 22) — un rapport par match, événements
                    // dédoublonnés. Avant, les buts dupliqués du flux FFHG gonflaient les buteurs du mois
                    // (le fameux « Owen 40+ buts »).
                    const clean = (typeof lvLiveReportsClean === 'function') ? await lvLiveReportsClean() : { kept: [] };
                    const pairs = monthMatches.map(m => normalize(m.homeTeam) + '|' + normalize(m.awayTeam));
                    const reports = clean.kept.filter(k => {
                        const rep = k.rep || {};
                        if (!k.events || !k.events.length) return false;
                        const dt = rep.dateRencontre || rep.date;
                        let inM = false;
                        if (dt && !isNaN(new Date(dt).getTime())) inM = new Date(dt).getTime() >= start && new Date(dt).getTime() < end;
                        else {
                            const p1 = normalize(rep.homeTeam || '') + '|' + normalize(rep.awayTeam || '');
                            const p2 = normalize(rep.awayTeam || '') + '|' + normalize(rep.homeTeam || '');
                            inM = pairs.includes(p1) || pairs.includes(p2);
                        }
                        if (!inM) return false;
                        return true;
                    }).map(k => Object.assign({}, k.rep, { events: k.events }));
                    const cnt = {};
                    reports.forEach(rep => {
                        const lynxSide = normalize(rep.homeTeam || '').includes('valence') ? 'H' : (normalize(rep.awayTeam || '').includes('valence') ? 'A' : null);
                        if (!lynxSide) return;
                        (rep.events || []).forEach(ev => { if (ev.ty === 'BUT' && ev.side === lynxSide && ev.who) { const name = String(ev.who).split('(')[0].trim(); if (name) cnt[name] = (cnt[name] || 0) + 1; } });
                    });
                    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 3);
                    if (top.length) scorersTxt = '\n\n### 🔝 Buteurs du mois (relevés live)\n' + top.map(([n, c]) => `- ${n} : ${c} but${c > 1 ? 's' : ''}`).join('\n');
                } catch (e) {}
                // Position au classement
                let rankTxt2 = '';
                try {
                    const poule = (monthMatches[0].poule || 'B').toUpperCase();
                    const csv = seasonHasPoules(activeSeason) ? (poule === 'A' ? rankingA : rankingB) : [...rankingA, ...rankingB];
                    const rk = computeLiveRanking(activeSeason, poule, csv.filter(r => r.season === activeSeason));
                    const sorted = sortRankFFHG(rk, activeSeason);
                    const idx = sorted.findIndex(t => normalize(t.team).includes('valence'));
                    if (idx >= 0) rankTxt2 = `\n\n### Classement\n${idx + 1}e avec ${sorted[idx].pts} points en ${sorted[idx].mj} matchs (${sorted[idx].bp} BP / ${sorted[idx].bc} BC).`;
                } catch (e) {}
                // Anticipation : prochain match
                let nextTxt = '';
                const upcoming = allMatches.filter(m => m.season === activeSeason && !isMatchFinished(m) && isLynx(m) && new Date(m.date).getTime() >= end).sort((a, b) => new Date(a.date) - new Date(b.date))[0];
                if (upcoming) nextTxt = `\n\n### La suite\nProchain match : ${upcoming.homeTeam} vs ${upcoming.awayTeam}, le ${new Date(upcoming.date).toLocaleDateString('fr-FR')}.`;
                const monthData = `### Résultats du mois\n${resTxt}\n\nBilan : **${w} victoire${w > 1 ? 's' : ''}, ${monthMatches.length - w} défaite${monthMatches.length - w > 1 ? 's' : ''}** en ${monthMatches.length} matchs — ${gf} buts marqués, ${ga} encaissés.${pronTxt}${scorersTxt}${rankTxt2}${nextTxt}`;
                // v2.30 : titre du récap mensuel pioché dans un petit vivier (stable par mois, toujours factuel)
                const pickMonthTitle = (seed, arr) => arr[Math.abs([...String(seed)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 11)) % arr.length];
                const mLbl = monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1);
                const title = pickMonthTitle(monthKey, [
                    `Le mois des Lynx : ${mLbl}`,
                    `Carnet de bord des Lynx — ${mLbl}`,
                    `Ce que ${mLbl} nous a appris sur les Lynx`,
                    `Chronique d'un mois lynx : ${mLbl}`,
                    `${mLbl} avec les Lynx, mois par mois`,
                    `Les Lynx en ${mLbl} : le mois en chiffres`,
                    `Entre deux patinoires : ${mLbl} des Lynx`,
                    `Vagues à glace : ${mLbl} des Lynx en cinq minutes de lecture`
                ]);
                let aiTxt = null;
                try {
                    // v2.29 : les données du mois sont ENFIN envoyées au modèle (avant, il n'en recevait aucune
                    // et inventait : coupe imaginaire, adversaires et chiffres hors sol).
                    aiTxt = await aiCompose(
                        `Rédige le récap mensuel des Lynx de Valence (${monthLabel}, saison ${activeSeason}). Voici TOUTES les données du mois — il n'y a RIEN d'autre à ta disposition :\n\n${monthData}`,
                        `Tu es le rédacteur du site officiel des Lynx de Valence (hockey sur glace, France). Rédige un récap mensuel vivant de 150 à 250 mots, en français, ton passionné, en Markdown sans titre ni heading. RÈGLE ABSOLUE — AUCUNE INVENTION : tu n'as le droit d'écrire QUE ce qui figure dans les données du message. Interdiction formelle de mentionner une compétition (coupe, Coupe de France, Ligue Magnus, phase de groupes, huitièmes de finale...), une équipe, un joueur, un score, un classement ou un chiffre qui n'apparaît pas dans les données. Pas de recherche internet. Ne recopie pas les titres de sections : transforme résultats, bilan, buteurs, classement et prochain match en texte fluide. Termine par une anticipation mesurée portant uniquement sur le prochain match listé.`
                    );
                } catch (e) { aiTxt = null; }
                const fallback = `Un mois chargé côté Lynx : ${w} victoire${w > 1 ? 's' : ''} sur ${monthMatches.length} matchs, ${gf} buts marqués pour ${ga} encaissés.\n\n${monthData}`;
                const content = (aiTxt ? aiTxt.trim() + '\n\n' : '') + monthData + '\n\n*Article généré automatiquement par le site.*';
                if (draftCapture) { draftCapture = { docId, sources: [monthLabel, resTxt, pronTxt, scorersTxt, rankTxt2].filter(Boolean).join('\n'), payload: { title, content, date: new Date().toISOString(), auto: true, kind: 'month', season: activeSeason, monthKey } }; return 'draft'; } // v2.22 : mode brouillon
                await setDoc(doc(db, `${basePath}/news/${docId}`), { title, content, date: new Date().toISOString(), auto: true, kind: 'month', season: activeSeason, monthKey });
                return 'ok';
            } catch (e) { console.warn('generateMonthArticle', e); return 'error'; }
        }
        async function autoMonthCheck() {
            try {
                if (!db || fbLoadFailed || !allMatches.length || !activeSeason) return;
                const now = new Date();
                const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
                const docId = `auto_month_${hashId(activeSeason + '_' + prev.getFullYear() + '-' + String(prev.getMonth() + 1).padStart(2, '0'))}`;
                if (newsList.some(n => n.id === docId)) return;
                await generateMonthArticle();
            } catch (e) { console.warn('autoMonthCheck', e); }
        }

        // --- Export du flux RSS (XML) : uniquement les actus du site (articles Lynx) ---
        function buildRssXml() {
            const items = [...newsList].sort((a, b) => new Date(b.date) - new Date(a.date));
            if (!items.length) return null;
            const base = (location.origin && location.origin.startsWith('http') ? location.origin + location.pathname : 'https://gedebelcho7.github.io/lynx-feed/app/');
            // URL publique de la page actus (GitHub Pages) : la cible des <link> de chaque item du flux
            const pagesBase = String(rssPublicUrl || '').replace(/\/?feed\.xml\s*$/, '').replace(/\/?$/, '/');
            // lastBuildDate = date du dernier article (pas "maintenant") → le fichier ne change
            // que si un article change : pas de commit GitHub inutile à chaque publication.
            const feed = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Flux Lynx de Valence — généré par l'app v${APP_VERSION} -->
<rss version="2.0">
<channel>
<title>Les Lynx de Valence — Actus officielles</title>
<link>${xmlEsc(base)}</link>
<description>Résultats, classements et pronostics des Lynx de Valence (hockey sur glace, France)</description>
<language>fr</language>
<lastBuildDate>${new Date(items[0].date).toUTCString()}</lastBuildDate>
${items.map(n => `<item>
<title>${xmlEsc(n.title)}</title>
<description>${xmlEsc((n.content || '').replace(/[#*>]/g, '').substring(0, 400))}…</description>
<link>${xmlEsc(pagesBase ? pagesBase + 'actus.html#lynx-' + String(n.id || hashId(n.title)) : base)}</link>
<pubDate>${new Date(n.date).toUTCString()}</pubDate>
<guid isPermaLink="false">lynx-${hashId(n.id)}</guid>
</item>`).join('\n')}
</channel>
</rss>`;
            return feed;
        }
        // === PUBLICATION DU FLUX EN LIGNE DEPUIS L'APP LOCALE (API GitHub) ===
        // Le code reste en local ; seul le fichier feed.xml vit sur GitHub (Pages).
        let lastPublishedRss = null; let rssAutoTimer = null; let rssAutoPublish = false; let rssFetchedOnline = false; let rssLastPublishedAt = "";
        // Au premier lancement : on récupère le flux déjà en ligne pour ne republier QUE si les articles changent
        async function syncLastPublishedRss() {
            if (rssFetchedOnline || !ghRssRepo || !ghRssToken) return;
            rssFetchedOnline = true;
            try {
                const r = await fetch(`https://api.github.com/repos/${ghRssRepo}/contents/feed.xml`, { headers: { 'Authorization': `Bearer ${ghRssToken}`, 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } });
                if (r.ok) { const j = await r.json(); lastPublishedRss = decodeURIComponent(escape(atob(String(j.content || '').replace(/\s/g, '')))); }
            } catch (e) { /* pas grave : on republiera une fois */ }
        }
        function updateRssPublishStatus() {
            const st = document.getElementById('rss-publish-status');
            if (!st) return;
            st.className = 'text-[10px] font-bold mt-1';
            const d = typeof rssLastPublishedAt === 'string' && rssLastPublishedAt ? new Date(rssLastPublishedAt) : null;
            if (d) {
                const age = Date.now() - d.getTime();
                if (!rssAutoPublish && age > 7 * 24 * 3600e3) { st.className += ' text-amber-500'; st.textContent = `⚠ Flux en ligne potentiellement obsolète (publié le ${d.toLocaleDateString('fr-FR')} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}) — republie ou active la publication automatique`; }
                else { st.className += ' text-emerald-600 dark:text-emerald-400'; st.textContent = `Flux publié pour la dernière fois le ${d.toLocaleDateString('fr-FR')} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`; }
            } else if (newsList.length) { st.className += ' text-gray-400'; st.textContent = 'Flux jamais publié en ligne pour l\'instant.'; }
            else { st.textContent = ''; }
        }
        // Envoie (ou met à jour) un fichier du mini-dépôt GitHub
        async function ghPutFile(path, content, message) {
            const ghHeaders = { 'Authorization': `Bearer ${ghRssToken}`, 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
            // On récupère le sha du fichier existant (obligatoire pour le mettre à jour)
            let sha = null;
            const rGet = await fetch(`https://api.github.com/repos/${ghRssRepo}/contents/${path}`, { headers: ghHeaders });
            if (rGet.ok) { const j = await rGet.json(); sha = j.sha; }
            const rPut = await fetch(`https://api.github.com/repos/${ghRssRepo}/contents/${path}`, {
                method: 'PUT',
                headers: { ...ghHeaders, 'Content-Type': 'application/json' },
                body: JSON.stringify({ message, content: btoa(unescape(encodeURIComponent(content))), sha: sha || undefined })
            });
            if (!rPut.ok) { const err = await rPut.json().catch(() => ({})); throw new Error(`GitHub HTTP ${rPut.status} — ${String(err.message || 'erreur').slice(0, 150)}`); }
            return true;
        }
        // Page "actus" figée : les fans sans lecteur RSS peuvent lire les actus en ligne
        // (publiée sur le même dépôt GitHub : pseudo.github.io/lynx-feed/actus.html)
        function buildStaticNewsHtml() {
            const items = [...newsList].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 30);
            if (!items.length) return null;
            // v2.61 : mise en page presse — une lettre rouge en tête d'article, titre serif fort, date en ourlet,
            // paragraphes aérés (interlignes 1,75), texte intégral (plus de coupure à 600 signes)
            const parasOf = (txt) => String(txt || '').replace(/[#*>]/g, '').split(/\n+/).map(s => s.trim()).filter(Boolean);
            const cards = items.map(n => {
                const ps = parasOf(n.content);
                const body = ps.map((p, i) => `<p${i === 0 ? ' class="lead"' : ''}>${xmlEsc(p)}</p>`).join('');
                return `<article class="article" id="lynx-${n.id || hashId(n.title)}"><div class="dateline">${new Date(n.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div><h2>${xmlEsc(n.title)}</h2><div class="content">${body}</div></article>`;
            }).join('\n');
            return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Les Lynx de Valence — Actus</title>
<style>
body { font-family: system-ui, sans-serif; background: #111827; color: #e5e7eb; max-width: 680px; margin: 0 auto; padding: 32px 16px; }
.masthead { border-bottom: 3px solid #d90429; padding-bottom: 10px; margin-bottom: 20px; display: flex; align-items: baseline; justify-content: space-between; }
.masthead h1 { color: #d90429; font-size: 22px; letter-spacing: .5px; margin: 0; text-transform: uppercase; }
.masthead span { color: #6b7280; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; }
.article { padding: 22px 0; border-bottom: 1px solid #374151; }
.article:last-of-type { border-bottom: 0; }
.dateline { color: #9ca3af; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.2px; margin-bottom: 6px; }
.article h2 { font-family: Georgia, 'Times New Roman', serif; font-size: 26px; line-height: 1.2; margin: 0 0 12px 0; color: #f9fafb; }
.content { font-family: Georgia, 'Times New Roman', serif; font-size: 16px; line-height: 1.75; color: #d1d5db; }
.content p { margin: 0 0 14px 0; }
.content p.lead { font-size: 18px; color: #f3f4f6; }
.content p.lead::first-letter { font-size: 2.6em; float: left; line-height: .9; padding: 2px 8px 0 0; color: #d90429; font-weight: bold; }
.foot { color: #6b7280; font-size: 11px; margin-top: 26px; }
</style>
</head>
<body>
<div class="masthead"><h1>🏒 Les Lynx de Valence</h1><span>Actus</span></div>
${cards}
<p class="foot">Les Lynx de Valence — flux généré par l'app v${APP_VERSION}</p>
</body>
</html>`;
        }
        async function publishRssOnline(silent) {
            if (!ghRssRepo || !ghRssToken) { if (!silent) appAlert("Configure ghRssRepo et ghRssToken en haut du script (mini-dépôt GitHub + token fine-grained)."); return { ok: false, error: 'no-config' }; }
            const xml = buildRssXml();
            if (!xml) { if (!silent) appAlert("Aucune actualité à publier — génère d'abord un article."); return { ok: false, error: 'empty' }; }
            try {
                await ghPutFile('feed.xml', xml, 'Flux RSS Lynx mis à jour depuis l\'app');
                lastPublishedRss = xml;
                // Page "actus" figée en bonus (même dépôt, même URL)
                const htmlPage = buildStaticNewsHtml();
                if (htmlPage) { try { await ghPutFile('actus.html', htmlPage, 'Page actus Lynx mise à jour'); } catch (e) { console.warn('actus.html non publié :', e); } }
                rssLastPublishedAt = new Date().toISOString();
                try { await setDoc(doc(db, `${basePath}/settings/general`), { rssLastPublishedAt }, { merge: true }); } catch (e) { /* stockage facultatif */ }
                updateRssPublishStatus();
                if (!silent) appAlert("Publié en ligne ! 🎉\n\n• feed.xml (ton flux RSS)\n• actus.html (page des actus lisible par tous)\n\nEn ligne d'ici 1 à 2 minutes sur ton GitHub Pages.");
                return { ok: true };
            } catch (e) {
                if (!silent) appAlert("Échec de la publication du flux : " + String(e.message || e).slice(0, 200));
                return { ok: false, error: String(e) };
            }
        }
        // Aperçu du flux : les 5 premiers articles tels qu'ils seront publiés
        function previewRssFeed() {
            const items = [...newsList].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);
            if (!items.length) { appAlert('Aucun article à prévisualiser — génère d\'abord un article.'); return; }
            const html = `<div class="text-[10px] text-gray-400 italic mb-3">Aperçu des ${items.length} premiers articles du flux RSS (sur ${newsList.length} au total)</div>` + items.map(n => `<div class="mb-4 pb-3 border-b dark:border-gray-700"><div class="text-[10px] font-bold text-gray-400 uppercase mb-1">${new Date(n.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div><h3 class="font-black text-lynx-red text-lg mb-1">${xmlEsc(n.title)}</h3><div class="text-sm leading-relaxed">${xmlEsc(String(n.content || '').replace(/[#*>]/g, '')).slice(0, 300)}…</div></div>`).join('');
            document.getElementById('news-modal-content').innerHTML = html;
            toggleModal('news-modal', true);
        }
        // Diagnostic complet de la config GitHub (dépôt, token, flux déjà en ligne, Pages)
        async function checkGhConfig() {
            if (!ghRssRepo || !ghRssToken) { appAlert("Config incomplète : remplis en haut du script :\n\nghRssRepo = \"ton-pseudo/lynx-feed\"\nghRssToken = ton token GitHub fine-grained (kit de déploiement, Formule A)"); return; }
            const steps = ['1. ✓ ghRssRepo et ghRssToken remplis'];
            const ghH = { 'Authorization': `Bearer ${ghRssToken}`, 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
            let ok = true;
            try {
                const r = await fetch(`https://api.github.com/repos/${ghRssRepo}`, { headers: ghH });
                if (r.ok) steps.push(`2. ✓ Dépôt ${ghRssRepo} accessible avec ton token`);
                else if (r.status === 401) { steps.push('2. ✗ Token invalide ou expiré (HTTP 401) → génère-en un nouveau sur GitHub (Settings → Developer settings → Fine-grained tokens)'); ok = false; }
                else if (r.status === 404) { steps.push(`2. ✗ Dépôt ${ghRssRepo} introuvable (HTTP 404) → vérifie le nom exact "pseudo/dépôt"`); ok = false; }
                else if (r.status === 403) { steps.push('2. ✗ Accès refusé (HTTP 403) → le token n\'a pas accès à ce dépôt : régénère-le en cochant bien "lynx-feed" dans Repository access'); ok = false; }
                else { steps.push(`2. ✗ Réponse inattendue de GitHub (HTTP ${r.status})`); ok = false; }
            } catch (e) { steps.push('2. ✗ Impossible de joindre api.github.com (vérifie ta connexion internet)'); ok = false; }
            if (ok) {
                try {
                    const r2 = await fetch(`https://api.github.com/repos/${ghRssRepo}/contents/feed.xml`, { headers: ghH });
                    steps.push(r2.ok ? '3. ✓ feed.xml déjà en ligne (flux publié au moins une fois)' : '3. ℹ feed.xml pas encore publié → clique sur "Publier flux en ligne"');
                } catch (e) { steps.push('3. ℹ Impossible de vérifier feed.xml'); }
                if (rssPublicUrl) {
                    try {
                        const r3 = await fetch(rssPublicUrl);
                        if (r3.ok) steps.push(`4. ✓ Le flux répond en ligne (${rssPublicUrl})`);
                        else steps.push(`4. ℹ ${rssPublicUrl} répond HTTP ${r3.status} → si 404, vérifie que GitHub Pages est activé (Settings → Pages du dépôt)`);
                    } catch (e) { steps.push('4. ℹ Impossible de tester l\'URL publique — pas bloquant'); }
                } else steps.push('4. ℹ Renseigne l\'URL publique du flux (Admin → RSS) pour tester le rendu en ligne');
            }
            appAlert(`Vérification de la configuration GitHub :\n\n${steps.join('\n')}`);
        }
        function maybeAutoPublishRss() {
            if (!rssAutoPublish || !ghRssRepo || !ghRssToken) return;
            if (rssAutoTimer) clearTimeout(rssAutoTimer);
            rssAutoTimer = setTimeout(async () => {
                rssAutoTimer = null;
                await syncLastPublishedRss();
                const xml = buildRssXml();
                if (xml && xml !== lastPublishedRss) { try { await publishRssOnline(true); console.log('Flux RSS republié en ligne (auto).'); } catch (e) { console.warn('Auto-publish RSS :', e); } }
            }, 20000);
        }
        function exportRssFeed() {
            const feed = buildRssXml();
            if (!feed) { appAlert('Aucune actualité à exporter — publie ou génère d\'abord un article.'); return; }
            const blob = new Blob([feed], { type: 'application/rss+xml;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.setAttribute('href', url);
            link.setAttribute('download', 'feed_lynx_valence.xml');
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            appAlert('Flux RSS généré : feed_lynx_valence.xml');
        }
