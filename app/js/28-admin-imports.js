// ===== ADMIN : BILLETTERIE, DIAGNOSTIC, SECTIONS RSS, IMPORTS FFHG, SCHEDULEUI, TOGGLEMODAL =====
        // --- Billetterie : bannière « places en vente » sur l'accueil (détection automatique par l'action GitHub) ---
        function parseTicketDate(label) {
            try {
                const t = normalize(String(label || ''));
                const months = { janvier: 1, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, aout: 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12 };
                const mm = t.match(/(\d{1,2})\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\s+(\d{4})/);
                if (!mm) return null;
                const d = new Date(Number(mm[3]), months[mm[2]] - 1, Number(mm[1]));
                return isNaN(d.getTime()) ? null : d.getTime();
            } catch (e) { return null; }
        }
        function renderTicketBanner(list) {
            const el = document.getElementById('ticket-banner');
            if (!el) return;
            const now = Date.now();
            const cand = (list || ticketItems).map(t => ({ ...t, eventDate: parseTicketDate(t.label) }))
                .filter(t => t.url && (t.eventDate ? t.eventDate > now - 12 * 3600e3 : (t.detectedAt && now - new Date(t.detectedAt).getTime() < 14 * 24 * 3600e3)))
                .sort((a, b) => (a.eventDate || Infinity) - (b.eventDate || Infinity));
            const t = cand[0];
            if (!t) { el.innerHTML = ''; return; }
            el.innerHTML = `<div class="bg-gradient-to-r from-lynx-red to-red-700 text-white p-3 md:p-4 rounded-xl shadow-2xl flex flex-col md:flex-row items-center gap-3 border-2 border-red-300/50">
                <div class="text-2xl md:text-3xl">🎟️</div>
                <div class="flex-1 text-center md:text-left">
                    <div class="text-[10px] md:text-xs font-bold uppercase tracking-[0.25em] opacity-80 mb-0.5">Billetterie ouverte</div>
                    <div class="text-sm md:text-lg font-black leading-tight">${xmlEsc(t.label)}</div>
                </div>
                <a href="${xmlEsc(t.url)}" target="_blank" rel="noopener" class="bg-white text-lynx-red font-black text-xs md:text-sm px-4 py-2 rounded-lg shadow hover:bg-gray-100 hover:scale-105 transition whitespace-nowrap">Réserver mes places ↗</a>
            </div>`;
        }
        // --- Admin → Diagnostic : versions déployées + état de l'action GitHub (doc settings/health) ---
        function renderDiagPanel() {
            const el = document.getElementById('diag-panel');
            if (!el) return;
            const ago = (iso) => { if (!iso) return `jamais`; const ms = Date.now() - new Date(iso).getTime(); if (isNaN(ms) || ms < 0) return `à l'instant`; const mn = Math.round(ms / 60000); if (mn < 90) return `il y a ${mn} min`; return `il y a ${Math.round(mn / 60)} h`; };
            const h = actionHealth || {};
            const pt = pushTestState || {};
            const rows = [];
            rows.push(`<div class="p-2 rounded bg-white dark:bg-gray-700 flex justify-between gap-2"><span class="font-bold">🖥️ Site (index.html)</span><span class="font-mono font-bold">v${APP_VERSION}</span></div>`);
            rows.push(`<div class="p-2 rounded bg-white dark:bg-gray-700 flex justify-between gap-2"><span class="font-bold">⚙️ Action GitHub (reminders.mjs)</span><span class="font-mono ${h.v && h.v !== APP_VERSION ? 'text-orange-500 font-bold' : ''}">${h.v ? `v${h.v}` + (h.v !== APP_VERSION ? ` ⚠️ version différente du site (v${APP_VERSION}) — redéploie les deux` : '') : `⚠️ jamais vue — reminders.mjs pas déployé dans lynx-feed ?`}</span></div>`);
            rows.push(`<div class="p-2 rounded bg-white dark:bg-gray-700 flex justify-between gap-2"><span class="font-bold">⏱️ Dernière exécution action</span><span>${h.lastRunAt ? `${ago(h.lastRunAt)} (${h.runMode || '?'}) — ${h.subsCount ?? '?'} abonné(s) push` : `—`}</span></div>`);
            rows.push(`<div class="p-2 rounded bg-white dark:bg-gray-700 flex justify-between gap-2"><span class="font-bold">📤 Flux RSS public</span><span>${h.rssCycleAt ? `${ago(h.rssCycleAt)} — ${h.feedItems ?? '?'} items — ${h.extFresh ?? 0} actus presse synchronisée(s)` : `pas encore généré`}</span></div>`);
            rows.push(`<div class="p-2 rounded bg-white dark:bg-gray-700 flex justify-between gap-2"><span class="font-bold">🎟️ Billetterie</span><span>${h.lastTicketCheckAt ? `vérifiée ${ago(h.lastTicketCheckAt)} — ${h.billetterieSeen ?? 0} événement(s) en vente (${h.billetterieAdded ?? 0} ajouté(s) au dernier passage)` : `pas encore vérifiée`}</span></div>`);
            const lastTicket = (ticketItems || [])[0];
            if (lastTicket) rows.push(`<div class="p-2 rounded bg-lynx-red/10 text-[11px] leading-relaxed"><b>Dernière détection :</b> ${xmlEsc(lastTicket.label)} <span class="text-gray-400">(${ago(lastTicket.detectedAt)})</span></div>`);
            rows.push(`<div class="p-2 rounded bg-white dark:bg-gray-700 flex justify-between gap-2"><span class="font-bold">🔔 Test notifications</span><span>${pt.pushedTo != null ? `envoyé à ${pt.pushedTo} abonné(s), ${ago(pt.pushedAtIso)}` : (pt.requestedAt ? `demandé ${ago(pt.requestedAt)} — en attente de l'action GitHub (≤5 min)` : `jamais testé`)}</span></div>`);
            // v2.22 : visibilité des échecs push — clé VAPID vue par l'action + erreur du dernier test
            if (h.pushKeyOk && h.pushKeyOk !== 'oui') rows.push(`<div class="p-2 rounded bg-red-100 dark:bg-red-900/30 text-[11px] leading-relaxed"><b>🚫 Notifications push BLOQUÉES côté action :</b> ${xmlEsc(h.pushKeyOk)} — à corriger dans le dépôt lynx-feed (Secrets des Actions GitHub), puis re-cliquer le test.</div>`);
            if (pt.lastError) rows.push(`<div class="p-2 rounded bg-orange-100 dark:bg-orange-900/30 text-[11px] leading-relaxed"><b>⚠️ Dernier test push — erreur de l'action :</b> ${xmlEsc(pt.lastError)}</div>`);
            if (h.feedsFailed) rows.push(`<div class="p-2 rounded bg-orange-100 dark:bg-orange-900/30 text-[11px] leading-relaxed"><b>⚠️ Flux externes en échec :</b> ${xmlEsc(h.feedsFailed)}</div>`);
            el.innerHTML = rows.join('');
            try { scheduleFreshness(); } catch (e) {} // v2.22 : contrôle de fraîcheur (throttlé 60 s)
        }
        function renderRssSection() {
            const listEl = document.getElementById('rss-items-list');
            const filterSel = document.getElementById('rss-source-filter');
            if (!listEl) return;
            if (!rssItems.length && !(pressClips || []).length) {
                listEl.innerHTML = '<div class="bg-white/70 dark:bg-dark-card/70 p-6 rounded-xl shadow-xl text-center text-gray-500 italic">Aucune actualité enregistrée. Cliquez sur "Analyser les flux" (ou configurez flux et mots-clés dans Admin → RSS).</div>';
                return;
            }
            const sources = [...new Set(rssItems.map(i => i.source).filter(Boolean))].sort();
            if (filterSel) { const cur = filterSel.value; filterSel.innerHTML = '<option value="">Toutes sources</option>' + sources.map(s => `<option value="${s}">${s}</option>`).join(''); if (cur && sources.includes(cur)) filterSel.value = cur; }
            const src = filterSel ? filterSel.value : '';
            const searchEl = document.getElementById('rss-search');
            const q = normalize(searchEl ? searchEl.value : '');
            const rfEl = document.getElementById('rss-read-filter');
            const readF = rfEl ? (rfEl.value || 'all') : 'all';
            if (rfEl) { const nT = rssItems.filter(i => i.title).length; const nU = rssItems.filter(i => i.title && isItemUnread(i.id, i.pubDate || i.fetchedAt)).length; const cur2 = rfEl.value || 'all'; rfEl.innerHTML = `<option value="all">Tous (${nT})</option><option value="unread">● Non lus (${nU})</option><option value="read">✓ Lus (${nT - nU})</option>`; rfEl.value = cur2; if (!rfEl._wired) { rfEl._wired = true; rfEl.onchange = () => renderRssSection(); } }
            // v2.22 : échos presse collés à la main — affichés en tête des actus, lien vers la source
            const clipForm = document.getElementById('press-clip-form');
            if (clipForm && !clipForm._wired) {
                clipForm._wired = true;
                clipForm.onsubmit = async (e) => {
                    e.preventDefault();
                    const title = document.getElementById('clip-title').value.trim();
                    if (!title) return;
                    const cData = { title, source: document.getElementById('clip-source').value.trim() || 'presse', url: document.getElementById('clip-url').value.trim(), excerpt: document.getElementById('clip-excerpt').value.trim(), matchId: document.getElementById('clip-match').value || null, date: new Date().toISOString() };
                    try { await setDoc(doc(db, `${basePath}/press-clips/${hashId(title + Date.now())}`), cData); clipForm.reset(); appAlert('📌 Écho enregistré : visible dans les actus et utilisé par les articles IA (source citée).'); } catch (err) { appAlert('Erreur : ' + err.message); }
                };
            }
            const clipSel = document.getElementById('clip-match');
            if (clipSel) {
                const keep = clipSel.value;
                const vMatches = (allMatches || []).filter(m => m.season === activeSeason && (normalize(m.homeTeam).includes('valence') || normalize(m.awayTeam).includes('valence'))).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 30);
                const sig = vMatches.length;
                if (clipSel._sig !== sig) { clipSel._sig = sig; clipSel.innerHTML = '<option value="">Général (tous les articles)</option>' + vMatches.map(m => `<option value="${m.id}">${new Date(m.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} — ${xmlEsc(m.homeTeam)} vs ${xmlEsc(m.awayTeam)}</option>`).join(''); }
                clipSel.value = keep;
            }
            // v2.30 : les échos presse ne sont plus épinglés en tête des actus — ils sont mélangés au flux, triés par date avec les actus RSS.
            const clipCards = (pressClips || []).map(c => ({ d: new Date(c.date || 0).getTime() || 0, html: `<div class="bg-white/70 dark:bg-dark-card/70 p-4 rounded-xl shadow-md border-l-4 border-purple-500"><div class="flex justify-between items-start gap-2"><a href="${xmlEsc(c.url || '#')}" target="_blank" rel="noopener" class="font-bold hover:text-purple-600">📌 ${xmlEsc(c.title)}</a><span class="text-[10px] text-gray-400 whitespace-nowrap flex items-center gap-1">${c.date ? new Date(c.date).toLocaleDateString('fr-FR') : ''}${(!adminPassHash || adminUnlocked()) ? `<button class="delete-clip-btn text-red-400 hover:text-red-600" data-id="${c.id}" title="Supprimer"><i class="fa-solid fa-trash"></i></button>` : ''}</span></div>${c.excerpt ? `<div class="text-xs text-gray-500 mt-1 line-clamp-2">${xmlEsc(c.excerpt)}</div>` : ''}<div class="flex flex-wrap gap-1 mt-2 items-center"><span class="text-[9px] font-bold uppercase bg-purple-100 dark:bg-purple-900/40 px-2 py-0.5 rounded-full text-purple-600 dark:text-purple-300">${xmlEsc(c.source || 'presse')}</span>${c.matchId ? '<span class="text-[9px] font-bold bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded-full text-gray-500">match ciblé</span>' : ''}</div></div>` }));
            const items = rssItems.filter(i => i.title && (!src || i.source === src) && (!q || normalize(i.title + ' ' + (i.description || '')).includes(q)) && (readF === 'all' || (readF === 'unread' ? isItemUnread(i.id, i.pubDate || i.fetchedAt) : !isItemUnread(i.id, i.pubDate || i.fetchedAt)))).sort((a, b) => new Date(b.pubDate || b.fetchedAt || 0) - new Date(a.pubDate || a.fetchedAt || 0));
            const unreadRss = rssItems.filter(i => isItemUnread(i.id, i.pubDate || i.fetchedAt)).length;
            const rssCards = items.map(i => ({ d: new Date(i.pubDate || i.fetchedAt || 0).getTime() || 0, html: `
                <div class="bg-white/70 dark:bg-dark-card/70 p-4 rounded-xl shadow-md border-l-4 border-lynx-red rss-item-card cursor-pointer hover:shadow-lg transition" data-id="${i.id}">
                    <div class="flex justify-between items-start gap-2">
                        <a href="${i.link}" target="_blank" class="font-bold hover:text-lynx-red" onclick="event.stopPropagation()">${isItemUnread(i.id, i.pubDate || i.fetchedAt) ? '<span class="inline-block w-2 h-2 rounded-full bg-lynx-red mr-1.5" title="Non lu"></span>' : '<span class="text-gray-300 mr-1.5 font-bold" title="Lu">✓</span>'}${i.title}</a>
                        <span class="text-[10px] text-gray-400 whitespace-nowrap flex items-center gap-1">${new Date(i.pubDate || i.fetchedAt).toLocaleDateString('fr-FR')}<button class="share-rss-btn text-gray-400 hover:text-lynx-red" data-id="${i.id}" title="Partager (lien vers l'article d'origine + hashtags)"><i class="fa-solid fa-share-nodes"></i></button>${(!adminPassHash || adminUnlocked()) ? `<button class="delete-rssitem-btn text-red-400 hover:text-red-600" data-id="${i.id}" title="Supprimer"><i class="fa-solid fa-trash"></i></button>` : ''}</span>
                    </div>
                    <div class="text-xs text-gray-500 mt-1 line-clamp-2">${i.description || ''}</div>
                    <div class="flex flex-wrap gap-1 mt-2 items-center">
                        <span class="text-[9px] font-bold uppercase bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded-full text-gray-500">${i.source}</span>
                        ${(i.keywords || '').split(',').filter(Boolean).map(k => `<span class="text-[9px] font-bold bg-lynx-red/10 text-lynx-red px-2 py-0.5 rounded-full">#${k.trim()}</span>`).join('')}
                    </div>
                </div>` }));
            const feed = [...clipCards, ...rssCards].sort((a, b) => b.d - a.d).map(x => x.html).join('');
            listEl.innerHTML = (unreadRss ? `<button id="rss-mark-all" class="w-full py-2 mb-2 text-xs font-bold text-gray-400 hover:text-lynx-red transition"><i class="fa-solid fa-check-double mr-1"></i>Tout marquer lu (${unreadRss})</button>` : '') + (feed || '<div class="text-center text-gray-400 italic p-4">Aucun résultat pour ce filtre.</div>');
            document.querySelectorAll('.rss-item-card').forEach(c => c.onclick = (e) => {
                if (e.target.tagName === 'A') return;
                const it = rssItems.find(x => x.id === c.dataset.id);
                if (!it) return;
                markItemRead(it.id); renderRssSection();
                document.getElementById('news-modal-content').innerHTML = `<div class="text-gray-500 text-sm font-bold mb-2">${new Date(it.pubDate || it.fetchedAt).toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} — ${it.source}</div><h2 class="text-2xl md:text-3xl font-black mb-4 text-lynx-red">${it.title}</h2><div class="text-base leading-relaxed mb-4">${it.description || ''}</div><a href="${it.link}" target="_blank" class="text-blue-500 font-bold underline">Lire l'article complet ↗</a>`;
                toggleModal('news-modal', true);
            });
            document.querySelectorAll('.delete-rssitem-btn').forEach(b => b.onclick = (e) => { e.stopPropagation(); appConfirm('Supprimer cet item de presse ?', async () => { try { await deleteDoc(doc(db, `${basePath}/rss-items/${b.dataset.id}`)); } catch (err) {} }); });
            document.querySelectorAll('.delete-clip-btn').forEach(b => b.onclick = (e) => { e.stopPropagation(); appConfirm('Supprimer cet écho presse ?', async () => { try { await deleteDoc(doc(db, `${basePath}/press-clips/${b.dataset.id}`)); } catch (err) {} }); });
            document.querySelectorAll('.share-rss-btn').forEach(b => b.onclick = (e) => { e.stopPropagation(); const it = rssItems.find(x => x.id === b.dataset.id); if (it) shareRssItem(it); });
            const bRssMarkAll = document.getElementById('rss-mark-all'); if (bRssMarkAll) bRssMarkAll.onclick = () => markAllRssRead();
            updateUnreadBadges();
        }
        function renderRssAdmin() {
            const feedList = document.getElementById('admin-rss-feeds');
            if (feedList) {
                feedList.innerHTML = rssFeeds.map((f, i) => `<div class="flex justify-between items-center bg-white dark:bg-gray-700 p-2 rounded text-sm shadow-sm"><div class="truncate flex-1"><span class="inline-block w-2 h-2 rounded-full mr-2 ${f._ok === false ? 'bg-red-500' : 'bg-green-500'}"></span><span class="font-bold">${f.name}</span> <span class="text-xs text-gray-400 ml-1">${f.url}</span>${f.kws ? `<span class="text-[9px] font-bold bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 px-1.5 py-0.5 rounded-full ml-1" title="Mots-clés propres à ce flux">🔎 ${f.kws}</span>` : ''}</div><div class="flex gap-1 ml-2 shrink-0"><button class="edit-rss-kws-btn text-gray-400 hover:text-lynx-red p-2 rounded" data-idx="${i}" title="Mots-clés de ce flux (vide = global)"><i class="fa-solid fa-magnifying-glass"></i></button><button class="delete-rss-feed-btn text-red-500 hover:text-red-700 ml-2" data-idx="${i}" title="Supprimer"><i class="fa-solid fa-trash"></i></button></div></div>`).join('');
            }
            const kwList = document.getElementById('admin-rss-keywords');
            if (kwList) {
                kwList.innerHTML = rssKeywords.map((k, i) => `<span class="flex items-center gap-2 bg-lynx-red text-white text-xs font-bold px-3 py-1 rounded-full shadow-sm">#${k}<button class="delete-rss-keyword-btn opacity-70 hover:opacity-100" data-idx="${i}" title="Retirer"><i class="fa-solid fa-times"></i></button></span>`).join('');
            }
            // v2.22 : liste des échos presse collés à la main
            const clipsList = document.getElementById('press-clips-list');
            if (clipsList) {
                clipsList.innerHTML = (pressClips || []).length ? pressClips.map(c => `<div class="flex justify-between items-start gap-2 bg-white dark:bg-gray-700 p-2 rounded text-sm shadow-sm"><div class="flex-1 truncate"><span class="font-bold">📌 ${xmlEsc(c.title)}</span> <span class="text-xs text-gray-400">— ${xmlEsc(c.source || 'presse')}${c.matchId ? ' · match ciblé' : ' · général'}</span></div><button class="delete-clip-btn-admin text-red-500 hover:text-red-700 p-1 shrink-0" data-id="${c.id}" title="Supprimer"><i class="fa-solid fa-trash"></i></button></div>`).join('') : '<div class="text-xs text-gray-400 italic">Aucun écho collé pour l\'instant.</div>';
                clipsList.querySelectorAll('.delete-clip-btn-admin').forEach(b => b.onclick = () => appConfirm('Supprimer cet écho presse ?', async () => { try { await deleteDoc(doc(db, `${basePath}/press-clips/${b.dataset.id}`)); } catch (err) {} }));
            }
            // v2.18 : affichage du filtre « prochain adversaire » et des alias d'équipes
            const dynEl = document.getElementById('rss-dyn-kws');
            if (dynEl) {
                refreshRssDynKws();
                dynEl.innerHTML = rssDynKws.length
                    ? rssDynKws.map(k => `<span class="bg-emerald-600 text-white text-xs font-bold px-3 py-1 rounded-full shadow-sm">🎯 #${xmlEsc(k)}</span>`).join('')
                    : '<span class="text-xs text-gray-400 italic">Aucun prochain match programmé — filtre inactif.</span>';
            }
            const aliasEl = document.getElementById('admin-rss-aliases');
            if (aliasEl) {
                const teamsRaw = [...new Set(allMatches.filter(m => m.season === activeSeason).flatMap(m => [m.homeTeam, m.awayTeam]))].filter(Boolean);
                const teams = teamsRaw.filter((t, i) => teamsRaw.findIndex(x => normalize(x) === normalize(t)) === i).sort((a, b) => a.localeCompare(b)); // v2.20 : dédoublonné insensible à la casse
                const sel = document.getElementById('rss-alias-team');
                if (sel) { const keep = sel.value; sel.innerHTML = '<option value="">— choisir une équipe —</option>' + teams.map(t => `<option value="${xmlEsc(normalize(t))}">${xmlEsc(t)}</option>`).join(''); if (keep) sel.value = keep; }
                const entries = Object.entries(rssTeamAliases || {}).filter(([k, al]) => al && al.length);
                aliasEl.innerHTML = entries.length ? entries.map(([k, al]) => {
                    const tn = teams.find(t => { const nt = normalize(t); return nt === k || nt.includes(k) || k.includes(nt); }) || k;
                    return `<div class="flex items-center justify-between gap-2 bg-white dark:bg-gray-700 p-2 rounded text-sm"><span class="truncate"><b>${xmlEsc(tn)}</b> <span class="text-xs text-gray-400">→ ${al.map(xmlEsc).join(' ; ')}</span></span><button class="delete-rss-alias-btn text-red-500 hover:text-red-700 p-1 rounded shrink-0" data-k="${xmlEsc(k)}" title="Retirer les alias"><i class="fa-solid fa-trash"></i></button></div>`;
                }).join('') : '<p class="text-xs text-gray-400 italic">Aucun alias défini — le nom complet de chaque équipe est déjà reconnu.</p>';
            }
        }

        // ==================== IMPORT FFHG (copier/coller brut) ====================
        const isRankField = (v) => /^[-\d]*$/.test(String(v || '').trim()) && String(v || '').trim() !== '';
        const isNumField = (v) => /^[-+]?[\d]+([.,]\d+)?/.test(String(v || '').trim()) && String(v || '').trim() !== '';
        const isPosCode = (v) => ['a', 'd', 'gb', 'g', 'm', 'c'].includes(normalize(v));
        function splitFields(line) {
            const l = line.replace(/\t+$/, '').replace(/^\t+/, '');
            if (l.includes('\t')) return l.split('\t').map(s => s.trim());
            return l.trim().split(/\s{2,}/).map(s => s.trim()).filter(s => s !== '');
        }
        function detectFFHGType(headerLine) {
            const t = normalize(headerLine);
            if (!t) return null;
            if (t.includes('taille') || t.includes('ne le') || t.includes('lancer')) return 'roster-info';
            if (t.includes('mje') && (t.includes('equipe') || t.includes('club'))) return 'league-goalies';
            if (t.includes('mje')) return 'goalies';
            if ((t.includes('pos') && t.includes('equipe')) || t.includes('equipe')) return 'league-players';
            if (t.includes('pos') && t.includes('pts')) return 'player-stats';
            return null;
        }
        function calendarTitleCase(s) {
            const small = ['de', 'du', 'des', 'sur', 'sous', 'en', 'la', 'le', 'les', 'd'];
            return String(s).toLowerCase().split('-').map((w, i) => w.trim().split(/\s+/).map((t, j) => (i > 0 || j > 0) && small.includes(t) ? t : (t ? t.charAt(0).toUpperCase() + t.slice(1) : t)).join(' ')).join('-');
        }
        function parseFFHGCalendar(raw) {
            const rows = [];
            const lines = String(raw || '').replace(/\r/g, '').split('\n').map(l => l.trim()).filter(l => l !== '');
            const months = { janvier: 1, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, aout: 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12 };
            let cur = null;
            let i = 0;
            while (i < lines.length) {
                const line = lines[i];
                const dm = line.match(/^(\d{1,2})(?:er)?\s+([a-zA-ZéûôàèêÉ]+)\s+(\d{4})$/);
                if (dm) {
                    const mon = months[normalize(dm[2])];
                    if (mon) {
                        const yr = Number(dm[3]);
                        const season = mon >= 9 ? yr + '-' + (yr + 1) : (yr - 1) + '-' + yr;
                        cur = { day: Number(dm[1]), mon, yr, season };
                        i++; continue;
                    }
                }
                const jm = line.match(/^j\s*(\d+)\s*$/i);
                if (jm && cur) {
                    const home = (lines[i + 1] || '').trim(), mid = (lines[i + 2] || '').trim(), away = (lines[i + 3] || '').trim(), nxt = (lines[i + 4] || '').trim();
                    if (/logo$/i.test(home) && /^logo\s/i.test(away)) {
                        const homeTeam = calendarTitleCase(home.replace(/\s*logo$/i, ''));
                        const awayTeam = calendarTitleCase(away.replace(/^logo\s*/i, ''));
                        let scoreHome = null, scoreAway = null, isProl = false, timeTxt = '', note = '';
                        const sm = mid.match(/^(\d{1,2})\s*[-–]\s*(\d{1,2})(?:\s+(PRL|TAB|PROL?))?\s*$/i);
                        if (sm) { scoreHome = Number(sm[1]); scoreAway = Number(sm[2]); isProl = !!sm[3]; }
                        else if (/report/i.test(mid)) { note = 'Reporté (journée ' + jm[1] + ')'; }
                        else { const tm = mid.match(/^(\d{1,2})\s*[:h]\s*(\d{2})$/i); if (tm) timeTxt = tm[1] + ':' + tm[2]; }
                        const parts = timeTxt ? timeTxt.split(':').map(Number) : [20, 0];
                        const date = new Date(cur.yr, cur.mon - 1, cur.day, Math.min(23, parts[0]), Math.min(59, parts[1] || 0), 0, 0).toISOString();
                        let venue = '';
                        if (nxt && !/^j\s*\d+\s*$/i.test(nxt) && !/^(\d{1,2})(?:er)?\s+[a-zA-Zéûôàèê]+\s+\d{4}$/.test(nxt) && !/logo$/i.test(nxt) && !/^logo\s/i.test(nxt)) {
                            const vp = nxt.split(/\s+[-–]\s+/);
                            venue = (vp.length >= 2 ? vp.slice(1).join(' - ') : nxt).trim();
                            i++;
                        }
                        rows.push({ season: cur.season, journee: 'J' + jm[1], date, timeTxt, homeTeam, awayTeam, scoreHome, scoreAway, isProl, note, venue });
                        i += 4;
                        continue;
                    }
                }
                i++;
            }
            return rows;
        }
        function parseFFHGPaste(raw, forcedType) {
            const calAuto = forcedType === 'calendar' || (!forcedType && /(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)/.test(normalize(raw)) && /^j\s*\d+\s*$/im.test(raw));
            if (calAuto) return { type: 'calendar', rows: parseFFHGCalendar(raw) };
            const lines = raw.replace(/\r/g, '').split('\n').map(l => l.replace(/\s+$/, '')).filter(l => l.trim() !== '');
            if (!lines.length) return { type: null, rows: [] };
            let headerIdx = -1, type = null;
            for (let i = 0; i < Math.min(lines.length, 12); i++) {
                const dt = detectFFHGType(lines[i]);
                if (dt) { headerIdx = i; type = dt; break; }
            }
            const start = headerIdx + 1;
            // Buffer logique : accumulate les fragments jusqu'au prochain rang (noms FFHG sur 2-3 lignes)
            const rawRows = [];
            let buf = [];
            const flush = () => { if (buf.length >= 3) rawRows.push(buf); buf = []; };
            for (let i = start; i < lines.length; i++) {
                const line = lines[i];
                const low = normalize(line);
                if (low.startsWith('http') || /^(effectif lynx|lynx statistique|statistique individuel|top joueur|donnee copier|plan de)/.test(low)) { flush(); break; }
                if (/^gardiens /.test(low) && (!type || type === 'goalies' || type === 'league-goalies')) { flush(); continue; }
                const f = splitFields(line);
                if (!f.length) continue;
                if (detectFFHGType(line) && f.length >= 4 && !isRankField(f[0])) { flush(); continue; }
                if (isRankField(f[0]) && buf.length >= 3) flush();
                buf = buf.concat(f);
            }
            flush();
            if (!type && rawRows.length) {
                const flat = rawRows.slice(0, 8).map(r => r.join('\t')).join('\n');
                if (/\d+'\d\d/.test(flat)) type = 'league-goalies';
                else if (/cm|kg/.test(flat)) type = 'roster-info';
                else if (rawRows.some(r => r.length >= 12)) type = 'league-players';
                else type = 'player-stats';
            }
            if (forcedType) type = forcedType;
            // Dédoublonnage des colonnes dupliquées (rowspan FFHG) : zone nominale, valeurs non numériques
            const rows = rawRows.map(r => {
                const out = [];
                for (let i = 0; i < r.length; i++) {
                    if (i > 0 && i < 6 && r[i] && !isNumField(r[i]) && normalize(r[i]) === normalize(out[out.length - 1] || '')) continue;
                    out.push(r[i]);
                }
                return out;
            });
            return { type, rows };
        }
        function ffhgNameJoin(r, type) {
            const j = [...r].map(x => (x === undefined ? '' : x));
            const join12 = () => j.splice(1, 2, (j[1] || '') + ' ' + (j[2] || ''));
            if (type === 'player-stats') { if (j.length >= 3 && !isPosCode(j[2])) join12(); }
            else if (type === 'league-players') { if (j.length >= 4 && !isPosCode(j[2]) && isPosCode(j[3])) join12(); else if (j.length >= 3 && !isPosCode(j[2])) join12(); }
            else if (type === 'goalies') { if (j.length >= 4 && !isNumField(j[2])) join12(); }
            else if (type === 'league-goalies') { if (j.length >= 5 && !isNumField(j[3])) join12(); }
            else if (type === 'roster-info') { if (j.length >= 4 && !isPosCode(j[2])) join12(); }
            return j;
        }
        function mapFFHGRows(type, rows) {
            if (type === 'calendar') return rows.map(r => ({ saison: r.season, journee: r.journee, date: new Date(r.date).toLocaleDateString('fr-FR') + (r.timeTxt ? ' ' + r.timeTxt.replace(':', 'h') : ''), domicile: r.homeTeam, visiteur: r.awayTeam, score: r.scoreHome != null ? r.scoreHome + '-' + r.scoreAway + (r.isProl ? ' (Pr.)' : '') : (r.note || r.timeTxt || ''), patinoire: r.venue || '' }));
            const out = [];
            const posMap = (p) => { const n = normalize(p); if (n === 'gb' || n === 'g') return 'GB'; if (n === 'd') return 'D'; if (n === 'a') return 'A'; return (p || 'A').toString().toUpperCase(); };
            for (const raw of rows) {
                try {
                    const r = ffhgNameJoin(raw, type);
                    const g = (i) => (r[i] === undefined ? '' : String(r[i]).trim());
                    if (type === 'roster-info') {
                        if (r.length < 3 || !g(1)) continue;
                        out.push({ number: g(0), name: g(1), position: posMap(g(2)), height: g(3), weight: g(4), birth: g(5), shoot: g(6), nationality: g(7) });
                    } else if (type === 'player-stats') {
                        if (r.length < 6 || !g(1)) continue;
                        out.push({ name: g(1), position: posMap(g(2)), mj: parseFFNum(g(3)), goals: parseFFNum(g(4)), assists: parseFFNum(g(5)), pts: parseFFNum(g(6)), plusMinus: parseFFNum(g(7)), penalties: parseFFNum(g(8)), shots: r.length > 14 ? parseFFNum(g(14)) : 0 });
                    } else if (type === 'goalies') {
                        if (r.length < 8 || !g(1)) continue;
                        out.push({ name: g(1), mj: parseFFNum(g(2)), mje: parseFFNum(g(3)), min: g(4), v: parseFFNum(g(5)), dprl: parseFFNum(g(6)), d: parseFFNum(g(7)), blan: parseFFNum(g(8)), bc: parseFFNum(g(9)), moy: parseFFNum(g(10)), arr: parseFFNum(g(11)), pct: parseFFNum(g(12)) });
                    } else if (type === 'league-goalies') {
                        if (r.length < 9 || !g(1)) continue;
                        out.push({ name: g(1), team: g(2), mj: parseFFNum(g(3)), mje: parseFFNum(g(4)), min: g(5), v: parseFFNum(g(6)), dprl: parseFFNum(g(7)), d: parseFFNum(g(8)), blan: parseFFNum(g(9)), bc: parseFFNum(g(10)), moy: parseFFNum(g(11)), arr: parseFFNum(g(12)), pct: parseFFNum(g(13)) });
                    } else if (type === 'league-players') {
                        if (r.length < 6 || !g(1)) continue;
                        out.push({ name: g(1), position: posMap(g(2)), team: g(3), mj: parseFFNum(g(4)), goals: parseFFNum(g(5)), assists: parseFFNum(g(6)), pts: parseFFNum(g(7)), penalties: r.length > 9 ? parseFFNum(g(9)) : 0 });
                    }
                } catch (e) { /* ligne ignorée */ }
            }
            return out;
        }
        const parseFFNum = (v) => {
            if (v === undefined || v === null) return 0;
            let s = String(v).trim().replace('%', '').replace(/\u00a0/g, '').replace(/\s/g, '');
            if (s === '' || s === '-' || s === '–') return 0;
            s = s.replace(',', '.');
            const n = parseFloat(s);
            return isNaN(n) ? 0 : n;
        };

        // ==================== DEBOUNCE UI ====================
        let uiTimer = null;
        function scheduleUI() {
    if (uiTimer) return;

    uiTimer = setTimeout(() => {

        uiTimer = null;

        try {
            updateUI();
        } catch (e) {
            console.error(e);
        }

    }, 250);
}
        const handleGoaliesImport = async (data) => { 
            let count = 0; 
            for(const row of data) { 
                const kName = findKey(Object.keys(row), ['nom', 'name']); 
                        if(kName && row[kName]) { 
                            const p = { 
                                season: row[findKey(Object.keys(row), ['saison'])] || activeSeason, 
                                name: row[kName], 
                                number: row[findKey(Object.keys(row), ['rg', 'num', 'numero'])] || '#', 
                                mj: parseFFNum(row[findKey(Object.keys(row), ['mj'])]), 
                                mje: parseFFNum(row[findKey(Object.keys(row), ['mje'])]), 
                                min: row[findKey(Object.keys(row), ['min'])] || '-', 
                                v: parseFFNum(row[findKey(Object.keys(row), ['v'])]), 
                                dprl: parseFFNum(row[findKey(Object.keys(row), ['dprl'])]), 
                                d: parseFFNum(row[findKey(Object.keys(row), ['d'])]), 
                                blan: parseFFNum(row[findKey(Object.keys(row), ['blan'])]), 
                                bc: parseFFNum(row[findKey(Object.keys(row), ['bc'])]), 
                                arr: parseFFNum(row[findKey(Object.keys(row), ['arr'])]), 
                                moy: parseFFNum(row[findKey(Object.keys(row), ['moy', 'gaa'])]),
                                pct: parseFFNum(row[findKey(Object.keys(row), ['% arr', 'pct', 'sv'])])
                            }; 
                    await setDoc(doc(db, `${basePath}/goalies/${p.season}_${normalize(p.name)}`), p, {merge:true}); 
                    count++; 
                } 
            } 
            return count; 
        };
        // Reused imports...
        const handleCalendarImport = async (data) => {
            let count = 0;
            for(const row of data) {
                const kHome = findKey(Object.keys(row), ['domicile', 'home', 'equipedomicile']);
                const kAway = findKey(Object.keys(row), ['exterieur', 'away', 'equipeexterieure']);
                if(kHome && kAway) {
                    let dateObj = new Date();
                    const kDate = findKey(Object.keys(row), ['date']);
                    if(kDate && row[kDate]) {
                        const parts = row[kDate].split('/');
                        if(parts.length === 3) dateObj = new Date(parts[2], parts[1]-1, parts[0], 20, 0, 0); else { const raw = String(row[kDate]); dateObj = raw.length === 10 ? new Date(raw + 'T20:00:00') : new Date(raw); } // 20h locale par défaut : évite les dates à minuit UTC qui décalent le jour à l'affichage
                    }
                    const kSH = findKey(Object.keys(row), ['scoredom', 'sh']); const kSA = findKey(Object.keys(row), ['scoreext', 'sa']);
                    const kProl = findKey(Object.keys(row), ['prol', 'ot']);
                    const isProl = row[kProl] === '1' || row[kProl] === 'true' || row[kProl] === 'TRUE';
                    const m = { date: dateObj.toISOString(), season: row[findKey(Object.keys(row), ['saison'])] || activeSeason, poule: row[findKey(Object.keys(row), ['poule'])] || 'B', homeTeam: row[kHome], awayTeam: row[kAway], scoreHome: parseScoreVal(row[kSH]), scoreAway: parseScoreVal(row[kSA]), isProl: isProl, type: row[findKey(Object.keys(row), ['type', 'phase'])] || 'Saison', note: row['note'] || '' };
                    const id = `${m.date}_${m.homeTeam}_${m.awayTeam}`;
                    await setDoc(doc(db, `${basePath}/calendar/${id}`), m, {merge:true});
                    count++;
                }
            }
            return count;
        };

        const handleRankingImport = async (data, defaultSeason, defaultPoule) => { 
            let count = 0; 
            for(const row of data) { 
                const kTeam = findKey(Object.keys(row), ['equipe', 'team']); 
                if(kTeam && row[kTeam]) { 
                    const csvPoule = row[findKey(Object.keys(row), ['poule'])] || defaultPoule || 'B';
                    const r = { 
                        season: defaultSeason || activeSeason, 
                        poule: csvPoule.toUpperCase().trim(), 
                        team: row[kTeam], 
                        pts: Number(row[findKey(Object.keys(row), ['pts', 'points'])]||0), 
                        v: Number(row[findKey(Object.keys(row), ['v', 'victoire'])]||0), 
                        d: Number(row[findKey(Object.keys(row), ['d', 'defaite'])]||0), 
                        bp: Number(row[findKey(Object.keys(row), ['bp'])]||0), 
                        bc: Number(row[findKey(Object.keys(row), ['bc'])]||0), 
                        mj: Number(row[findKey(Object.keys(row), ['mj'])]||0), 
                    }; 
                    await setDoc(doc(db, `${basePath}/ranking/${r.season}_${r.poule}_${r.team}`), r, {merge:true}); 
                    count++; 
                } 
            } 
            return count; 
        };

        // FIXED: Expanded key search for assists
        const handleLynxRosterImport = async (data) => { 
            let count = 0; 
            for(const row of data) { 
                const kName = findKey(Object.keys(row), ['nom']); 
                if(kName) { 
                    // FIX HERE: Use findKey for safer, case-insensitive lookup
                    const kAssists = findKey(Object.keys(row), ['a', 'assist', 'assistances', 'assists']); 
                    const p = { 
                        season: row[findKey(Object.keys(row), ['saison'])] || activeSeason, 
                        name: row[kName], 
                        number: row[findKey(Object.keys(row), ['num', 'numero'])] || '#', 
                        position: row[findKey(Object.keys(row), ['pos', 'position'])] || 'ATT', 
                        goals: Number(row[findKey(Object.keys(row), ['buts', 'b'])]||0), 
                        assists: kAssists ? Number(row[kAssists]||0) : 0, 
                        penalties: Number(row[findKey(Object.keys(row), ['pen', 'penalites', 'penalite'])]||0) 
                    }; 
                    await setDoc(doc(db, `${basePath}/players/${p.season}_${normalize(p.name)}`), p, {merge:true}); 
                    count++; 
                } 
            } 
            return count; 
        };
        
        const handleLeaguePlayersImport = async (data) => { 
            let count = 0; 
            for(const row of data) { 
                const kName = findKey(Object.keys(row), ['nom', 'joueur']); 
                if(kName) { 
                    let teamName = row[findKey(Object.keys(row), ['equipe', 'team', 'club', 'teamname', 'structure'])];
                    if (!teamName) {
                        const rawKey = Object.keys(row).find(k => k.toLowerCase().includes('equipe') || k.toLowerCase().includes('équipe') || k.toLowerCase().includes('quipe'));
                        if(rawKey) teamName = row[rawKey];
                    }
                    if ((!teamName || teamName === '?') && row._raw && row._raw.length > 3) {
                         const valAt3 = row._raw[3];
                         if(isNaN(Number(valAt3)) && valAt3.length > 2) {
                             teamName = valAt3;
                         }
                    }
                    if (!teamName || teamName === '?') {
                        const nameVal = row[kName];
                        if(nameVal.includes('(') && nameVal.includes(')')) {
                            const match = nameVal.match(/\((.*?)\)/);
                            if(match) teamName = match[1];
                        } else {
                            teamName = '?';
                        }
                    }
                    const p = { 
                        season: row[findKey(Object.keys(row), ['saison'])] || activeSeason, 
                        name: row[kName], 
                        team: teamName, 
                        pts: Number(row[findKey(Object.keys(row), ['pts', 'points'])]||0), 
                        goals: Number(row[findKey(Object.keys(row), ['b', 'buts'])]||0), 
                        assists: Number(row[findKey(Object.keys(row), ['a', 'assists'])]||0), 
                        mj: Number(row[findKey(Object.keys(row), ['mj'])]||0) 
                    }; 
                    await setDoc(doc(db, `${basePath}/league-players/${p.season}_${normalize(p.name)}`), p); 
                    count++; 
                } 
            } 
            return count; 
        };

        const handleLinksImport = async (data) => { let count = 0; const newLinks = [...usefulLinks]; data.forEach(row => { const kName = findKey(Object.keys(row), ['nom', 'name']); const kUrl = findKey(Object.keys(row), ['url', 'lien']); if(kName && row[kName] && kUrl && row[kUrl]) { newLinks.push({ name: row[kName].trim(), url: row[kUrl].trim() }); count++; } }); if(count > 0) await setDoc(doc(db, `${basePath}/settings/general`), { links: newLinks }, {merge:true}); return count; };
        const handleContextImport = async (data) => { let count = 0; for(const row of data) { const kTitle = findKey(Object.keys(row), ['titre', 'title']); const kContent = findKey(Object.keys(row), ['contenu', 'content']); if(kTitle && kContent && row[kContent]) { await addDoc(collection(db, `${basePath}/context`), { title: row[kTitle], content: row[kContent], date: new Date().toISOString() }); count++; } } return count; };
        
        // --- NEW: IMPORT GESTES ARBITRES (SPECIFIC FORMAT) ---
        const handleGestesImport = async (data) => {
            let count = 0;
            for(const row of data) {
                // Mapping Specific Columns: France, Description du Mouvement, Règle, Image
                // We use findKey to be insensitive to case/accents
                const kFrance = findKey(Object.keys(row), ['france', 'terme']);
                const term = kFrance ? row[kFrance] : null;
                
                if(term) {
                    const kMvt = findKey(Object.keys(row), ['description', 'mouvement', 'descriptiondumouvement']);
                    const kRule = findKey(Object.keys(row), ['regle', 'rule']);
                    const kImg = findKey(Object.keys(row), ['image', 'img', 'url']);
                    
                    const movement = kMvt ? row[kMvt] : '';
                    const rule = kRule ? row[kRule] : '';
                    const imageUrl = kImg ? row[kImg] : '';
                    
                    // Combine into definition for display
                    let def = "";
                    if(movement) def += `**Mouvement:** ${movement}\n\n`;
                    if(rule) def += `**Règle:** ${rule}`;
                    
                    await addDoc(collection(db, `${basePath}/glossary`), {
                        term: term,
                        type: 'geste',
                        icon: '🙆‍♂️', // Default icon for gesture
                        imageUrl: imageUrl,
                        def: def,
                        movement: movement, // Store raw for overlay
                        rule: rule, // Store raw for export
                        date: new Date().toISOString()
                    });
                    count++;
                }
            }
            return count;
        };

        // --- NEW: IMPORT GENERAL GLOSSARY ---
        const handleGlossaryImport = async (data) => {
            let count = 0;
            for(const row of data) {
                // Expected: Terme;Definition;Type;Icon
                const term = findKey(Object.keys(row), ['terme', 'term']) ? row[findKey(Object.keys(row), ['terme', 'term'])] : null;
                const def = findKey(Object.keys(row), ['definition', 'def']) ? row[findKey(Object.keys(row), ['definition', 'def'])] : null;
                
                if(term && def) {
                    const typeKey = findKey(Object.keys(row), ['type']);
                    const type = typeKey ? row[typeKey] : 'regle';
                    
                    const iconKey = findKey(Object.keys(row), ['icon', 'icone']);
                    const icon = iconKey ? row[iconKey] : '📌';
                    
                    await addDoc(collection(db, `${basePath}/glossary`), {
                        term: term,
                        type: type.toLowerCase(),
                        icon: icon,
                        def: def,
                        date: new Date().toISOString()
                    });
                    count++;
                }
            }
            return count;
        };

        // --- INIT & EVENTS ---
        const toggleModal = (id, show) => { const m=document.getElementById(id); show ? m.classList.remove('opacity-0','pointer-events-none') : m.classList.add('opacity-0','pointer-events-none'); };

        // ==================== v2.32 : 🔍 EXTRACTEUR DE MATCH (Admin → Export) ====================
        // À partir du numéro (id) d'un match, sort TOUT ce que la base permet d'en tirer dans un fichier
        // JSON téléchargeable : match brut, relevé live complet, contexte classement avant/après,
        // pronostic vs résultat, et une couche « dérivés » (buts par situation, tirs/pénalités par tiers,
        // gardiens face aux tirs, séquences de buts, temps de réaction, momentum par tiers…).
        // Prévu pour l'analyse : pendant un match, on laisse tourner, on exporte, on en fait ce qu'on veut.
        function lvInjectMatchExtractor() {
            try {
                const host = document.getElementById('tab-export');
                if (!host || document.getElementById('lv-extractor-box')) return;
                const box = document.createElement('div');
                box.id = 'lv-extractor-box';
                box.className = 'bg-gray-50 dark:bg-gray-800 p-4 rounded-lg mt-4';
                const opts = (allMatches || []).filter(m => isMatchFinished(m) && (normalize(m.homeTeam || '').includes('valence') || normalize(m.awayTeam || '').includes('valence')))
                    .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
                    .map(m => `<option value="${xmlEsc(m.id || '')}">[${xmlEsc(String(m.season || '?'))}] ${xmlEsc(new Date(m.date || 0).toLocaleDateString('fr-FR'))} — ${xmlEsc(m.homeTeam || '?')} ${m.scoreHome != null ? m.scoreHome : '?'}-${m.scoreAway != null ? m.scoreAway : '?'} ${xmlEsc(m.awayTeam || '?')}${m.isProl ? ' (ap)' : ''}</option>`).join('');
                box.innerHTML = `<h3 class="font-bold mb-2">🔍 Extracteur de match</h3><div class="flex flex-col gap-2"><select id="lv-extract-match" class="border p-2 w-full text-sm rounded bg-white dark:bg-gray-700 font-bold">${opts}</select><div class="flex gap-2 items-center"><input id="lv-extract-id" class="border p-2 flex-1 text-sm rounded bg-white dark:bg-gray-700 font-bold" placeholder="…ou id / n° de match à la main"><button id="btn-lv-extract" class="btn-primary py-2 px-4 rounded text-sm font-bold whitespace-nowrap">🔍 Extraire (JSON)</button></div><p class="text-[10px] text-gray-400 leading-relaxed">Génère un fichier JSON avec tout ce que le site sait sur ce match : données brutes (match + relevé live), contexte classement avant/après, pronostic vs réel, et les dérivés calculés (buts par situation, tirs et pénalités par tiers, gardiens, séquences, temps de réaction, momentum). Pendant un match : laisse l'app ouverte, exporte à la fin.</p><div id="lv-extract-status" class="text-xs text-emerald-600 dark:text-emerald-400 font-bold"></div></div>`;
                host.appendChild(box);
                box.querySelector('#btn-lv-extract').onclick = async () => {
                    const status = box.querySelector('#lv-extract-status');
                    const sel = box.querySelector('#lv-extract-match');
                    const manual = String(box.querySelector('#lv-extract-id').value || '').trim();
                    const mid = manual || (sel && sel.value);
                    status.textContent = 'Extraction…';
                    try {
                        const payload = await lvBuildMatchExtract(mid);
                        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
                        const a = document.createElement('a');
                        a.href = URL.createObjectURL(blob);
                        a.download = 'lynx-match-' + String(mid || 'inconnu').replace(/[^a-zA-Z0-9_-]/g, '_') + '.json';
                        a.click();
                        status.textContent = '✅ Fichier généré : ' + a.download + ' (' + Object.keys(payload.derive || {}).length + ' blocs dérivés)';
                    } catch (e) { status.textContent = '❌ Extraction impossible : ' + (e && e.message ? e.message : e); }
                };
            } catch (e) {}
        }
        async function lvBuildMatchExtract(mid) {
            const m = (allMatches || []).find(x => String(x.id) === String(mid)) || (allMatches || []).find(x => normalize(String(x.id || '')).includes(normalize(String(mid || '???'))));
            if (!m) throw new Error('match introuvable pour « ' + mid + ' »');
            const isL = (mm) => /valence/i.test(mm.homeTeam || '');
            const out = { genere: new Date().toISOString(), appVersion: (typeof APP_VERSION !== 'undefined' ? APP_VERSION : '?'), match: JSON.parse(JSON.stringify(m)), contexte: { saison: m.season, poule: m.poule || null, type: m.type || 'Saison', journee: m.journee || null, phase: /playoff/i.test(m.type || '') ? 'Playoffs' : (/maintien/i.test(m.type || '') ? 'Poule de maintien' : 'Saison régulière') } };
            // Classement avant / après (recalculé en retirant puis remettant le score, comme les articles)
            try {
                const poules = seasonHasPoules(activeSeason);
                const poule = (m.poule || 'B').toUpperCase();
                const csvBase = (poules ? (poule === 'A' ? rankingA : rankingB) : [...rankingA, ...rankingB]).filter(r => r.season === activeSeason);
                const rankOf = (zero) => {
                    if (zero) { const kh = m.scoreHome, ka = m.scoreAway; m.scoreHome = null; m.scoreAway = null; try { return sortRankFFHG(computeLiveRanking(m.season || activeSeason, poule, csvBase), m.season || activeSeason).map(t => ({ team: t.team, pts: t.pts, mj: t.mj, bp: t.bp, bc: t.bc })); } finally { m.scoreHome = kh; m.scoreAway = ka; } }
                    return sortRankFFHG(computeLiveRanking(m.season || activeSeason, poule, csvBase), m.season || activeSeason).map(t => ({ team: t.team, pts: t.pts, mj: t.mj, bp: t.bp, bc: t.bc }));
                };
                const posOf = (rk) => rk.findIndex(t => normalize(t.team) === normalize(isL(m) ? m.homeTeam : m.awayTeam));
                const avant = rankOf(true), apres = rankOf(false);
                out.classement = { avant: { rang: posOf(avant) + 1, table: avant }, apres: { rang: posOf(apres) + 1, table: apres } };
            } catch (e) { out.classement = { erreur: String(e && e.message || e) }; }
            // Pronostic publié vs résultat
            try {
                const prev = (newsList || []).find(nn => nn.kind === 'preview' && nn.matchId === m.id);
                if (prev && prev.pred) out.pronostic = { publie: prev.pred, pWin: prev.pred.pWin != null ? Math.round(Number(prev.pred.pWin)) : null, scoreAttendu: prev.pred.expScore || null, resultat: { score: (m.scoreHome ?? '?') + '-' + (m.scoreAway ?? '?'), prol: !!m.isProl } };
            } catch (e) {}
            // Relevé live brut
            let rep = null;
            try {
                const snaps = (await dbFetchCol('live-reports')) || [];
                const cand = snaps.map(d => d.data).filter(r => r && Array.isArray(r.events) && ((normalize(r.homeTeam || '') === normalize(m.homeTeam) && normalize(r.awayTeam || '') === normalize(m.awayTeam)) || (normalize(r.homeTeam || '') === normalize(m.awayTeam) && normalize(r.awayTeam || '') === normalize(m.homeTeam))));
                cand.sort((a, b) => String(b.dateRencontre || b.date || '').localeCompare(String(a.dateRencontre || a.date || '')));
                rep = cand[0] || null;
            } catch (e) { rep = null; }
            if (rep) out.releveLive = JSON.parse(JSON.stringify(rep));
            // ---- Dérivés calculés ----
            const D = {};
            if (rep && Array.isArray(rep.events)) {
                const nm = (s) => s === 'H' ? (rep.homeTeam || 'Domicile') : (s === 'A' ? (rep.awayTeam || 'Visiteur') : '?');
                const evs = rep.events.slice().sort((x, y) => (Number(x.t) || 0) - (Number(y.t) || 0));
                const buts = evs.filter(e => e && e.ty === 'BUT');
                const pens = evs.filter(e => e && (e.ty === 'SANCTION' || /PEN|PUN/i.test(String(e.ty || ''))));
                const tirs = evs.filter(e => /TIR|SHOT/i.test(String(e.ty || '')));
                const tier = (t) => Math.min(2, Math.floor((Number(t) || 0) / 1200));
                let runH = 0, runA = 0;
                D.chronologie = buts.map(e => { if (e.side === 'H') runH++; else if (e.side === 'A') runA++; return { minute: e.time || (Math.floor((Number(e.t) || 0) / 60) + ':' + String((Number(e.t) || 0) % 60).padStart(2, '0')), equipe: nm(e.side), buteur: String(e.who || '').replace(/\s*\(.*\)\s*/, '').trim(), assists: (String(e.who || '').match(/\(([^)]*)\)/) || [null, ''])[1] || null, situation: e.sit === 'SUP' ? 'supériorité' : (e.sit === 'INF' ? 'infériorité' : '5 c 5'), scoreApres: runH + ' - ' + runA }; });
                D.butsParSituation = { sup: buts.filter(e => e.sit === 'SUP').length, inf: buts.filter(e => e.sit === 'INF').length, cinqCinq: buts.filter(e => !e.sit || (e.sit !== 'SUP' && e.sit !== 'INF')).length };
                D.tirsParTiers = { H: [0, 1, 2].map(i => tirs.filter(e => e.side === 'H' && tier(e.t) === i).length), A: [0, 1, 2].map(i => tirs.filter(e => e.side === 'A' && tier(e.t) === i).length) };
                D.penalitesParTiers = { H: [0, 1, 2].map(i => pens.filter(e => e.side === 'H' && tier(e.t) === i).length), A: [0, 1, 2].map(i => pens.filter(e => e.side === 'A' && tier(e.t) === i).length) };
                // Gardiens : tirs affrontés et arrêts estimés (tirs - buts encaissés)
                if (rep.gksH || rep.gksA) {
                    D.gardiens = { domicile: { nom: (rep.gksH || []).join(', ') || null, tirsAffrontes: tirs.filter(e => e.side === 'A').length, butsEncaisses: buts.filter(e => e.side === 'A').length }, visiteur: { nom: (rep.gksA || []).join(', ') || null, tirsAffrontes: tirs.filter(e => e.side === 'H').length, butsEncaisses: buts.filter(e => e.side === 'H').length } };
                    ['domicile', 'visiteur'].forEach(k => { const g = D.gardiens[k]; if (g) g.arretsEstimes = Math.max(0, g.tirsAffrontes - g.butsEncaisses); });
                }
                // Séquences de buts (plus longue série d'affilée par équipe)
                const seq = { H: 0, A: 0 }, bestSeq = { H: 0, A: 0 };
                buts.forEach(e => { seq.H = e.side === 'H' ? seq.H + 1 : 0; seq.A = e.side === 'A' ? seq.A + 1 : 0; bestSeq.H = Math.max(bestSeq.H, seq.H); bestSeq.A = Math.max(bestSeq.A, seq.A); });
                D.sequencesDeButs = { domicile: bestSeq.H, visiteur: bestSeq.A };
                // Temps de réaction : délai entre un but adverse et la réponse (même équipe)
                const reponses = [];
                for (let i = 1; i < buts.length; i++) { if (buts[i].side !== buts[i - 1].side) reponses.push({ equipe: nm(buts[i].side), delaiSecondes: (Number(buts[i].t) || 0) - (Number(buts[i - 1].t) || 0) }); }
                D.tempsDeReponse = reponses;
                // Momentum par tiers : buts + tirs + pénalités subies, converti en score simple
                D.momentumParTiers = [0, 1, 2].map(i => ({ tiers: i + 1, domicile: buts.filter(e => e.side === 'H' && tier(e.t) === i).length * 3 + tirs.filter(e => e.side === 'H' && tier(e.t) === i).length * 0.1 - pens.filter(e => e.side === 'H' && tier(e.t) === i).length * 0.5, visiteur: buts.filter(e => e.side === 'A' && tier(e.t) === i).length * 3 + tirs.filter(e => e.side === 'A' && tier(e.t) === i).length * 0.1 - pens.filter(e => e.side === 'A' && tier(e.t) === i).length * 0.5 }));
                if (Array.isArray(rep.mvps) && rep.mvps.length) D.joueurDuMatch = rep.mvps;
            } else D.remarque = 'Aucun relevé live archivé pour ce match : dérivés indisponibles.';
            out.derive = D;
            return out;
        }
        // ==================== v2.33 : 🧹 RÉPARATION DES RAPPORTS LIVE (Admin → Export) ====================
        // Nettoie la base live à la source : un rapport par match (les doublons créés par la dérive de
        // l'id date+équipes sont supprimés), événements dédoublonnés dans chaque rapport conservé
        // (le flux FFHG duplique des buts avec des id différents). Les stats joueurs, gardiens, buteurs
        // du mois et spécial teams repartent ensuite sur des données saines.
        function lvInjectLiveRepair() {
            try {
                const host = document.getElementById('tab-export');
                if (!host || document.getElementById('lv-repair-box')) return;
                const box = document.createElement('div');
                box.id = 'lv-repair-box';
                box.className = 'bg-gray-50 dark:bg-gray-800 p-4 rounded-lg mt-4';
                box.innerHTML = `<h3 class="font-bold mb-2">🧹 Réparation des rapports live</h3><div class="flex flex-col gap-2"><button id="btn-lv-repair" class="btn-primary py-2 px-4 rounded text-sm font-bold self-start">🧹 Analyser puis réparer</button><div id="lv-repair-status" class="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">Supprime les rapports en double (un par match) et les buts dupliqués dans chaque rapport. Sans risque : la fiche la plus complète de chaque match est conservée. À lancer une fois ; les stats joueurs/gardiens sont recalculées à l'affichage.</div></div>`;
                host.appendChild(box);
                box.querySelector('#btn-lv-repair').onclick = async () => {
                    const status = box.querySelector('#lv-repair-status');
                    const btn = box.querySelector('#btn-lv-repair');
                    btn.disabled = true;
                    try {
                        status.textContent = 'Analyse des rapports live…';
                        const clean = (typeof lvLiveReportsClean === 'function') ? await lvLiveReportsClean(true) : null;
                        if (!clean) throw new Error('outil indisponible (module 22 non à jour ?)');
                        const totalDocs = clean.docs.length;
                        if (!totalDocs) { status.textContent = 'Aucun rapport live en base : rien à réparer.'; btn.disabled = false; return; }
                        let deleted = 0, rewritten = 0;
                        for (const k of clean.kept) {
                            const nStored = (k.rep.events || []).length;
                            if (k.events.length !== nStored) {
                                await setDoc(doc(db, `${basePath}/live-reports/${k.id}`), { events: k.events }, { merge: true });
                                rewritten++;
                            }
                            for (const dupId of (k.dupIds || [])) {
                                try { await deleteDoc(doc(db, `${basePath}/live-reports/${dupId}`)); deleted++; } catch (e) {}
                            }
                        }
                        try { if (typeof _pstatsCache !== 'undefined') _pstatsCache = { t: 0, v: null }; } catch (e) {}
                        try { _stCache = { t: 0, v: null }; } catch (e) {}
                        status.innerHTML = `✅ Terminé : ${totalDocs} match(s) analysé(s), <b>${deleted} rapport(s) en double supprimé(s)</b>, ${rewritten} rapport(s) nettoyé(s) (buts dupliqués retirés). Les stats joueurs, gardiens et buteurs du mois sont recalculées au prochain affichage.`;
                    } catch (e) {
                        status.textContent = '❌ Réparation impossible : ' + (e && e.message ? e.message : e);
                    }
                    btn.disabled = false;
                };
            } catch (e) {}
        }
        // ===== v2.37 : date FR (jj/mm/aaaa) ou ISO -> horodatage (jamais de new Date() brut sur du FR) =====
        function lvParseFrDate(s) {
            const str = String(s || '');
            let m = str.match(/(\d{4})-(\d{2})-(\d{2})/);
            if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
            m = str.match(/(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/);
            if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])).getTime();
            const t = new Date(str).getTime();
            return isFinite(t) ? t : null;
        }

        // ===== v2.37 : contrôle manuel des rapports live =====
        // Liste CHAQUE rapport en base, regroupé par match (numéro FFHG si connu, sinon paire d'équipes + date).
        // Sur un doublon : suppression individuelle (🗑) ou « garder la plus complète » en un clic.
        // Complète la Réparation automatique : ici c'est l'Admin qui décide, rapport par rapport.
        function lvInjectLiveManager() {
            try {
                const host = document.getElementById('tab-export');
                if (!host || document.getElementById('lv-manager-box')) return;
                const box = document.createElement('div');
                box.id = 'lv-manager-box';
                box.className = 'bg-gray-50 dark:bg-gray-800 p-4 rounded-lg mt-4';
                box.innerHTML = `<h3 class="font-bold mb-2">🗂️ Rapports live : contrôle & nettoyage manuel</h3>
                    <p class="text-xs text-gray-500 dark:text-gray-400 mb-2">Voit TOUS les rapports archivés en base, regroupés par match. Sur un match en double : supprime la fiche fautive (🗑), ou garde d’un clic la plus complète. Rien n’est supprimé sans confirmation ; après chaque suppression, les stats joueurs/gardiens se recalculent à l’affichage.</p>
                    <div class="flex items-center gap-2 flex-wrap mb-2"><button id="btn-lv-mgr-load" class="btn-primary py-2 px-4 rounded text-sm font-bold">📋 Analyser la base live</button><span id="lv-mgr-status" class="text-xs text-gray-500 dark:text-gray-400"></span></div>
                    <div id="lv-mgr-list" class="flex flex-col gap-2"></div>`;
                host.appendChild(box);
                const resetCaches = () => {
                    try { if (typeof _pstatsCache !== 'undefined') _pstatsCache = { t: 0, v: null }; } catch (e) {}
                    try { _stCache = { t: 0, v: null }; } catch (e) {}
                    try { if (typeof _lvCleanCache !== 'undefined') _lvCleanCache = { t: 0, v: null }; } catch (e) {}
                };
                box.querySelector('#btn-lv-mgr-load').onclick = async () => {
                    const status = box.querySelector('#lv-mgr-status');
                    const list = box.querySelector('#lv-mgr-list');
                    const btn = box.querySelector('#btn-lv-mgr-load');
                    btn.disabled = true;
                    try {
                        status.textContent = 'Lecture des rapports en base…';
                        const docs = (await dbFetchCol('live-reports')) || [];
                        if (!docs.length) { status.textContent = 'Aucun rapport live en base.'; list.innerHTML = ''; btn.disabled = false; return; }
                        const nm = s => normalize(s || '');
                        const groups = [];
                        docs.forEach(d => {
                            if (!d || !d.data) return;
                            const rep = d.data;
                            const evs = Array.isArray(rep.events) ? rep.events : [];
                            const dateT = lvParseFrDate(rep.dateRencontre || rep.date || rep.d);
                            const num = rep.ffhgId != null && String(rep.ffhgId) !== '' ? String(rep.ffhgId) : '';
                            const pair = [nm(rep.homeTeam), nm(rep.awayTeam)].filter(Boolean).sort().join('|');
                            const key = num ? 'n' + num : (pair + '@' + (dateT ? new Date(dateT).toISOString().slice(0, 10) : '?'));
                            let g = groups.find(x => x.key === key);
                            if (!g) { g = { key, items: [], dateT }; groups.push(g); }
                            g.items.push({ id: d.id, rep, evs, goals: evs.filter(e => e && e.ty === 'BUT').length, num });
                        });
                        groups.forEach(g => g.items.sort((a, b) => (b.goals - a.goals) || (b.evs.length - a.evs.length)));
                        groups.sort((a, b) => (a.dateT || 9e15) - (b.dateT || 9e15));
                        const dupCount = groups.filter(g => g.items.length > 1).length;
                        status.innerHTML = docs.length + ' rapport(s) · ' + groups.length + ' match(s) · ' + (dupCount ? '<b class="text-orange-500">' + dupCount + ' match(s) en double</b>' : '<span class="text-green-600">aucun doublon</span>');
                        const repLabel = it => (it.rep.homeTeam || '?') + ' – ' + (it.rep.awayTeam || '?') + ' (' + String(it.rep.dateRencontre || it.rep.date || 'date ?') + ')';
                        const delOne = (it) => appConfirm('Supprimer ce rapport live ?\n\n' + repLabel(it) + '\n\n(irréversible)', async () => {
                            try {
                                await deleteDoc(doc(db, `${basePath}/live-reports/${it.id}`));
                                resetCaches();
                                const row = document.getElementById('lv-mgr-row-' + it.id);
                                if (row) row.remove();
                                status.textContent = 'Rapport supprimé. Les stats se recalculent à l’affichage.';
                            } catch (e) { appAlert('Suppression impossible : ' + (e && e.message ? e.message : e)); }
                        });
                        list.innerHTML = groups.map(g => {
                            const it0 = g.items[0];
                            const label = (g.dateT ? new Date(g.dateT).toLocaleDateString('fr-FR') : String(it0.rep.dateRencontre || it0.rep.date || 'date ?')) + ' — ' + (it0.rep.homeTeam || '?') + ' – ' + (it0.rep.awayTeam || '?');
                            return '<div class="border border-gray-200 dark:border-gray-700 rounded p-2">'
                                + '<div class="flex items-center justify-between gap-2 mb-1 flex-wrap"><b class="text-xs">' + xmlEsc(label) + '</b>'
                                + (g.items.length > 1 ? '<button data-keep="' + xmlEsc(g.key) + '" class="text-[11px] font-bold text-green-600 hover:text-green-700">✅ Garder la plus complète (supprimer les ' + (g.items.length - 1) + ' autre(s))</button>' : '')
                                + '</div>'
                                + g.items.map(it => '<div id="lv-mgr-row-' + it.id + '" class="flex items-center justify-between gap-2 bg-white dark:bg-gray-900 rounded px-2 py-1 text-xs">'
                                    + '<span class="min-w-0 truncate">' + (it.rep.homeScore != null ? '<b>' + it.rep.homeScore + '–' + it.rep.awayScore + '</b>' : '<b>?</b>') + ' · ' + it.goals + ' but(s) · ' + it.evs.length + ' évts' + (it.num ? ' · n° ' + xmlEsc(it.num) : '')
                                    + ' · <code class="text-[10px] opacity-60">' + xmlEsc(String(it.id).slice(0, 20)) + '</code></span>'
                                    + '<button data-del="' + xmlEsc(it.id) + '" class="shrink-0 text-red-500 hover:text-red-700 font-bold px-1" title="Supprimer ce rapport">🗑</button></div>').join('')
                                + '</div>';
                        }).join('');
                        list.querySelectorAll('[data-del]').forEach(b => {
                            b.onclick = () => {
                                const id = b.getAttribute('data-del');
                                for (const g of groups) {
                                    const it = g.items.find(i => i.id === id);
                                    if (it) { delOne(it); return; }
                                }
                            };
                        });
                        list.querySelectorAll('[data-keep]').forEach(b => {
                            b.onclick = () => {
                                const g = groups.find(x => x.key === b.getAttribute('data-keep'));
                                if (!g) return;
                                appConfirm('Garder la fiche la plus complète de : ' + (g.items[0].rep.homeTeam || '?') + ' – ' + (g.items[0].rep.awayTeam || '?') + ' ?\n\nLes ' + (g.items.length - 1) + ' autre(s) rapport(s) de ce match seront supprimés (irréversible).', async () => {
                                    let del = 0;
                                    for (const it of g.items.slice(1)) { try { await deleteDoc(doc(db, `${basePath}/live-reports/${it.id}`)); del++; } catch (e) {} }
                                    resetCaches();
                                    g.items.slice(1).forEach(it => { const row = document.getElementById('lv-mgr-row-' + it.id); if (row) row.remove(); });
                                    b.remove();
                                    status.textContent = del + ' doublon(s) supprimé(s). Les stats se recalculent à l’affichage.';
                                });
                            };
                        });
                    } catch (e) {
                        status.textContent = '❌ Analyse impossible : ' + (e && e.message ? e.message : e);
                    }
                    btn.disabled = false;
                };
            } catch (e) {}
        }

        // ===== v2.37 : numéros de match FFHG — vue unique de la saison =====
        // Tous les matchs de la saison avec leur numéro officiel. Sans numéro = champ de saisie direct
        // (plus besoin d'ouvrir chaque match dans le live). Rattachement automatique inclus (équipes + date ±2 j).
        function lvInjectFfhgNumbers() {
            try {
                const host = document.getElementById('tab-export');
                if (!host || document.getElementById('lv-ffhg-box')) return;
                const box = document.createElement('div');
                box.id = 'lv-ffhg-box';
                box.className = 'bg-gray-50 dark:bg-gray-800 p-4 rounded-lg mt-4';
                box.innerHTML = `<h3 class="font-bold mb-2">🔢 Numéros de match FFHG — saison en cours</h3>
                    <p class="text-xs text-gray-500 dark:text-gray-400 mb-2">Tous les matchs de la saison avec leur numéro officiel. En orange = sans numéro : tape le numéro et enregistre, le live et le collecteur s’y retrouveront. Le rattachement automatique fait déjà la majorité du travail ; complète ici ce qu’il a raté.</p>
                    <div class="flex items-center gap-2 flex-wrap mb-2">
                        <button id="btn-lv-ffhg-load" class="btn-primary py-2 px-4 rounded text-sm font-bold">🔢 Charger les matchs</button>
                        <button id="btn-lv-ffhg-scan" class="bg-gray-200 dark:bg-gray-700 py-2 px-3 rounded text-xs font-bold">🤖 Rattacher automatiquement</button>
                        <input id="lv-ffhg-search" class="text-xs border rounded px-2 py-1 dark:bg-gray-900 dark:border-gray-600" placeholder="Filtrer par équipe…">
                        <label class="text-xs flex items-center gap-1"><input type="checkbox" id="lv-ffhg-miss"> sans numéro seulement</label>
                        <span id="lv-ffhg-status" class="text-xs text-gray-500 dark:text-gray-400"></span>
                    </div>
                    <div id="lv-ffhg-list" class="flex flex-col gap-1"></div>`;
                host.appendChild(box);
                let cache = null;
                const hasNum = m => m.ffhgId != null && String(m.ffhgId) !== '';
                const rowHtml = (m, mi) => {
                    const ok = hasNum(m);
                    const score = (m.scoreHome != null && m.scoreAway != null) ? m.scoreHome + '–' + m.scoreAway : '—';
                    return '<div class="lv-ffhg-row flex items-center gap-2 text-xs ' + (ok ? 'bg-white dark:bg-gray-900' : 'bg-orange-50 dark:bg-orange-900/20') + ' rounded px-2 py-1" data-mi="' + mi + '">'
                        + '<span class="w-24 shrink-0 opacity-70">' + xmlEsc(String(m.date || '')) + '</span>'
                        + '<span class="min-w-0 flex-1 truncate font-bold">' + xmlEsc(m.homeTeam || '?') + ' <span class="opacity-60 font-normal">' + score + '</span> ' + xmlEsc(m.awayTeam || '?') + '</span>'
                        + (ok ? '<span class="shrink-0 text-green-600 font-bold">n° ' + xmlEsc(String(m.ffhgId)) + '</span>'
                              : '<span class="shrink-0 flex items-center gap-1"><input class="lv-ffhg-inp w-20 text-xs border rounded px-1 py-0.5 dark:bg-gray-800 dark:border-gray-600" placeholder="n° ?" inputmode="numeric">'
                                + '<button class="lv-ffhg-save shrink-0 bg-green-600 hover:bg-green-700 text-white font-bold px-2 py-0.5 rounded">OK</button></span>')
                        + '</div>';
                };
                const render = () => {
                    const list = box.querySelector('#lv-ffhg-list');
                    const status = box.querySelector('#lv-ffhg-status');
                    if (!cache) { list.innerHTML = ''; return; }
                    const q = normalize(box.querySelector('#lv-ffhg-search').value || '');
                    const missOnly = box.querySelector('#lv-ffhg-miss').checked;
                    const rows = cache.filter(m => {
                        if (missOnly && hasNum(m)) return false;
                        if (q && !(normalize(m.homeTeam || '').includes(q) || normalize(m.awayTeam || '').includes(q))) return false;
                        return true;
                    });
                    const missN = cache.filter(m => !hasNum(m)).length;
                    status.innerHTML = cache.length + ' match(s) · <b class="' + (missN ? 'text-orange-500' : 'text-green-600') + '">' + missN + ' sans numéro</b>';
                    list.innerHTML = rows.length ? rows.map(rowHtml).join('') : '<div class="text-xs opacity-60">Aucun match pour ce filtre.</div>';
                    list.querySelectorAll('.lv-ffhg-save').forEach(b => {
                        b.onclick = async () => {
                            const row = b.closest('.lv-ffhg-row');
                            const inp = row.querySelector('.lv-ffhg-inp');
                            const val = String(inp.value || '').trim();
                            if (!/^\d{1,6}$/.test(val)) { appAlert('Tape un numéro de match (chiffres seulement), par ex. 1042.'); return; }
                            const m = rows[Number(row.getAttribute('data-mi'))];
                            if (!m) return;
                            b.disabled = true;
                            try {
                                await setDoc(doc(db, `${basePath}/calendar/${m.id}`), { ffhgId: val }, { merge: true });
                                m.ffhgId = val;
                                render();
                            } catch (e) { b.disabled = false; appAlert('Enregistrement impossible : ' + (e && e.message ? e.message : e)); }
                        };
                    });
                };
                box.querySelector('#btn-lv-ffhg-load').onclick = () => {
                    cache = (allMatches || []).filter(m => m && m.season === activeSeason && (!m.type || m.type === 'Saison') && m.homeTeam && m.awayTeam)
                        .sort((a, b) => (lvParseFrDate(a.date) || 9e15) - (lvParseFrDate(b.date) || 9e15));
                    render();
                };
                box.querySelector('#lv-ffhg-search').oninput = render;
                box.querySelector('#lv-ffhg-miss').onchange = render;
                box.querySelector('#btn-lv-ffhg-scan').onclick = async () => {
                    const status = box.querySelector('#lv-ffhg-status');
                    if (typeof adminCanEdit === 'function' && !adminCanEdit()) { appAlert('🔒 Réservé à l’Admin déverrouillé.'); return; }
                    if (typeof window.ffhgSeasonRows !== 'function') { appAlert('Flux FFHG indisponible (module de démarrage non à jour ?).'); return; }
                    status.textContent = 'Lecture du calendrier officiel FFHG…';
                    let rows = [];
                    try { rows = await window.ffhgSeasonRows() || []; } catch (e) {}
                    if (!rows.length) { status.textContent = ''; appAlert('Calendrier FFHG injoignable.\n\nLance d’abord « 🔄 Récupérer les résultats FFHG » (Admin → Diagnostic), puis réessaie.'); return; }
                    const nm = s => normalize(s || '');
                    const pair = (x, y) => !!(x && y && (x.includes(y) || y.includes(x)));
                    const cands = (allMatches || []).filter(m => m && m.season === activeSeason && (!m.type || m.type === 'Saison') && m.homeTeam && m.awayTeam && !hasNum(m));
                    let attached = 0;
                    const missed = [];
                    for (const m of cands) {
                        const md = lvParseFrDate(m.date);
                        const mh = nm(m.homeTeam), ma = nm(m.awayTeam);
                        const hit = rows.find(r => {
                            const rd = lvParseFrDate(r.date);
                            if (!rd || !md || Math.abs(rd - md) > 2 * 864e5) return false;
                            const direct = (pair(mh, nm(r.home)) || pair(mh, nm(r.homeFull))) && (pair(ma, nm(r.away)) || pair(ma, nm(r.awayFull)));
                            const swap = (pair(mh, nm(r.away)) || pair(mh, nm(r.awayFull))) && (pair(ma, nm(r.home)) || pair(ma, nm(r.homeFull)));
                            return direct || swap;
                        });
                        if (hit) {
                            try { await setDoc(doc(db, `${basePath}/calendar/${m.id}`), { ffhgId: hit.id }, { merge: true }); } catch (e) { continue; }
                            m.ffhgId = hit.id; attached++;
                        } else if (missed.length < 15) missed.push((m.homeTeam || '?') + ' – ' + (m.awayTeam || '?'));
                    }
                    render();
                    status.textContent = attached + ' numéro(s) rattaché(s) automatiquement.';
                    if (cands.length - attached > 0) {
                        appAlert('🤖 Rattachement automatique terminé : ' + attached + ' numéro(s) trouvé(s) sur ' + cands.length + ' match(s) sans numéro.'
                            + (cands.length - attached ? '\n\nPour les ' + (cands.length - attached) + ' restant(s) (équipes ou date trop différentes côté officiel), complète à la main dans la liste ci-dessous.'
                            + (missed.length ? '\n\nPar exemple :\n• ' + missed.slice(0, 8).join('\n• ') : '') : ''));
                    }
                };
            } catch (e) {}
        }

        // Injection différée : la liste des matchs doit être en base avant de remplir le sélecteur
        setTimeout(() => { try { lvInjectMatchExtractor(); } catch (e) {} }, 2500);
        setTimeout(() => { try { lvInjectLiveRepair(); } catch (e) {} }, 2600);
        setTimeout(() => { try { lvInjectLiveManager(); } catch (e) {} }, 2700);
        setTimeout(() => { try { lvInjectFfhgNumbers(); } catch (e) {} }, 2800);
