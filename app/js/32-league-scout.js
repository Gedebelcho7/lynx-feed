// ===== COLLECTEUR LIGUE (v2.24) : déroulés FFHG de TOUTES les équipes =====
        // Idée (07/12) : chaque match du calendrier peut porter un numéro FFHG. Le flux hockeyfrance
        // (déjà utilisé par le suivi live) donne le déroulé complet de N'IMPORTE quel match de la ligue :
        // buts, buteurs, assists, pénalités, tirs cadrés, MVP, tiers. On récupère tout ce qui est terminé
        // et pas encore archivé → la base live-reports se remplit pour toute la ligue, et tous les moteurs
        // existants (stats live, top joueurs, scouting, pronostics) se généralisent automatiquement.
        // Prérequis : le cache des lignes FFHG doit être peuplé — si le collecteur le signale, lancer
        // une fois « 🔄 Récupérer les résultats FFHG » (Admin → Diagnostic), puis relancer.
        // Les briques du boot (liveFetchText, liveParse, liveSaveReport, liveScoutHarvest, liveResultId)
        // sont exposées via window dans 31-boot.js. Garde-fous : 2,5 s entre chaque match, pause de 15 s
        // toutes les 10 requêtes, bouton d'arrêt, reprise là où il s'est arrêté (jamais 2 fetch du même match).
        // v2.26 : un match en échec est RESSAYÉ une fois dans la même passe (les relais CORS tournent),
        // chaque échec est classé (flux / structure / sauvegarde / sans déroulé / non terminé) et le bilan
        // final affiche les chiffres — fini le « ça a fait quelque chose on sait pas quoi ».
        // Astuce : Maj+clic sur le bouton = oublier la garde locale et tout re-scanner (les matchs déjà en
        // base sont reconnus par leur identité et ignorés, donc c'est sans doublon).

        let leagueScoutRunning = false, leagueScoutStop = false;

        function leagueScoutIsLynxName(s) { const n = normalize(s || ''); return n.includes('valence') || n.includes('lynx'); }

        // Un essai sur un match : renvoie 'ok' | 'deja' | 'flux' | 'deroule' | 'pasfini' | 'save' | 'stop'
        async function leagueScoutTryMatch(r, have) {
            if (leagueScoutStop) return 'stop';
            const raw = await window.liveFetchText('https://www.hockeyfrance.com/competitions/wp-admin/admin-ajax.php?action=live_rencontre_maj&rencontre_id=' + encodeURIComponent(r.id));
            let data = null; try { data = JSON.parse(raw); } catch (e) {}
            if (!raw || !data || !Array.isArray(data.scores)) return 'flux';
            const st = window.liveParse(data, raw);
            if (!st) return 'deroule';
            // v2.37 : la liste officielle fait foi, mais si NOTRE calendrier connaît déjà le résultat
            // (score officiel en base), on force la tentative même si la liste FFHG ne marque pas le match terminé.
            if (!st.finished && (r.done || r.forceDone)) st.finished = true;
            if (!st.finished) return 'pasfini';
            st.dateRencontre = new Date(new Date(r.date).getTime()).toLocaleDateString('fr-FR');
            const rid = window.liveResultId(st).id;
            if (have.has(rid)) return 'deja';
            const saved = await window.liveSaveReport(st);
            if (!saved) return 'save'; // écriture refusée : le rapport sera retenté, rien n'est marqué
            try { window.liveScoutHarvest(st); } catch (e) {}
            have.add(rid);
            return 'ok';
        }

        // ===== v2.40 : collecte ciblée d'UN match (bouton 🎬 des listes de manquants) =====
        // Utilise la même mécanique que le grand scan (flux officiel → déroulé → archivage), mais pour un
        // seul numéro FFHG : utile quand le scan global laisse traîner un match (flux saturés, pas marqué
        // terminé côté FFHG…). Jamais de doublon : l'identité du rapport est reconnue en base.
        async function leagueScoutCollectOne(ffhgId) {
            if (leagueScoutRunning) { appAlert('Le collecteur global tourne déjà — attends la fin ou arrête-le avant une collecte ciblée.'); return; }
            if (typeof window.liveFetchText !== 'function' || typeof window.ffhgSeasonRows !== 'function') { appAlert('Briques du module de démarrage absentes : recharge la page puis réessaie.'); return; }
            let rows = [];
            try { rows = await window.ffhgSeasonRows() || []; } catch (e) {}
            let r = rows.find(x => x && String(x.id) === String(ffhgId));
            if (!r) {
                // v2.41 : pas dans la liste (cache tronqué ou périmé ?) → récupération FORCÉE, caches ignorés
                try { rows = await window.ffhgSeasonRows(true) || []; } catch (e) {}
                r = rows.find(x => x && String(x.id) === String(ffhgId));
            }
            if (!r) {
                // v2.41 : dernier repli — le match du calendrier qui porte ce n° fournit la date et les équipes
                const m0 = (allMatches || []).find(x => x && String(x.ffhgId || '') === String(ffhgId));
                if (m0 && m0.homeTeam && m0.awayTeam) {
                    const frIso = (s) => { const mm = String(s || '').match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/); return mm ? mm[3] + '-' + String(Number(mm[2])).padStart(2, '0') + '-' + String(Number(mm[1])).padStart(2, '0') : String(s || '').slice(0, 10); };
                    r = { id: String(ffhgId), date: frIso(m0.date), home: m0.homeTeam, away: m0.awayTeam, done: true };
                }
            }
            if (!r) { appAlert('Numéro ' + ffhgId + ' introuvable : ni dans la liste officielle FFHG (récupération forcée essayée), ni sur un match du calendrier.\n\nVérifie le numéro sur la page hockeyfrance du match, et que le calendrier du site est à jour.'); return; }
            leagueScoutRunning = true;
            try {
                const have = new Set((await dbFetchCol('live-reports')).map(d => d.id));
                let o = null;
                try { o = await leagueScoutTryMatch({ ...r, forceDone: true }, have); } catch (e) { o = 'flux'; }
                if ((o === 'flux' || o === 'save') && !leagueScoutStop) {
                    await new Promise(res => setTimeout(res, 3000)); // les relais CORS tournent : un 2e essai passe souvent
                    try { o = await leagueScoutTryMatch({ ...r, forceDone: true }, have); } catch (e) { o = 'flux'; }
                }
                if (o === 'ok') {
                    let doneMap = {}; try { doneMap = JSON.parse(localStorage.getItem('lynx_ffhg_retro_done') || '{}') || {}; } catch (e) { doneMap = {}; }
                    doneMap[String(ffhgId)] = 1;
                    try { localStorage.setItem('lynx_ffhg_retro_done', JSON.stringify(doneMap)); } catch (e) {}
                    try { _pstatsCache = { t: 0, v: null }; } catch (e) {}
                    try { _stCache = { t: 0, v: null }; } catch (e) {}
                    try { _sstatsCache.at = 0; _sstatsCache.pl = null; } catch (e) {}
                    try { loadLiveReportIds(); } catch (e) {}
                }
                const labels = {
                    ok: '✅ Déroulé récupéré et archivé !',
                    deja: 'ℹ️ Déjà en base : rien à faire.',
                    flux: '❌ Flux FFHG illisible (relais CORS saturés ou site injoignable) — réessaie dans quelques minutes.',
                    deroule: '⚠️ Le flux ne contient aucun événement exploitable : FFHG n’a pas de déroulé pour ce match.',
                    pasfini: '⚠️ Le match n’est pas marqué terminé côté FFHG (et aucun score officiel en base).',
                    save: '❌ Écriture en base refusée — vérifie la connexion puis réessaie.',
                    stop: '⏸ Interrompu.'
                };
                appAlert((labels[o] || 'Résultat : ' + o) + '\n\nMatch n° ' + ffhgId);
            } catch (e) {
                appAlert('❌ Collecte ciblée : ' + (e && e.message ? e.message : e));
            } finally {
                leagueScoutRunning = false;
            }
        }

        async function leagueScoutRun(ev) {
            if (leagueScoutRunning) { leagueScoutStop = true; return; } // 2e clic = demande d'arrêt
            if (!db || fbLoadFailed) { appAlert('Base de données injoignable : collecte impossible.'); return; }
            if (typeof window.liveFetchText !== 'function' || typeof window.liveParse !== 'function' || typeof window.ffhgSeasonRows !== 'function') {
                appAlert('Le collecteur attend les briques du module de démarrage (31-boot.js).\n\nRecharge la page puis relance.'); return;
            }
            leagueScoutRunning = true; leagueScoutStop = false;
            const btn = document.getElementById('btn-league-scout');
            const setTxt = (t) => { const el = document.getElementById('league-scout-status'); if (el) el.innerHTML = t; if (btn) btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1"></i> Arrêter'; };
            try {
                setTxt('Lecture du calendrier FFHG de la saison…');
                let rows = await ffhgSeasonRows();
                if (!rows || !rows.length) {
                    // v2.41 : cache vide → récupération forcée (caches ignorés) avant de jeter l'éponge
                    setTxt('Cache FFHG vide — récupération complète…');
                    try { rows = await ffhgSeasonRows(true); } catch (e) {}
                }
                if (!rows || !rows.length) {
                    appAlert('Aucune ligne FFHG en cache.\n\nLance d\'abord « 🔄 Récupérer les résultats FFHG » (Admin → Diagnostic) pour peupler le calendrier FFHG, puis relance le collecteur.');
                    return;
                }
                const have = new Set((await dbFetchCol('live-reports')).map(d => d.id));
                let doneMap = {}; try { doneMap = JSON.parse(localStorage.getItem('lynx_ffhg_retro_done') || '{}') || {}; } catch (e) { doneMap = {}; }
                let guardReset = false;
                if (ev && ev.shiftKey) { doneMap = {}; guardReset = true; try { localStorage.setItem('lynx_ffhg_retro_done', '{}'); } catch (e2) {} } // Maj+clic : on oublie la garde locale et on re-scanne tout (les doublons restent détectés en base)
                const now = Date.now();
                const cal = allMatches || [];
                // Cibles : terminés selon la liste officielle, jamais archivés, jamais tentés — Les Lynx d'abord, puis du plus ancien au plus récent
                // v2.37 : cibles élargies — en plus des matchs marqués terminés côté FFHG, on tente aussi
                // les matchs terminés selon NOTRE calendrier (score officiel en base) même si la liste
                // officielle ne les marque pas. Les échecs (flux, déroulé absent, sauvegarde) ne sont JAMAIS
                // marqués dans la garde locale : ils sont donc retentés à chaque scan, jusqu'à obtenir le déroulé.
                const targets = rows
                    .filter(r => r && r.id && !doneMap[String(r.id)])
                    .map(r => {
                        const t = new Date(r.date).getTime();
                        const m = cal.find(x => x && String(x.ffhgId || '') === String(r.id));
                        const forceDone = !!(m && typeof isMatchFinished === 'function' && isMatchFinished(m));
                        if (!r.done && !forceDone) return null; // ni terminé côté FFHG, ni fini selon le calendrier
                        if (r.done && r.gh == null) return null; // terminé côté liste mais sans score : rien à collecter
                        const isLynx = m ? (leagueScoutIsLynxName(m.homeTeam) || leagueScoutIsLynxName(m.awayTeam))
                                         : (leagueScoutIsLynxName(r.homeTeam || r.home) || leagueScoutIsLynxName(r.awayTeam || r.away));
                        return { r, t, isLynx };
                    })
                    .filter(x => { if (!x || !isFinite(x.t) || x.t > now) return false; const yS = parseInt(String(activeSeason).slice(0, 4), 10); const sStart = isFinite(yS) ? new Date(yS, 7, 1).getTime() : 0; return x.t >= sStart; }) // v2.64 : saison active uniquement — avant, la fenêtre de 400 jours incluait les matchs de la saison passée (d'où le « 138 »)
                    .sort((a, b) => (b.isLynx - a.isLynx) || (a.t - b.t));
                if (!targets.length) {
                    const term = rows.filter(r => r && r.done && r.gh != null && r.id).length;
                    appAlert('✅ Rien à collecter.\n\n📋 Détail du pré-vol : ' + rows.length + ' ligne(s) FFHG en cache · ' + term + ' match(s) terminé(s) selon la liste officielle · '
                        + Object.keys(doneMap).length + ' déjà traité(s) sur cet appareil · ' + have.size + ' déroulé(s) déjà archivé(s) en base.'
                        + (guardReset ? '\n\n(maj+clic : la garde locale avait été oubliée, ce scan est donc complet)' : '')
                        + '\n\nSi « déjà traité » est élevé alors que la base te semble vide : fais Maj+clic sur le bouton pour oublier la garde locale et tout re-scanner (les matchs déjà en base sont reconnus et ignorés, sans doublon).');
                    return;
                }
                let n = 0, deja = 0;
                const diag = { flux: 0, deroule: 0, pasfini: 0, save: 0 };
                const saveMap = () => { try { localStorage.setItem('lynx_ffhg_retro_done', JSON.stringify(doneMap)); } catch (e) {} };
                const total = targets.length;
                for (const { r } of targets) {
                    if (leagueScoutStop) break;
                    const doneSoFar = n + deja + diag.flux + diag.deroule + diag.pasfini + diag.save;
                    setTxt('<b>' + doneSoFar + ' / ' + total + '</b> — match n° ' + xmlEsc(String(r.id)) + (n ? ' · ' + n + ' récupéré(s)' : '') + (diag.flux + diag.save ? ' · <span class="text-red-500">' + (diag.flux + diag.save) + ' échec(s)</span>' : ''));
                    let o = null;
                    try { o = await leagueScoutTryMatch(r, have); } catch (e) { o = 'flux'; }
                    // 2e tentative sur flux vide : les relais CORS tournent, ça passe souvent au coup suivant
                    if (o === 'flux' && !leagueScoutStop) {
                        await new Promise(res => setTimeout(res, 4000));
                        try { o = await leagueScoutTryMatch(r, have); } catch (e) { o = 'flux'; }
                    }
                    if (o === 'stop') break;
                    if (o === 'ok') { n++; doneMap[String(r.id)] = 1; saveMap(); }
                    else if (o === 'deja') { deja++; doneMap[String(r.id)] = 1; saveMap(); }
                    else { diag[o] = (diag[o] || 0) + 1; }
                    // Anti-surcharge : 2,5 s entre chaque match, pause de 15 s toutes les 10 requêtes
                    if (!leagueScoutStop && doneSoFar + 1 < total) await new Promise(res => setTimeout(res, ((doneSoFar + 1) % 10 === 0) ? 15000 : 2500));
                }
                const fails = diag.flux + diag.save, skipped = deja + diag.deroule + diag.pasfini;
                // v2.37 : bilan des manquants — chaque match du calendrier avec un n°, terminé (score officiel),
                // dont le déroulé n'est toujours pas en base. C'est la liste de ce qu'il reste à récupérer.
                let missTxt = '';
                try {
                    const numSet = new Set(((await dbFetchCol('live-reports')) || [])
                        .map(d => d && d.data && d.data.ffhgId != null ? String(d.data.ffhgId) : '')
                        .filter(Boolean));
                    const miss = (allMatches || []).filter(m => m && m.season === activeSeason && (!m.type || m.type === 'Saison')
                        && m.ffhgId && isMatchFinished(m) && !numSet.has(String(m.ffhgId)));
                    if (miss.length) {
                        missTxt = '\n\n🔎 ' + miss.length + ' match(s) du calendrier avec un n°, terminé(s), toujours SANS déroulé en base :'
                            + miss.slice(0, 12).map(m => '\n• n° ' + m.ffhgId + ' — ' + m.homeTeam + ' – ' + m.awayTeam + ' (' + String(m.date) + ')').join('')
                            + (miss.length > 12 ? '\n• … et ' + (miss.length - 12) + ' autre(s)' : '')
                            + '\nRelance le collecteur plus tard (les échecs sont retentés à chaque scan) ; s’il en reste après plusieurs essais, vérifie le n° dans Admin → Rapports live & numéros.';
                    }
                } catch (e) {}
                // Invalidation de tous les caches stats + rafraîchissement immédiat
                try { _pstatsCache = { t: 0, v: null }; } catch (e) {}
                try { _stCache = { t: 0, v: null }; } catch (e) {}
                try { _sstatsCache.at = 0; } catch (e) {}
                try { loadLiveReportIds(); } catch (e) {}
                try { renderFreshness(true); } catch (e) {}
                try { scheduleUI(); } catch (e) {}
                let msg = leagueScoutStop
                    ? '⏸ Collecteur interrompu : ' + n + ' nouveau(x) déroulé(s) récupéré(s). Relance le bouton pour continuer là où il s\'est arrêté (les matchs déjà traités ne seront pas re-fetch).'
                    : '✅ Collecteur ligue terminé : ' + n + ' nouveau(x) déroulé(s) récupéré(s) pour toute la saison.';
                msg += '\n\n📋 ' + total + ' match(s) à traiter : ' + n + ' récupéré(s) · ' + deja + ' déjà en base · ' + fails + ' échec(s) · ' + (diag.deroule + diag.pasfini) + ' ignoré(s).';
                if (diag.flux) msg += '\n⚠️ ' + diag.flux + ' flux illisible(s) (relais CORS saturés ou site FFHG injoignable) — relance plus tard, ils seront retentés.';
                if (diag.save) msg += '\n⚠️ ' + diag.save + ' rapport(s) NON écrit(s) en base (sauvegarde refusée) — vérifie la connexion Firebase puis relance.';
                if (diag.deroule) msg += '\nℹ️ ' + diag.deroule + ' flux sans déroulé exploitable (aucun événement côté FFHG).';
                if (diag.pasfini) msg += '\nℹ️ ' + diag.pasfini + ' match(s) pas marqués terminés côté FFHG.';
                msg += missTxt;
                appAlert(msg);
            } catch (e) {
                appAlert('❌ Collecteur ligue : ' + (e && e.message ? e.message : e));
            } finally {
                leagueScoutRunning = false; leagueScoutStop = false;
                if (btn) btn.innerHTML = '<i class="fa-solid fa-download mr-1"></i> Récupérer les stats de la ligue';
                const el = document.getElementById('league-scout-status'); if (el) el.innerHTML = '';
            }
        }

        function ensureLeagueScoutUI() {
            // Carte injectée dans la modale Admin, juste sous le panneau de fraîcheur (aucun HTML statique à modifier)
            const host = document.getElementById('freshness-panel');
            if (!host || document.getElementById('league-scout-box')) return;
            const card = host.closest('div.bg-white, div.bg-gray-50, div.rounded-xl, div.p-4') || host.parentElement;
            const box = document.createElement('div');
            box.id = 'league-scout-box';
            box.className = 'mt-3 p-3 rounded-xl border-2 border-sky-500 bg-sky-50 dark:bg-gray-800/60';
            box.innerHTML = '<h4 class="text-sm font-bold text-sky-700 dark:text-sky-300 mb-1">🗺️ Collecteur ligue (toutes les équipes)</h4>'
                + '<p class="text-[11px] text-gray-500 dark:text-gray-400 mb-2">Récupère le déroulé complet (buteurs, assists, pénalités, tirs, MVP) de chaque match terminé de la saison qui n\'a pas encore de données — Les Lynx d\'abord, puis du plus ancien au plus récent. Une requête toutes les ~3 s avec des pauses : compte plusieurs minutes la première fois, ensuite quasi rien. Relançable : il ne re-fetch jamais un match déjà traité.</p>'
                + '<div class="flex items-center gap-2 flex-wrap"><button id="btn-league-scout" class="bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold px-3 py-2 rounded-lg transition"><i class="fa-solid fa-download mr-1"></i> Récupérer les stats de la ligue</button><span id="league-scout-status" class="text-[11px] text-gray-500"></span></div>';
            if (card && card.parentElement) card.parentElement.insertBefore(box, card.nextSibling);
            else if (host.parentElement) host.parentElement.insertAdjacentElement('afterend', box);
            const btn = box.querySelector('#btn-league-scout');
            if (btn) { btn.title = 'Maj+clic = oublier la garde locale et tout re-scanner (sans doublon)'; btn.onclick = (e2) => { try { leagueScoutRun(e2); } catch (e) { console.warn('leagueScout', e); } }; }
        }
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensureLeagueScoutUI);
        else setTimeout(ensureLeagueScoutUI, 800);
