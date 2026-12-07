//        ===== LECTEUR RSS (hashId, proxies, filtrage) + STATS VISUELLES (graphiques, supériorités, classement, chauds du moment) =====
        // NB : hashId (util de hachage utilisé aussi par l export .ics et le push) est déclaré ici, comme dans le monolithe.
        // ==================== LECTEUR RSS (filtrage par mots-clés Lynx) ====================
        const hashId = (s) => { let h = 5381; const str = String(s); for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0; return 'h' + h.toString(36); };
        const RSS_PROXIES = [
            (u) => u, // essai direct : certains flux (Bluesky, forums...) autorisent déjà le CORS
            (u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
            (u) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(u)}`,
            (u) => `https://corsproxy.io/?url=${encodeURIComponent(u)}`,
            (u) => `https://api.allorigins.win/get?url=${encodeURIComponent(u)}`, // variante JSON {contents} — gérée plus bas
            (u) => `https://r.jina.ai/${u}` // extracteur de page : passe souvent là où les sites bloquent les proxys classiques
        ];
        async function fetchFeedText(url) {
            for (const mk of RSS_PROXIES) {
                try {
                    const r = await fetch(mk(url), { signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined });
                    if (r.ok) { let t = await r.text(); if (t && t.length > 60) { try { const j = JSON.parse(t); if (j && typeof j.contents === 'string' && j.contents.length > 60) t = j.contents; } catch (e) {} return t; } }
                } catch (e) { /* proxy suivant */ }
            }
            throw new Error('Flux inaccessible (CORS/proxy)');
        }
        function parseFeedXml(xmlText, feedName) {
            let d = new DOMParser().parseFromString(xmlText, 'text/xml');
            if (d.querySelector('parsererror')) d = new DOMParser().parseFromString(xmlText, 'text/html');
            const items = [...d.querySelectorAll('item'), ...d.querySelectorAll('entry')];
            return items.map(it => {
                const g = (sel) => { const el = it.querySelector(sel); return el ? el.textContent.trim() : ''; };
                let link = g('link');
                const linkEl = it.querySelector('link');
                if (linkEl && linkEl.getAttribute && linkEl.getAttribute('href')) link = linkEl.getAttribute('href');
                return { title: g('title'), link, pubDate: g('pubDate') || g('updated') || g('published'), description: g('description') || g('summary') || g('content'), source: feedName };
            });
        }
        // v2.18 : tous les mots-clés reconnus pour une équipe — son nom complet (avec et sans article)
        // et les alias saisis en Admin (ex. « les Corsaires de Nantes » → aussi « nantes »).
        function teamKwList(teamName) {
            const k = normalize(teamName || '');
            const out = new Set();
            if (k) {
                out.add(k);
                const stripped = k.replace(/^(les|la|le|l|the)\s+/, '');
                if (stripped && stripped !== k) out.add(stripped);
                Object.entries(rssTeamAliases || {}).forEach(([tn, al]) => {
                    if (tn === k || tn.includes(k) || k.includes(tn)) (al || []).forEach(a2 => { const n = normalize(a2); if (n) out.add(n); });
                });
            }
            return [...out].filter(Boolean);
        }
        // v2.18 : filtre automatique « prochain adversaire » — ses mots-clés s'ajoutent à TOUS les flux
        // jusqu'à 3 h après le coup d'envoi, puis suivent le match suivant.
        function refreshRssDynKws() {
            try {
                const now = Date.now();
                const m = allMatches.filter(x => x.season === activeSeason && !isMatchFinished(x) &&
                        new Date(x.date).getTime() + 3 * 3600e3 > now &&
                        (normalize(x.homeTeam).includes('valence') || normalize(x.awayTeam).includes('valence')))
                    .sort((a, b) => new Date(a.date) - new Date(b.date))[0];
                const opp = m ? (normalize(m.homeTeam).includes('valence') ? m.awayTeam : m.homeTeam) : '';
                rssDynKws = opp ? teamKwList(opp) : [];
            } catch (e) { rssDynKws = []; }
        }
        function keywordMatch(item, feed) {
            const fk = feed && feed.kws ? String(feed.kws).split(/[;,]/).map(s => s.trim()).filter(Boolean) : null;
            // v2.22 : les mots-clés « prochain adversaire » ne passent PLUS sur les flux qui ont leurs propres
            // restrictions (kws) — ils ne s'ajoutent qu'aux flux au filtre global, sinon les restrictions
            // individuelles étaient ignorées pour ces articles.
            const kws = [...(fk && fk.length ? fk : rssKeywords), ...((fk && fk.length) ? [] : rssDynKws)];
            const hay = normalize(item.title + ' ' + (item.description || '').replace(/<[^>]*>/g, ' '));
            return kws.filter(k => k && k.trim() && hay.includes(normalize(k)));
        }
        async function saveRssSettings(feeds, keywords) {
            await setDoc(doc(db, `${basePath}/settings/general`), { rssFeeds: feeds, rssKeywords: keywords, rssTeamAliases }, { merge: true });
        }
        let rssRefreshing = false; let lastRssRefresh = 0;
        async function refreshRss(manual) {
            if (rssRefreshing) return;
            const now = Date.now();
            if (!manual && now - lastRssRefresh < 10 * 60 * 1000) return;
            rssRefreshing = true; lastRssRefresh = now;
            refreshRssDynKws(); // v2.18 : mots-clés du prochain adversaire à jour avant l'analyse
            const setStat = (t) => { const el = document.getElementById('rss-refresh-status'); if (el) el.innerHTML = t; };
            setStat('<i class="fa-solid fa-spinner fa-spin mr-1"></i>Analyse des flux RSS en cours...');
            const existing = new Set(rssItems.map(i => (i.link || i.title || '').trim().toLowerCase()));
            let saved = 0, okFeeds = 0; const failed = [];
            for (const feed of rssFeeds) {
                try {
                    const xml = await fetchFeedText(feed.url);
                    const items = parseFeedXml(xml, feed.name);
                    for (const it of items) {
                        const hits = keywordMatch(it, feed);
                        if (!hits.length) continue;
                        const key = (it.link || it.title || '').trim().toLowerCase();
                        if (!key || existing.has(key)) continue;
                        existing.add(key);
                        let d = it.pubDate ? new Date(it.pubDate) : new Date();
                        if (isNaN(d.getTime())) d = new Date();
                        await setDoc(doc(db, `${basePath}/rss-items/${hashId(key)}`), {
                            title: it.title, link: it.link || '',
                            description: (it.description || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 400),
                            source: feed.name, keywords: hits.join(', '),
                            pubDate: d.toISOString(), fetchedAt: new Date().toISOString()
                        }, { merge: true });
                        saved++;
                    }
                    feed._ok = true; okFeeds++;
                } catch (e) { feed._ok = false; failed.push(feed.name); }
                renderRssAdmin();
            }
            setStat(`Analyse terminée : ${saved} nouvel(s) article(s) Lynx enregistré(s). Flux OK : ${okFeeds}/${rssFeeds.length}${failed.length ? ' — échecs : ' + failed.join(', ') : ''}.`);
            rssRefreshing = false;
            renderRssSection();
        }
        // ==================== STATS VISUELLES (graphiques) ====================
        function chartBarRow(label, value, max, hl) {
            const pct = max > 0 ? Math.max(3, Math.round(value / max * 100)) : 0;
            return `<div class="flex items-center gap-2 mb-2 text-sm">
                <span class="w-28 md:w-40 truncate font-semibold text-right flex-none" title="${label}">${label}</span>
                <div class="flex-1 h-5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden"><div class="h-full rounded-full transition-all duration-500 ${hl ? 'bg-lynx-red' : 'bg-emerald-500'}" style="width:${pct}%"></div></div>
                <span class="w-10 text-right font-black flex-none">${value}</span>
            </div>`;
        }
        function renderChartBars(elId, rows) {
            const el = document.getElementById(elId);
            if (!el) return;
            if (!rows.length) { el.innerHTML = '<p class="text-gray-400 italic text-sm">Pas encore de données pour cette saison.</p>'; return; }
            const max = Math.max(...rows.map(r => r.value), 1);
            el.innerHTML = rows.map(r => chartBarRow(r.label, r.value, max, r.hl)).join('');
        }
        function renderChartLynxForm() {
            const el = document.getElementById('chart-lynx-form');
            if (!el) return;
            const played = allMatches.filter(m => m.season === activeSeason && /valence/i.test(`${m.homeTeam || ''}${m.awayTeam || ''}`) && m.scoreHome !== null && m.scoreHome !== undefined && m.scoreAway !== null && m.scoreAway !== undefined).sort((a, b) => new Date(a.date) - new Date(b.date)).slice(-12);
            if (!played.length) { el.innerHTML = '<p class="text-gray-400 italic text-sm">Aucun match joué à afficher pour cette saison.</p>'; return; }
            const res = played.map(m => {
                const isHome = /valence/i.test(m.homeTeam || '');
                const my = isHome ? m.scoreHome : m.scoreAway, opp = isHome ? m.scoreAway : m.scoreHome;
                return { r: my > opp ? 'V' : (my < opp ? 'D' : 'N'), my, opp, oppName: isHome ? m.awayTeam : m.homeTeam, date: m.date };
            });
            const counts = { V: 0, D: 0, N: 0 }; res.forEach(x => counts[x.r]++);
            let streak = 0; const lastR = res[res.length - 1].r;
            for (let i = res.length - 1; i >= 0 && res[i].r === lastR; i--) streak++;
            const squares = res.map((x, i) => `<span class="inline-flex items-center justify-center w-8 h-8 md:w-9 md:h-9 rounded-lg font-black text-white text-sm cursor-default" style="background:${x.r === 'V' ? '#10b981' : (x.r === 'D' ? '#ef4444' : '#9ca3af')}" title="${x.oppName} — ${x.my}:${x.opp} (${new Date(x.date).toLocaleDateString('fr-FR')})">${x.r}</span>`).join('');
            el.innerHTML = `<div class="flex flex-wrap gap-2 mb-3">${squares}</div>
                <div class="flex flex-wrap gap-4 text-sm font-bold text-gray-600 dark:text-gray-300">
                    <span><span class="text-emerald-500">${counts.V} V</span> · <span class="text-red-500">${counts.D} D</span> · <span class="text-gray-400">${counts.N} N</span> <span class="text-xs font-normal text-gray-400">(sur ${res.length} matchs)</span></span>
                    <span>Série en cours : <span class="${lastR === 'V' ? 'text-emerald-500' : (lastR === 'D' ? 'text-red-500' : 'text-gray-400')}">${streak} ${lastR === 'V' ? 'victoire(s)' : (lastR === 'D' ? 'défaite(s)' : 'nul(s)')}</span></span>
                </div>
                <p class="text-[10px] text-gray-400 mt-2 italic">Passe la souris sur une case pour voir le match (le plus récent est à droite).</p>`;
        }
        // v2.16 : helper module — lire une collection (le dbFetchCol interne à bootApp n'est pas visible à cette portée, l'ancien appel ici échouait en silence)
        async function dbFetchCol(name) {
            const snap = await getDocs(collection(db, basePath + '/' + name));
            const out = [];
            snap.forEach(d => out.push({ id: d.id, data: d.data() }));
            return out;
        }
        // v2.16 : spécial teams saison, calculées depuis les rapports live FFHG archivés (sup. num., inf. num., buts en infériorité)
        let _stCache = { t: 0, v: null };
        async function specialTeamsSeason() {
            if (_stCache.v && Date.now() - _stCache.t < 5 * 60 * 1000) return _stCache.v;
            // v2.33 : source = lvLiveReportsClean (module 22) — un rapport par match, événements dédoublonnés.
            const reps = ((typeof lvLiveReportsClean === 'function') ? (await lvLiveReportsClean()).kept.map(k => Object.assign({}, k.rep, { events: k.events, _id: k.id })) : (await dbFetchCol('live-reports')).map(d => Object.assign({}, d.data, { _id: d.id })))
                .filter(r => r && Array.isArray(r.events) && (!r.season || String(r.season) === String(activeSeason)));
            let ppChances = 0, ppGoals = 0, pkChances = 0, pkGa = 0, shGoals = 0;
            reps.forEach(rep => {
                const lx = normalize(rep.homeTeam || '').includes('valence') ? 'H' : (normalize(rep.awayTeam || '').includes('valence') ? 'A' : null);
                if (!lx) return;
                (rep.events || []).forEach(e => {
                    if (!e || !e.ty) return;
                    if (e.ty === 'SANCTION') { if (e.side === lx) pkChances++; else ppChances++; }
                    else if (e.ty === 'BUT') {
                        if (e.side === lx && e.sit === 'SUP') ppGoals++;
                        else if (e.side !== lx && e.sit === 'SUP') pkGa++;
                        if (e.side === lx && e.sit === 'INF') shGoals++;
                    }
                });
            });
            const out = { games: reps.length, ppChances, ppGoals, pkChances, pkGa, shGoals, ppPct: ppChances ? Math.round(ppGoals * 1000 / ppChances) / 10 : null, pkPct: pkChances ? Math.round((1 - pkGa / pkChances) * 1000) / 10 : null };
            _stCache = { t: Date.now(), v: out };
            return out;
        }
        async function renderSpecialTeams() {
            const el = document.getElementById('chart-special-teams');
            if (!el) return;
            try {
                const st = await specialTeamsSeason();
                if (!st.games || (!st.ppChances && !st.pkChances)) { el.innerHTML = '<p class="text-gray-400 italic text-sm">Aucun match suivi en direct pour l\'instant.</p>'; return; }
                const bar = (label, pct, sub) => `<div class="mb-3"><div class="flex justify-between text-sm font-semibold mb-1"><span>${label}</span><span>${pct == null ? '—' : pct + ' %'}</span></div><div class="w-full h-3 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden"><div class="h-full bg-lynx-red rounded-full transition-all duration-500" style="width:${pct == null ? 0 : Math.max(0, Math.min(100, pct))}%"></div></div><p class="text-xs text-gray-400 mt-1">${sub}</p></div>`;
                el.innerHTML = bar('Supériorité numérique', st.ppPct, st.ppGoals + ' but(s) marqué(s) sur ' + st.ppChances + ' pénalités adverses')
                    + bar('Infériorité numérique', st.pkPct, st.pkGa + ' but(s) encaissé(s) sur ' + st.pkChances + ' pénalités Lynx')
                    + `<p class="text-xs text-gray-400">But(s) marqué(s) en infériorité numérique : <strong>${st.shGoals}</strong> · ${st.games} match(s) suivi(s) en direct cette saison.</p>`;
            } catch (e) { el.innerHTML = '<p class="text-gray-400 italic text-sm">Statistiques indisponibles.</p>'; }
        }
        // v2.17 : leaderboard Lynx — top pts/match + compteur ⭐ joueur du match (matchs suivis en direct)
        async function renderLynxLeaderboard() {
            const el = document.getElementById('lynx-leaderboard');
            if (!el) return;
            try {
                const lynxPlayed = allMatches.filter(m => m.season === activeSeason && /valence/i.test(`${m.homeTeam || ''}${m.awayTeam || ''}`) && isMatchFinished(m)).length;
                if (!lynxPlayed) { el.innerHTML = '<p class="text-gray-400 italic text-sm">Aucun match joué pour cette saison.</p>'; return; }
                let st = null;
                try { st = await livePlayerStats(); } catch (e) {}
                const mvpOf = (nm) => { const r = st ? st.byName.get(normalize(nm)) : null; return r ? r.mvp : 0; };
                const top = roster.filter(p => p.season === activeSeason).map(p => { const pts = (Number(p.goals) || 0) + (Number(p.assists) || 0); return { name: p.name, pts, pm: Math.round(pts / lynxPlayed * 100) / 100 }; }).sort((a, b) => b.pm - a.pm || b.pts - a.pts).slice(0, 3);
                if (!top.length) { el.innerHTML = '<p class="text-gray-400 italic text-sm">Aucun joueur importé pour cette saison.</p>'; return; }
                el.innerHTML = top.map((p, i) => { const mv = mvpOf(p.name); return `<div class="flex justify-between items-center py-2 border-b dark:border-gray-700 last:border-0"><span class="font-bold">${i === 0 ? '🥇 ' : i === 1 ? '🥈 ' : '🥉 '}${p.name}${leagueBadgeOf(p.name)}${mv ? ` <span class="text-xs text-purple-500 font-bold">⭐ joueur du match ${mv} fois</span>` : ''}</span><span class="font-black">${String(p.pm).replace('.', ',')} <span class="text-xs text-gray-400 font-normal">pts/match (${p.pts} pts)</span></span></div>`; }).join('');
            } catch (e) { el.innerHTML = ''; }
        }
        // v2.16 : joueurs Lynx en forme (points sur les 3 derniers matchs suivis en direct)
        async function hotLynxPlayers(n) {
            const cleanName = (s) => String(s || '').replace(/^assist\.?\s*/i, '').replace(/^N°\s*\d+\s*/i, '').trim();
            // v2.33 : source = lvLiveReportsClean — les 3 derniers matchs sont 3 matchs distincts, pas des doublons.
            const reps = ((typeof lvLiveReportsClean === 'function') ? (await lvLiveReportsClean()).kept.map(k => Object.assign({}, k.rep, { events: k.events, _id: k.id })) : (await dbFetchCol('live-reports')).map(d => Object.assign({}, d.data, { _id: d.id })))
                .filter(r => r && Array.isArray(r.events) && r.date && (!r.season || String(r.season) === String(activeSeason))).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 3);
            const map = new Map();
            reps.forEach(rep => {
                const lx = normalize(rep.homeTeam || '').includes('valence') ? 'H' : (normalize(rep.awayTeam || '').includes('valence') ? 'A' : null);
                if (!lx) return;
                (rep.events || []).forEach(e => {
                    if (!e || e.ty !== 'BUT' || e.side !== lx || !e.who) return;
                    const scorer = cleanName(String(e.who).split('(')[0]);
                    if (scorer) {
                        const rec = map.get(scorer) || { name: scorer, pts: 0, g: 0, a: 0 };
                        rec.pts++; rec.g++;
                        map.set(scorer, rec);
                    }
                    const m = String(e.who).match(/\(([^)]*)\)/);
                    if (m) m[1].split(',').forEach(part => {
                        const an = cleanName(part);
                        if (an) {
                            const rec = map.get(an) || { name: an, pts: 0, g: 0, a: 0 };
                            rec.pts++; rec.a++;
                            map.set(an, rec);
                        }
                    });
                });
            });
            return [...map.values()].sort((a, b) => b.pts - a.pts || b.g - a.g).slice(0, n || 3);
        }
        function renderCharts() {
            renderChartLynxForm();
            renderChartBars('chart-lynx-goals', roster.filter(p => p.season === activeSeason).sort((a, b) => (b.goals || 0) - (a.goals || 0)).slice(0, 8).map(p => ({ label: p.name, value: p.goals || 0, hl: false })));
            renderChartBars('chart-league-pts', leaguePlayers.filter(p => p.season === activeSeason).sort((a, b) => (Number(b.pts) || 0) - (Number(a.pts) || 0)).slice(0, 8).map(p => ({ label: `${p.name} (${(p.team || '?').slice(0, 14)})`, value: Number(p.pts) || 0, hl: normalize(p.team).includes('valence') })));
            renderSpecialTeams();
            try { renderGoalsTiming(); } catch (e) {} // v2.21 : heatmap des buts par tranche de 10 min
            try { renderClubRecords(); } catch (e) {} // v2.21 : records du club toutes saisons
            renderLynxLeaderboard();
            // v2.16 : ratio points / match d'équipe joué (densité du calendrier — compare les pointeurs à égalité de matchs)
            const lynxPlayed = allMatches.filter(m => m.season === activeSeason && /valence/i.test(`${m.homeTeam || ''}${m.awayTeam || ''}`) && isMatchFinished(m)).length;
            renderChartBars('chart-pts-ratio', lynxPlayed ? roster.filter(p => p.season === activeSeason).map(p => ({ name: p.name, pts: (Number(p.goals) || 0) + (Number(p.assists) || 0) })).filter(p => p.pts > 0).sort((a, b) => b.pts - a.pts).slice(0, 8).map(p => ({ label: `${p.name} (${p.pts} pts)`, value: Math.round(p.pts / lynxPlayed * 100) / 100, hl: false })) : []);
        }
