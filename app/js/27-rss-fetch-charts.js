//        ===== LECTEUR RSS (hashId, proxies anti-bot, parseur hybride) + STATS VISUELLES (graphiques, supériorités, classement, chauds du moment) =====
        // NB : hashId (outil de hachage utilisé aussi par l'export .ics et le push) est déclaré ici, comme dans le monolithe.
        // ==================== LECTEUR RSS (filtrage par mots-clés Lynx & contournement Anti-Bot BANGER) ====================
        const hashId = (s) => { let h = 5381; const str = String(s); for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0; return 'h' + h.toString(36); };

        // Mémoire persistante des meilleures passerelles par domaine (évite de perdre du temps sur les proxys bloqués)
        const RSS_MEM_KEY = 'lynx_rss_best_strat_v1';
        const getBestStratMap = () => { try { return JSON.parse(localStorage.getItem(RSS_MEM_KEY) || '{}'); } catch (e) { return {}; } };
        const saveBestStrat = (domain, stratName) => {
            try { const m = getBestStratMap(); m[domain] = stratName; localStorage.setItem(RSS_MEM_KEY, JSON.stringify(m)); } catch (e) {}
        };

        // Cache mémoire court terme (20 min) pour éviter le ban IP en cas de rechargements rapprochés (ignoré si refresh manuel)
        const _rssMemCache = new Map();

        // Stratégies de récupération classées par technologie de contournement
        const RSS_STRATEGIES = [
            // Tier 1 : Direct & Convertisseurs RSS->JSON dédiés (IPs serveurs souvent whitelistées)
            { name: 'direct', tier: 1, build: (u) => u, type: 'raw' },
            { name: 'rss2json', tier: 1, build: (u) => `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(u)}`, type: 'rss2json' },
            { name: 'feed2json', tier: 1, build: (u) => `https://feed2json.org/convert?url=${encodeURIComponent(u)}`, type: 'feed2json' },
            // Tier 2 : Proxys CORS / Edge Workers
            { name: 'allorigins-raw', tier: 2, build: (u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`, type: 'raw' },
            { name: 'corsproxy', tier: 2, build: (u) => `https://corsproxy.io/?url=${encodeURIComponent(u)}`, type: 'raw' },
            { name: 'codetabs', tier: 2, build: (u) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(u)}`, type: 'raw' },
            { name: 'allorigins-json', tier: 2, build: (u) => `https://api.allorigins.win/get?url=${encodeURIComponent(u)}`, type: 'allorigins' },
            // Tier 3 : Navigateurs Headless / Extracteurs IA (contournent Cloudflare JS Challenge & Datadome)
            { name: 'jina', tier: 3, build: (u) => `https://r.jina.ai/${u}`, type: 'jina' },
            { name: 'jina-nocache', tier: 3, build: (u) => `https://r.jina.ai/${u}${u.includes('?') ? '&' : '?'}_cb=${Date.now()}`, type: 'jina' }
        ];

        // Détection fine des pages de blocage anti-bot (Cloudflare, Datadome, Akamai, Captcha)
        function detectBlockReason(text) {
            if (!text || text.length < 60) return 'Réponse vide';
            const head = text.slice(0, 2000).toLowerCase();
            if (head.includes('just a moment...') || head.includes('cf-browser-verification') || head.includes('attention required! | cloudflare') || head.includes('cf-challenge')) return 'Cloudflare';
            if (head.includes('datadome') || head.includes('captcha-delivery') || head.includes('geo.captcha-delivery')) return 'Datadome/Captcha';
            if (head.includes('access denied') && (head.includes('ray id') || head.includes('edgesuite') || head.includes('reference #'))) return 'WAF/Akamai';
            if (head.includes('enable javascript and cookies to continue')) return 'JS Challenge';
            return null;
        }

        // Parseur spécialisé pour la sortie Markdown de r.jina.ai (lorsque le flux est converti en texte/liens)
        function parseJinaFallback(text, feedName) {
            const items = [];
            const mdLinkRegex = /\[([^\]]{12,200})\]\((https?:\/\/[^\s)]+)\)/g;
            let match;
            const seen = new Set();
            while ((match = mdLinkRegex.exec(text)) !== null) {
                const title = match[1].replace(/\s+/g, ' ').trim();
                const link = match[2].trim();
                // Filtrer les ressources statiques et liens de navigation génériques
                if (/\.(png|jpg|jpeg|gif|svg|css|js|ico|woff2?)(\?|$)/i.test(link)) continue;
                if (/^(accueil|home|menu|connexion|login|inscription|contact|mentions|cookies|rss|feed|suivant|précédent)$/i.test(title)) continue;
                if (seen.has(link)) continue;
                seen.add(link);

                const start = Math.max(0, match.index - 120);
                const end = Math.min(text.length, match.index + match[0].length + 280);
                const snippet = text.slice(start, end).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[#*_`>|]/g, ' ').replace(/\s+/g, ' ').trim();
                items.push({ title, link, pubDate: new Date().toISOString(), description: snippet, source: feedName });
            }
            return items;
        }

        // Parseur universel : XML (RSS/Atom/RDF), JSON (rss2json/feed2json/Bluesky) et Markdown (Jina AI)
        function parseFeedData(payload, feedName, strategyType = 'raw') {
            if (!payload) return [];

            // Cas 1 : Réponse JSON structurée (rss2json ou feed2json)
            if (typeof payload === 'object' && Array.isArray(payload.items)) {
                return payload.items.map(it => ({
                    title: (it.title || '').trim(),
                    link: (it.link || it.url || '').trim(),
                    pubDate: it.pubDate || it.date_published || it.date_modified || '',
                    description: (it.description || it.content || it.content_html || it.summary || '').trim(),
                    source: feedName
                })).filter(it => it.title || it.link);
            }

            const rawText = String(payload);

            // Cas 2 : Extraction Jina AI en Markdown brut
            if (strategyType === 'jina' && !rawText.trim().startsWith('<')) {
                return parseJinaFallback(rawText, feedName);
            }

            // Cas 3 : XML standard (RSS 2.0 / Atom / RDF) avec nettoyage préventif des caractères illégaux
            const cleaned = rawText.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;');
            let d = new DOMParser().parseFromString(cleaned, 'text/xml');
            if (d.querySelector('parsererror')) {
                d = new DOMParser().parseFromString(cleaned, 'text/html');
            }

            const items = [...d.querySelectorAll('item'), ...d.querySelectorAll('entry')];
            const parsed = items.map(it => {
                const g = (sel) => { const el = it.querySelector(sel); return el ? el.textContent.trim() : ''; };
                let link = g('link');
                const linkEl = it.querySelector('link[href]') || it.querySelector('link');
                if (linkEl && linkEl.getAttribute && linkEl.getAttribute('href')) {
                    link = linkEl.getAttribute('href').trim();
                }
                if (!link || !link.startsWith('http')) {
                    const guid = g('guid');
                    if (guid.startsWith('http')) link = guid;
                }
                // Certains flux (Bluesky, Google Alerts) n'ont parfois qu'une description sans titre explicite
                let title = g('title');
                const desc = g('description') || g('summary') || g('content') || g('content\\:encoded');
                if (!title && desc) {
                    title = desc.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 110);
                }
                return {
                    title,
                    link,
                    pubDate: g('pubDate') || g('updated') || g('published') || g('dc\\:date') || g('date'),
                    description: desc,
                    source: feedName
                };
            }).filter(it => it.title || it.link);

            if (!parsed.length && strategyType === 'jina') {
                return parseJinaFallback(rawText, feedName);
            }
            return parsed;
        }

        // Exécute une stratégie unique avec timeout et vérification anti-bot
        async function trySingleStrategy(strat, cleanUrl, feedName) {
            const targetUrl = strat.build(cleanUrl);
            const r = await fetch(targetUrl, {
                signal: AbortSignal.timeout ? AbortSignal.timeout(11000) : undefined,
                headers: strat.type === 'direct' ? { 'Accept': 'application/rss+xml, application/xml, text/xml, */*' } : undefined
            });
            if (!r.ok) throw new Error(`HTTP ${r.status}`);

            const text = await r.text();
            const blockReason = detectBlockReason(text);
            if (blockReason) throw new Error(blockReason);

            let items = [];
            if (strat.type === 'rss2json') {
                const j = JSON.parse(text);
                if (j && j.status === 'ok' && Array.isArray(j.items)) items = parseFeedData(j, feedName, 'rss2json');
            } else if (strat.type === 'feed2json') {
                const j = JSON.parse(text);
                if (j && Array.isArray(j.items)) items = parseFeedData(j, feedName, 'feed2json');
            } else if (strat.type === 'allorigins') {
                const j = JSON.parse(text);
                if (j && typeof j.contents === 'string') {
                    const innerBlock = detectBlockReason(j.contents);
                    if (innerBlock) throw new Error(innerBlock);
                    items = parseFeedData(j.contents, feedName, 'raw');
                }
            } else {
                items = parseFeedData(text, feedName, strat.type);
            }

            if (!items || !items.length) throw new Error('0 article extrait');
            return { items, stratName: strat.name };
        }

        // Plan B : Si le flux RSS d'un site ultra-protégé (ex: EliteProspects) est bloqué, on tente la page web publique via Jina
        function getHtmlFallbackUrl(rssUrl) {
            if (/eliteprospects\.com\/rss\/team\/1236\/valence/i.test(rssUrl)) {
                return 'https://www.eliteprospects.com/team/1236/valence';
            }
            if (/eliteprospects\.com\/rss\/league\/france2/i.test(rssUrl)) {
                return 'https://www.eliteprospects.com/league/france2/transfers';
            }
            if (/eliteprospects\.com\/rss\/league\/france3/i.test(rssUrl)) {
                return 'https://www.eliteprospects.com/league/france3/transfers';
            }
            return null;
        }

        async function fetchAndParseFeed(url, feedName, forceRefresh = false) {
            const cleanUrl = String(url || '').trim();
            if (!cleanUrl) throw new Error('URL vide');

            // 1. Vérification du cache mémoire (20 minutes) si pas de rafraîchissement manuel
            const cached = _rssMemCache.get(cleanUrl);
            if (!forceRefresh && cached && (Date.now() - cached.ts < 20 * 60 * 1000)) {
                return cached.data;
            }

            let domain = 'default';
            try { domain = new URL(cleanUrl).hostname; } catch (e) {}

            // 2. Réordonner les stratégies pour tester en priorité celle qui a fonctionné la dernière fois sur ce domaine
            const bestMap = getBestStratMap();
            const preferredName = bestMap[domain];
            const ordered = [...RSS_STRATEGIES];
            if (preferredName) {
                const idx = ordered.findIndex(s => s.name === preferredName);
                if (idx > 0) { const [fav] = ordered.splice(idx, 1); ordered.unshift(fav); }
            }

            let lastError = 'Anti-bot';

            // 3. Si on a une stratégie favorite mémorisée, on la tente en solo ultra-rapide d'abord
            if (preferredName) {
                try {
                    const res = await trySingleStrategy(ordered[0], cleanUrl, feedName);
                    const out = { items: res.items, via: res.stratName };
                    _rssMemCache.set(cleanUrl, { ts: Date.now(), data: out });
                    return out;
                } catch (e) {
                    lastError = e.message || lastError;
                }
            }

            // 4. Course parallèle par vagues (Tier 1 -> Tier 2 -> Tier 3) via Promise.any : le premier qui passe gagne !
            const remaining = preferredName ? ordered.slice(1) : ordered;
            const tiers = [1, 2, 3];
            for (const t of tiers) {
                const wave = remaining.filter(s => s.tier === t);
                if (!wave.length) continue;
                try {
                    const winner = await Promise.any(wave.map(strat => trySingleStrategy(strat, cleanUrl, feedName)));
                    saveBestStrat(domain, winner.stratName);
                    const out = { items: winner.items, via: winner.stratName };
                    _rssMemCache.set(cleanUrl, { ts: Date.now(), data: out });
                    return out;
                } catch (aggErr) {
                    if (aggErr && Array.isArray(aggErr.errors) && aggErr.errors.length) {
                        lastError = aggErr.errors[aggErr.errors.length - 1].message || lastError;
                    }
                }
            }

            // 5. Ultime recours : Scraping de la page HTML équivalente via Jina AI (pour EliteProspects notamment)
            const fallbackPage = getHtmlFallbackUrl(cleanUrl);
            if (fallbackPage) {
                try {
                    const jinaStrat = { name: 'jina-html-fallback', build: (u) => `https://r.jina.ai/${u}`, type: 'jina' };
                    const res = await trySingleStrategy(jinaStrat, fallbackPage, feedName);
                    const out = { items: res.items, via: 'HTML-Fallback' };
                    _rssMemCache.set(cleanUrl, { ts: Date.now(), data: out });
                    return out;
                } catch (e) {}
            }

            throw new Error(lastError);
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
            // Joker "*" : accepte tout le flux sans filtrer (pratique pour les flux dédiés Lynx)
            if (kws.includes('*')) return ['tout'];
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
            setStat('<i class="fa-solid fa-spinner fa-spin mr-1"></i>Analyse parallèle des flux RSS (mode anti-bot actif)...');
            const existing = new Set(rssItems.map(i => (i.link || i.title || '').trim().toLowerCase()));
            let saved = 0, okFeeds = 0; const failed = [];

            // Traitement par lots de 4 flux en parallèle pour une vitesse maximale
            const CONCURRENCY = 4;
            for (let i = 0; i < rssFeeds.length; i += CONCURRENCY) {
                const batch = rssFeeds.slice(i, i + CONCURRENCY);
                await Promise.all(batch.map(async (feed) => {
                    try {
                        const { items, via } = await fetchAndParseFeed(feed.url, feed.name, !!manual);
                        for (const it of items) {
                            const hits = keywordMatch(it, feed);
                            if (!hits.length) continue;
                            const key = (it.link || it.title || '').trim().toLowerCase();
                            if (!key || existing.has(key)) continue;
                            existing.add(key);
                            let d = it.pubDate ? new Date(it.pubDate) : new Date();
                            if (isNaN(d.getTime())) d = new Date();
                            await setDoc(doc(db, `${basePath}/rss-items/${hashId(key)}`), {
                                title: it.title,
                                link: it.link || '',
                                description: (it.description || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 400),
                                source: feed.name,
                                keywords: hits.join(', '),
                                pubDate: d.toISOString(),
                                fetchedAt: new Date().toISOString()
                            }, { merge: true });
                            saved++;
                        }
                        feed._ok = true;
                        feed._via = via;
                        okFeeds++;
                    } catch (e) {
                        feed._ok = false;
                        feed._err = e.message || 'Bloqué';
                        failed.push(`${feed.name} (${feed._err})`);
                    }
                }));
                renderRssAdmin();
            }

            setStat(`Analyse terminée : <strong>${saved}</strong> nouvel(s) article(s) Lynx enregistré(s). Flux OK : <strong>${okFeeds}/${rssFeeds.length}</strong>${failed.length ? ' — échecs : ' + failed.join(', ') : ''}.`);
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
