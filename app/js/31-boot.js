// v2.14 : ouverture directe du fichier (file://) → le navigateur bloque l'auth Firebase et les notifications : bandeau d'explication
            if (location.protocol === 'file:') {
                try {
                    const fbw = document.createElement('div');
                    fbw.className = 'fixed bottom-3 left-3 right-3 md:left-auto md:right-3 md:w-96 z-[9999] bg-amber-100 border-2 border-amber-500 text-amber-900 text-xs font-bold rounded-xl p-3 shadow-2xl';
                    fbw.innerHTML = `⚠️ <b>Fichier ouvert en direct (file://)</b> — le navigateur bloque ici la connexion à la base de données (authentification Firebase interdite depuis un fichier local) et les notifications. Les données peuvent rester vides : ouvre le site déployé pour un test complet, ou lance <b>python -m http.server</b> dans le dossier puis charge <b>http://localhost:8000</b>.`;
                    document.body.appendChild(fbw);
                    setTimeout(() => { try { fbw.remove(); } catch (e) {} }, 15000);
                } catch (e) {}
            }
            // v2.41 : EXPOSITION des briques live — elles vivaient enfermées dans bootApp alors que les
            // autres modules en ont besoin via window (14 : fetch frais de la liste FFHG ; 32 : collecteur
            // ligue ; 28 : rattachement des n°). Sans ça, le collecteur ligue ne pouvait JAMAIS démarrer
            // (« Briques du module de démarrage absentes » à chaque clic, même sur un numéro correct).
            try { window.liveFetchText = liveFetchText; } catch (e) {}
            try { window.liveParse = liveParse; } catch (e) {}
            try { window.liveResultId = liveResultId; } catch (e) {}
            try { window.liveSaveReport = liveSaveReport; } catch (e) {}
            try { window.liveScoutHarvest = liveScoutHarvest; } catch (e) {}
            try { window.ffhgSeasonRows = ffhgSeasonRows; } catch (e) {}
            document.getElementById('theme-toggle').onclick = () => document.documentElement.classList.toggle('dark');
            try { initHomeCollapse(); } catch (e) {} // v2.22 : cases de l'accueil réductibles
            // v2.22 : récupération auto des résultats FFHG — une fois par jour (les matchs de la veille
            // se remplissent tout seuls : scores au calendrier, déroulés archivés pour les stats et « Revivre »)
            try {
                const todayKey = new Date().toISOString().slice(0, 10);
                if (localStorage.getItem('lynx_ffhg_sync_day') !== todayKey) {
                    localStorage.setItem('lynx_ffhg_sync_day', todayKey);
                    let tries = 0;
                    const runSync = () => { if ((allMatches || []).length || ++tries >= 3) ffhgSyncResults({ silent: true }).catch(() => {}); else setTimeout(runSync, 30000); };
                    setTimeout(runSync, 15000);
                }
            } catch (e) {}
            
            // MOBILE MODE TOGGLE
            const toggleBtn = document.getElementById('mobile-mode-toggle');
            if(toggleBtn) toggleBtn.onclick = () => document.body.classList.toggle('force-mobile');

            // DESKTOP TAB LOGIC
            document.querySelectorAll('.main-nav-tab').forEach(t => t.onclick = () => { 
                document.querySelectorAll('.main-nav-tab').forEach(x=>x.classList.remove('active')); 
                document.querySelectorAll('.main-content-section').forEach(x=>x.classList.remove('active')); 
                t.classList.add('active'); 
                document.getElementById(t.dataset.content).classList.add('active');
                
                // Sync mobile select
                document.getElementById('mobile-nav-select').value = t.dataset.content;
                scheduleUI(); 
                if (t.dataset.content === 'full-calendar' || t.dataset.content === 'lynx-calendar') scrollSectionToNextMatch(t.dataset.content);
            });
            
            // RANKINGS TOGGLE (Poules vs General)
            document.getElementById('view-poules-btn').onclick = (e) => {
                e.target.classList.add('bg-white', 'dark:bg-gray-600', 'shadow', 'text-lynx-red');
                e.target.classList.remove('text-gray-500');
                const genBtn = document.getElementById('view-general-btn');
                genBtn.classList.remove('bg-white', 'dark:bg-gray-600', 'shadow', 'text-lynx-red');
                genBtn.classList.add('text-gray-500');
                
                document.getElementById('ranking-poules-container').classList.remove('hidden');
                document.getElementById('ranking-general-container').classList.add('hidden');
            };
            document.getElementById('view-general-btn').onclick = (e) => {
                e.target.classList.add('bg-white', 'dark:bg-gray-600', 'shadow', 'text-lynx-red');
                e.target.classList.remove('text-gray-500');
                const pouleBtn = document.getElementById('view-poules-btn');
                pouleBtn.classList.remove('bg-white', 'dark:bg-gray-600', 'shadow', 'text-lynx-red');
                pouleBtn.classList.add('text-gray-500');
                
                document.getElementById('ranking-poules-container').classList.add('hidden');
                document.getElementById('ranking-general-container').classList.remove('hidden');
            };

            // MOBILE NAV LOGIC (DROPDOWN)
            document.getElementById('mobile-nav-select').onchange = (e) => {
                const target = e.target.value;
                document.querySelectorAll('.main-content-section').forEach(x=>x.classList.remove('active'));
                document.getElementById(target).classList.add('active');
                
                // Sync desktop tabs
                document.querySelectorAll('.main-nav-tab').forEach(x=>x.classList.remove('active')); 
                const dTab = document.querySelector(`.main-nav-tab[data-content="${target}"]`);
                if(dTab) dTab.classList.add('active');
                
                scheduleUI();
                if (target === 'full-calendar' || target === 'lynx-calendar') scrollSectionToNextMatch(target);
                else window.scrollTo({ top: 0, behavior: 'smooth' });
            };

            document.getElementById('season-selector').onchange = (e) => { activeSeason = e.target.value; scheduleUI(); };
            document.querySelectorAll('.admin-tab-button').forEach(b => b.onclick = () => { document.querySelectorAll('.admin-tab-button').forEach(x=>x.classList.remove('active')); document.querySelectorAll('.admin-tab-content').forEach(x=>x.classList.remove('active')); b.classList.add('active'); document.getElementById(b.dataset.tab).classList.add('active'); });
            
            // LEAGUE LEADERS SORT
            document.querySelectorAll('.league-sort-btn').forEach(b => { b.onclick = () => { document.querySelectorAll('.league-sort-btn').forEach(x => x.classList.remove('active')); b.classList.add('active'); leagueSort = b.dataset.sort; renderLeagueLeaders(); }; });
            
            // RANKING SORT (NEW)
            document.querySelectorAll('.rank-sort-btn').forEach(b => {
                 b.onclick = () => {
                     document.querySelectorAll('.rank-sort-btn').forEach(x => x.classList.remove('active'));
                     b.classList.add('active');
                     rankSort = b.dataset.sort;
                     scheduleUI();
                 };
            });

            // GLOSSARY SEARCH & FILTERS
            const glossarySearch = document.getElementById('glossary-search');
            if(glossarySearch) {
                glossarySearch.addEventListener('input', (e) => {
                    const activeFilterBtn = document.querySelector('#glossary-filters button.bg-lynx-red');
                    const activeFilter = activeFilterBtn ? activeFilterBtn.dataset.filter : 'all';
                    renderGlossary(activeFilter, e.target.value);
                });
            }

            document.querySelectorAll('#glossary-filters button').forEach(btn => {
                btn.onclick = () => {
                    // Update Active State
                    document.querySelectorAll('#glossary-filters button').forEach(b => {
                        b.classList.remove('bg-lynx-red', 'text-white', 'shadow-md');
                        b.classList.add('bg-gray-200', 'dark:bg-gray-700', 'text-gray-700', 'dark:text-gray-300');
                    });
                    btn.classList.remove('bg-gray-200', 'dark:bg-gray-700', 'text-gray-700', 'dark:text-gray-300');
                    btn.classList.add('bg-lynx-red', 'text-white', 'shadow-md');
                    
                    const searchVal = document.getElementById('glossary-search').value;
                    renderGlossary(btn.dataset.filter, searchVal);
                };
            });

            document.getElementById('qs-cancel').onclick = () => toggleModal('quick-score-modal', false);
            
            // QUICK SCORE SAVE (UPDATED for Phase, Date, Note)
            document.getElementById('qs-form').onsubmit = async (e) => { 
                e.preventDefault(); 
                const id = document.getElementById('qs-id').value; 
                const h = document.getElementById('qs-home').value; 
                const a = document.getElementById('qs-away').value; 
                const p = document.getElementById('qs-prol').checked; 
                const isPlayoff = document.getElementById('qs-playoff').checked;
                const isMaintien = document.getElementById('qs-maintien') ? document.getElementById('qs-maintien').checked : false;
                const phase = document.getElementById('qs-phase').value;
                const date = document.getElementById('qs-date').value;
                const note = document.getElementById('qs-note').value;
                // v2.22 : n° de rencontre FFHG — visible, modifiable, ou à remplir à la main si le scan ne l'a pas trouvé
                const ffhgRaw = (document.getElementById('qs-ffhg') && document.getElementById('qs-ffhg').value.trim()) || '';

                const updates = {
                    scoreHome: h!==''?Number(h):null,
                    scoreAway: a!==''?Number(a):null,
                    isProl: p,
                    type: isPlayoff ? (phase.trim() || 'Playoff') : (isMaintien ? 'Maintien' : 'Saison'),
                    note: note,
                    lastModified: new Date().toISOString()
                };
                updates.ffhgId = ffhgRaw ? (liveMatchNum(ffhgRaw) || ffhgRaw) : null; // URL complète acceptée aussi ; vide = n° retiré
                const tm = (document.getElementById('qs-time') && document.getElementById('qs-time').value) || '20:00';
                if(date) updates.date = new Date(date + 'T' + tm + ':00').toISOString(); // date + heure LOCALES (l'ancien new Date(date) en UTC minuit reculait la date d'un jour et perdait l'heure du match)

                await setDoc(doc(db, `${basePath}/calendar/${id}`), updates, {merge:true}); 
                // ARTICLE AUTO : publication intelligente — l'article sort quand score + stats joueurs sont complets (délai max 48h)
                lastResultCheck = 0; setTimeout(() => { try { autoResultCheck(); } catch(e) { console.warn('article auto', e); } }, 6000);
                toggleModal('quick-score-modal', false); 
            };
            
            // ATTACH QUICK SCORE
            const attachQuickScoreEvents = () => {
                document.querySelectorAll('.quick-score-trigger').forEach(b => {
                    b.addEventListener('click', (e) => {
                       // Prevent triggering when Series Modal handles it
                       if(e.target.closest('#series-modal')) {
                           e.stopPropagation();
                       }
                       // v2.17 : saisie/suppression de match réservée à l'Admin déverrouillé
                       if(!adminCanEdit()) { e.stopPropagation(); e.preventDefault(); appAlert('🔒 La saisie des scores est réservée à l\'Admin — déverrouille l\'Admin pour modifier un match.'); return; }
                       const m = allMatches.find(x => x.id === b.dataset.id);
                       document.getElementById('qs-id').value = b.dataset.id;
                       document.getElementById('qs-label-home').textContent = b.dataset.home.substring(0,3);
                       document.getElementById('qs-label-away').textContent = b.dataset.away.substring(0,3);
                       document.getElementById('qs-match-info').textContent = `${b.dataset.home} vs ${b.dataset.away}`;
                       document.getElementById('qs-home').value = m && isValidScore(m.scoreHome) ? m.scoreHome : '';
                       document.getElementById('qs-away').value = m && isValidScore(m.scoreAway) ? m.scoreAway : '';
                       document.getElementById('qs-prol').checked = m ? m.isProl : false;
                       document.getElementById('qs-note').value = m && m.note ? m.note : '';
                       const qsF = document.getElementById('qs-ffhg'); if (qsF) qsF.value = (m && m.ffhgId) || '';
                       if(m) { const dt = new Date(m.date); const pad = (n) => String(n).padStart(2, '0'); document.getElementById('qs-date').value = dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate()); const qsT = document.getElementById('qs-time'); if (qsT) qsT.value = pad(dt.getHours()) + ':' + pad(dt.getMinutes()); } // date + heure LOCALES (toISOString lisait en UTC : la date reculait d'un jour pour les matchs minuit local)
                       
                       const isPO = m && (m.type === 'Playoff' || m.type === 'Playoffs' || (m.type && m.type !== 'Saison' && !/maintien/i.test(m.type)));
                       document.getElementById('qs-playoff').checked = isPO;
                       const qsMaintienChk = document.getElementById('qs-maintien');
                       if(qsMaintienChk) qsMaintienChk.checked = m ? /maintien/i.test(m.type || '') : false;
                       const phaseContainer = document.getElementById('qs-phase-container');
                       if(isPO) { phaseContainer.classList.remove('hidden'); document.getElementById('qs-phase').value = (m.type !== 'Playoff') ? m.type : ''; } 
                       else { phaseContainer.classList.add('hidden'); }
                       document.getElementById('qs-playoff').onchange = (e) => { e.target.checked ? phaseContainer.classList.remove('hidden') : phaseContainer.classList.add('hidden'); };

                       const delBtn = document.getElementById('qs-delete');
                       if(m) {
                           delBtn.classList.remove('hidden');
                       } else {
                           delBtn.classList.add('hidden');
                       }

                       toggleModal('quick-score-modal', true);
                       const sp = window._smartPaste; // v2.22-b : collage malin — applique le score reconnu sur le formulaire pré-rempli
                       if (sp) { const qh = document.getElementById('qs-home'), qa = document.getElementById('qs-away'), qp = document.getElementById('qs-prol'); if (qh) qh.value = sp.sh; if (qa) qa.value = sp.sa; if (qp) qp.checked = !!sp.prol; window._smartPaste = null; }
                    });
                });
            };
            window.attachQuickScoreEvents = attachQuickScoreEvents; // Global ref
            
            // QUICK SCORE DELETE
            document.getElementById('qs-delete').onclick = () => {
                appConfirm('Es-tu sûr de vouloir supprimer ce match ? Cette action est irréversible.', async () => {
                    const id = document.getElementById('qs-id').value;
                    if(id) {
                        await deleteDoc(doc(db, `${basePath}/calendar/${id}`));
                        toggleModal('quick-score-modal', false);
                    }
                });
            };

            // MANUAL MATCH ADD
            document.getElementById('form-manual-match').onsubmit = async (e) => { e.preventDefault(); const d = document.getElementById('mm-date').value; const tm = (document.getElementById('mm-time') && document.getElementById('mm-time').value) || '20:00'; const h = document.getElementById('mm-home').value; const a = document.getElementById('mm-away').value; const sh = document.getElementById('mm-sh').value; const sa = document.getElementById('mm-sa').value; const isP = document.getElementById('mm-prol').checked; if(!d || !h || !a) return; const m = { date: new Date(d + 'T' + tm + ':00').toISOString(), season: activeSeason, poule: 'B', homeTeam: h.trim(), awayTeam: a.trim(), scoreHome: parseScoreVal(sh), scoreAway: parseScoreVal(sa), isProl: isP, type: 'Saison' }; const id = `${m.date}_${m.homeTeam}_${m.awayTeam}`; await setDoc(doc(db, `${basePath}/calendar/${id}`), m, {merge:true}); appAlert('Match ajouté !'); if(m.scoreHome !== null && m.scoreAway !== null) { lastResultCheck = 0; setTimeout(() => { try { autoResultCheck(); } catch(e) { console.warn('article auto', e); } }, 6000); } e.target.reset(); };

            // Comparator Events
            document.getElementById('comp-team-a').onchange = runComparison;
            document.getElementById('comp-team-b').onchange = runComparison;
            document.getElementById('comp-period').onchange = runComparison; 

            // NEW: Player Comparator Events
            document.getElementById('pcomp-p1').onchange = runPlayerComparison;
            document.getElementById('pcomp-p2').onchange = runPlayerComparison;
            
            document.getElementById('form-add-link').onsubmit = async (e) => { e.preventDefault(); const name = document.getElementById('link-name').value; const url = document.getElementById('link-url').value; if(name && url) { const newLinks = [...usefulLinks, { name, url }]; await setDoc(doc(db, `${basePath}/settings/general`), { links: newLinks }, {merge:true}); e.target.reset(); } };
            document.getElementById('admin-news-form').onsubmit = async (e) => { e.preventDefault(); const title = document.getElementById('news-title').value; const content = document.getElementById('news-content').value; if(title && content) { await setDoc(doc(collection(db, `${basePath}/news`)), { title, content, date: new Date().toISOString() }); e.target.reset(); } };
            // v2.19 : hashtags de partage (persistés dans settings/general)
            const stBtn = document.getElementById('btn-save-share-tags'); if (stBtn) stBtn.onclick = async () => { try { const v = (document.getElementById('admin-share-tags').value || '').trim(); shareTags = v || '#LynxDeValence #Hockey'; await setDoc(doc(db, `${basePath}/settings/general`), { shareTags }, { merge: true }); appAlert('✅ Hashtags de partage enregistrés : ' + shareTags); } catch (e) { appAlert('Impossible : ' + (e && e.message ? e.message : 'erreur')); } };
            // v2.22 : maillot du site — forçage manuel de la direction artistique
            const jsSel0 = document.getElementById('admin-jersey-theme'); if (jsSel0) { jsSel0.value = jerseyTheme; jsSel0.onchange = () => { try { jerseyTheme = jsSel0.value; applyJerseyTheme(); } catch (e) {} }; } // aperçu instantané au changement (sans enregistrer)
            const jsBtn = document.getElementById('btn-save-jersey'); if (jsBtn) jsBtn.onclick = async () => { try { const v = document.getElementById('admin-jersey-theme').value; jerseyTheme = v; applyJerseyTheme(); await setDoc(doc(db, `${basePath}/settings/general`), { jerseyTheme: v }, { merge: true }); appAlert('✅ Maillot du site enregistré : ' + (v === 'auto' ? 'automatique' : JERSEY_LABELS[v] || v)); } catch (e) { appAlert('Impossible : ' + (e && e.message ? e.message : 'erreur')); } };

            // ============ ARTICLES AUTO + RSS + NOTIFICATIONS ============
            const btnGenResult = document.getElementById('btn-gen-result-article');
            if(btnGenResult) btnGenResult.onclick = async () => {
                const done = allMatches.filter(m => isMatchFinished(m) && (normalize(m.homeTeam).includes('valence') || normalize(m.awayTeam).includes('valence'))).sort((a,b) => new Date(b.date) - new Date(a.date))[0];
                if(!done) { appAlert('Aucun résultat Lynx trouvé.'); return; }
                const existingId = `auto_result_${hashId(done.id)}`;
                const already = newsList.some(n => n.id === existingId);
                const go = async () => {
                    btnGenResult.disabled = true; btnGenResult.textContent = 'Génération du brouillon…';
                    draftCapture = {}; // v2.22 : brouillon — rien n'est publié avant validation
                    const r = await generateResultArticle(done.id).catch(() => 'error');
                    const draft = (r === 'draft') ? draftCapture : null; draftCapture = null;
                    btnGenResult.disabled = false; btnGenResult.textContent = 'Article du dernier résultat';
                    if (r === 'draft' && draft) openDraftModal(draft);
                    else appAlert(r === 'ok' ? 'Article publié dans les Actus !' : 'Génération impossible (vérifie la connexion Firebase).');
                };
                if (already) appConfirm('Un article existe déjà pour ce match. Générer un brouillon à jour (stats joueurs, déroulé live) ? L\'article actuel ne sera remplacé qu\'à la publication du brouillon.', go);
                else go();
            };
            const btnGenPreview = document.getElementById('btn-gen-preview-article');
            if(btnGenPreview) btnGenPreview.onclick = async () => {
                btnGenPreview.disabled = true; btnGenPreview.textContent = 'Génération du brouillon…';
                draftCapture = {}; // v2.22 : brouillon
                const r = await generatePreviewArticle(true).catch(() => 'error');
                const draft = (r === 'draft') ? draftCapture : null; draftCapture = null;
                btnGenPreview.disabled = false; btnGenPreview.textContent = 'Pronostic du prochain match';
                if (r === 'draft' && draft) openDraftModal(draft);
                else appAlert(r === 'nomatch' ? 'Aucun match Lynx à venir trouvé.' : (r === 'exists' ? 'Pronostic déjà publié.' : 'Génération impossible (vérifie la connexion Firebase).'));
            };
            const btnGenMonth = document.getElementById('btn-gen-month-article');
            if(btnGenMonth) btnGenMonth.onclick = async () => {
                btnGenMonth.disabled = true; btnGenMonth.textContent = 'Génération du brouillon…';
                draftCapture = {}; // v2.22 : brouillon (force : passe le verrou 7 jours)
                const r = await generateMonthArticle(true).catch(() => 'error');
                const draft = (r === 'draft') ? draftCapture : null; draftCapture = null;
                btnGenMonth.disabled = false; btnGenMonth.textContent = 'Récap du mois dernier';
                if (r === 'draft' && draft) openDraftModal(draft);
                else appAlert(r === 'exists' ? 'Le récap de ce mois est déjà publié.' : (r === 'nomonth' ? 'Moins de 2 matchs joués le mois dernier.' : (r === 'locked' ? 'Type verrouillé 7 jours (déverrouille dans Dates & verrous).' : 'Génération impossible (vérifie la connexion Firebase).')));
            };
            const btnGenPoule = document.getElementById('btn-gen-poule-article');
            if(btnGenPoule) btnGenPoule.onclick = async () => {
                btnGenPoule.disabled = true; btnGenPoule.textContent = 'Génération du brouillon…';
                draftCapture = {}; // v2.22 : brouillon
                const r = await generatePouleArticle().catch(() => 'error');
                const draft = (r === 'draft') ? draftCapture : null; draftCapture = null;
                btnGenPoule.disabled = false; btnGenPoule.textContent = 'Panorama de la poule';
                if (r === 'draft' && draft) openDraftModal(draft);
                else appAlert(r === 'ok' ? 'Panorama publié dans les Actus !' : (r === 'nodata' ? 'Pas assez de données (classement ou calendrier vide).' : (r === 'nodb' ? 'Firebase injoignable.' : 'Génération impossible (vérifie la connexion Firebase).')));
            };
            // v2.22 : article personnalisé — l'admin demande, l'IA rédige un brouillon corrigeable
            const btnGenCustom = document.getElementById('btn-gen-custom-article');
            if (btnGenCustom) btnGenCustom.onclick = async () => {
                const inp = document.getElementById('custom-article-prompt');
                const ask = ((inp && inp.value) || '').trim();
                if (!ask) { appAlert('Écris d\'abord le sujet ou la consigne dans le cadre prévu.'); return; }
                btnGenCustom.disabled = true; btnGenCustom.textContent = 'Génération en cours…';
                try {
                    let ctx = '';
                    try {
                        const done = allMatches.filter(m => isMatchFinished(m) && (normalize(m.homeTeam).includes('valence') || normalize(m.awayTeam).includes('valence'))).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 3);
                        if (done.length) ctx += 'Derniers résultats des Lynx :\n' + done.map(m => `- ${new Date(m.date).toLocaleDateString('fr-FR')} : ${m.homeTeam} ${m.scoreHome}-${m.scoreAway}${m.isProl ? ' (ap)' : ''} ${m.awayTeam}`).join('\n') + '\n';
                        const nx = allMatches.filter(m => !isMatchFinished(m) && (normalize(m.homeTeam).includes('valence') || normalize(m.awayTeam).includes('valence'))).sort((a, b) => new Date(a.date) - new Date(b.date))[0];
                        if (nx) ctx += 'Prochain match : ' + nx.homeTeam + ' - ' + nx.awayTeam + ', le ' + new Date(nx.date).toLocaleDateString('fr-FR') + '.\n';
                        // v2.22 : scénarios du site (modèle interne) — chiffres exacts que l'IA peut reprendre tels quels
                        try {
                            const sc = computeScenariosData(allMatches, null);
                            if (sc && sc.list) {
                                const fmtSc = (s) => { const pT = s.prob != null ? ` (≈ ${s.prob < 0.01 ? '<1' : Math.round(s.prob * 100)} % de chances)` : ''; const det = s.lines.map(l => l.mean ? `${l.m.homeTeam} - ${l.m.awayTeam} : ${(l.eH == null ? '?' : l.eH.toFixed(1))}-${(l.eA == null ? '?' : l.eA.toFixed(1))} pts attendus` : `${l.m.homeTeam} - ${l.m.awayTeam} : victoire de ${l.w}${l.ot ? ' après prolongation (2 pts - 1 pt)' : ''}`).join(' ; '); return `${s.lbl}${pT} : Lynx ${s.pos == null ? '?' : s.pos + (s.pos === 1 ? 'er' : 'e')} — ${det}`; };
                                ctx += 'Scénarios calculés par le site pour les 10 prochains jours (modèle interne — chiffres exacts, reprends-les tels quels si tu les cites) :\n' + sc.list.map(fmtSc).map(x => '- ' + x).join('\n') + '\n';
                                if (sc.dist && sc.dist.length) ctx += 'Place la PLUS PROBABLE des Lynx à l\'issue de ces 10 jours (simulation de 1500 combinaisons de résultats) : ' + sc.dist[0].pos + (sc.dist[0].pos === 1 ? 're' : 'e') + ' place (' + sc.dist[0].pct + ' % des simulations)' + (sc.dist.length > 1 ? ' ; puis ' + sc.dist.slice(1, 4).map(d => d.pos + (d.pos === 1 ? 're' : 'e') + ' (' + d.pct + ' %)').join(', ') : '') + (sc.trend ? '. Tendance : monter ' + sc.trend.up + ' %, garder la place ' + sc.trend.same + ' %, descendre ' + sc.trend.down + ' %' : '') + (sc.watch && sc.watch.length ? '. Matchs des autres équipes à surveiller : ' + sc.watch.slice(0, 2).map(w => w.m.homeTeam + ' – ' + w.m.awayTeam + ' (une victoire de ' + w.fav + ' est la plus favorable aux Lynx)').join(' ; ') : '') + '.\n';
                            }
                        } catch (e) {}
                        // v2.22 : classement du site (position, points, forme) autour des Lynx — pour une vraie analyse
                        try {
                            const csvC = seasonHasPoules(activeSeason) ? rankingA : [...rankingA, ...rankingB];
                            const rkC = sortRankFFHG(computeLiveRanking(activeSeason, 'B', csvC.filter(r => r.season === activeSeason)), activeSeason);
                            const iL = rkC.findIndex(t => normalize(t.team).includes('valence'));
                            if (iL >= 0) {
                                const fFr = (f) => (f || '').split('').map(c => c === 'V' ? 'victoire' : c === 'D' ? 'défaite' : c === 'v' ? 'victoire (ap)' : c === 'd' ? 'défaite (ap)' : 'nul').join('-');
                                const around = rkC.slice(Math.max(0, iL - 2), iL + 3).map((t, k) => `${Math.max(0, iL - 2) + k + 1}. ${t.team} (${t.pts} pts, ${t.mj} MJ, forme : ${fFr(t.form) || '—'})`).join(' · ');
                                ctx += `Classement (extrait autour des Lynx) : ${around}.\n`;
                            }
                        } catch (e) {}
                        // v2.22 : actus presse récentes (≤ 8 jours) — échos externes, à citer avec leur source seulement
                        try {
                            const cutP = Date.now() - 8 * 24 * 3600e3;
                            const prI = (rssItems || []).filter(i => i && i.title && new Date(i.pubDate).getTime() >= cutP).slice(0, 6);
                            if (prI.length) ctx += 'Actus presse récentes (échos externes — mentionne-les seulement avec leur source, jamais comme des faits vérifiés par le site) :\n' + prI.map(i => `- « ${i.title} » (${i.source || 'source inconnue'})`).join('\n') + '\n';
                        } catch (e) {}
                    } catch (e) {}
                    const txt = await aiCompose(
                        `Demande de l'administrateur du site des Lynx de Valence : « ${ask} »\n\nDonnées internes du site (SEULE source autorisée pour les faits hockey — n'invente aucun joueur, score ou résultat absent de ce message) :\n${ctx || 'aucune donnée de match disponible'}`,
                        `Tu es le journaliste du site officiel des Lynx de Valence (hockey sur glace, France). Rédige l'article demandé, en français, en Markdown sans titre ni heading, sous forme d'un VRAI article de site de club : une accroche sur l'enjeu, puis une analyse appuyée sur les chiffres fournis (forme, classement, scénarios et leurs probabilités, points attendus), ce qui arrangerait ou pénaliserait les Lynx dans les prochains jours (interprète les scénarios : quelle combinaison de résultats leur est favorable, à quelles conditions), et une courte conclusion tournée vers la suite. Interprète, compare, déduis les enjeux — mais n'ajoute AUCUN fait extérieur aux données.\nRÈGLES — AUCUNE INVENTION :\n- Tous les faits (scores, dates, adversaires, joueurs, classements, probabilités) viennent UNIQUEMENT des données fournies ; reprends les chiffres exacts.\n- Reste sur la saison en cours, sauf si la demande concerne explicitement l'historique — n'évoque JAMAIS la saison précédente ou les saisons passées de ta propre initiative.\n- Ne décris jamais le déroulé d'un match (buts, tiers, temps forts, ambiance, « domination ») : les données ne contiennent pas de déroulé.\n- N'attribue jamais de parole à qui que ce soit (« les supporters évoquent… », « le staff souhaite… », « l'équipe veut… ») : personne ne t'a cité. Seuls les items de presse fournis peuvent être mentionnés, avec leur source (« selon le Dauphiné »).\n- Si une information manque, ne comble JAMAIS le vide : passe à autre chose ou dis-le simplement.\n- 200 à 400 mots.\n\n${PRESS_RULES}`
                    );
                    const content = (txt || '').trim() || '';
                    btnGenCustom.disabled = false; btnGenCustom.textContent = '✨ Générer avec l\'IA (brouillon corrigeable)';
                    openDraftModal({ docId: null, sources: [ctx, ask].filter(Boolean).join('\n'), payload: { title: ask.length > 70 ? ask.slice(0, 67) + '…' : ask, content, auto: true, kind: 'custom' } });
                } catch (e) { btnGenCustom.disabled = false; btnGenCustom.textContent = '✨ Générer avec l\'IA (brouillon corrigeable)'; appAlert('Génération impossible : ' + (e && e.message ? e.message : 'erreur')); }
            };
            const btnExportRss = document.getElementById('btn-export-rss');
            if(btnExportRss) btnExportRss.onclick = () => exportRssFeed();
            const btnPublishRss = document.getElementById('btn-publish-rss');
            if(btnPublishRss) btnPublishRss.onclick = () => publishRssOnline(false);
            const btnPreviewRss2 = document.getElementById('btn-preview-rss');
            if(btnPreviewRss2) btnPreviewRss2.onclick = () => previewRssFeed();
            const btnCheckGhConfig = document.getElementById('btn-check-gh-config');
            if(btnCheckGhConfig) btnCheckGhConfig.onclick = () => checkGhConfig();
            const chkAutoPublishRss = document.getElementById('chk-auto-publish-rss');
            if(chkAutoPublishRss) chkAutoPublishRss.onchange = async () => {
                rssAutoPublish = chkAutoPublishRss.checked;
                await setDoc(doc(db, `${basePath}/settings/general`), { rssAutoPublish }, { merge: true });
                if (rssAutoPublish) { appAlert('Publication automatique activée : chaque nouvel article republiera le flux en ligne (20 s après, si l\'app est ouverte).'); maybeAutoPublishRss(); }
            };
            const btnNotif = document.getElementById('btn-notif');
            if(btnNotif) {
                const pushSupported = 'serviceWorker' in navigator && 'PushManager' in window && location.protocol === 'https:';
                const notifBusy = (busy) => { document.querySelectorAll('#btn-notif, #btn-notif-mobile').forEach(b => { b.classList.toggle('animate-pulse', busy); b.style.opacity = busy ? '0.6' : '1'; }); };
                const updNotifUi = () => { const on = pushSupported ? (localStorage.getItem('lynx_push') === '1' || newsNotifEnabled()) : newsNotifEnabled(); document.querySelectorAll('#btn-notif, #btn-notif-mobile').forEach(b => { b.classList.toggle('text-green-400', on); b.style.color = on ? '#4ade80' : ''; }); btnNotif.title = on ? 'Notifications activées (cliquer pour désactiver)' : 'Activer les notifications'; };
                const isStandalone = () => { try { return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true; } catch (e) { return false; } };
                const isIOS = () => { try { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); } catch (e) { return false; } };
                const notifToggle = async () => {
                    notifBusy(true);
                    try {
                        if (typeof Notification === 'undefined') { appAlert('Notifications non supportées par ce navigateur.'); return; }
                        // 1) MODE HÉBERGÉ (HTTPS + sw.js) : vraies notifications push, même site fermé
                        if (pushSupported) {
                            const reg = await navigator.serviceWorker.register('sw.js');
                            if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') { appAlert('Permission refusée par le navigateur.'); return; }
                            const existing = await reg.pushManager.getSubscription();
                            if (existing && localStorage.getItem('lynx_push') === '1') {
                                try { await existing.unsubscribe(); } catch (e) {}
                                try { await deleteDoc(doc(db, `${basePath}/push-subs/${hashId(existing.endpoint)}`)); } catch (e) {}
                                localStorage.setItem('lynx_push', '0');
                                updNotifUi(); appAlert('Notifications push désactivées.');
                            } else {
                                const sub = existing || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToU8(VAPID_PUBLIC_KEY) });
                                if (!db || fbLoadFailed) { appAlert('Abonnement impossible : Firebase injoignable.'); return; }
                                await setDoc(doc(db, `${basePath}/push-subs/${hashId(sub.endpoint)}`), { endpoint: sub.endpoint, keys: sub.toJSON().keys, addedAt: new Date().toISOString(), prefs: getNotifPrefs() });
                                localStorage.setItem('lynx_push', '1');
                                updNotifUi(); appAlert('🔔 Notifications push activées ! Rappels de matchs (J-1 et 1h avant) et actus, même site fermé.');
                                try { const rreg = await navigator.serviceWorker.ready; rreg.showNotification('🏒 Lynx de Valence', { body: 'Notifications activées — tu recevras les rappels et actus ici !', tag: 'lynx-test' }); } catch (e2) {}
                            }
                            return;
                        }
                        // 2) MODE LOCAL (fichier ouvert sans hébergement) : seulement site ouvert
                        if (Notification.permission === 'granted') { const on = localStorage.getItem('lynx_notif') === '1'; localStorage.setItem('lynx_notif', on ? '0' : '1'); updNotifUi(); appAlert(on ? 'Notifications désactivées.' : 'Notifications activées (site ouvert uniquement).'); }
                        else {
                            const p = await Notification.requestPermission();
                            if (p === 'granted') { localStorage.setItem('lynx_notif', '1'); updNotifUi(); try { new Notification('🏒 Lynx de Valence', { body: 'Notifications activées ! Tu seras alerté des nouveaux articles (site ouvert).' }); } catch(e) {} appAlert('Notifications activées (site ouvert uniquement). Héberge le site en HTTPS (gratuit via GitHub Pages, voir kit de déploiement) pour les recevoir même fermé.'); }
                            else appAlert('Permission refusée par le navigateur.');
                        }
                    } catch (e) { console.warn('notif', e); appAlert(isIOS() && !isStandalone() ? 'Sur iPhone/iPad, le push exige l\'app installée : bouton Partager → « Sur l\'écran d\'accueil », puis ouvre-la depuis l\'icône et réactive la cloche.' : 'Impossible d\'activer les notifications dans ce contexte.'); }
                    finally { notifBusy(false); updNotifUi(); }
                };
                btnNotif.onclick = notifToggle; const btnNotifMobile = document.getElementById('btn-notif-mobile'); if (btnNotifMobile) btnNotifMobile.onclick = notifToggle;
                updNotifUi();
                const notifPrefsDefault = { reminders: true, goals: true, goalsOpp: true, tiers: true, result: true, articles: true, actus: true, ticket: true, onlyDigest: false, court: false };
                const getNotifPrefs = () => { try { return { ...notifPrefsDefault, ...JSON.parse(localStorage.getItem('lynx_notif_prefs') || '{}') }; } catch (e) { return { ...notifPrefsDefault }; } };
                const saveNotifPrefsRemote = async () => { try { if (!pushSupported || localStorage.getItem('lynx_push') !== '1' || !db || fbLoadFailed) return; const reg = await navigator.serviceWorker.register('sw.js'); const sub = await reg.pushManager.getSubscription(); if (!sub) return; await setDoc(doc(db, `${basePath}/push-subs/${hashId(sub.endpoint)}`), { prefs: getNotifPrefs() }, { merge: true }); } catch (e) { console.warn('prefs sync', e); } };
                const openNotifPrefs = () => { const p = getNotifPrefs(); document.getElementById('chk-pref-reminders').checked = p.reminders; document.getElementById('chk-pref-goals').checked = p.goals; document.getElementById('chk-pref-goals-opp').checked = p.goalsOpp; document.getElementById('chk-pref-tiers').checked = p.tiers; document.getElementById('chk-pref-result').checked = p.result; document.getElementById('chk-pref-articles').checked = p.articles; document.getElementById('chk-pref-actus').checked = p.actus; document.getElementById('chk-pref-ticket').checked = p.ticket; document.getElementById('chk-pref-court').checked = !!p.court; document.getElementById('chk-pref-digest').checked = !!p.onlyDigest; toggleModal('notif-prefs-modal', true); };
                document.querySelectorAll('#btn-notif-cfg, #btn-notif-cfg-mobile').forEach(b => { if (b) b.onclick = openNotifPrefs; });
                const btnSaveNotifPrefs = document.getElementById('btn-save-notif-prefs');
                if (btnSaveNotifPrefs) btnSaveNotifPrefs.onclick = async () => { localStorage.setItem('lynx_notif_prefs', JSON.stringify({ reminders: document.getElementById('chk-pref-reminders').checked, goals: document.getElementById('chk-pref-goals').checked, goalsOpp: document.getElementById('chk-pref-goals-opp').checked, tiers: document.getElementById('chk-pref-tiers').checked, result: document.getElementById('chk-pref-result').checked, articles: document.getElementById('chk-pref-articles').checked, actus: document.getElementById('chk-pref-actus').checked, ticket: document.getElementById('chk-pref-ticket').checked, court: document.getElementById('chk-pref-court').checked, onlyDigest: document.getElementById('chk-pref-digest').checked })); toggleModal('notif-prefs-modal', false); appAlert('🔔 Préférences enregistrées pour cet appareil.'); saveNotifPrefsRemote(); };
                const btnCloseNotifPrefs = document.getElementById('btn-close-notif-prefs');
                if (btnCloseNotifPrefs) btnCloseNotifPrefs.onclick = () => toggleModal('notif-prefs-modal', false);
            }
            document.getElementById('admin-context-form').onsubmit = async (e) => { e.preventDefault(); const title = document.getElementById('context-title').value; const content = document.getElementById('context-content').value; if(content) { await addDoc(collection(db, `${basePath}/context`), { title, content, date: new Date().toISOString() }); e.target.reset(); } };
            document.getElementById('form-add-logo').onsubmit = async (e) => { e.preventDefault(); const team = document.getElementById('logo-team').value; const url = document.getElementById('logo-url').value; if(team && url) { const newMap = {...teamLogos}; newMap[team] = url; await setDoc(doc(db, `${basePath}/logos/main`), { map: newMap }, {merge:true}); e.target.reset(); appAlert('Logo ajouté !'); } };
            
            // NEW: ADMIN GLOSSARY SUBMIT (Manual)
            document.getElementById('admin-glossary-form').onsubmit = async (e) => {
                e.preventDefault();
                const term = document.getElementById('glossary-term').value;
                const type = document.getElementById('glossary-type').value;
                const icon = document.getElementById('glossary-icon').value || '📌';
                const imageUrl = document.getElementById('glossary-img').value;
                const def = document.getElementById('glossary-def').value;
                
                if(term && def) {
                    await addDoc(collection(db, `${basePath}/glossary`), {
                        term, type, icon, imageUrl, def, date: new Date().toISOString()
                    });
                    e.target.reset();
                    // Reset type default
                    document.getElementById('glossary-type').value = 'regle';
                }
            };
            
            // BOT CONFIG SAVE
            document.getElementById('bot-config-form').onsubmit = async (e) => { e.preventDefault(); const t = document.getElementById('bot-tone').value; const p = document.getElementById('bot-persona').value; await setDoc(doc(db, `${basePath}/settings/bot`), { tone: t, persona: p }, {merge:true}); appAlert('Configuration Bot Sauvegardée !'); };
            

            // --- PURGE ACTIONS (DANGER ZONE) ---
            document.getElementById('btn-purge-calendar').onclick = () => {
                appConfirm(`Supprimer TOUS les matchs de la saison ${activeSeason} ? Cette action est irréversible.`, async () => {
                    const toDelete = allMatches.filter(m => m.season === activeSeason);
                    for(const m of toDelete) await deleteDoc(doc(db, `${basePath}/calendar/${m.id}`));
                    appAlert(`${toDelete.length} matchs supprimés.`);
                });
            };
            document.getElementById('btn-purge-ranking').onclick = () => {
                appConfirm(`Supprimer le classement de la saison ${activeSeason} ?`, async () => {
                    const toDelete = [...rankingA, ...rankingB].filter(r => r.season === activeSeason);
                    for(const r of toDelete) await deleteDoc(doc(db, `${basePath}/ranking/${r.season}_${r.poule}_${r.team}`));
                    appAlert(`${toDelete.length} équipes retirées du classement.`);
                });
            };
            document.getElementById('btn-purge-roster').onclick = () => {
                appConfirm(`Supprimer tout l'effectif (Joueurs et Gardiens) de la saison ${activeSeason} ?`, async () => {
                    const pDel = roster.filter(p => p.season === activeSeason);
                    for(const p of pDel) await deleteDoc(doc(db, `${basePath}/players/${p.id}`));
                    const gDel = goalies.filter(g => g.season === activeSeason);
                    for(const g of gDel) await deleteDoc(doc(db, `${basePath}/goalies/${g.id}`));
                    appAlert(`${pDel.length} joueurs et ${gDel.length} gardiens supprimés.`);
                });
            };
            document.getElementById('btn-purge-league').onclick = () => {
                appConfirm(`Supprimer les top joueurs de la ligue pour la saison ${activeSeason} ?`, async () => {
                    const toDelete = leaguePlayers.filter(p => p.season === activeSeason);
                    for(const p of toDelete) await deleteDoc(doc(db, `${basePath}/league-players/${p.season}_${normalize(p.name)}`));
                    appAlert(`${toDelete.length} joueurs de la ligue supprimés.`);
                });
            };
            // v2.20 : dédoublonnage du calendrier — détecte les matchs dupliqués (même jour, mêmes équipes, casse/heure différentes)
            // et supprime les doublons en gardant la version avec score, sinon celle avec l'horaire réel (l'import sans heure écrit à minuit).
            const btnDedupeCal = document.getElementById('btn-dedupe-calendar');
            if (btnDedupeCal) btnDedupeCal.onclick = () => {
                if (!adminCanEdit()) { appAlert('🔒 Réservé à l\'Admin déverrouillé.'); return; }
                const dayKey = m => new Date(new Date(m.date).getTime() + 3600000).toISOString().slice(0, 10);
                const keyOf = m => normalize(m.homeTeam) + '|' + normalize(m.awayTeam) + '|' + dayKey(m);
                const groups = {};
                allMatches.forEach(m => { if (!m.date || !m.homeTeam || !m.awayTeam) return; const k = keyOf(m); (groups[k] = groups[k] || []).push(m); });
                const dups = Object.values(groups).filter(g => g.length > 1);
                const toDelete = []; const seenDel = new Set();
                const rank = m => ((m.scoreHome != null || m.scoreAway != null) ? 2 : 0) + (/T23:00:00/.test(String(m.date)) ? 0 : 1);
                dups.forEach(g => { g.sort((a, b) => rank(b) - rank(a)); g.forEach(m => { if (m.id !== g[0].id && !seenDel.has(m.id)) { toDelete.push(m); seenDel.add(m.id); } }); });
                // v2.22 : doublons à quelques jours d'écart — un vieux match re-suivi en direct s'enregistrait à la
                // date du jour. CORRECTION (le critère initial comparait les SANS les équipes : deux matchs
                // DIFFÉRENTS à une semaine d'écart avec le même score étaient supprimés — c'est ce qui a vidé le
                // calendrier) : désormais, mêmes équipes (dans un sens ou l'autre) OBLIGATOIRE, scores non nuls et égaux,
                // ±7 jours, et on garde le plus ancien.
                const sameTeams = (x, y) => { const nx = [normalize(x.homeTeam), normalize(x.awayTeam)].sort().join('|'), ny = [normalize(y.homeTeam), normalize(y.awayTeam)].sort().join('|'); return nx && ny && nx === ny; };
                const fin = allMatches.filter(m => m && m.date && m.homeTeam && m.awayTeam && isMatchFinished(m) && !seenDel.has(m.id));
                for (let i = 0; i < fin.length; i++) for (let j = i + 1; j < fin.length; j++) {
                    const a = fin[i], b = fin[j];
                    if (seenDel.has(a.id) || seenDel.has(b.id)) continue;
                    if (!sameTeams(a, b)) continue; // PAS les mêmes équipes → PAS un doublon, quoi que soient les scores
                    if (a.scoreHome == null || a.scoreAway == null || b.scoreHome == null || b.scoreAway == null) continue;
                    if (Number(a.scoreHome) !== Number(b.scoreHome) || Number(a.scoreAway) !== Number(b.scoreAway)) continue;
                    if (Math.abs(new Date(a.date).getTime() - new Date(b.date).getTime()) > 7 * 864e5) continue;
                    const pair = [a, b].sort((x, y) => new Date(x.date) - new Date(y.date));
                    const del = pair[1]; // à équipes et score égaux, le plus récent part (le plus ancien = le vrai match, à sa vraie date)
                    if (!seenDel.has(del.id)) { toDelete.push(del); seenDel.add(del.id); }
                }
                if (!toDelete.length) { appAlert('✅ Aucun match en double détecté.'); return; }
                appConfirm(`Supprimer ${toDelete.length} match(s) en double ? On garde la version avec score, sinon celle avec l'horaire réel.`, async () => {
                    let done = 0;
                    for (const m of toDelete) { try { await deleteDoc(doc(db, `${basePath}/calendar/${m.id}`)); done++; } catch (e) {} }
                    appAlert(`✅ ${done} doublon(s) supprimé(s) — calendrier propre.`);
                });
            };

            // v2.22 : bouton « ♻️ Restaurer sauvegarde » — recrée tout document présent dans la sauvegarde mensuelle
            // (backup-AAAA-MM.json, commitée par l'action chaque mois dans lynx-feed) mais absent de la base.
            // Strictement ADDITIF : un document existant n'est jamais touché. Réparable après tout effacement accidentel.
            const btnRestoreBak = document.getElementById('btn-restore-backup');
            if (btnRestoreBak) btnRestoreBak.onclick = () => {
                if (!adminCanEdit()) { appAlert('🔒 Réservé à l\'Admin déverrouillé.'); return; }
                appConfirm('Restaurer les données manquantes depuis la sauvegarde mensuelle ?\n\nRecrée tout document présent dans la sauvegarde mais absent de la base (calendrier, effectifs, classements, gardiens, rapports live…). Rien d\'existant n\'est modifié.', async () => {
                    btnRestoreBak.disabled = true;
                    try {
                        const nowD = new Date();
                        const prevD = new Date(nowD.getFullYear(), nowD.getMonth() - 1, 1);
                        const names = [nowD.getFullYear() + '-' + String(nowD.getMonth() + 1).padStart(2, '0'), prevD.getFullYear() + '-' + String(prevD.getMonth() + 1).padStart(2, '0')];
                        let bak = null;
                        for (const nm of names) {
                            try { const rsp = await fetch('https://raw.githubusercontent.com/gedebelcho7/lynx-feed/main/backup-' + nm + '.json'); if (rsp.ok) { bak = await rsp.json(); break; } } catch (e) {}
                        }
                        if (!bak || !bak.collections) { appAlert('❌ Sauvegarde introuvable dans le dépôt lynx-feed (backup-AAAA-MM.json).'); return; }
                        let restored = 0; const perCol = [];
                        for (const col of Object.keys(bak.collections)) {
                            let have = new Set();
                            try { have = new Set((await dbFetchCol(col)).map(d => d.id)); } catch (e) {}
                            let c1 = 0;
                            for (const d of (bak.collections[col] || [])) {
                                if (!d || !d.id || have.has(d.id)) continue;
                                const data = Object.assign({}, d); delete data.id;
                                try { await setDoc(doc(db, `${basePath}/${col}/${d.id}`), data); c1++; restored++; } catch (e) {}
                            }
                            if (c1) perCol.push('• ' + col + ' : ' + c1 + ' recréé(s)');
                        }
                        appAlert('♻️ Restauration terminée (sauvegarde du ' + new Date(bak.generatedAt).toLocaleDateString('fr-FR') + ') : ' + restored + ' document(s) recréé(s).\n' + perCol.join('\n') + (restored ? '\n\n➡️ Enchaîne sur « 🔄 Résultats FFHG » pour remettre les scores et horaires des derniers matchs (la sauvegarde date de quelques jours).' : '\n\nRien à restaurer — la base contient déjà tout.'));
                    } finally { btnRestoreBak.disabled = false; }
                });
            };

            // v2.22 : bouton « 🔄 Résultats FFHG » — récupération manuelle complète (résultats + déroulés)
            const btnFfhgSync = document.getElementById('btn-ffhg-sync');
            if (btnFfhgSync) btnFfhgSync.onclick = () => {
                if (!adminCanEdit()) { appAlert('🔒 Réservé à l\'Admin déverrouillé.'); return; }
                appConfirm('Récupérer les résultats FFHG maintenant ?\n\nRemplit les scores manquants de la saison en cours (ne touche JAMAIS aux scores déjà saisis), corrige les horaires à minuit, note les prolongations/tirs au but, et archive les déroulés récents (buteurs, pénalités, MVP).', async () => {
                    btnFfhgSync.disabled = true;
                    try { await ffhgSyncResults({}); } finally { btnFfhgSync.disabled = false; }
                });
            };
            // v2.22 : scan des n° de rencontre FFHG — relie chaque match du calendrier de la saison à son numéro officiel.
            // Une fois relié, un match est retrouvé à coup sûr (résultats, direct, archivage) sans recherche par noms.
            async function ffhgScanIds() {
                // v2.41 : scan forcé — rattacher des n° avec une liste tronquée en base laisse des matchs sans n°
                const rows = await ffhgSeasonRows(true);
                if (!rows.length) throw new Error('flux FFHG injoignable (ni le cache en base, ni les relais)');
                const nm = s => normalize(s || '');
                const pair = (x, y) => !!(x && y && (x.includes(y) || y.includes(x)));
                const cands = (allMatches || []).filter(m => m && m.season === activeSeason && (!m.type || m.type === 'Saison') && m.homeTeam && m.awayTeam);
                let attached = 0, known = 0;
                const missed = [];
                for (const m of cands) {
                    if (m.ffhgId) { known++; continue; }
                    if (/^ffhg-(\d+)$/.test(String(m.id))) { // match recréé par la synchro : le n° est déjà dans l'identifiant
                        const nid = m.id.slice(5);
                        try { await setDoc(doc(db, `${basePath}/calendar/${m.id}`), { ffhgId: nid }, { merge: true }); } catch (e) {}
                        m.ffhgId = nid; known++; continue;
                    }
                    const md = new Date(m.date).getTime();
                    const mh = nm(m.homeTeam), ma = nm(m.awayTeam);
                    const hit = rows.find(r => {
                        const rd = new Date(r.date).getTime();
                        if (!isFinite(rd) || !isFinite(md) || Math.abs(rd - md) > 2 * 864e5) return false;
                        const direct = (pair(mh, nm(r.home)) || pair(mh, nm(r.homeFull))) && (pair(ma, nm(r.away)) || pair(ma, nm(r.awayFull)));
                        const swap = (pair(mh, nm(r.away)) || pair(mh, nm(r.awayFull))) && (pair(ma, nm(r.home)) || pair(ma, nm(r.homeFull)));
                        return direct || swap;
                    });
                    if (hit) {
                        try { await setDoc(doc(db, `${basePath}/calendar/${m.id}`), { ffhgId: hit.id }, { merge: true }); } catch (e) {}
                        m.ffhgId = hit.id; attached++;
                    } else if (missed.length < 12) missed.push(m.homeTeam + ' – ' + m.awayTeam + ' (' + new Date(m.date).toLocaleDateString('fr-FR') + ')');
                }
                return { total: cands.length, attached, known, missed };
            }
            const btnFfhgScan = document.getElementById('btn-ffhg-scan');
            if (btnFfhgScan) btnFfhgScan.onclick = () => {
                if (!adminCanEdit()) { appAlert('🔒 Réservé à l\'Admin déverrouillé.'); return; }
                appConfirm('Scanner les n° de match FFHG maintenant ?\n\nRelie chaque match du calendrier de la saison en cours à son numéro officiel FFHG (équipes + date à ±2 jours). Rien n\'est supprimé ni re-noté — seuls les n° sont mémorisés. À faire une fois par saison (ou après un nouvel import de calendrier).', async () => {
                    btnFfhgScan.disabled = true;
                    try {
                        const res = await ffhgScanIds();
                        appAlert('🔗 Scan terminé.\n\n✅ ' + res.attached + ' n° nouvellement attaché(s)\n🔗 ' + res.known + ' match(s) déjà relié(s)\n📋 ' + res.total + ' match(s) de la saison en cours' + (res.missed.length ? '\n\n⚠️ Sans correspondance dans le flux FFHG (' + res.missed.length + ' au total, vérifier équipes/date) :\n' + res.missed.join('\n') : '\n\nTous les matchs sont reliés — résultats et direct passeront par ces numéros.'));
                    } catch (e) { appAlert('❌ Scan impossible : ' + (e && e.message ? e.message : 'erreur') + (e && e.details ? '\n\nDétail des tentatives : ' + e.details : '') + '\n\nLe cache en base se remplira au prochain cycle de l\'action GitHub (ou réessaie plus tard : les relais sont parfois surchargés).'); }
                    finally { btnFfhgScan.disabled = false; }
                });
            };

            // --- EXPORTS (Now filtered by Active Season) ---
            const getActiveRows = (data) => data.filter(d => d.season === activeSeason);
            // v2.22 : export de MASSE — toutes les collections, toutes saisons, en un fichier JSON (le format de sauvegarde)
            document.getElementById('btn-export-all').onclick = async () => {
                const cols = ['calendar', 'players', 'goalies', 'ranking', 'league-players', 'league-goalies', 'news', 'context', 'live-reports', 'scout', 'rss-items'];
                const data = {};
                for (const c of cols) { try { data[c] = await dbFetchCol(c); } catch (e) { data[c] = []; } }
                const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), version: APP_VERSION, collections: data }, null, 1)], { type: 'application/json' });
                const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'lynx_export_complet_' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 5000);
                appAlert('📦 Export complet téléchargé (' + cols.length + ' collections, toutes saisons).');
            };
            document.getElementById('btn-export-calendar').onclick = () => { const rows = getActiveRows(allMatches).map(m => ({ date: new Date(m.date).toLocaleDateString('fr-FR'), saison: m.season, poule: m.poule || 'B', domicile: m.homeTeam, exterieur: m.awayTeam, scoredom: m.scoreHome !== null ? m.scoreHome : '', scoreext: m.scoreAway !== null ? m.scoreAway : '', prol: m.isProl ? 'TRUE' : 'FALSE', type: m.type || 'Saison', note: m.note||'' })); exportToCSV(`calendrier_${activeSeason}.csv`, rows); };
            document.getElementById('btn-export-roster').onclick = () => { const rows = getActiveRows(roster).map(p => ({ saison: p.season, nom: p.name, numero: p.number, position: p.position, buts: p.goals, assist: p.assists, penalite: p.penalties })); exportToCSV(`effectif_${activeSeason}.csv`, rows); };
            // EXPORT GARDIENS CSV (Compatible Excel FR)
            document.getElementById('btn-export-goalies').onclick = () => { 
                const rows = getActiveRows(goalies).map(g => ({
                    RG: g.number || '', // Mapped to Number if used as Rank
                    Nom: g.name,
                    MJ: g.mj || 0,
                    MJE: g.mje || 0,
                    Min: g.min || '',
                    V: g.v || 0,
                    DPrl: g.dprl || 0,
                    D: g.d || 0,
                    Blan: g.blan || 0,
                    BC: g.bc || 0,
                    Moy: (typeof g.moy === 'number' && isFinite(g.moy)) ? g.moy.toFixed(2).replace('.', ',') : '0,00',
                    Arr: g.arr || 0,
                    "% Arr": (typeof g.pct === 'number' && isFinite(g.pct)) ? g.pct.toFixed(2).replace('.', ',') + '%' : '0,00%',
                    Saison: g.season
                }));
                exportToCSV(`gardiens_${activeSeason}.csv`, rows); 
            };
            document.getElementById('btn-export-league').onclick = () => { const rows = getActiveRows(leaguePlayers).map(p => ({ saison: p.season, nom: p.name, equipe: p.team, pts: p.pts, buts: p.goals, assists: p.assists, mj: p.mj })); exportToCSV(`top_joueurs_ligue_${activeSeason}.csv`, rows); };
            document.getElementById('btn-export-links').onclick = () => { exportToCSV(`links_backup.csv`, usefulLinks); };
            document.getElementById('btn-export-context').onclick = () => { exportToCSV(`contexte_ia.csv`, knowledgeBase); };
            
            // NEW EXPORTS
            document.getElementById('btn-export-gestes').onclick = () => {
                // Filter type = 'geste'
                const rows = dbGlossary.filter(i => i.type === 'geste').map(g => ({
                    'France': g.term,
                    'Description du Mouvement': g.movement || '',
                    'Règle': g.rule || '',
                    'Image': g.imageUrl || ''
                }));
                exportToCSV('Gestes.csv', rows);
            };
            
            document.getElementById('btn-export-glossary').onclick = () => {
                // Filter type != 'geste'
                const rows = dbGlossary.filter(i => i.type !== 'geste').map(g => ({
                    'Terme': g.term,
                    'Definition': g.def,
                    'Type': g.type,
                    'Icon': g.icon
                }));
                exportToCSV('Lexique_Global.csv', rows);
            };

            // --- IMPORTS ---
            document.getElementById('btn-upload-csv-logos').onclick = () => { const f = document.getElementById('csv-upload-logos').files[0]; const statusEl = document.getElementById('status-logos'); if(!f) { statusEl.textContent = "Fichier manquant"; return; } const encoding = document.getElementById('csv-encoding').value; statusEl.textContent = "Analyse Logos..."; const r = new FileReader(); r.onload = async (e) => { const text = e.target.result; const lines = text.trim().split(/\r?\n/); let count = 0; let currentLogos = { ...teamLogos }; lines.forEach(line => { if(!line.trim()) return; let parts = line.split(';'); if(parts.length < 2) parts = line.split(','); if(parts.length >= 2) { const name = parts[0].trim().replace(/^"|"$/g, ''); const url = parts[1].trim().replace(/^"|"$/g, ''); if(name && url.startsWith('http')) { currentLogos[name] = url; count++; } } }); if(count > 0) { await setDoc(doc(db, `${basePath}/logos/main`), { map: currentLogos }, {merge:true}); statusEl.textContent = `${count} logos importés !`; } else { statusEl.textContent = "0 logos trouvés. Vérifiez le format (Nom;URL)."; } }; r.readAsText(f, encoding); };
            const wireImport = (btnId, fileId, statusId, handlerFn, getExtraArgs) => { document.getElementById(btnId).onclick = () => { const f = document.getElementById(fileId).files[0]; const statusEl = document.getElementById(statusId); if(!f) { statusEl.textContent = "Fichier manquant"; return; } const encoding = document.getElementById('csv-encoding').value; statusEl.textContent = "Analyse..."; const r = new FileReader(); r.onload = async (e) => { try { const data = parseCSV(e.target.result); const args = getExtraArgs ? getExtraArgs() : []; const count = await handlerFn(data, ...args); statusEl.textContent = `${count} importés.`; scheduleUI(); } catch(err) { console.error(err); statusEl.textContent = "Erreur Import."; } }; r.readAsText(f, encoding); }; };
            wireImport('btn-upload-csv-calendar', 'csv-upload-calendar', 'status-calendar', handleCalendarImport);
            wireImport('btn-upload-csv-ranking', 'csv-upload-ranking', 'status-ranking', handleRankingImport, () => [document.getElementById('imp-rank-season').value, document.getElementById('imp-rank-poule').value]);
            wireImport('btn-upload-csv-lynx-roster', 'csv-upload-lynx-roster', 'status-roster', handleLynxRosterImport);
            wireImport('btn-upload-csv-goalies', 'csv-upload-goalies', 'status-goalies', handleGoaliesImport);
            wireImport('btn-upload-csv-league-players', 'csv-upload-league-players', 'status-league', handleLeaguePlayersImport);
            wireImport('btn-upload-csv-links', 'csv-upload-links', 'status-links', handleLinksImport); 
            wireImport('btn-upload-csv-context', 'csv-upload-context', 'status-context', handleContextImport);
            // NEW IMPORTS
            wireImport('btn-upload-csv-gestes', 'csv-upload-gestes', 'status-gestes', handleGestesImport);
            wireImport('btn-upload-csv-glossary', 'csv-upload-glossary', 'status-glossary', handleGlossaryImport);

            // ============ NEW: LEAGUE GOALIES TOGGLE & SORT ============
            const lgPlayersBtn = document.getElementById('league-view-players');
            const lgGoaliesBtn = document.getElementById('league-view-goalies');
            if(lgPlayersBtn) lgPlayersBtn.onclick = () => switchLeagueView('players');
            if(lgGoaliesBtn) lgGoaliesBtn.onclick = () => switchLeagueView('goalies');
            document.querySelectorAll('.lg-goalie-sort-btn').forEach(b => {
                b.onclick = () => {
                    document.querySelectorAll('.lg-goalie-sort-btn').forEach(x => x.classList.remove('active'));
                    b.classList.add('active');
                    leagueGoalieSort = b.dataset.sort;
                    renderLeagueGoalies();
                };
            });

            // ============ NEW: RSS SECTION EVENTS ============
            const btnRefreshRss = document.getElementById('btn-refresh-rss');
            if(btnRefreshRss) btnRefreshRss.onclick = () => refreshRss(true);
            const btnCopyFeedUrl = document.getElementById('btn-copy-feed-url');
            if(btnCopyFeedUrl) btnCopyFeedUrl.onclick = async () => {
                if (!rssPublicUrl) { alert("Configure d'abord l'URL publique du flux dans Admin → RSS (une fois le kit GitHub déployé)."); return; }
                let done = false;
                try { await navigator.clipboard.writeText(rssPublicUrl); done = true; } catch (e) { /* fallback ci-dessous */ }
                if (!done) { try { const ta = document.createElement('textarea'); ta.value = rssPublicUrl; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); done = true; } catch (e2) { /* rien */ } }
                alert(done ? `URL du flux copiée :\n${rssPublicUrl}\n\nColle-la dans Feedly ou ton lecteur RSS préféré !` : rssPublicUrl);
            };
            const btnSaveFeedUrl = document.getElementById('btn-save-feed-url');
            if(btnSaveFeedUrl) btnSaveFeedUrl.onclick = async () => {
                const u = (document.getElementById('rss-public-url').value || '').trim();
                if (u && !u.startsWith('https://') && !u.startsWith('http://')) { alert("L'URL doit commencer par https://"); return; }
                rssPublicUrl = u;
                await setDoc(doc(db, `${basePath}/settings/general`), { rssPublicUrl: u }, { merge: true });
                alert(u ? 'URL du flux enregistrée ! Le bouton "Copier le flux RSS du site" (onglet Actus RSS) est actif.' : 'URL effacée.');
            };
            const btnRefreshRssAdmin = document.getElementById('btn-refresh-rss-admin');
            if(btnRefreshRssAdmin) btnRefreshRssAdmin.onclick = () => refreshRss(true);
            const rssFeedForm = document.getElementById('form-add-rss-feed');
            if(rssFeedForm) rssFeedForm.onsubmit = (e) => {
                e.preventDefault();
                const name = document.getElementById('rss-feed-name').value.trim();
                const url = document.getElementById('rss-feed-url').value.trim();
                if(!url) return;
                const kwsVal = document.getElementById('rss-feed-kws') ? document.getElementById('rss-feed-kws').value.trim().toLowerCase() : '';
                if(!rssFeeds.some(f => f.url === url)) { rssFeeds.push({ name: name || url.substring(0, 40), url, kws: kwsVal || '' }); saveRssSettings(rssFeeds, rssKeywords); }
                rssFeedForm.reset();
                renderRssAdmin();
            };
            const rssKwForm = document.getElementById('form-add-rss-keyword');
            if(rssKwForm) rssKwForm.onsubmit = (e) => {
                e.preventDefault();
                const kw = document.getElementById('rss-keyword-input').value.trim().toLowerCase();
                if(kw && !rssKeywords.includes(kw)) { rssKeywords.push(kw); saveRssSettings(rssFeeds, rssKeywords); }
                rssKwForm.reset();
                renderRssAdmin();
            };
            // v2.18 : alias d'équipes (ex. « les Corsaires de Nantes » → nantes ; corsaires de nantes)
            const rssAliasForm = document.getElementById('form-add-rss-alias');
            if(rssAliasForm) rssAliasForm.onsubmit = (e) => {
                e.preventDefault();
                const selT = document.getElementById('rss-alias-team'), inp = document.getElementById('rss-alias-input');
                const k = ((selT && selT.value) || '').trim();
                if(!k) { appAlert('Choisis d\'abord une équipe dans la liste.'); return; }
                const vals = (inp.value || '').split(/[;,]/).map(s => s.trim()).filter(Boolean);
                if(!vals.length) return;
                rssTeamAliases[k] = [...new Set([...(rssTeamAliases[k] || []), ...vals])];
                saveRssSettings(rssFeeds, rssKeywords);
                rssAliasForm.reset();
                renderRssAdmin();
            };
            document.addEventListener('click', (e) => {
                const editKws = e.target.closest('.edit-rss-kws-btn');
                if(editKws) { const i = Number(editKws.dataset.idx); if(!isNaN(i) && rssFeeds[i]) { const v = prompt('Mots-clés propres à ce flux (séparés par des ;) — laisser vide pour utiliser les mots-clés globaux :', rssFeeds[i].kws || ''); if(v !== null) { rssFeeds[i].kws = v.trim() ? v.trim().toLowerCase() : ''; saveRssSettings(rssFeeds, rssKeywords); renderRssAdmin(); } } return; }
                const delFeed = e.target.closest('.delete-rss-feed-btn');
                if(delFeed) { const i = Number(delFeed.dataset.idx); if(!isNaN(i)) { rssFeeds = rssFeeds.filter((_, idx) => idx !== i); saveRssSettings(rssFeeds, rssKeywords); renderRssAdmin(); } return; }
                const delAlias = e.target.closest('.delete-rss-alias-btn');
                if(delAlias) { const k = delAlias.dataset.k; delete rssTeamAliases[k]; saveRssSettings(rssFeeds, rssKeywords); renderRssAdmin(); return; }
                const delKw = e.target.closest('.delete-rss-keyword-btn');
                if(delKw) { const i = Number(delKw.dataset.idx); if(!isNaN(i)) { rssKeywords = rssKeywords.filter((_, idx) => idx !== i); saveRssSettings(rssFeeds, rssKeywords); renderRssAdmin(); } }
            });
            const rssSourceFilter = document.getElementById('rss-source-filter');
            if(rssSourceFilter) rssSourceFilter.onchange = () => renderRssSection();
            const rssSearchInput = document.getElementById('rss-search');
            if(rssSearchInput) rssSearchInput.oninput = () => renderRssSection();

            // ============ NEW: FFHG IMPORT (COPIER/COLLER) ============
            let ffhgParsed = null;
            const ffhgStatus = (msg, ok) => { const el = document.getElementById('ffhg-status'); if(el) { el.textContent = msg; el.className = ok === true ? 'text-green-600 font-bold text-xs' : (ok === false ? 'text-red-600 font-bold text-xs' : 'text-blue-600 font-bold text-xs'); } };
            const runFfhgAnalyze = () => {
                const raw = document.getElementById('ffhg-paste-input').value;
                const forcedType = document.getElementById('ffhg-type-select').value;
                if(!raw.trim()) { ffhgStatus("Collez d'abord des données FFHG.", false); return; }
                try {
                    ffhgParsed = parseFFHGPaste(raw, forcedType === 'auto' ? null : forcedType);
                    const rows = mapFFHGRows(ffhgParsed.type, ffhgParsed.rows);
                    const prev = document.getElementById('ffhg-preview');
                    prev.innerHTML = `<div class="text-xs font-bold text-green-700 mb-1">Type détecté : <span class="uppercase">${ffhgParsed.type}</span> — ${rows.length} lignes prêtes</div>` +
                        '<div class="max-h-40 overflow-y-auto border rounded p-1"><table class="w-full text-[10px]">' +
                        '<thead><tr>' + (rows[0] ? Object.keys(rows[0]).map(k=>`<th class="text-left px-1 border-b">${k}</th>`).join('') : '') + '</tr></thead><tbody>' +
                        rows.slice(0, 8).map(r => '<tr>' + Object.values(r).map(v=>`<td class="px-1 border-b dark:border-gray-700">${v ?? ''}</td>`).join('') + '</tr>').join('') +
                        '</tbody></table></div>';
                    ffhgStatus(`Analyse OK : ${rows.length} lignes de type "${ffhgParsed.type}". Cliquez sur Importer.`, true);
                } catch(err) {
                    console.error(err);
                    ffhgStatus("Erreur d'analyse : " + err.message, false);
                }
            };
            const runFfhgImport = async () => {
                if(!ffhgParsed) { runFfhgAnalyze(); if(!ffhgParsed) return; }
                const rows = mapFFHGRows(ffhgParsed.type, ffhgParsed.rows);
                if(!rows.length) { ffhgStatus('Aucune ligne détectée.', false); return; }
                ffhgStatus('Import en cours...', null);
                try {
                    let count = 0;
                    const type = ffhgParsed.type;
                    if(type === 'calendar') {
                        for(const r of ffhgParsed.rows) {
                            const id = `${r.date}_${r.homeTeam}_${r.awayTeam}`;
                            const ex = allMatches.find(m => m.id === id);
                            const scoreHome = (r.scoreHome != null) ? r.scoreHome : (ex && ex.scoreHome != null ? ex.scoreHome : null);
                            const scoreAway = (r.scoreHome != null) ? r.scoreAway : (ex && ex.scoreAway != null ? ex.scoreAway : null);
                            const m = { date: r.date, season: r.season, poule: 'B', homeTeam: r.homeTeam, awayTeam: r.awayTeam, scoreHome, scoreAway, isProl: r.isProl || false, type: 'Saison', journee: r.journee, ...(r.venue ? { venue: r.venue } : {}), ...(r.note ? { note: r.note } : {}) };
                            await setDoc(doc(db, `${basePath}/calendar/${id}`), m, {merge:true});
                            count++;
                        }
                    } else if(type === 'roster-info') {
                        // Infos effectif : fusion (merge) avec les stats joueurs existantes
                        const existing = roster.filter(p => p.season === activeSeason);
                        for(const r of rows) {
                            const id = `${activeSeason}_${normalize(r.name)}`;
                            const base = existing.find(p => normalize(p.name) === normalize(r.name)) || {};
                            const p = { ...base, season: activeSeason, name: r.name, number: r.number, position: r.position || base.position || 'A', birth: r.birth || base.birth || '', height: r.height || base.height || '', weight: r.weight || base.weight || '', nationality: r.nationality || base.nationality || '' };
                            await setDoc(doc(db, `${basePath}/players/${id}`), p, {merge:true});
                            count++;
                        }
                    } else if(type === 'player-stats') {
                        const existing = roster.filter(p => p.season === activeSeason);
                        for(const r of rows) {
                            const id = `${activeSeason}_${normalize(r.name)}`;
                            const base = existing.find(p => normalize(p.name) === normalize(r.name)) || {};
                            const p = { ...base, season: activeSeason, name: r.name, position: r.position || base.position || 'A', number: r.number || base.number || '#', mj: r.mj||0, goals: r.goals||0, assists: r.assists||0, pts: r.pts||((r.goals||0)+(r.assists||0)), plusMinus: r.plusMinus, penalties: r.penalties||0 };
                            await setDoc(doc(db, `${basePath}/players/${id}`), p, {merge:true});
                            count++;
                        }
                    } else if(type === 'goalies') {
                        for(const r of rows) {
                            await setDoc(doc(db, `${basePath}/goalies/${activeSeason}_${normalize(r.name)}`), { ...r, season: activeSeason }, {merge:true});
                            count++;
                        }
                    } else if(type === 'league-players') {
                        for(const r of rows) {
                            await setDoc(doc(db, `${basePath}/league-players/${activeSeason}_${normalize(r.name)}`), { ...r, team: r.team || '', season: activeSeason }, {merge:true});
                            count++;
                        }
                    } else if(type === 'league-goalies') {
                        for(const r of rows) {
                            await setDoc(doc(db, `${basePath}/league-goalies/${activeSeason}_${normalize(r.name)}`), { ...r, team: r.team || '', season: activeSeason }, {merge:true});
                            count++;
                        }
                    }
                    if(type === 'calendar') {
                        const seasons = [...new Set(ffhgParsed.rows.map(r => r.season))].join(', ');
                        ffhgStatus(`${count} matchs importés ! Saison(s) : ${seasons}`, true);
                        lastResultCheck = 0;
                        setTimeout(() => { try { autoResultCheck(); } catch(e) { console.warn('article auto', e); } }, 4000);
                    } else {
                        ffhgStatus(`${count} entrées importées dans "${activeSeason}" !`, true);
                    }
                    // Ré-analyse pour refléter l'état
                    runFfhgAnalyze();
                } catch(err) {
                    console.error(err);
                    ffhgStatus('Erreur import : ' + err.message, false);
                }
            };
            const runFfhgCsv = () => {
                if(!ffhgParsed) { runFfhgAnalyze(); if(!ffhgParsed) return; }
                const rows = mapFFHGRows(ffhgParsed.type, ffhgParsed.rows);
                if(!rows.length) { ffhgStatus('Aucune ligne détectée.', false); return; }
                exportToCSV(`ffhg_${ffhgParsed.type}_${activeSeason}.csv`, rows);
            };
            const btnFfhgAnalyze = document.getElementById('btn-ffhg-analyze');
            if(btnFfhgAnalyze) btnFfhgAnalyze.onclick = runFfhgAnalyze;
            const btnFfhgImport = document.getElementById('btn-ffhg-import');
            if(btnFfhgImport) btnFfhgImport.onclick = runFfhgImport;
            const btnFfhgCsv = document.getElementById('btn-ffhg-csv');
            if(btnFfhgCsv) btnFfhgCsv.onclick = runFfhgCsv;
            const btnGcalAll = document.getElementById('btn-gcal-all');
            if(btnGcalAll) btnGcalAll.onclick = () => exportLynxIcs(false);
            const btnGcalHome = document.getElementById('btn-gcal-home');
            if(btnGcalHome) btnGcalHome.onclick = () => exportLynxIcs(true);
            const btnJumpLynx = document.getElementById('btn-jump-next-lynx');
            if(btnJumpLynx) btnJumpLynx.onclick = () => scrollSectionToNextMatch('lynx-calendar');
            const btnTestPush = document.getElementById('btn-test-push');
            if (btnTestPush) btnTestPush.onclick = async () => { try { await setDoc(doc(db, `${basePath}/settings/push-test`), { requestedAt: new Date().toISOString() }, { merge: true }); appAlert('Test demandé ! L\'action GitHub enverra une vraie notification push d\'ici 5 minutes (même site fermé). Reviens ici : la ligne « Test notifications » affichera le résultat.'); } catch (e) { appAlert('Erreur : ' + e.message); } };
            const btnForceRss = document.getElementById('btn-force-rss');
            if (btnForceRss) btnForceRss.onclick = async () => { try { await setDoc(doc(db, `${basePath}/settings/rss-state`), { lastCollectAt: 0 }, { merge: true }); appAlert('Cycle RSS + billetterie forcé ! L\'action GitHub l\'exécutera d\'ici 5 minutes — le panneau Diagnostic ci-dessus se mettra à jour.'); } catch (e) { appAlert('Erreur : ' + e.message); } };
            const btnTestBanner = document.getElementById('btn-test-banner');
            if (btnTestBanner) btnTestBanner.onclick = () => { renderTicketBanner([{ url: 'https://www.leslynx.com/billetterie', label: 'APERÇU TEST — Samedi 7 novembre 2026 à 20h00 · LES LYNX vs LES CORSAIRES DE NANTES', detectedAt: new Date().toISOString() }]); try { document.getElementById('home-summary').scrollIntoView({ behavior: 'smooth' }); } catch (e) {} appAlert('Aperçu de la bannière affiché en haut de l\'accueil (données de test — recharge la page pour l\'enlever).'); };

            // ---- v2.13 : tests visuels (données fictives — jamais en base) ----
            const mdTestMatch = (offsetMin, withScore) => {
                const d = new Date(Date.now() + offsetMin * 60000);
                const mk = { homeTeam: 'Les Lynx de Valence', awayTeam: 'Les Corsaires de Nantes', date: d.toISOString(), venue: 'Patinoire de Valence (test)' };
                if (withScore) { mk.scoreHome = 3; mk.scoreAway = 2; }
                return mk;
            };
            const mdTestRanking = () => { try { return seasonHasPoules(activeSeason) ? computeLiveRanking(activeSeason, 'B', rankingB.filter(r => r.season === activeSeason)) : computeLiveRanking(activeSeason, 'A', [...rankingA, ...rankingB].filter(r => r.season === activeSeason)); } catch (e) { return []; } };
            const mdShowBanner = (offsetMin, withScore, txt) => {
                const m = mdTestMatch(offsetMin, withScore);
                const dDay = new Date(); dDay.setHours(18, 30, 0, 0);
                const mkOther = (h, a) => ({ homeTeam: h, awayTeam: a, date: dDay.toISOString() });
                renderMatchDay([m], [m, mkOther('Équipe A FC', 'Équipe B HC'), mkOther('Équipe C HC', 'Équipe D HC')], mdTestRanking());
                try { document.getElementById('home-summary').scrollIntoView({ behavior: 'smooth' }); } catch (e) {}
                appAlert(txt + ' (données de test — recharge la page pour l\'enlever).');
            };
            const bMdEve = document.getElementById('btn-test-md-eve');
            if (bMdEve) bMdEve.onclick = () => mdShowBanner(1500, false, 'Bandeau veille de match affiché');
            const bMdDay = document.getElementById('btn-test-md-day');
            if (bMdDay) bMdDay.onclick = () => mdShowBanner(90, false, 'Bandeau Jour de match affiché (coup d\'envoi test dans 1h30)');
            const bMdLive = document.getElementById('btn-test-md-live');
            if (bMdLive) bMdLive.onclick = () => mdShowBanner(-40, true, 'Bandeau EN DIRECT affiché (score live test 3-2)');
            const bMdDone = document.getElementById('btn-test-md-done');
            if (bMdDone) bMdDone.onclick = () => mdShowBanner(-240, true, 'Bandeau match terminé affiché (score test 3-2)');
            const animTestSt = { homeName: 'Lynx de Valence', awayName: 'Les Corsaires de Nantes', homeId: 1, awayId: 2, homeScore: 3, awayScore: 2, events: [], players: [], ms: 3600000, chronoTxt: '60:00', period: 3, finished: false, paused: false, isOvertime: false, tab: false, competition: 'Poule B (test)', dateRencontre: '' };
            const animTestEnqueue = (item) => { liveAnimQ.length = 0; liveAnimQ.push(item); liveAnimPump(); };
            const bAnStart = document.getElementById('btn-test-anim-start');
            if (bAnStart) bAnStart.onclick = () => animTestEnqueue(liveAnimStart(animTestSt));
            const bAnGoal = document.getElementById('btn-test-anim-goal');
            if (bAnGoal) bAnGoal.onclick = () => animTestEnqueue(liveAnimGoal(animTestSt, { type: 'BUT', teamId: 1, time: '32:15', temps: 1935, detail: 'N° 17 Ugo Giffon (assist. N° 9 Jean Test, N° 11 Autre Test)', sit: 'SUP' }));
            const bAnGoalOpp = document.getElementById('btn-test-anim-goal-opp');
            if (bAnGoalOpp) bAnGoalOpp.onclick = () => animTestEnqueue(liveAnimGoal(animTestSt, { type: 'BUT', teamId: 2, time: '25:40', temps: 1540, detail: 'N° 9 Joueur Adverse (assist. N° 4)', sit: null }));
            const bAnPeriod = document.getElementById('btn-test-anim-period');
            if (bAnPeriod) bAnPeriod.onclick = () => animTestEnqueue(liveAnimPeriod(animTestSt, 2));
            const bAnEndWin = document.getElementById('btn-test-anim-end-win');
            if (bAnEndWin) bAnEndWin.onclick = () => animTestEnqueue(liveAnimEnd(animTestSt));
            const bAnEndLoss = document.getElementById('btn-test-anim-end-loss');
            if (bAnEndLoss) bAnEndLoss.onclick = () => animTestEnqueue(liveAnimEnd({ ...animTestSt, homeScore: 2, awayScore: 4 }));
            const bAnProl = document.getElementById('btn-test-anim-prol');
            if (bAnProl) bAnProl.onclick = () => animTestEnqueue(liveAnimProl(animTestSt));
            const bAnShot = document.getElementById('btn-test-anim-shot');
            if (bAnShot) bAnShot.onclick = () => animTestEnqueue(liveAnimShot(animTestSt, { type: 'TIR', teamId: 1, time: '35:12', temps: 2112, detail: 'N° 17 Ugo Giffon', team: 'VAL' }));
            const bAnTab = document.getElementById('btn-test-anim-tab');
            if (bAnTab) bAnTab.onclick = () => animTestEnqueue(liveAnimTab(animTestSt));
            const bInspect = document.getElementById('btn-inspect-ffhg');
            if (bInspect) bInspect.onclick = async () => {
                const box = document.getElementById('ffhg-inspect-result');
                const id = liveMatchNum(document.getElementById('live-match-url').value) || liveMatchNum((document.getElementById('admin-live-match-id') || {}).value || '');
                if (!id) { if (box) { box.classList.remove('hidden'); box.innerHTML = '<span class="text-orange-500 font-bold">Renseigne un numéro de rencontre dans l\'onglet Match Live puis relance.</span>'; } return; }
                if (box) { box.classList.remove('hidden'); box.innerHTML = '<span class="text-gray-400">⏳ Interrogation du flux FFHG…</span>'; }
                try {
                    const raw = await liveFetchText('https://www.hockeyfrance.com/competitions/wp-admin/admin-ajax.php?action=live_rencontre_maj&rencontre_id=' + id);
                    const data = JSON.parse(raw);
                    try { liveCapturePhotos(data); } catch (e) {}
                    const used = ['evenements', 'scores', 'chronometre', 'est_terminee', 'est_en_pause', 'joueurs', 'effectifs', 'competition', 'date_rencontre', 'mvps', 'tirs_aux_but', 'patinoire', 'journee', 'phase', 'periodes'];
                    const rows = Object.keys(data).sort().map(k => {
                        const v = data[k];
                        const t = Array.isArray(v) ? 'liste (' + v.length + ')' : typeof v;
                        let sample = '';
                        try {
                            const sv = Array.isArray(v) ? v[0] : v;
                            if (sv !== null && sv !== undefined) {
                                const j = (typeof sv === 'object') ? JSON.stringify(sv) : String(sv);
                                sample = j.length > 200 ? j.slice(0, 200) + '…' : j;
                            }
                        } catch (e) {}
                        return '<details class="px-2 py-1 rounded bg-white dark:bg-gray-700"><summary class="cursor-pointer font-mono"><b>' + xmlEsc(k) + '</b> — ' + t + (used.includes(k) ? ' — ✅ utilisé par l\'app' : ' — 🆕 non exploité') + '</summary><pre class="text-[10px] whitespace-pre-wrap break-all mt-1 opacity-80 overflow-x-auto">' + xmlEsc(sample) + '</pre></details>';
                    }).join('');
                    if (box) box.innerHTML = '<div class="mb-1 font-bold">Clés du flux (rencontre ' + xmlEsc(String(id)) + ') :</div>' + rows + '<div class="mt-1 text-gray-400">💡 Clique sur une clé pour voir un extrait de son contenu (premier élément des listes). Les clés 🆕 existent dans le flux mais ne sont pas affichées — dis-moi ce qui t\'intéresse et on les exploitera.</div>';
                } catch (e) { if (box) box.innerHTML = '<span class="text-red-500 font-bold">Erreur : ' + xmlEsc(e.message || String(e)) + '</span>'; }
            };
            const btnSavePhotos = document.getElementById('btn-save-player-photos');
            if (btnSavePhotos) btnSavePhotos.onclick = async () => {
                const ta = document.getElementById('player-photos-text');
                const stEl = document.getElementById('player-photos-status');
                if (!ta) return;
                try {
                    await setDoc(doc(db, `${basePath}/settings/player-photos`), { text: ta.value, updatedAt: new Date().toISOString() });
                    if (stEl) { stEl.textContent = '✅ Enregistré — visible immédiatement'; stEl.className = 'text-xs text-green-600 dark:text-green-400 font-bold'; setTimeout(() => { stEl.textContent = ''; }, 4000); }
                } catch (e) { if (stEl) { stEl.textContent = 'Erreur : ' + e.message; stEl.className = 'text-xs text-red-500 font-bold'; } }
            };

            // ============ NEW: FORMAT DE SAISON (ADMIN) ============
            const btnSaveFormat = document.getElementById('btn-save-format');
            if(btnSaveFormat) btnSaveFormat.onclick = async () => {
                const divSel = document.getElementById('season-format-select').value;
                const spots = Number(document.getElementById('season-playoff-spots').value) || 8;
                const mtInput = document.getElementById('season-maintien-spots');
                const mtSpots = mtInput ? (Number(mtInput.value) || 0) : 0;
                if(divSel === 'auto') { const prevDates = (seasonFormats[activeSeason] || {}).dates; if(prevDates) seasonFormats[activeSeason] = { dates: prevDates }; else delete seasonFormats[activeSeason]; }
                else seasonFormats[activeSeason] = { division: divSel, playoffSpots: spots, maintienSpots: mtSpots, hasPoules: (divSel === 'D2'), dates: (seasonFormats[activeSeason] || {}).dates || null };
                await setDoc(doc(db, `${basePath}/settings/general`), { seasonFormats }, {merge:true});
                appAlert(`Format de la saison ${activeSeason} sauvegardé.`);
                scheduleUI();
            };

            // ============ IMPORT RÈGLEMENT FFHG (copier-coller) — v2.17 : dates de phases + format ============
            const btnImportRules = document.getElementById('btn-import-rules');
            if(btnImportRules) btnImportRules.onclick = async () => {
                const raw = (document.getElementById('rules-paste-text').value || '').trim();
                const stEl = document.getElementById('rules-paste-status');
                const setSt = (msg, ok) => { if(stEl) { stEl.textContent = msg; stEl.className = 'text-xs font-bold ' + (ok ? 'text-green-600 dark:text-green-400' : 'text-red-500'); } };
                if(!raw) { setSt('Colle d\'abord le texte du règlement FFHG.', false); return; }
                const t = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                const MOIS = { janvier: 0, fevrier: 1, mars: 2, avril: 3, mai: 4, juin: 5, juillet: 6, aout: 7, septembre: 8, octobre: 9, novembre: 10, decembre: 11 };
                const parseFrDate = (s) => { const m = String(s).match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})/i); if(!m) return null; const mo = MOIS[String(m[2]).toLowerCase()]; return mo === undefined ? null : m[3] + '-' + String(mo + 1).padStart(2, '0') + '-' + m[1].padStart(2, '0'); };
                const phaseDates = (labels) => {
                    for(const lb of labels) {
                        const i = t.toLowerCase().indexOf(lb.toLowerCase());
                        if(i < 0) continue;
                        const seg = t.slice(i, i + 140);
                        const m = seg.match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})\s*[-\u2013\u2014]\s*(\d{1,2})\s+([a-z]+)\s+(\d{4})/i);
                        if(m) { const a = parseFrDate(m[1] + ' ' + m[2] + ' ' + m[3]), b = parseFrDate(m[4] + ' ' + m[5] + ' ' + m[6]); if(a && b) return [a, b]; }
                    }
                    return null;
                };
                const dates = { regular: phaseDates(['Saison reguliere', 'Phase 1']), playoffs: phaseDates(['Playoffs']), maintien: phaseDates(['Phase finale pour le maintien']) };
                const isUnique = /poule unique/i.test(t);
                const mTeams = t.match(/(\d+)\s*equipes/i);
                const mPoules = t.match(/(\d+)\s*poules/i);
                const poulesN = isUnique ? 1 : (mPoules ? Number(mPoules[1]) : 0);
                const teamsPerPoule = poulesN > 0 ? Math.max(2, Math.round((mTeams ? Number(mTeams[1]) : (poulesN === 1 ? 16 : poulesN * 10)) / poulesN)) : 0;
                let spots = 0, mS = t.match(/de la 5\S*me\s+a la (\d+)\S*me/i); if(mS) spots = Number(mS[1]);
                if(!spots && /(huit|8)\s+premieres\s+places/i.test(t)) spots = 8;
                let maint = -1;
                if(/de la 13\S*me\s+a la \d+\S*me/i.test(t) && teamsPerPoule) maint = teamsPerPoule - 12;
                if(maint < 0 && spots && teamsPerPoule) maint = Math.max(0, teamsPerPoule - spots);
                if(!poulesN || !spots) { setSt('Règlement non reconnu : colle la page « Formule » complète (Calendrier + Saison régulière).', false); return; }
                if(maint < 0) maint = 0;
                const hasDates = !!(dates.regular || dates.playoffs || dates.maintien);
                const prev = seasonFormats[activeSeason] || {};
                seasonFormats[activeSeason] = { division: poulesN > 1 ? 'D2' : 'D1', playoffSpots: spots, maintienSpots: maint, hasPoules: poulesN > 1, dates: hasDates ? dates : (prev.dates || null) };
                try { await setDoc(doc(db, `${basePath}/settings/general`), { seasonFormats }, {merge:true}); } catch (e) { setSt('Erreur d\'enregistrement : ' + String(e).slice(0, 120), false); return; }
                setSt('✅ ' + activeSeason + ' : ' + (poulesN > 1 ? 'D2 — ' + poulesN + ' poules de ' + teamsPerPoule : 'D1 — poule unique') + ' — playoffs top ' + spots + ', maintien ' + maint + ' dernière(s) place(s) par poule' + (hasDates ? ' — dates des phases enregistrées.' : ' (dates non trouvées dans le texte).'), true);
                scheduleUI();
            };

            // ============ NEW: EXPORT TOP GARDIENS LIGUE ============
            const btnExportLeagueGoalies = document.getElementById('btn-export-league-goalies');
            if(btnExportLeagueGoalies) btnExportLeagueGoalies.onclick = () => {
                const rows = leagueGoalies.filter(g => g.season === activeSeason).map(g => ({
                    RG: g.number || '', Nom: g.name, Équipe: g.team || '', MJ: g.mj||0, MJE: g.mje||0, Min: g.min||'-',
                    V: g.v||0, DPrl: g.dprl||0, D: g.d||0, Blan: g.blan||0, BC: g.bc||0,
                    Moy: (typeof g.moy === 'number' && isFinite(g.moy)) ? g.moy.toFixed(2).replace('.', ',') : '',
                    Arr: g.arr||0, "% Arr": (typeof g.pct === 'number' && isFinite(g.pct)) ? g.pct.toFixed(2).replace('.', ',') + '%' : '',
                    Saison: g.season
                }));
                exportToCSV(`top_gardiens_ligue_${activeSeason}.csv`, rows);
            };

            // ============ NEW: EXPORT CLASSEMENT ============
            const btnExportRanking = document.getElementById('btn-export-ranking');
            if(btnExportRanking) btnExportRanking.onclick = () => {
                const hasP = seasonHasPoules(activeSeason);
                const mkRows = (list, label) => sortRankFFHG(list, activeSeason).map((t,i) => ({
                    Rg: i+1, Équipe: t.team, Poule: label || (t.poule || ''), MJ: t.mj||0, V: t.v||0, Vp: t.vp||0, Dp: t.dp||0, D: t.d||0,
                    Pts: t.pts||0, BP: t.bp||0, BC: t.bc||0, Diff: t.bp-t.bc, Forme: t.form || '', Saison: activeSeason
                }));
                let rows = [];
                if (hasP) {
                    rows = rows.concat(mkRows(computeLiveRanking(activeSeason, 'A', rankingA.filter(r => r.season === activeSeason)), 'A'));
                    rows = rows.concat(mkRows(computeLiveRanking(activeSeason, 'B', rankingB.filter(r => r.season === activeSeason)), 'B'));
                } else {
                    rows = mkRows(computeLiveRanking(activeSeason, 'A', [...rankingA, ...rankingB].filter(r => r.season === activeSeason)), '');
                }
                exportToCSV(`classement_${activeSeason}.csv`, rows);
            };

            // ============ LIVE FFHG : alertes de buts en direct (sur cet appareil) ============
            let liveAlertsEnabled = false;
            const LIVE_STORE = 'lynx_live_settings';
            let liveTimer = null, liveWs = null, liveWsPinged = 0, liveProxyIdx = 0;
            let liveClock = null, liveClockTimer = null; // v2.22 : chrono qui avance entre les relevés
            let liveMatchStartTime = null, liveMatchStartMs = 0; // v2.25 : heure de début du match pour synchronisation globale
            let liveLastEngagementTime = null, liveLastEngagementMs = 0; // v2.25 : dernier engagement/reprise
            let liveClockSource = 'init'; // v2.25 : 'ffhg' | 'local' | 'sync' | 'engagement' | 'reset'
            let liveClockHistory = []; // v2.25 : historique des relevés pour détection anomalies
            let liveFirstPoll = true, livePrev = null, liveFilter = 'all', liveErrCount = 0, liveTitleTimer = null, livePunchBusy = false, liveDetectTried = false;
            let liveSeen = { goals: new Set(), events: new Set(), started: false, wasPaused: null, finished: false, maxTemps: 0, perEnded: new Set() };
            let liveFfhgDone = false, liveFfhgCheckedAt = 0, liveFfhgVp = ''; try { window.liveFfhgCheckedAt = 0; } catch (e9) {} // v2.55 : miroir global (le module 08 lit l'âge du cache) // v2.22 : la liste officielle FFHG (etat = T) fait foi sur la fin d'un match jamais clôturé dans le flux ; vp = victoire_par (PRL/TAB) pour les vraies prolongations
            let liveFastUntil = 0; // v2.18 : poll rapide (5 s) jusqu'à cette échéance quand une action vient d'être détectée
            let liveLastPoll = 0, liveChecking = false; // v2.18 : anti-chevauchement de relevés + rythme adaptatif
            let liveSlowUntil = 0, livePauseHold = 0, liveHoldMs = 0; // v2.62 : pendant une pause de tiers-temps on releve toutes les 2 min, et le panneau stats reste affiche
            const livePunchlines = [];
            const liveAnimQ = [];
            let liveAnimBusy = false, liveAnimTimer = null;
            const liveAudio = new Audio();

            function liveMatchNum(v) {
                const s = String(v || '').trim();
                const m = s.match(/rencontre\/(\d+)/);
                if (m) return m[1];
                const n = s.match(/^(\d{3,8})$/);
                return n ? n[1] : null;
            }
            const LIVE_PROXIES = [
                { name: 'corslol', build: u => 'https://api.cors.lol/?url=' + encodeURIComponent(u) },
                { name: 'jina', build: u => 'https://r.jina.ai/' + u, parse: t => { const i = t.indexOf('{'); return i > 0 ? t.slice(i) : t; } },
                { name: 'allorigins', build: u => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u) }
            ];
            async function liveFetchText(url) {
                const bust = url + '&_cb=' + Date.now();
                let lastErr = null;
                const errs = [];
                // v2.22 : tentative DIRECTE d'abord — si le site autorise le CORS, zéro intermédiaire ;
                // s'il le ferme, l'échec est immédiat et on enchaîne sur les relais (perte : ~1 s).
                try {
                    const ctrl = new AbortController();
                    const to = setTimeout(() => ctrl.abort(), 6000);
                    const r = await fetch(bust, { cache: 'no-store', signal: ctrl.signal });
                    clearTimeout(to);
                    if (r.ok) {
                        const t = await r.text();
                        if (t && t.length >= 50) return t;
                    }
                } catch (e) { /* attendu quand le CORS est fermé */ }
                for (let i = 0; i < LIVE_PROXIES.length; i++) {
                    const idx = (liveProxyIdx + i) % LIVE_PROXIES.length;
                    const p = LIVE_PROXIES[idx];
                    try {
                        const ctrl = new AbortController();
                        const to = setTimeout(() => ctrl.abort(), 15000);
                        const r = await fetch(p.build(bust), { cache: 'no-store', signal: ctrl.signal });
                        clearTimeout(to);
                        if (!r.ok) throw new Error('HTTP ' + r.status);
                        let t = await r.text();
                        if (p.parse) t = p.parse(t);
                        if (!t || t.length < 50) throw new Error('réponse vide');
                        liveProxyIdx = idx;
                        return t;
                    } catch (e) { lastErr = e; errs.push(p.name + ' : ' + (e && e.message ? e.message : 'erreur')); }
                }
                const err = new Error((lastErr && lastErr.message) || 'tous les relais ont échoué');
                err.details = errs.join(' ; '); // remonte dans les messages d'erreur (scan, synchro) : fini le diagnostic à l'aveugle
                throw err;
            }
            // Le flux FFHG contient parfois PLUSIEURS clés "evenements" (doublons PHP) :
            // JSON.parse ne garde que la dernière. On extrait donc toutes les listes du texte brut.
            function liveExtractEvents(raw) {
                const events = [];
                const key = '"evenements":';
                let pos = 0;
                while (pos < raw.length) {
                    const start = raw.indexOf(key, pos);
                    if (start === -1) break;
                    const arrStart = raw.indexOf('[', start);
                    if (arrStart === -1) break;
                    let depth = 0, inStr = false, escp = false, end = -1;
                    for (let i = arrStart; i < raw.length; i++) {
                        const ch = raw[i];
                        if (inStr) { if (escp) escp = false; else if (ch === '\\') escp = true; else if (ch === '"') inStr = false; continue; }
                        if (ch === '"') inStr = true;
                        else if (ch === '[') depth++;
                        else if (ch === ']') { depth--; if (depth === 0) { end = i; break; } }
                    }
                    if (end === -1) break;
                    try { const arr = JSON.parse(raw.slice(arrStart, end + 1)); if (Array.isArray(arr)) events.push(...arr); } catch (err) {}
                    pos = end + 1;
                }
                const byId = new Map();
                events.forEach(ev => {
                    const k = ev.id || (ev.type + '|' + (ev.temps || 0) + '|' + (ev.equipe && ev.equipe.id));
                    const prev = byId.get(k);
                    if (!prev || JSON.stringify(ev).length > JSON.stringify(prev).length) byId.set(k, ev);
                });
                return [...byId.values()].sort((a, b) => (a.temps || 0) - (b.temps || 0));
            }
            function livePlayerName(p) {
                if (!p) return '';
                const nom = p.nom_complet || ((p.prenom || '') + ' ' + (p.nom || '')).trim();
                const num = p.numero ? 'N°' + p.numero + ' ' : '';
                return (num + nom).trim();
            }
            function liveEvtDetail(ev) {
                // v2.22 : les temps morts EXISTENT dans le flux (vérifié sur Valence-Nantes) — libellé lisible avec l'équipe
                if (ev.type === 'TEMPS_MORT') { const t = ev.equipe ? (ev.equipe.libelle_complet || ev.equipe.libelle || '') : ''; return 'Temps mort' + (t ? ' — ' + t : ''); }
                const actor = ev.tireur || ev.joueur || ev.personne || ev.buteur || ev.gagnant || ev.participant;
                let d = livePlayerName(actor);
                if (ev.type === 'SANCTION') {
                    const t = (ev.type_sanction && (ev.type_sanction.libelle || ev.type_sanction)) || (ev.sanction && (ev.sanction.libelle || ev.sanction)) || '';
                    const dur = ev.duree || ev.temps_sanction || '';
                    if (t) d += (d ? ' — ' : '') + t;
                    if (dur) d += ' (' + dur + (typeof dur === 'number' ? ' min' : '') + ')';
                }
                if (ev.type === 'BUT') {
                    // v2.14 : le flux FFHG fournit les assists dans ev.assistants (liste de joueurs)
                    let ass1 = ev.assistant || ev.assist || (ev.assists && ev.assists[0]);
                    let ass2 = ev.assistant2 || ev.assist2 || (ev.assists && ev.assists[1]);
                    if (Array.isArray(ev.assistants)) { ass1 = ev.assistants[0]; ass2 = ev.assistants[1]; }
                    if (ass1) d += ' (assist. ' + livePlayerName(ass1) + (ass2 ? ', ' + livePlayerName(ass2) : '') + ')';
                }
                return d;
            }
            function liveMmss(sec) {
                sec = Math.max(0, Math.floor(sec));
                return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
            }
            function liveSitTxt(sit) { return sit === 'SUP' ? ' — 🔫 en supériorité numérique' : sit === 'INF' ? ' — 🛡️ but en infériorité !' : ''; }
            function livePenEnd(e) { let d = Number(e.dur); if (!isFinite(d) || d <= 0) d = 2; if (d <= 15) d *= 60; return (e.temps || 0) + d; }
            // Badge en direct : quelle équipe joue en infériorité, et le temps restant de la pénalité
            function livePPRender(st) {
                const el = document.getElementById('live-pp');
                if (!el) return;
                let html = '';
                if (!st.finished) {
                    const now = (st.ms || 0) / 1000;
                    st.events.filter(e => e.type === 'SANCTION').forEach(e => {
                        const end = livePenEnd(e);
                        if (e.teamId == null || (e.temps || 0) > now || now >= end) return;
                        const shortName = e.teamId === st.homeId ? st.homeName : (e.teamId === st.awayId ? st.awayName : e.team);
                        const other = e.teamId === st.homeId ? st.awayName : st.homeName;
                        html += '<span class="inline-flex flex-wrap items-center gap-1 mx-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">🙈 <b>' + xmlEsc(shortName) + '</b> en infériorité — <span class="tabular-nums">' + liveMmss(end - now) + '</span> <span class="text-gray-400 font-normal">· 🔫 sup. numérique ' + xmlEsc(other) + '</span></span>';
                    });
                }
                el.innerHTML = html;
                el.style.display = html ? '' : 'none';
            }
            // ---- v2.14 : MVP « joueur du match » (désignés par les staffs juste après la fin) + séance de fusillade ----
            function liveMvpsRender(st) {
                const el = document.getElementById('live-mvps');
                if (!el) return;
                if (!st.finished || !st.mvps || !st.mvps.length) { el.style.display = 'none'; return; }
                el.style.display = '';
                el.innerHTML = '<div class="text-[10px] font-black text-purple-500 dark:text-purple-300 uppercase tracking-wider mb-2">⭐ Joueur du match</div><div class="flex items-center justify-center flex-wrap gap-2 md:gap-4">' + st.mvps.map(x => {
                    const tn = x.teamId === st.homeId ? st.homeName : (x.teamId === st.awayId ? st.awayName : '');
                    const ph = playerPhotoOf(x.name);
                    return '<span class="inline-flex items-center gap-2 text-xs md:text-sm font-black">' + (ph ? '<img src="' + ph + '" alt="" class="w-8 h-8 md:w-10 md:h-10 rounded-full object-cover border-2 border-purple-300 dark:border-purple-700 shadow">' : '') + xmlEsc(x.name) + '<span class="font-bold text-gray-400">(' + xmlEsc(tn) + ')</span></span>';
                }).join('') + '</div>';
            }
            function liveTabRender(st) {
                const el = document.getElementById('live-tab');
                if (!el) return;
                if (!st.tab || st.finished) { el.style.display = 'none'; return; }
                el.style.display = '';
                const gh = st.events.filter(ev => ev.type === 'BUT' && (ev.temps || 0) >= 3899 && ev.teamId === st.homeId).length;
                const ga = st.events.filter(ev => ev.type === 'BUT' && (ev.temps || 0) >= 3899 && ev.teamId === st.awayId).length;
                el.innerHTML = '⚔️ <b>Fusillade en cours</b> — ' + xmlEsc(st.homeName) + ' <b class="tabular-nums">' + gh + '</b> · <b class="tabular-nums">' + ga + '</b> ' + xmlEsc(st.awayName) + (gh || ga ? ' <span class="text-gray-400">(buts réussis)</span>' : ' <span class="text-gray-400">aux tirs, décision imminente…</span>');
            }
            function liveParse(data, raw) {
                const rawEvents = liveExtractEvents(raw);
                const names = {};
                rawEvents.forEach(ev => { if (ev.equipe && ev.equipe.id != null) names[ev.equipe.id] = ev.equipe.libelle_court || ev.equipe.libelle || ev.equipe.libelle_complet || ''; });
                const scores = data.scores || [];
                // v2.14 : plan participant_id → nom (résolution des MVP et des joueurs sur la glace)
                const partMap = {};
                (Array.isArray(data.joueurs) ? data.joueurs : []).forEach(p => { if (p && p.participant_id != null) { const pmn = livePlayerName(p); if (pmn) partMap[p.participant_id] = pmn; } });
                let home = scores[0] || {}, away = scores[1] || {};
                // v2.18 : correction inversion — le flux FFHG ne garantit PAS l'ordre de scores[] (Valence receveur
                // pouvait sortir en 2e → carte, notifs et punchline IA inversées). On réordonne via le calendrier
                // du site : même paire d'équipes, même date à ±3 jours ; repli = ordre FFHG (comportement antérieur).
                try {
                    const nA = String(names[home.equipe_id] || ''), nB = String(names[away.equipe_id] || '');
                    if (nA && nB && (allMatches || []).length) {
                        const sameName = (x, y) => { const nx = normalize(x || ''), ny = normalize(y || ''); return !!(nx && ny && (nx === ny || nx.includes(ny) || ny.includes(nx))); };
                        const dp = String(data.date_rencontre || '').match(/(\d{2})[\/.-](\d{2})[\/.-](\d{4})/);
                        const evD = dp ? new Date(dp[3] + '-' + dp[2] + '-' + dp[1] + 'T12:00:00') : null;
                        const ref = evD || new Date();
                        const cal = allMatches.filter(m => m && m.date && m.season === activeSeason &&
                                ((sameName(m.homeTeam, nA) && sameName(m.awayTeam, nB)) || (sameName(m.homeTeam, nB) && sameName(m.awayTeam, nA))) &&
                                (!evD || Math.abs(new Date(m.date) - evD) <= 3 * 864e5))
                            .sort((a, b) => Math.abs(new Date(a.date) - ref) - Math.abs(new Date(b.date) - ref))[0];
                        if (cal && sameName(cal.homeTeam, nB) && !sameName(cal.homeTeam, nA)) { const tmp = home; home = away; away = tmp; }
                    }
                } catch (err) {}
                const ms = (data.chronometre && data.chronometre.milisecondes_total) || 0;
                const events = rawEvents.filter(ev => ev.id).map(ev => ({
                    id: ev.id, type: ev.type,
                    time: liveMmss(ev.temps != null ? ev.temps : 0),
                    temps: ev.temps || 0,
                    // v2.22 : sortie/retour de gardien — un REMPLACANT dont l'entrant ou le sortant n'est pas gardien
                    gk: ev.type === 'REMPLACANT' ? (() => { const isGk = (p) => { const pp = p && p.position; return !!pp && (pp.code === 'GB' || /gardien/i.test(String(pp.libelle || ''))); }; const o = ev.sortant, i2 = ev.entrant; if (isGk(o) && !isGk(i2)) return 'out'; if (isGk(i2) && !isGk(o)) return 'in'; return null; })() : null,
                    team: ev.equipe ? (ev.equipe.libelle_court || ev.equipe.libelle || '') : '',
                    teamId: ev.equipe ? ev.equipe.id : null,
                    detail: liveEvtDetail(ev),
                    // v2.22 : le flux référence le GARDIEN qui encaisse chaque but → stats gardiens automatiques
                    gkA: ev.type === 'BUT' && ev.gardien ? livePlayerName(ev.gardien) : null,
                    dur: (ev.duree != null ? ev.duree : ev.temps_sanction) || null,
                    sitRaw: ev.sup_numerique || ev.superiorite || ev.situation || ev.type_but || (ev.surnombre ? String(ev.surnombre.code || '') + ' ' + String(ev.surnombre.libelle || '') : null),
                    onIce: Array.isArray(ev.joueurs_plus_ids) ? ev.joueurs_plus_ids.map(pid => partMap[pid]).filter(Boolean) : null
                }));
                // v2.22 : la période se déduit des ÉVÉNEMENTS (temps du dernier événement) ET du chrono —
                // le chrono du flux peut rester à 00:00 ou reculer, les événements sont la vérité terrain.
                const evtMax = events.reduce((mx, ev) => Math.max(mx, ev.temps || 0), 0);
                const gkOut = {};
                events.forEach(ev => { if (ev.type === 'REMPLACANT' && ev.gk) gkOut[ev.teamId] = ev.gk === 'out'; });
                // v2.22 : prolongation = chrono > 60 min ET score ÉGAL — le chrono du flux peut dépasser 60 min
                // sur un match terminé dans le temps réglementaire (Valence-Nantes 3-1 du 07/11) : un score
                // final non nul rend la prolongation mathématiquement impossible, on ne croit plus le chrono seul.
                const isOvertime = ms > 3600000 && (home.score || 0) === (away.score || 0);
                // v2.14 : correction du détecteur de fusillade — les tirs cadrés du match (type TIR) étaient confondus
                // avec les tirs au but ! Fusillade = clé tirs_aux_but remplie, tentative/but à 65 min+ de chrono,
                // ou chrono arrêté après prolongation sur un score de parité.
                const tabRaw = Array.isArray(data.tirs_aux_but) ? data.tirs_aux_but : [];
                const tab = tabRaw.length > 0 ||
                    rawEvents.some(ev => (String(ev.type || '') === 'TIR' || ev.type === 'BUT') && (ev.temps || 0) >= 3899) ||
                    (!data.est_terminee && data.est_en_pause && ms >= 3899000 && (home.score || 0) === (away.score || 0));
                // ---- Supériorité / infériorité numérique ----
                // Fenêtres de pénalités : une pénalité de D minutes crée une infériorité de D*60 s de chrono
                const pensW = [];
                events.forEach(e => { if (e.type === 'SANCTION') { let d = Number(e.dur); if (!isFinite(d) || d <= 0) d = 2; if (d <= 15) d *= 60; pensW.push({ teamId: e.teamId, start: e.temps || 0, end: (e.temps || 0) + d }); } });
                events.forEach(e => {
                    if (e.type !== 'BUT') return;
                    let sit = null;
                    const rs = e.sitRaw != null ? String(e.sitRaw) : '';
                    if (rs && /sup/i.test(rs)) sit = 'SUP'; else if (rs && /inf/i.test(rs)) sit = 'INF';
                    if (!sit) {
                        // inférence : but pendant une pénalité adverse → sup. numérique ; pendant la sienne → but en infériorité
                        const opp = pensW.some(w => w.teamId != null && w.teamId !== e.teamId && (e.temps || 0) >= w.start && (e.temps || 0) < w.end);
                        const own = pensW.some(w => w.teamId != null && w.teamId === e.teamId && (e.temps || 0) >= w.start && (e.temps || 0) < w.end);
                        if (opp && !own) sit = 'SUP'; else if (own && !opp) sit = 'INF';
                    }
                    e.sit = sit;
                });
                // Joueurs alignés (data.joueurs du flux) — structure variable selon FFHG, on reste défensif
                const players = [];
                const rawPlayers = [];
                if (Array.isArray(data.joueurs)) rawPlayers.push(...data.joueurs);
                if (Array.isArray(data.effectifs)) rawPlayers.push(...data.effectifs);
            // v2.24 : détecter aussi les gardiens depuis data.gardiens si disponible
            if (Array.isArray(data.gardiens)) {
                data.gardiens.forEach(g => {
                    if (g && g.participant && g.participant.id) {
                        const gName = livePlayerName(g.participant);
                        if (gName && !rawPlayers.some(p => p && (p.id === g.participant.id || p.participant_id === g.participant.id || p.equipe_id === g.equipe_id && normalize(p.nom || p.name || '') === normalize(gName)))) {
                            rawPlayers.push({ id: g.participant.id, participant_id: g.participant.id, equipe_id: g.equipe_id, nom: gName, poste: 'Gardien', est_gardien: true, ...g });
                        }
                    }
                });
            }
            // v2.24 : détecter les gardiens depuis les événements (qui encaisse des buts)
            const goalieFromEvents = new Set();
            rawEvents.forEach(ev => {
                if (ev.gardien && ev.gardien.id) {
                    goalieFromEvents.add(String(ev.gardien.id));
                }
                if (ev.type === 'REMPLACANT' && ev.gk) {
                    if (ev.sortant && ev.sortant.id) goalieFromEvents.add(String(ev.sortant.id));
                    if (ev.entrant && ev.entrant.id) goalieFromEvents.add(String(ev.entrant.id));
                }
            });

                rawPlayers.forEach(p => {
                    if (!p || typeof p !== 'object') return;
                    const name = livePlayerName(p);
                    if (!name) return;
                    const teamId = (p.equipe && p.equipe.id) != null ? p.equipe.id : (p.equipe_id != null ? p.equipe_id : null);
                    const posteRaw = p.poste || p.role || p.position || '';
                    const posteStr = (typeof posteRaw === 'object' && posteRaw) ? String(posteRaw.libelle || posteRaw.nom || '') : String(posteRaw || '');
                    const isGoalie = /gardien|goalie/i.test(posteStr) || p.est_gardien === true || (goalieFromEvents && goalieFromEvents.has(String(p.id || p.participant_id || '')));
                    let saves = null, shots = null;
                    const s1 = (typeof p.statistiques === 'object' && p.statistiques) || {};
                    const s2 = (typeof p.stats === 'object' && p.stats) || {};
                    ['arrets', 'arret', 'arrêts', 'saves', 'arrets_total'].forEach(k => { if (saves === null && s1[k] != null) saves = Number(s1[k]) || 0; if (saves === null && s2[k] != null) saves = Number(s2[k]) || 0; if (saves === null && p[k] != null) saves = Number(p[k]) || 0; });
                    ['tirs_recus', 'tirs_reçus', 'tirs recus', 'shots'].forEach(k => { if (shots === null && s1[k] != null) shots = Number(s1[k]) || 0; if (shots === null && s2[k] != null) shots = Number(s2[k]) || 0; if (shots === null && p[k] != null) shots = Number(p[k]) || 0; });
                    players.push({ name, teamId, isGoalie, saves, shots });
                });
                // v2.14 : tirs cadrés par équipe + joueurs du match (MVP désignés par les staffs ~1 min après la fin)
                const shotsH = events.filter(e2 => e2.type === 'TIR' && e2.teamId === home.equipe_id).length;
                const shotsA = events.filter(e2 => e2.type === 'TIR' && e2.teamId === away.equipe_id).length;
                const mvps = (Array.isArray(data.mvps) ? data.mvps : []).map(mv2 => ({ teamId: mv2.equipe_id, name: partMap[mv2.participant_joueur_id] || '' })).filter(x2 => x2.name);
                return { homeName: names[home.equipe_id] || 'Domicile', awayName: names[away.equipe_id] || 'Visiteur',
                    homeId: home.equipe_id, awayId: away.equipe_id,
                    homeScore: home.score || 0, awayScore: away.score || 0,
                    chronoTxt: liveMmss(ms / 1000), period: Math.floor(Math.max(ms, evtMax * 1000) / 1200000) + 1, ms, evtMax, gkOut,
                    isOvertime, tab,
                    paused: !!data.est_en_pause, finished: !!data.est_terminee, events, players,
                    competition: data.competition || '', dateRencontre: data.date_rencontre || '',
                    shotsH, shotsA, mvps, patinoire: data.patinoire || '', journee: data.journee || null, phaseTxt: data.phase || '' };
            }
            // ---- Score par tiers-temps (chips) ----
            function livePeriodsFrom(st) {
                const perT = [[0, 0], [0, 0], [0, 0]], perP = [0, 0];
                st.events.filter(ev => ev.type === 'BUT').forEach(ev => {
                    const side = ev.teamId === st.homeId ? 0 : (ev.teamId === st.awayId ? 1 : -1);
                    if (side < 0) return;
                    const s = ev.temps || 0;
                    if (s < 1200) perT[0][side]++; else if (s < 2400) perT[1][side]++; else if (s < 3600) perT[2][side]++; else perP[side]++;
                });
                // v2.22 : la colonne Prol. n existe que si des buts y ont été marqués ou qu une prolongation est EN COURS —
                // plus de « Prol. 0-0 » fantôme sur un match gagné dans le temps réglementaire (une prolongation sans
                // but n existe pas au hockey : si personne ne marque, il y a des tirs au but, donc des buts en prol.)
                // v2.22 : la liste officielle FFHG (victoire_par) tranche, mais le score reste le juge de paix —
                // 'S' = temps réglementaire : tout temps > 3600 du flux est du bruit, Prol. masquée ;
                // 'PRL'/'TAB' = prolongation/fusillade : le but manquant n est reconstitué (1 au vainqueur, mort
                // subite) QUE si les événements du flux ne couvrent pas le score final — jamais fabriqué sinon.
                let vp = '';
                try { vp = typeof liveFfhgVp === 'string' ? liveFfhgVp : ''; } catch (e) {}
                if (st.finished && vp === 'S') { perP[0] = 0; perP[1] = 0; }
                else if (st.finished && (vp === 'PRL' || vp === 'TAB')) {
                    const evtH = perT[0][0] + perT[1][0] + perT[2][0] + perP[0];
                    const evtA = perT[0][1] + perT[1][1] + perT[2][1] + perP[1];
                    if (perP[0] + perP[1] === 0 && (evtH < (st.homeScore || 0) || evtA < (st.awayScore || 0))) perP[(st.homeScore || 0) > (st.awayScore || 0) ? 0 : 1] = 1;
                }
                const showP = perP[0] + perP[1] > 0 || (!st.finished && (st.isOvertime || st.tab));
let cur = 0;
if (!st.finished && !st.paused) {
    if (st.tab || st.isOvertime) cur = 4;
    else {
        const ms = st.ms || 0;
        if (ms < 1200000) cur = 1;
        else if (ms < 2400000) cur = 2;
        else if (ms < 3600000) cur = 3;
        else cur = 4;
    }
}


                const chip = (lbl, txt, hi) => '<div class="flex-1 py-1.5 rounded-lg text-center ' + (hi ? 'bg-gray-100 dark:bg-gray-800 ring-2 ring-lynx-red' : 'bg-gray-100 dark:bg-gray-800') + '"><div class="text-[9px] font-bold text-gray-400 uppercase tracking-wide">' + lbl + '</div><div class="text-xs md:text-sm font-black tabular-nums">' + txt + '</div></div>';
                let chips = chip('T1', perT[0][0] + '-' + perT[0][1], cur === 1) + chip('T2', perT[1][0] + '-' + perT[1][1], cur === 2) + chip('T3', perT[2][0] + '-' + perT[2][1], cur === 3);
                if (showP) chips += chip('Prol.', perP[0] + '-' + perP[1], cur === 4);
                return { perT, perP, chips };
            }
            // v2.18 : pause plausible = chrono proche d'une vraie limite de tiers (20/40/60 min, ±4 min).
            // Le flux peut basculer est_en_pause avec un chrono vide ou décalé → « fin du tiers-temps 0 » factice.
            function livePausePlausible(st) {
                if (!st.paused) return false;
                if ((st.ms || 0) >= 3600000) return true;
                const perIdx = Math.min(3, Math.round((st.ms || 0) / 1200000));
                return perIdx >= 1 && Math.abs((st.ms || 0) - perIdx * 1200000) <= 240000;
            }
            // v2.18 : stats d'intermission — score par tiers, minutes de pénalité, buteurs du match
            function liveStatsLines(st) {
                const per = livePeriodsFrom(st);
                const penMin = [0, 0];
                st.events.filter(ev => ev.type === 'SANCTION').forEach(ev => {
                    const side = ev.teamId === st.homeId ? 0 : (ev.teamId === st.awayId ? 1 : -1);
                    if (side < 0) return;
                    let d = Number(ev.dur); if (!isFinite(d) || d <= 0) d = 2; if (d > 15) d = d / 60;
                    penMin[side] += d;
                });
                const scorers = [];
                st.events.filter(ev => ev.type === 'BUT').forEach(ev => {
                    const tn = ev.teamId === st.homeId ? st.homeName : (ev.teamId === st.awayId ? st.awayName : '');
                    const mch = String(ev.detail || '').match(/^(.*?)\s*\(assist\..*\)$/i);
                    scorers.push({ name: (mch ? mch[1] : String(ev.detail || 'But')).trim().replace(/\s+/g, ' '), team: tn, temps: ev.temps || 0 });
                });
                return { perT: per.perT, perP: per.perP, penMin, scorers };
            }
            function liveAnimStats(st) {
                const s = liveStatsLines(st);
                const row = (lbl, h, a) => '<div class="flex items-center gap-2 py-0.5"><span class="w-14 shrink-0 text-[9px] md:text-[10px] font-bold text-white/70 uppercase tracking-wide">' + lbl + '</span><span class="flex-1 flex justify-between text-xs md:text-sm font-black tabular-nums"><span>' + h + '</span><span>' + a + '</span></span></div>';
                let rows = row('T1', s.perT[0][0], s.perT[0][1]) + row('T2', s.perT[1][0], s.perT[1][1]) + row('T3', s.perT[2][0], s.perT[2][1]);
                if (s.perP[0] + s.perP[1] > 0) rows += row('Prol.', s.perP[0], s.perP[1]);
                rows += row('Tirs cadrés', st.shotsH || 0, st.shotsA || 0) + row('Pén. (min)', Math.round(s.penMin[0]), Math.round(s.penMin[1]));
                const goals = s.scorers.map(g => xmlEsc(g.name) + ' <span class="opacity-70">(' + xmlEsc(g.team) + ')</span>');
                const goalsHtml = goals.length ? '<p class="m-0 mt-2 pt-2 border-t border-white/15 text-[10px] md:text-[11px] font-bold text-white/90 leading-snug">🚩 Buteurs : ' + goals.slice(0, 6).join(' · ') + (goals.length > 6 ? ' · +' + (goals.length - 6) : '') + '</p>' : '';
                return { key: 'period', dur: 7000, html: '<div class="rounded-2xl shadow-2xl overflow-hidden text-white" style="background:linear-gradient(135deg,#111827,#374151)"><div class="flex items-center justify-between gap-3 px-4 py-2"><div class="min-w-0"><p class="m-0 text-[9px] md:text-[10px] font-black uppercase tracking-[.18em] text-white/80 truncate">' + xmlEsc(st.homeName) + ' - ' + xmlEsc(st.awayName) + '</p><p class="m-0 text-lg md:text-xl font-black leading-tight">📊 STATS À LA PAUSE</p></div><p class="m-0 text-2xl md:text-3xl font-black tabular-nums shrink-0">' + st.homeScore + ' - ' + st.awayScore + '</p></div><div class="px-4 pb-3 pt-1 border-t border-white/15">' + rows + goalsHtml + '</div></div>' };
            }
            // ---- Probabilité de victoire (modèle logistique simple, 0 IA, recalculée à chaque relevé) ----
            function liveWinProb(st) {
                if (st.finished) return st.homeScore === st.awayScore ? 0.5 : (st.homeScore > st.awayScore ? 0.995 : 0.005);
                if (st.tab) return 0.5;
                const d = st.homeScore - st.awayScore;
                const frac = Math.max(0, Math.min(1, (st.ms || 0) / 3600000)); // fraction du temps réglementaire écoulée
                let base = 0.1; // avantage domicile léger
                try { // v2.21 : la base devient la probabilité pré-match du modèle du site (force des équipes, forme, dom/ext)
                    if (!liveProbModel || liveProbModel.season !== activeSeason) {
                        const playedAll = allMatches.filter(x => x.season === activeSeason && (!x.type || x.type === 'Saison') && isMatchFinished(x));
                        if (playedAll.length >= 3) liveProbModel = { season: activeSeason, model: buildPoolModel(playedAll) };
                    }
                    if (liveProbModel) {
                        const p0 = predictMatch(liveProbModel.model, st.homeName, st.awayName, Date.now());
                        const ph = Math.max(0.02, Math.min(0.98, p0.pHomeWin));
                        base = Math.log(ph / (1 - ph));
                    }
                } catch (e) {}
                let logit = base + d * (0.55 + 1.15 * frac); // chaque but pèse plus en fin de match
                if (st.isOvertime) logit = base * 0.3 + d * 0.45; // mort subie : plus anyone's game
                return 1 / (1 + Math.exp(-logit));
            }
            function liveProbRender(st) {
                const p = Math.round(liveWinProb(st) * 100);
                const bar = document.getElementById('live-prob-bar');
                if (bar) bar.style.width = p + '%';
                const h = document.getElementById('live-prob-home-pct'); if (h) h.textContent = p + ' %';
                const a = document.getElementById('live-prob-away-pct'); if (a) a.textContent = (100 - p) + ' %';
            }
            function liveBadgeRender(st) {
                const b = document.getElementById('live-badge');
                if (!b) return;
                let txt = 'EN DIRECT', cls = 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300', dot = '<span class="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse"></span>';
                if (st.finished) { txt = '🏁 TERMINÉ'; cls = 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300'; dot = ''; }
                else if (st.tab) { txt = '⚔️ TIRS AU BUT'; }
                else if (st.paused) { txt = '⏸ PAUSE'; cls = 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300'; dot = ''; }
                else if (st.isOvertime) { txt = '🔴 PROLONGATION'; }
                else if (!st.events.length && (st.ms || 0) < 1000) { txt = '🕐 EN ATTENTE'; cls = 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'; dot = ''; }
                b.className = 'shrink-0 inline-flex items-center gap-1.5 text-[10px] font-black px-2.5 py-1 rounded-full ' + cls;
                b.innerHTML = dot + txt;
            }
            // ---- Punchline IA à chaque but Lynx (courte, sans recherche web → quasi 0 quota) ----
            async function liveGoalPunch(st, ev) {
                // v2.18 : punchlines maison — si l'Admin en a défini, elles priment sur l'IA (0 quota, 0 appel)
                if (Array.isArray(customPunchlines) && customPunchlines.length) {
                    const pool = customPunchlines.map(s => String(s || '').trim()).filter(Boolean);
                    if (pool.length) {
                        livePunchlines.push({ temps: ev.temps || 0, text: pool[Math.floor(Math.random() * pool.length)] });
                        try { if (livePrev) liveRender(livePrev); } catch (e) {}
                        return;
                    }
                }
                if (!apiKey && !mistralApiKey) return; // pas de clé → pas de punchline (silencieux)
                if (livePunchBusy) return;
                try { const today = new Date().toISOString().slice(0, 10); const s = JSON.parse(localStorage.getItem('lynx_punch_quota') || '{}'); if (s.day === today && Number(s.n) >= 12) return; } catch (e) {}
                livePunchBusy = true;
                try {
                    const prompt = 'Match de hockey sur glace' + (liveFollowTeam ? ' — équipe suivie : ' + liveFollowTeam : ' des Lynx de Valence') + '. Situation : ' + st.homeName + ' mène ' + st.homeScore + ' à ' + st.awayScore + ' contre ' + st.awayName + '. But marqué à ' + ev.time + ' par : ' + (ev.detail || 'un joueur') + '. Écris UNE punchline de commentateur sportif français, ton enthousiaste et drôle, MAXIMUM 140 caractères. Réponds uniquement par la punchline, sans guillemets ni hashtags.';
                    const res = await callGemini({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 1.1, maxOutputTokens: 80 } });
                    if (res && res.ok && res.data && res.data.candidates && res.data.candidates[0] && res.data.candidates[0].content) {
                        const raw = (res.data.candidates[0].content.parts || []).map(p => p.text || '').join('');
                        let txt = raw.slice(0, 160);
                        while (txt && ('\u0022\u00AB\u00BB\u201C\u201D\u2018\u2019' + String.fromCharCode(39) + ' \n\t').indexOf(txt[0]) !== -1) txt = txt.slice(1);
                        while (txt && ('\u0022\u00AB\u00BB\u201C\u201D\u2018\u2019' + String.fromCharCode(39) + ' \n\t').indexOf(txt.slice(-1)) !== -1) txt = txt.slice(0, -1);
                        if (txt) {
                            livePunchlines.push({ temps: ev.temps || 0, text: txt });
                            try { const today = new Date().toISOString().slice(0, 10); const s = JSON.parse(localStorage.getItem('lynx_punch_quota') || '{}'); localStorage.setItem('lynx_punch_quota', JSON.stringify({ day: today, n: (s.day === today ? Number(s.n) || 0 : 0) + 1 })); } catch (e) {}
                            if (livePrev) liveRender(livePrev);
                        }
                    }
                } catch (e) { console.warn('punchline', e); } finally { livePunchBusy = false; }
            }
            // ---- Détection auto du match du jour (interface JSON FFHG via proxy, best effort) ----
            async function liveAutoDetect() {
                const btn = document.getElementById('live-btn-detect');
                const inp = document.getElementById('live-match-url');
                if (btn) { btn.disabled = true; btn.innerHTML = '🔍 Recherche…'; }
                let found = null, lastErr = null, foundWhen = '';
                // v2.22 : priorité au calendrier — un match avec n° FFHG attaché se trouve SANS aucun appel réseau.
                const hhmm = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
                try {
                    const nowT = Date.now();
                    const mineC = (allMatches || []).filter(m => m && m.season === activeSeason && m.ffhgId && (!m.type || m.type === 'Saison') && (liveIsMyTeam(m.homeTeam) || liveIsMyTeam(m.awayTeam)))
                        .map(m => ({ m, t: new Date(m.date).getTime() })).filter(x => isFinite(x.t)).sort((a, b) => a.t - b.t);
                    const curC = mineC.find(x => x.t <= nowT && nowT < x.t + 3.5 * 3600e3); // coup d'envoi → +3h30 : en cours probable
                    const d0C = new Date(); d0C.setHours(0, 0, 0, 0);
                    const todayC = mineC.find(x => x.t >= d0C.getTime() && x.t < d0C.getTime() + 24 * 3600e3);
                    const nextC = mineC.find(x => x.t > nowT);
                    const pick = curC || todayC || nextC;
                    if (pick) {
                        found = String(pick.m.ffhgId);
                        foundWhen = curC ? 'EN COURS (probable)' : (todayC ? 'aujourd\'hui à ' + hhmm(pick.t) : 'le ' + new Date(pick.t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + ' à ' + hhmm(pick.t) + ' (' + (pick.m.homeTeam || '') + ' – ' + (pick.m.awayTeam || '') + ')');
                    }
                } catch (e) {}
                if (!found) try {
                    const rows = await ffhgSeasonRows();
                    if (!rows.length) lastErr = new Error('vide');
                    const d0 = new Date(); d0.setHours(0, 0, 0, 0);
                    const d1 = new Date(d0.getTime() + 24 * 3600e3);
                    const mine = rows.filter(r => liveIsMyTeam(r.home) || liveIsMyTeam(r.homeFull) || liveIsMyTeam(r.away) || liveIsMyTeam(r.awayFull));
                    // v2.22 : match EN COURS prioritaire, puis match du jour, puis PROCHAIN match de l'équipe suivie (toutes dates)
                    found = (mine.find(r => r.live) || {}).id || null;
                    if (found) foundWhen = 'EN COURS en ce moment';
                    if (!found) {
                        const today = mine.find(r => { const t = new Date(r.date).getTime(); return t >= d0.getTime() && t < d1.getTime(); });
                        if (today) { found = today.id; foundWhen = 'aujourd\'hui à ' + new Date(today.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }
                    }
                    if (!found) {
                        const next = mine.filter(r => !r.done && !r.live && new Date(r.date).getTime() > Date.now()).sort((a, b) => new Date(a.date) - new Date(b.date))[0];
                        if (next) { found = next.id; foundWhen = 'le ' + new Date(next.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + ' à ' + new Date(next.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + ' (' + (next.homeFull || next.home) + ' – ' + (next.awayFull || next.away) + ')'; }
                    }
                } catch (e) { lastErr = e; }
                if (btn) { btn.disabled = false; btn.innerHTML = '🪄 <span class="hidden md:inline">Trouver le match du jour</span>'; }
                if (found) {
                    if (inp) inp.value = found;
                    const stl = document.getElementById('live-status-line');
                    if (stl) stl.textContent = '🪄 Match ' + (foundWhen || 'détecté') + ' (n° ' + found + ') — pré-rempli automatiquement. « Démarrer la surveillance » le jour J ; les alertes push, elles, se règlent dans Admin → RSS → Alertes buts.';
                } else {
                    const stl = document.getElementById('live-status-line');
                    if (stl) stl.textContent = '🪄 Aucun match de Valence détecté aujourd\'hui' + (lastErr ? ' (flux FFHG indisponible)' : '') + ' — colle le numéro du match à la main.';
                }
                return found;
            }
            // ---- Sons ----
            function liveLoadSettings() {
                try {
                    const s = JSON.parse(localStorage.getItem(LIVE_STORE) || '{}');
                    if (typeof s.volume === 'number') { liveAudio.volume = s.volume; const v = document.getElementById('live-volume'); if (v) v.value = s.volume; }
                    if (s.muted) { const m = document.getElementById('live-mute'); if (m) m.textContent = '🔇'; }
                    document.querySelectorAll('.live-sound').forEach(inp => { if (s.sounds && s.sounds[inp.dataset.key]) inp.value = s.sounds[inp.dataset.key]; });
                    document.querySelectorAll('.live-anim').forEach(inp => { const a = s.anims || {}; inp.checked = inp.dataset.key === 'master' ? a.master !== false : a[inp.dataset.key] !== false; });
                } catch (err) {}
            }
            function liveSaveSettings() {
                const sounds = {};
                document.querySelectorAll('.live-sound').forEach(inp => sounds[inp.dataset.key] = inp.value.trim());
                const anims = {};
                document.querySelectorAll('.live-anim').forEach(inp => anims[inp.dataset.key] = inp.checked);
                const m = document.getElementById('live-mute');
                const v = document.getElementById('live-volume');
                localStorage.setItem(LIVE_STORE, JSON.stringify({ sounds, anims, volume: v ? Number(v.value) : 0.8, muted: m ? m.textContent === '🔇' : false }));
            }
            function liveBeep(own, kind) {
                try {
                    const ctx = new (window.AudioContext || window.webkitAudioContext)();
                    let notes = own ? [523, 659, 784, 1047] : [392, 330, 262];
                    if (kind === 'shot') notes = own ? [880, 1150] : [560, 470]; // tir cadré : claquement court
                    notes.forEach((f, i) => {
                        const o = ctx.createOscillator(), g = ctx.createGain();
                        o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
                        const t = ctx.currentTime + i * 0.18;
                        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
                        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17); o.start(t); o.stop(t + 0.18);
                    });
                } catch (err) {}
            }
            function livePlay(key, own) {
                const m = document.getElementById('live-mute');
                if (m && m.textContent === '🔇') return;
                const inp = document.querySelector('.live-sound[data-key="' + key + '"]');
                const url = inp ? inp.value.trim() : '';
                const fb = () => liveBeep(own, key === 'shot' ? 'shot' : null);
                if (url) { liveAudio.src = url; liveAudio.play().catch(fb); } else fb();
            }
            // v2.18 : filtres de notifications fins — lus à la volée (portée module : le direct en a besoin hors du bloc push)
            function notifWants(key) {
                try { const p = JSON.parse(localStorage.getItem('lynx_notif_prefs') || '{}'); if (p.onlyDigest) return false; return p[key] !== false; } catch (e) { return true; }
            }
            function liveNotify(title, body, tag) {
                // v2.18 : chaque type d'alerte du direct respecte les préférences de l'appareil
                const t = String(tag || '');
                if ((t.startsWith('goal-') || t === 'live-start') && !notifWants('goals')) return; // coup d'envoi = famille « buts »
                if (t.startsWith('goal-') && String(title).startsWith('😬') && !notifWants('goalsOpp')) return; // but adverse
                if ((t === 'live-per' || t === 'live-res') && !notifWants('tiers')) return;
                if (t === 'live-end' && !notifWants('result')) return;
                try {
                    if (Notification.permission === 'granted') {
                        const o64 = { body, tag };
                        // v2.64 : iOS/PWA n'a pas le constructeur Notification → passer par le service worker (repli : constructeur)
                        if (navigator.serviceWorker) { navigator.serviceWorker.ready.then(r => r.showNotification(title, o64)).catch(() => { try { new Notification(title, o64); } catch (e2n) {} }); }
                        else { try { new Notification(title, o64); } catch (e2n) {} }
                    }
                } catch (err) {}
                if (/BUUUT|VICTOIRE|Défaite/i.test(title)) liveBlinkTitle(title);
            }
            function liveBlinkTitle(msg) {
                clearInterval(liveTitleTimer);
                let on = true, n = 0;
                liveTitleTimer = setInterval(() => {
                    document.title = on ? '⚡ ' + msg : 'Les Lynx de Valence - Hub V2026';
                    on = !on; if (++n > 12) { clearInterval(liveTitleTimer); document.title = 'Les Lynx de Valence - Hub V2026'; }
                }, 700);
            }
            // ---- Animations plein écran (direct + rattrapage dans l'ordre) ----
            function liveAnimEnabled(key) {
                try { const s = JSON.parse(localStorage.getItem(LIVE_STORE) || '{}'); const a = s.anims || {}; if (a.master === false) return false; return a[key] !== false; } catch (e) { return true; }
            }
            function liveScoreAt(st, t) {
                let h = 0, a = 0;
                st.events.filter(ev => ev.type === 'BUT' && (ev.temps || 0) <= t).forEach(ev => { if (ev.teamId === st.homeId) h++; else if (ev.teamId === st.awayId) a++; });
                return h + ' - ' + a;
            }
            function liveAnimCard(o) {
                let h = '<div class="rounded-2xl shadow-2xl overflow-hidden text-white text-left" style="background:' + o.grad + '">';
                if (o.catchUp) h += '<div class="bg-black/40 text-center py-0.5 text-[9px] font-black uppercase tracking-[.25em]">⏪ Rattrapage</div>';
                h += '<div class="flex items-center gap-3 p-3 md:p-4">';
                if (o.photo) h += '<img src="' + o.photo + '" alt="" class="h-10 w-10 md:h-14 md:w-14 object-cover rounded-full shrink-0 border-2 border-white/80 shadow-lg">';
                else if (o.logo) h += '<img src="' + o.logo + '" alt="" class="h-10 w-10 md:h-14 md:w-14 object-contain bg-white/95 rounded-full p-1 shrink-0">';
                h += '<div class="flex-1 min-w-0"><p class="m-0 text-[9px] md:text-[10px] font-black uppercase tracking-[.18em] text-white/80">' + (o.kicker || '') + '</p><p class="m-0 text-lg md:text-2xl font-black leading-tight">' + o.title + '</p>' + (o.sub ? '<p class="m-0 text-xs md:text-sm font-bold truncate">' + o.sub + '</p>' : '') + '</div>';
                if (o.score) h += '<div class="text-right shrink-0"><p class="m-0 text-2xl md:text-4xl font-black tabular-nums leading-none">' + o.score + '</p>' + (o.scoreSub ? '<p class="m-0 text-[9px] md:text-[10px] font-bold text-white/80 mt-1">' + o.scoreSub + '</p>' : '') + '</div>';
                h += '</div></div>';
                return h;
            }
            // ---- Takeover : animations immersives plein écran (v2.13) ----
            function liveTakeoverGoal(st, ev) {
                const teamName = ev.teamId === st.homeId ? st.homeName : st.awayName;
                const isLynx = liveIsMyTeam(teamName);
                const grad = isLynx ? 'linear-gradient(135deg,#7f0a1e 0%,#D90429 55%,#ff8a5c 100%)' : 'linear-gradient(135deg,#0f172a 0%,#334155 55%,#64748b 100%)';
                let scorer = ev.detail || '', assists = '';
                const mch = String(ev.detail || '').match(/^(.*?)\s*\((assist\..*)\)$/i);
                if (mch) { scorer = mch[1].trim(); assists = mch[2].trim(); }
                const sitTxt = ev.sit === 'SUP' ? '🔫 EN SUPÉRIORITÉ NUMÉRIQUE' : ev.sit === 'INF' ? '🛡️ BUT EN INFÉRIORITÉ NUMÉRIQUE !' : '';
                const scorerPh = playerPhotoOf(scorer);
                const assistPhs = assists ? assists.replace(/^assist\.\s*/i, '').split(',').map(a => playerPhotoOf(a)).filter(Boolean) : [];
                const icePhs = (ev.onIce || []).map(n2 => playerPhotoOf(n2)).filter(Boolean).slice(0, 6);
                // v2.18 : composition dynamique — photo du buteur en grand filigrane derrière (bien visible),
                // buteur à gauche qui glisse depuis la gauche, logo à droite qui arrive depuis la droite, score géant.
                return { key: 'takeover', dur: 5600, takeHtml: '<div class="takeover-wrap absolute inset-0 flex flex-col items-center justify-center text-center text-white overflow-hidden" style="background:' + grad + '">' +
                    (scorerPh ? '<img src="' + scorerPh + '" alt="" class="takeover-photo absolute left-[-10%] bottom-[-4%] h-[100%] object-contain pointer-events-none">' : '') +
                    '<img src="' + getLogo(teamName) + '" alt="" class="takeover-logo absolute -right-[10%] top-1/2 -translate-y-1/2 w-[60%] max-h-[75%] object-contain opacity-25 pointer-events-none">' +
                    '<div class="takeover-line relative z-10 w-full px-6 text-[10px] md:text-sm font-black uppercase tracking-[.3em] text-white/85">But ' + xmlEsc(teamName) + ' — ' + ev.time + '</div>' +
                    '<div class="takeover-line-2 takeover-pulse relative z-10 w-full px-6 text-5xl md:text-8xl font-black drop-shadow-lg">' + (isLynx ? 'BUUUT&nbsp;! 🏒' : '😬 BUT ADVERSE') + '</div>' +
                    '<div class="relative z-10 w-full flex items-center justify-between gap-2 md:gap-8 px-5 md:px-14 mt-2 md:mt-4">' +
                        '<div class="takeover-meet-l flex flex-col items-center md:items-start min-w-0 max-w-[48%]">' +
                            (scorerPh ? '<img src="' + scorerPh + '" alt="" class="takeover-pop w-24 h-24 md:w-44 md:h-44 rounded-full object-cover border-4 border-white/80 shadow-2xl">' : '') +
                            '<div class="text-base md:text-4xl font-black mt-2 break-words text-center md:text-left">' + xmlEsc(scorer || teamName) + '</div>' +
                            (assists ? '<div class="text-[10px] md:text-lg font-bold text-white/90 mt-0.5 text-center md:text-left">' + xmlEsc(assists) + '</div>' : '') +
                            (assistPhs.length ? '<div class="mt-1">' + assistPhs.map(u => '<img src="' + u + '" alt="" class="w-10 h-10 md:w-14 md:h-14 rounded-full object-cover border-2 border-white/70 inline-block mx-1 shadow-lg">').join('') + '</div>' : '') +
                        '</div>' +
                        '<div class="takeover-meet-r flex flex-col items-center md:items-end min-w-0 max-w-[42%]">' +
                            '<img src="' + getLogo(teamName) + '" alt="" class="w-20 h-20 md:w-44 md:h-44 object-contain drop-shadow-2xl">' +
                            '<div class="text-[10px] md:text-xl font-black mt-1 text-center md:text-right">' + xmlEsc(teamName) + '</div>' +
                        '</div>' +
                    '</div>' +
                    (icePhs.length ? '<div class="takeover-line-4 relative z-10 mt-1 opacity-80 px-4">' + icePhs.map(u => '<img src="' + u + '" alt="" class="w-7 h-7 md:w-9 md:h-9 rounded-full object-cover border border-white/50 inline-block mx-0.5">').join('') + '</div>' : '') +
                    (sitTxt ? '<div class="takeover-line-4 relative z-10 text-[10px] md:text-sm font-black uppercase tracking-widest text-white/90 mt-2">' + sitTxt + '</div>' : '') +
                    '<div class="takeover-line-5 relative z-10 text-4xl md:text-7xl font-black font-mono mt-2 md:mt-3 tabular-nums">' + st.homeScore + ' - ' + st.awayScore + '</div>' +
                    '<div class="takeover-line-5 relative z-10 text-[9px] md:text-xs font-bold uppercase tracking-widest text-white/80 mt-1">' + xmlEsc(st.homeName) + ' - ' + xmlEsc(st.awayName) + '</div>' +
                    '</div><div class="absolute bottom-5 inset-x-0 text-center text-[10px] font-bold text-white/60 uppercase tracking-widest">Toucher pour passer</div>' };
            }
            function liveTakeoverStart(st) {
                return { key: 'takeover', dur: 5000, takeHtml: '<div class="takeover-wrap absolute inset-0 flex flex-col items-center justify-center text-center px-4 text-white overflow-hidden" style="background:linear-gradient(135deg,#111827 0%,#1f2937 55%,#374151 100%)">' +
                    '<div class="flex items-center justify-center w-full">' +
                    '<img src="' + getLogo(st.homeName) + '" alt="" class="takeover-meet-l w-24 h-24 md:w-40 md:h-40 object-contain">' +
                    '<div class="text-2xl md:text-5xl font-black mx-2 md:mx-6">VS</div>' +
                    '<img src="' + getLogo(st.awayName) + '" alt="" class="takeover-meet-r w-24 h-24 md:w-40 md:h-40 object-contain">' +
                    '</div>' +
                    '<div class="takeover-line-2 takeover-pulse text-4xl md:text-7xl font-black mt-4">🥅 COUP D\'ENVOI&nbsp;!</div>' +
                    '<div class="takeover-line-3 text-xs md:text-xl font-bold text-white/85 mt-2">' + xmlEsc(st.homeName) + ' - ' + xmlEsc(st.awayName) + '</div>' +
                    (st.competition ? '<div class="takeover-line-4 text-[9px] md:text-xs font-bold uppercase tracking-widest text-white/60 mt-2">' + xmlEsc(st.competition) + '</div>' : '') +
                    '</div><div class="absolute bottom-5 inset-x-0 text-center text-[10px] font-bold text-white/60 uppercase tracking-widest">Toucher pour passer</div>' };
            }
            function liveTakeoverPeriod(st, n) {
                return { key: 'takeover', dur: 4200, takeHtml: '<div class="takeover-wrap absolute inset-0 flex flex-col items-center justify-center text-center px-6 text-white overflow-hidden" style="background:linear-gradient(135deg,#1e3a8a 0%,#2563eb 55%,#60a5fa 100%)">' +
                    '<div class="takeover-line text-[10px] md:text-sm font-black uppercase tracking-[.3em] text-white/85">Fin du tiers-temps ' + n + '</div>' +
                    '<div class="takeover-line-2 text-5xl md:text-8xl font-black mt-1">⏱ TIERS ' + n + ' TERMINÉ</div>' +
                    '<div class="takeover-line-3 text-4xl md:text-6xl font-black font-mono mt-4 tabular-nums">' + st.homeScore + ' - ' + st.awayScore + '</div>' +
                    '<div class="takeover-line-4 text-[9px] md:text-xs font-bold uppercase tracking-widest text-white/80 mt-1">' + xmlEsc(st.homeName) + ' - ' + xmlEsc(st.awayName) + '</div>' +
                    '</div><div class="absolute bottom-5 inset-x-0 text-center text-[10px] font-bold text-white/60 uppercase tracking-widest">Toucher pour passer</div>' };
            }
            function liveTakeoverProl(st) {
                return { key: 'takeover', dur: 4600, takeHtml: '<div class="takeover-wrap absolute inset-0 flex flex-col items-center justify-center text-center px-6 text-white overflow-hidden" style="background:linear-gradient(135deg,#7f1d1d 0%,#dc2626 55%,#f97316 100%)">' +
                    '<div class="takeover-line text-[10px] md:text-sm font-black uppercase tracking-[.3em] text-white/85">Mort subite — le prochain but gagne</div>' +
                    '<div class="takeover-line-2 takeover-pulse text-4xl md:text-7xl font-black mt-1">🔴 PROLONGATION&nbsp;!</div>' +
                    '<div class="takeover-line-3 text-4xl md:text-6xl font-black font-mono mt-4 tabular-nums">' + st.homeScore + ' - ' + st.awayScore + '</div>' +
                    '<div class="takeover-line-4 text-[9px] md:text-xs font-bold uppercase tracking-widest text-white/80 mt-1">' + xmlEsc(st.homeName) + ' - ' + xmlEsc(st.awayName) + '</div>' +
                    '</div><div class="absolute bottom-5 inset-x-0 text-center text-[10px] font-bold text-white/60 uppercase tracking-widest">Toucher pour passer</div>' };
            }
            function liveTakeoverTab(st) {
                return { key: 'takeover', dur: 4600, takeHtml: '<div class="takeover-wrap absolute inset-0 flex flex-col items-center justify-center text-center px-6 text-white overflow-hidden" style="background:linear-gradient(135deg,#4c1d95 0%,#7c3aed 55%,#c084fc 100%)">' +
                    '<div class="takeover-line text-[10px] md:text-sm font-black uppercase tracking-[.3em] text-white/85">Décision aux tirs</div>' +
                    '<div class="takeover-line-2 takeover-pulse text-4xl md:text-7xl font-black mt-1">⚔️ TIRS AU BUT&nbsp;!</div>' +
                    '<div class="takeover-line-3 text-4xl md:text-6xl font-black font-mono mt-4 tabular-nums">' + st.homeScore + ' - ' + st.awayScore + '</div>' +
                    '<div class="takeover-line-4 text-[9px] md:text-xs font-bold uppercase tracking-widest text-white/80 mt-1">' + xmlEsc(st.homeName) + ' - ' + xmlEsc(st.awayName) + '</div>' +
                    '</div><div class="absolute bottom-5 inset-x-0 text-center text-[10px] font-bold text-white/60 uppercase tracking-widest">Toucher pour passer</div>' };
            }
            function liveTakeoverEnd(st) {
                const mySide = liveIsMyTeam(st.homeName) ? 'home' : (liveIsMyTeam(st.awayName) ? 'away' : '');
                const draw = st.homeScore === st.awayScore;
                const won = draw ? null : (mySide ? (mySide === 'home' ? st.homeScore > st.awayScore : st.awayScore > st.homeScore) : null);
                let grad, title, kick;
                if (draw) { grad = 'linear-gradient(135deg,#111827 0%,#374151 100%)'; title = '🤝 MATCH NUL'; kick = 'Coup de sifflet final'; }
                else if (won === true) { grad = 'linear-gradient(135deg,#14532d 0%,#16a34a 55%,#a3e635 100%)'; title = '🏆 VICTOIRE DES LYNX&nbsp;!'; kick = 'Coup de sifflet final — bien joué&nbsp;!'; }
                else if (won === false) { grad = 'linear-gradient(135deg,#1f2937 0%,#4b5563 100%)'; title = '💔 DÉFAITE…'; kick = 'Coup de sifflet final'; }
                else { grad = 'linear-gradient(135deg,#111827 0%,#4b5563 100%)'; title = '🏁 MATCH TERMINÉ'; kick = 'Coup de sifflet final'; }
                const winName = draw ? '' : (st.homeScore > st.awayScore ? st.homeName : st.awayName);
                const mvpNames = (st.mvps && st.mvps.length) ? xmlEsc(st.mvps.map(x => x.name).join(' & ')) : '';
                return { key: 'takeover', dur: 5500, takeHtml: '<div class="takeover-wrap absolute inset-0 flex flex-col items-center justify-center text-center px-6 text-white overflow-hidden" style="background:' + grad + '">' +
                    '<div class="takeover-line text-[10px] md:text-sm font-black uppercase tracking-[.3em] text-white/85">' + kick + '</div>' +
                    '<div class="takeover-line-2 takeover-pulse text-4xl md:text-8xl font-black mt-1">' + title + '</div>' +
                    (winName ? '<div class="takeover-line-3 text-sm md:text-2xl font-black mt-2 opacity-90">' + xmlEsc(winName) + ' s\'impose</div>' : '') +
                    (mvpNames ? '<div class="takeover-line-3 text-xs md:text-lg font-black mt-2 text-white/90">⭐ Joueur du match : ' + mvpNames + '</div>' : '') +
                    '<div class="takeover-line-4 text-4xl md:text-7xl font-black font-mono mt-3 tabular-nums">' + st.homeScore + ' - ' + st.awayScore + '</div>' +
                    '<div class="takeover-line-5 text-[9px] md:text-xs font-bold uppercase tracking-widest text-white/80 mt-1">' + xmlEsc(st.homeName) + ' - ' + xmlEsc(st.awayName) + (liveHadOvertime(st) ? (st.tab ? ' (fusillade)' : ' (prolongation)') : '') + '</div>' +
                    '</div><div class="absolute bottom-5 inset-x-0 text-center text-[10px] font-bold text-white/60 uppercase tracking-widest">Toucher pour passer</div>' };
            }
            function liveAnimGoal(st, ev, catchUp) {
                const teamName = ev.teamId === st.homeId ? st.homeName : st.awayName;
                // v2.22 : code couleur — but de l'équipe suivie en rouge, but adverse en bleu
                const mine = liveIsMyTeam(teamName);
                const it = { key: 'goal', dur: 5000, html: liveAnimCard({ grad: mine ? 'linear-gradient(135deg,#D90429,#ff8a5c)' : 'linear-gradient(135deg,#1e3a8a,#60a5fa)', kicker: 'But ' + xmlEsc(teamName) + ' — ' + ev.time, title: mine ? 'BUUUT ! 🏒' : '😬 BUT ADVERSE', sub: xmlEsc((ev.detail || '') + (ev.sit === 'SUP' ? ' — 🔫 en supériorité numérique' : ev.sit === 'INF' ? ' — 🛡️ but en infériorité !' : '')), logo: getLogo(teamName), photo: playerPhotoOf(ev.detail), score: catchUp ? liveScoreAt(st, ev.temps || 0) : st.homeScore + ' - ' + st.awayScore, scoreSub: xmlEsc(st.homeName + ' - ' + st.awayName), catchUp }) };
                if (!catchUp) { const tk = liveTakeoverGoal(st, ev); it.takeHtml = tk.takeHtml; it.takeDur = tk.dur; }
                return it;
            }
            function liveAnimPen(st, ev, catchUp) {
                const teamName = ev.teamId === st.homeId ? st.homeName : st.awayName;
                return { key: 'pen', dur: 4200, html: liveAnimCard({ grad: 'linear-gradient(135deg,#b45309,#fbbf24)', kicker: 'Pénalité ' + xmlEsc(teamName) + ' — ' + ev.time, title: '⛔ PÉNALITÉ', sub: xmlEsc(ev.detail || ''), logo: getLogo(teamName), score: catchUp ? liveScoreAt(st, ev.temps || 0) : st.homeScore + ' - ' + st.awayScore, scoreSub: xmlEsc(st.homeName + ' - ' + st.awayName), catchUp }) };
            }
            // v2.14 : tir cadré — carte compacte éclair (jamais plein écran), un seul par relevé
            function liveAnimShot(st, ev) {
                const teamName = ev.teamId === st.homeId ? st.homeName : st.awayName;
                return { key: 'shot', dur: 2200, html: liveAnimCard({ grad: 'linear-gradient(135deg,#374151,#9ca3af)', kicker: 'Tir ' + xmlEsc(teamName) + ' — ' + ev.time, title: '🎯 TIR CADRÉ', sub: xmlEsc(ev.detail || ''), logo: getLogo(teamName), photo: playerPhotoOf(ev.detail) }) };
            }
            function liveAnimStart(st, catchUp) {
                const it = { key: 'start', dur: 4200, html: liveAnimCard({ grad: 'linear-gradient(135deg,#111827,#4b5563)', kicker: xmlEsc(st.competition || 'Match des Lynx'), title: '🥅 COUP D\'ENVOI !', sub: xmlEsc(st.homeName + ' vs ' + st.awayName), catchUp }) };
                if (!catchUp) { const tk = liveTakeoverStart(st); it.takeHtml = tk.takeHtml; it.takeDur = tk.dur; }
                return it;
            }
            function liveAnimPeriod(st, n, catchUp) {
                const it = { key: 'period', dur: 3800, html: liveAnimCard({ grad: 'linear-gradient(135deg,#1e3a8a,#3b82f6)', kicker: 'Fin du tiers-temps ' + n, title: '⏱ FIN DU TIERS ' + n, score: catchUp ? liveScoreAt(st, n * 1200) : st.homeScore + ' - ' + st.awayScore, scoreSub: xmlEsc(st.homeName + ' - ' + st.awayName), catchUp }) };
                if (!catchUp) { const tk = liveTakeoverPeriod(st, n); it.takeHtml = tk.takeHtml; it.takeDur = tk.dur; }
                return it;
            }
            function liveAnimReprise(st, n) {
                return { key: 'reprise', dur: 3600, html: liveAnimCard({ grad: 'linear-gradient(135deg,#065f46,#34d399)', kicker: 'Reprise du tiers ' + n, title: '▶️ C\'EST REPARTI !', score: st.homeScore + ' - ' + st.awayScore, scoreSub: xmlEsc(st.homeName + ' - ' + st.awayName) }) };
            }
            function liveAnimProl(st, catchUp) {
                const it = { key: 'prol', dur: 4200, html: liveAnimCard({ grad: 'linear-gradient(135deg,#7f1d1d,#ef4444)', kicker: 'Mort subite', title: '🔴 PROLONGATION !', score: st.homeScore + ' - ' + st.awayScore, scoreSub: xmlEsc(st.homeName + ' - ' + st.awayName), catchUp }) };
                if (!catchUp) { const tk = liveTakeoverProl(st); it.takeHtml = tk.takeHtml; it.takeDur = tk.dur; }
                return it;
            }
            function liveAnimTab(st, catchUp) {
                const it = { key: 'prol', dur: 4200, html: liveAnimCard({ grad: 'linear-gradient(135deg,#4c1d95,#a855f7)', kicker: 'Décision', title: '⚔️ TIRS AU BUT !', score: st.homeScore + ' - ' + st.awayScore, scoreSub: xmlEsc(st.homeName + ' - ' + st.awayName), catchUp }) };
                if (!catchUp) { const tk = liveTakeoverTab(st); it.takeHtml = tk.takeHtml; it.takeDur = tk.dur; }
                return it;
            }
            function liveAnimEnd(st, catchUp) {
                const win = st.homeScore === st.awayScore ? null : (st.homeScore > st.awayScore ? st.homeName : st.awayName);
                const grad = win ? (liveIsMyTeam(win) ? 'linear-gradient(135deg,#166534,#84cc16)' : 'linear-gradient(135deg,#374151,#6b7280)') : 'linear-gradient(135deg,#111827,#4b5563)';
                const it = { key: 'end', dur: 5000, html: liveAnimCard({ grad, kicker: 'Coup de sifflet final', title: '🏁 MATCH TERMINÉ', sub: win ? 'Victoire ' + xmlEsc(win) : 'Égalité', score: st.homeScore + ' - ' + st.awayScore, scoreSub: xmlEsc(st.homeName + ' - ' + st.awayName), catchUp }) };
                if (!catchUp) { const tk = liveTakeoverEnd(st); it.takeHtml = tk.takeHtml; it.takeDur = tk.dur; }
                return it;
            }
            function liveEnqueueAnim(item) {
                if (!item || !liveAnimEnabled(item.key)) return;
                // v2.23 : un tir éphémère ne s'accumule pas dans la file — on remplace le tir en attente par le nouveau
                if (item.key === 'shot') { for (let qi = liveAnimQ.length - 1; qi >= 0; qi--) { if (liveAnimQ[qi] && liveAnimQ[qi].key === 'shot') liveAnimQ.splice(qi, 1); } }
                liveAnimQ.push(item);
                liveAnimPump();
            }
            function liveAnimPump() {
                if (liveAnimBusy || !liveAnimQ.length) return;
                if (document.visibilityState === 'hidden') return; // en arrière-plan : ça rejouera au retour
                const it = liveAnimQ.shift();
                liveAnimBusy = true;
                if (it.takeHtml && liveAnimEnabled('takeover')) { liveTakeoverShow(it); return; }
                if (!it.html) { liveAnimBusy = false; liveAnimPump(); return; } // v2.22 : takeover désactivé → on saute l'élément au lieu d'afficher une carte vide
                const layer = document.getElementById('live-anim-layer');
                if (!layer) { liveAnimBusy = false; return; } // v2.22 : couche absente → on stoppe net au lieu de vider la file dans le vide
                if (layer) {
                    layer.innerHTML = '';
                    layer.style.display = '';
                    const card = document.createElement('div');
                    card.className = 'live-anim-card pointer-events-none w-full max-w-[94vw] md:max-w-xl';
                    card.innerHTML = it.html;
                    layer.appendChild(card);
                    const skip = document.createElement('button');
                    skip.className = 'pointer-events-auto mt-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-black/60 text-white shadow';
                    skip.textContent = liveAnimQ.length ? '⏭ Passer (+' + liveAnimQ.length + ' en attente)' : '⏭ Passer';
                    skip.onclick = () => { liveAnimQ.length = 0; liveAnimFinish(); };
                    layer.appendChild(skip);
                }
                clearTimeout(liveAnimTimer);
                liveAnimTimer = setTimeout(liveAnimFinish, it.dur);
            }
            function liveAnimFinish() {
                clearTimeout(liveAnimTimer);
                const layer = document.getElementById('live-anim-layer');
                const card = layer ? layer.querySelector('.live-anim-card') : null;
                if (card) card.classList.add('out');
                setTimeout(() => { if (layer) { layer.innerHTML = ''; if (!liveAnimQ.length) layer.style.display = 'none'; } liveAnimBusy = false; liveAnimPump(); }, 380);
            }
            // ---- v2.13 : takeovers plein écran des moments forts ----
            function liveTakeoverShow(it) {
                const ov = document.getElementById('live-takeover');
                if (!ov) { liveAnimFinish(); return; }
                ov.style.display = '';
                ov.innerHTML = it.takeHtml;
                ov.onclick = () => { liveAnimQ.length = 0; liveTakeoverHide(true); };
                clearTimeout(liveAnimTimer);
                liveAnimTimer = setTimeout(() => liveTakeoverHide(false), it.takeDur || it.dur);
            }
            function liveTakeoverHide(now) {
                clearTimeout(liveAnimTimer);
                const ov = document.getElementById('live-takeover');
                const wrap = ov ? ov.querySelector('.takeover-wrap') : null;
                if (!wrap || now) { if (ov) { ov.innerHTML = ''; ov.style.display = 'none'; ov.onclick = null; } liveAnimBusy = false; liveAnimPump(); return; }
                wrap.style.transition = 'opacity .3s ease'; wrap.style.opacity = '0';
                setTimeout(() => { if (ov) { ov.innerHTML = ''; ov.style.display = 'none'; ov.onclick = null; } liveAnimBusy = false; liveAnimPump(); }, 300);
            }
            // ---- v2.18 : Revivre un match — rejoue le déroulé d'un rapport live archivé (animations plein écran) ----
            async function populateLiveReplay() {
                try {
                    const sel = document.getElementById('live-replay-select'); if (!sel) return;
                    // v2.33 : source = lvLiveReportsClean — un match = une entrée dans la liste « Revivre ».
                    const reps = ((typeof lvLiveReportsClean === 'function') ? (await lvLiveReportsClean()).kept.map(k => Object.assign({}, k.rep, { events: k.events, _id: k.id })) : (await dbFetchCol('live-reports')).map(d => ({ ...d.data, _id: d.id })))
                        .filter(r => r && Array.isArray(r.events) && r.events.length && (!r.season || String(r.season) === String(activeSeason)))
                        .sort((x, y) => new Date(y.date || 0) - new Date(x.date || 0));
                    const keep = sel.value;
                    sel.innerHTML = '<option value="">— choisir un match —</option>' + reps.map((r, i) => `<option value="${i}">${new Date(r.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} — ${xmlEsc(r.homeTeam || '?')} ${Number(r.scoreHome) || 0}-${Number(r.scoreAway) || 0} ${xmlEsc(r.awayTeam || '?')}</option>`).join('');
                    if (keep && reps[Number(keep)]) sel.value = keep;
                    window._liveReplayReps = reps;
                } catch (e) { console.warn('populateLiveReplay', e); }
            }
            function replayMatchReport(rep) {
                if (!rep || !rep.events || !rep.events.length) { appAlert('Aucun déroulé enregistré pour ce match.'); return; }
                liveAnimQ.length = 0;
                const st = { homeId: 'H', awayId: 'A', homeName: rep.homeTeam || '?', awayName: rep.awayTeam || '?', homeScore: 0, awayScore: 0, competition: rep.phase || '', isOvertime: !!rep.isProl, tab: !!rep.tab, mvps: (rep.mvps || []).map(x => ({ name: String(x).replace(/\s*\([^)]*\)$/, '') })) };
                liveAnimQ.push(liveTakeoverStart(st));
                const goals = [...rep.events].filter(e => e && e.ty === 'BUT' && (e.side === 'H' || e.side === 'A')).sort((x, y) => (x.t || 0) - (y.t || 0));
                let h = 0, a = 0; const crossed = [false, false];
                goals.forEach(e => {
                    const t = Number(e.t) || 0;
                    if (t >= 20 && !crossed[0]) { crossed[0] = true; liveAnimQ.push(liveTakeoverPeriod(st, 1)); }
                    if (t >= 40 && !crossed[1]) { crossed[1] = true; liveAnimQ.push(liveTakeoverPeriod(st, 2)); }
                    if (e.side === 'H') h++; else a++;
                    st.homeScore = h; st.awayScore = a;
                    const teamName = e.side === 'H' ? st.homeName : st.awayName;
                    const ev = { temps: t, time: e.time || (Math.floor(t) + 'e min'), detail: e.who || '', sit: e.sit || null, onIce: e.ice ? String(e.ice).split(/\s*,\s*/) : [], teamId: e.side };
                    const item = liveTakeoverGoal(st, ev);
                    item.html = liveAnimCard({ grad: 'linear-gradient(135deg,#D90429,#ff8a5c)', kicker: 'But ' + xmlEsc(teamName) + ' — ' + ev.time, title: 'BUUUT ! 🏒', sub: xmlEsc((e.who || '') + (e.sit === 'SUP' ? ' — 🔫 en supériorité numérique' : e.sit === 'INF' ? ' — 🛡️ but en infériorité !' : '')), logo: getLogo(teamName), photo: playerPhotoOf(e.who || ''), score: h + ' - ' + a, scoreSub: xmlEsc(st.homeName + ' - ' + st.awayName) });
                    liveAnimQ.push(item);
                });
                if (goals.length) liveAnimQ.push(liveTakeoverPeriod(st, 3));
                if (rep.isProl) liveAnimQ.push(liveTakeoverProl(st));
                if (rep.tab) liveAnimQ.push(liveTakeoverTab(st));
                st.homeScore = Number(rep.scoreHome) || h; st.awayScore = Number(rep.scoreAway) || a;
                liveAnimQ.push(liveTakeoverEnd(st));
                liveAnimPump();
            }
            // ---- Rendu ----
            // Rapport live : tout le déroulé du match est enregistré en base (live-reports)
            // pour que les articles IA et les stats s'en servent (buts horodatés, assists, pénalités, sup/inf)
            function liveResultId(st) {
                let dIso = new Date().toISOString();
                const dp = String(st.dateRencontre || '').match(/(\d{2})[\/.-](\d{2})[\/.-](\d{4})/);
                if (dp) dIso = new Date(dp[3] + '-' + dp[2] + '-' + dp[1] + 'T20:00:00').toISOString();
                // v2.33 : identifiant STABLE — noms d'équipes normalisés et triés (l'ordre receveur/visiteur
                // a déjà été inversé par le flux, et les libellés FFHG varient). Avant, une dérive du nom ou
                // de la date créait un DEUXIÈME document pour le même match : chaque but compté plusieurs fois.
                const pairId = [normalize(st.homeName || 'domicile'), normalize(st.awayName || 'visiteur')].sort().join('_');
                return { dIso, id: `${dIso}_${pairId}` };
            }
            // v2.18 : prolongation RÉELLE = but après 60 min ou fusillade. Les événements font foi, pas le chrono :
            // une dérive du chrono au-delà de 60 min en fin de temps réglementaire marquait le match
            // « victoire en prolongation » à tort dans le rapport et le calendrier.
            function liveHadOvertime(st) {
                // v2.22 : la liste officielle tranche — 'S' = JAMAIS de prolongation (le bruit du flux est ignoré),
                // 'PRL'/'TAB' = prolongation avérée ; sans info officielle, on se fie aux événements du flux.
                try { if (typeof liveFfhgVp === 'string' && liveFfhgVp === 'S') return false; } catch (e) {}
                try { if (typeof liveFfhgVp === 'string' && (liveFfhgVp === 'PRL' || liveFfhgVp === 'TAB')) return true; } catch (e) {}
                return !!((st.events || []).some(ev => ev.type === 'BUT' && (ev.temps || 0) > 3600) || st.tab);
            }
            // v2.18 : outil Admin de réparation d'un rapport live archivé (équipes inversées par le flux FFHG)
            async function populateFixRep() {
                const sel = document.getElementById('fixrep-select'); if (!sel) return;
                try {
                    window._fixReps = (await dbFetchCol('live-reports'))
                        .filter(d => d.data && (!d.data.season || String(d.data.season) === String(activeSeason)))
                        .sort((x, y) => new Date(y.data.date || 0) - new Date(x.data.date || 0));
                    sel.innerHTML = '<option value="">— choisir un rapport —</option>' + window._fixReps.map((d, i) => `<option value="${i}">${new Date(d.data.date || 0).toLocaleDateString('fr-FR')} — ${xmlEsc(d.data.homeTeam || '?')} ${Number(d.data.scoreHome) || 0}-${Number(d.data.scoreAway) || 0} ${xmlEsc(d.data.awayTeam || '?')}${d.data.isProl ? ' (ap)' : ''}</option>`).join('');
                } catch (e) { console.warn('populateFixRep', e); sel.innerHTML = '<option value="">Erreur de lecture</option>'; }
            }
            function fixRepSel() {
                const d = (window._fixReps || [])[Number(document.getElementById('fixrep-select').value)];
                return d || null;
            }
            async function fixRepUpdateCal(id, patch) {
                const calRef = doc(db, `${basePath}/calendar/${id}`);
                const snap = await getDoc(calRef);
                if (snap.exists()) await setDoc(calRef, patch, { merge: true }); // le résultat du calendrier lié, s'il existe
            }
            async function liveSaveReport(st) {
                try {
                    // v2.22 : on archive même SANS événement (score, tiers, joueur du match) — un rapport
                    // partiel valait mieux que pas de rapport (la base live restait vide). Retourne true/false.
                    if (!db || fbLoadFailed || !st) return false;
                    // v2.22 : date fiable — le flux des VIEUX matchs ne donne pas la date_rencontre ; on la
                    // récupère dans la liste officielle FFHG par n° de rencontre (sinon le rapport part à la
                    // date du jour et ne se raccroche jamais au bon match du calendrier).
                    const rnR = liveMatchNum((document.getElementById('live-match-url') || {}).value || '');
                    if (rnR && (!st.dateRencontre || !/(\d{2})[\/\-.](\d{2})[\/\-.](\d{4})/.test(String(st.dateRencontre)))) {
                        try { const rowR = (await ffhgSeasonRows()).find(x => String(x.id) === String(rnR)); if (rowR && rowR.date) st.dateRencontre = new Date(rowR.date).toLocaleDateString('fr-FR'); } catch (e) {}
                    }
                    const evs = st.events || [];
                    const { dIso, id } = liveResultId(st);
                    const per = livePeriodsFrom({ ...st, events: evs });
                    const rep = {
                        date: dIso, season: activeSeason, savedAt: new Date().toISOString(),
                        homeTeam: st.homeName || 'Domicile', awayTeam: st.awayName || 'Visiteur',
                        scoreHome: st.homeScore, scoreAway: st.awayScore,
                        isProl: liveHadOvertime(st), finished: !!st.finished,
                        ffhgId: liveMatchNum(document.getElementById('live-match-url').value) || null,
                        // v2.22 : perT en chaînes « 1-0 » — Firestore INTERDIT les tableaux de tableaux (c'était la cause
                        // de l'échec d'écriture de TOUS les rapports : « Nested arrays are not supported »)
                        perT: per.perT.map(p => p[0] + '-' + p[1]), perP: per.perP,
                        shotsH: st.shotsH || 0, shotsA: st.shotsA || 0,
                        mvps: (st.mvps || []).map(x => x.name + ' (' + (x.teamId === st.homeId ? st.homeName : st.awayName) + ')'),
                        patinoire: st.patinoire || '', journee: st.journee || null, phase: st.phaseTxt || '',
                        // v2.22 : gardiens alignés (pour les stats auto) + gardien qui encaisse sur chaque but
                        gksH: (st.players || []).filter(p => p && p.isGoalie && p.teamId === st.homeId).map(p => p.name),
                        gksA: (st.players || []).filter(p => p && p.isGoalie && p.teamId === st.awayId).map(p => p.name),
                        // v2.32 : dur = durée de la sanction (minutes de pénalité calculables) et gk = sortie/retour
                        // de gardien (attribution exacte des tirs et arrêts par gardien) — deux données du flux
                        // live qui étaient perdues à l'archivage.
                        events: evs.map(ev => ({ t: ev.temps || 0, time: ev.time || '', ty: ev.type || '', side: ev.teamId === st.homeId ? 'H' : (ev.teamId === st.awayId ? 'A' : '?'), who: ev.detail || '', sit: ev.sit || null, ice: (ev.onIce && ev.onIce.length) ? ev.onIce.join(', ') : null, gkA: ev.gkA || null, dur: ev.dur || null, gk: ev.gk || null }))
                    };
                    // v2.22 : AUCUN champ undefined ne doit partir en base — Firestore rejette tout le document
                    // sinon (c était la cause des rapports non écrits). Nettoyage récursif avant l écriture.
                    const cleanU = (o) => { if (Array.isArray(o)) return o.map(cleanU); if (o && typeof o === 'object') { const r = {}; Object.keys(o).forEach(k => { if (o[k] !== undefined) r[k] = cleanU(o[k]); }); return r; } return o; };
                    await setDoc(doc(db, `${basePath}/live-reports/${id}`), cleanU(rep), { merge: true });
                    try { window._liveSaveErr = ''; } catch (e2) {}
                    // v2.22 : le rapport vient de changer — les stats joueurs/gardiens dérivées sont recalculées au prochain rendu
                    try { _pstatsCache = { t: 0, v: null }; } catch (e) {}
                    return true;
                } catch (e) { console.warn('liveSaveReport', e); try { window._liveSaveErr = (e && e.message) || String(e); } catch (e2) {} return false; }
            }
            // v2.18 : scouting auto — à la fin d'un match suivi, on archive l'effectif vu en direct
            // (joueurs alignés, buts du match, tirs reçus/arrêts des gardiens) dans la collection « scout »,
            // match après match. Une équipe = un document, jamais deux fois le même match (garde par appareil).
            async function liveScoutHarvest(st) {
                try {
                    if (!db || fbLoadFailed || !st || !st.finished || !st.homeName || !st.awayName) return;
                    const { dIso } = liveResultId(st);
                    const guardKey = 'lynx_scout_' + dIso + '_' + normalize(st.homeName) + '_' + normalize(st.awayName);
                    try { if (localStorage.getItem(guardKey)) return; } catch (e) { return; }
                    for (const t of [{ name: st.homeName, id: st.homeId }, { name: st.awayName, id: st.awayId }]) {
                        const squad = (st.players || []).filter(p => p && p.name && (p.teamId === t.id || (p.teamId == null && p.isGoalie)));
                        if (!squad.length) continue;
                        const goals = {};
                        (st.events || []).forEach(ev => {
                            if (!ev || ev.type !== 'BUT' || ev.teamId !== t.id || !ev.detail) return;
                            const nm = cleanPName(String(ev.detail).split('(')[0]);
                            if (nm) goals[normalize(nm)] = (goals[normalize(nm)] || 0) + 1;
                        });
                        const ref = doc(db, `${basePath}/scout/${normalize(t.name)}`);
                        const snap = await getDoc(ref);
                        const cur = (snap.exists() ? (snap.data() || {}) : {});
                        const skaters = (cur.skaters && typeof cur.skaters === 'object' && !Array.isArray(cur.skaters)) ? { ...cur.skaters } : {};
                        const goalies = (cur.goalies && typeof cur.goalies === 'object' && !Array.isArray(cur.goalies)) ? { ...cur.goalies } : {};
                        squad.forEach(p => {
                            const pk = normalize(p.name);
                            if (!pk) return;
                            if (p.isGoalie) {
                                const o = goalies[pk] || { name: p.name, gp: 0, shots: 0, saves: 0 };
                                o.name = p.name;
                                if (Number(p.shots) > 0) { o.gp = (Number(o.gp) || 0) + 1; o.shots = (Number(o.shots) || 0) + (Number(p.shots) || 0); o.saves = (Number(o.saves) || 0) + (Number(p.saves) || 0); }
                                goalies[pk] = o;
                            } else {
                                const o = skaters[pk] || { name: p.name, g: 0, seen: 0 };
                                o.name = p.name;
                                o.g = (Number(o.g) || 0) + (goals[pk] || 0);
                                o.seen = (Number(o.seen) || 0) + 1; // matchs où le joueur était aligné
                                skaters[pk] = o;
                            }
                        });
                        await setDoc(ref, { team: t.name, season: activeSeason, updatedAt: new Date().toISOString(), skaters, goalies }, { merge: true });
                    }
                    try { localStorage.setItem(guardKey, '1'); } catch (e) {}
                } catch (e) { console.warn('liveScoutHarvest', e); }
            }
            function livePanel(el, st, side) {
                const id = side === 'home' ? st.homeId : st.awayId;
                const name = side === 'home' ? st.homeName : st.awayName;
                const score = side === 'home' ? st.homeScore : st.awayScore;
                const goals = st.events.filter(ev => ev.type === 'BUT' && ev.teamId === id);
                const pens = st.events.filter(ev => ev.type === 'SANCTION' && ev.teamId === id);
                const squad = (st.players || []).filter(p => p.teamId === id || (p.teamId == null && p.isGoalie));
                const goalies = squad.filter(p => p.isGoalie);
                const skaters = squad.filter(p => !p.isGoalie);
                let html = '<div class="flex items-center gap-3 mb-3"><img src="' + getLogo(name) + '" alt="' + xmlEsc(name) + '" class="h-8 w-8 object-contain shrink-0"><span class="font-black leading-tight flex-1 min-w-0 truncate">' + xmlEsc(name) + '</span><span class="font-black text-lynx-red text-xl tabular-nums">' + score + '</span></div>';
                if (goalies.length) {
                    html += '<div class="text-[10px] font-bold text-gray-400 uppercase tracking-wide mb-1">🥅 Gardien(s)</div>';
                    html += goalies.map(g => '<div class="text-xs py-1 font-bold text-gray-700 dark:text-gray-200">🧤 ' + xmlEsc(g.name) + (g.saves !== null && g.shots !== null && g.shots > 0 ? ' <span class="text-gray-400 font-normal">— ' + g.saves + ' arrêt' + (g.saves > 1 ? 's' : '') + ' / ' + g.shots + ' tirs (' + Math.round(g.saves * 100 / g.shots) + ' %)</span>' : '') + '</div>').join('');
                }
                html += '<div class="text-[10px] font-bold text-gray-400 uppercase tracking-wide ' + (goalies.length ? 'mt-3' : '') + ' mb-1">🏒 Buteurs</div>';
                html += goals.length ? goals.map(ev => '<div class="text-xs py-1 text-orange-500 font-bold">' + ev.time + ' — ' + xmlEsc(ev.detail || '?') + (ev.sit ? '<span class="text-amber-600 dark:text-amber-400">' + xmlEsc(liveSitTxt(ev.sit)) + '</span>' : '') + '</div>').join('') : '<div class="text-xs text-gray-400">—</div>';
                html += '<div class="text-[10px] font-bold text-gray-400 uppercase tracking-wide mt-3 mb-1">⛔ Pénalités</div>';
                html += pens.length ? pens.map(ev => '<div class="text-xs py-1 text-yellow-600">' + ev.time + ' — ' + xmlEsc(ev.detail || '') + '</div>').join('') : '<div class="text-xs text-gray-400">—</div>';
                if (skaters.length) {
                    html += '<details class="mt-3"><summary class="text-[10px] font-bold text-gray-400 uppercase tracking-wide cursor-pointer hover:text-gray-500">👥 Joueurs alignés (' + skaters.length + ')</summary><div class="flex flex-wrap gap-1 mt-2">' + skaters.map(p => '<span class="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">' + xmlEsc(p.name) + '</span>').join('') + '</div></details>';
                }
                el.innerHTML = html;
            }
            function liveRender(st) {
                livePanel(document.getElementById('live-home-panel'), st, 'home');
                livePanel(document.getElementById('live-away-panel'), st, 'away');
                document.getElementById('live-teams-card').style.display = '';
                const icons = { BUT: '🏒', SANCTION: '⛔', REMPLACANT: '🧤', ENGA: '⚪', TEMPS_MORT: '⏱' };
                const labels = { BUT: 'But', SANCTION: 'Pénalité', REMPLACANT: 'Changement de gardien', ENGA: 'Engagement', TEMPS_MORT: 'Temps mort' };
                const filtered = st.events.filter(ev => liveFilter === 'all' || ev.type === liveFilter);
                const items = [...filtered.slice(-100).map(ev => ({ kind: 'ev', ev })), ...livePunchlines.map(p => ({ kind: 'punch', p }))];
                items.sort((a, b) => {
                    const ta = a.kind === 'ev' ? (a.ev.temps || 0) : (a.p.temps || 0);
                    const tb = b.kind === 'ev' ? (b.ev.temps || 0) : (b.p.temps || 0);
                    return tb - ta; // plus récent en haut
                });
                const box = document.getElementById('live-events-list');
                box.innerHTML = '';
                items.forEach(it => {
                    const row = document.createElement('div');
                    if (it.kind === 'punch') {
                        row.className = 'p-2.5 rounded-lg flex items-start gap-2 bg-lynx-red/10 border border-lynx-red/30';
                        row.innerHTML = '<span class="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-sm bg-white dark:bg-gray-700 shadow">🎙️</span><p class="text-xs md:text-sm italic font-semibold text-gray-700 dark:text-gray-200 m-0 leading-snug">' + xmlEsc(it.p.text) + '</p>';
                    } else {
                        const ev = it.ev;
                        const isGoal = ev.type === 'BUT';
                        const isPen = ev.type === 'SANCTION';
                        // v2.22 : code couleur suivi/adverse sur les buts (rouge = équipe suivie, bleu = adverse)
                        const myHome2 = liveIsMyTeam(st.homeName);
                        const evMine = isGoal && ev.teamId ? (ev.teamId === st.homeId ? myHome2 : !myHome2) : false;
                        row.className = 'p-2 rounded-lg flex items-start gap-2 ' + (isGoal ? (evMine ? 'bg-red-50 dark:bg-red-900/25' : 'bg-blue-50 dark:bg-blue-900/20') : isPen ? 'bg-yellow-50 dark:bg-yellow-900/20' : 'bg-gray-50 dark:bg-gray-800/50');
                        const remLbl = ev.type === 'REMPLACANT' ? (ev.gk === 'out' ? '🧤 Gardien sorti (filet vide)' : ev.gk === 'in' ? '🧤 Gardien de retour dans sa cage' : labels[ev.type]) : labels[ev.type];
                        row.innerHTML = '<span class="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs bg-white dark:bg-gray-700 shadow">' + (icons[ev.type] || 'ℹ️') + '</span><p class="text-xs md:text-sm m-0 leading-snug min-w-0 flex-1"><span class="inline-block font-bold tabular-nums text-gray-400 mr-1">' + ev.time + '</span><span class="' + (isGoal ? (evMine ? 'text-red-600 dark:text-red-400 font-black' : 'text-blue-700 dark:text-blue-300 font-black') : isPen ? 'text-yellow-700 dark:text-yellow-400 font-bold' : 'text-gray-600 dark:text-gray-300') + '">' + (remLbl || xmlEsc(ev.type)) + '</span>' + (ev.team ? ' <span class="text-gray-400 font-semibold">— ' + xmlEsc(ev.team) + '</span>' : '') + (ev.detail ? '<br><span class="text-gray-500 dark:text-gray-400">' + xmlEsc(ev.detail) + '</span>' : '') + (ev.sit ? '<br><span class="text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400">' + (ev.sit === 'SUP' ? '🔫 But en supériorité numérique' : '🛡️ But en infériorité !') + '</span>' : '') + (isGoal && ev.onIce && ev.onIce.length ? '<br><span class="text-[10px] text-gray-400">👥 sur la glace : ' + xmlEsc(ev.onIce.join(', ')) + '</span>' : '') + '</p>';
                    }
                    box.appendChild(row);
                });
                document.getElementById('live-events-card').style.display = '';
            }
            // ---- v2.13 : photos auto — le flux FFHG fournit la photo officielle de chaque joueur (photo_url hockeynet) ----
            let ppAutoLines = {};
            function liveCapturePhotos(data) {
                if (!data || typeof data !== 'object') return 0;
                let n = 0;
                const walk = (o) => {
                    if (!o || typeof o !== 'object') return;
                    if (Array.isArray(o)) { o.forEach(walk); return; }
                    if (o.nom_complet && typeof o.photo_url === 'string' && /^https?:\/\//.test(o.photo_url)) {
                        const k = normPlayerKey(o.nom_complet);
                        if (k && !playerPhotos[k]) { playerPhotos[k] = o.photo_url; if (!ppAutoLines[o.nom_complet]) { ppAutoLines[o.nom_complet] = o.photo_url; n++; } }
                        return;
                    }
                    Object.values(o).forEach(walk);
                };
                walk(data);
                if (n) {
                    scheduleUI();
                    const ta = document.getElementById('player-photos-text');
                    const newText = Object.keys(ppAutoLines).sort().map(nm => nm + ' = ' + ppAutoLines[nm]).join('\n');
                    const merged = (ta && ta.value.trim() ? ta.value.replace(/\s+$/, '') + '\n' : '') + newText;
                    if (ta) ta.value = merged;
                    try { setDoc(doc(db, `${basePath}/settings/player-photos`), { text: merged, updatedAt: new Date().toISOString() }).catch(() => {}); } catch (e) {}
                }
                return n;
            }
            // ---- Boucle ----
            function liveCheck() {
                if (liveChecking) return; // v2.18 : un relevé à la fois (le poll rapide de 5 s peut devancer le précédent)
                const id = liveMatchNum(document.getElementById('live-match-url').value);
                if (!id) { document.getElementById('live-status-line').textContent = '❌ Numéro de match invalide (ex : 82022, ou l\'URL complète du match).'; return; }
                liveChecking = true; liveLastPoll = Date.now();
                liveFetchText('https://www.hockeyfrance.com/competitions/wp-admin/admin-ajax.php?action=live_rencontre_maj&rencontre_id=' + id).then(raw => {
                    let data = null;
                    try { data = JSON.parse(raw); } catch (err) { throw new Error('flux illisible'); }
                    if (!data || !Array.isArray(data.scores)) throw new Error('structure du flux inattendue');
                    const st = liveParse(data, raw);
                    // v2.22 : la liste officielle FFHG dit « terminé » même quand le flux n'est jamais clôturé
                    if (!st.finished && liveFfhgDone) st.finished = true;
                    // v2.22 : match non clôturé par la FFHG — à partir de 60 min de chrono, re-vérification
                    // de la liste officielle toutes les 5 min (etat = T = terminé, même si le flux ne le dit pas)
                    if (!st.finished && (st.ms || 0) >= 3600000 && Date.now() - liveFfhgCheckedAt > 300e3) {
                        liveFfhgCheckedAt = Date.now(); try { window.liveFfhgCheckedAt = liveFfhgCheckedAt; } catch (e9) {}
                        ffhgSeasonRows().then(rows => {
                            const row1 = rows.find(x => String(x.id) === String(id));
                            if (row1 && row1.done && livePrev && !livePrev.finished) {
                                liveFfhgDone = true;
                                [400, 1500, 3000, 6000].forEach(d => setTimeout(() => { try { liveCheck(); } catch (e) {} }, d));
                            }
                        }).catch(() => {});
                    }
                    try { liveCapturePhotos(data); } catch (e) {}
                    // v2.14 : la clé tirs_aux_but (fusillade) est encore mystérieuse — on en garde un échantillon pour la découvrir
                    try { if (Array.isArray(data.tirs_aux_but) && data.tirs_aux_but.length) localStorage.setItem('lynx_tab_sample', JSON.stringify(data.tirs_aux_but).slice(0, 4000)); } catch (e) {}
                    liveErrCount = 0;
                    document.getElementById('live-score-card').style.display = '';
                    document.getElementById('live-home-name').textContent = st.homeName;
                    document.getElementById('live-away-name').textContent = st.awayName;
                    document.getElementById('live-score').textContent = st.homeScore + ' - ' + st.awayScore;
                    document.getElementById('live-comp').textContent = (st.finished ? '🏁 TERMINÉ — ' : '') + (st.competition ? st.competition + ' — ' : '') + st.dateRencontre + (st.journee ? ' — ' + st.journee + 'e journée' : '') + (st.patinoire ? ' — 📍 ' + st.patinoire : '');
                    document.getElementById('live-periods').innerHTML = livePeriodsFrom(st).chips;
                    // v2.14 : compteur de tirs cadrés, séance de fusillade, joueurs du match
                    const shotsEl = document.getElementById('live-shots');
                    if (shotsEl) { if ((st.shotsH || 0) + (st.shotsA || 0) > 0) { shotsEl.style.display = ''; shotsEl.textContent = '🎯 Tirs : ' + (st.shotsH || 0) + ' - ' + (st.shotsA || 0); } else shotsEl.style.display = 'none'; }
                    // v2.18 : bloc stats affiché pendant les pauses (entre deux tiers)
                    const imsEl = document.getElementById('live-intermission-stats');
                    if (imsEl) {
                        const pauseShown62 = (st.paused && !st.finished && livePausePlausible(st)) || (Date.now() < livePauseHold && !st.finished && (st.ms || 0) <= (liveHoldMs || 0) + 60000); // v2.62 : maintenu malgré les faux « jeu » du flux
                        if (st.paused && !st.finished && livePausePlausible(st)) { livePauseHold = Date.now() + 8 * 60e3; liveHoldMs = st.ms || 0; liveSlowUntil = Date.now() + 120e3; } // v2.62 : pause confirmée → relevé toutes les 2 min suffit, pas de but possible
                        if (pauseShown62) {
                            const s = liveStatsLines(st);
                            const perIdx = Math.min(3, Math.round(st.ms / 1200000));
                            const cel = (lbl, h, a, hi) => '<div class="py-1 rounded-lg text-center ' + (hi ? 'bg-lynx-red text-white' : 'bg-white dark:bg-gray-700') + '"><div class="text-[9px] font-bold uppercase tracking-wide opacity-70">' + lbl + '</div><div class="text-sm font-black tabular-nums">' + h + ' - ' + a + '</div></div>';
                            const hdr = '<div class="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-1.5"><span class="truncate max-w-[42%]">' + xmlEsc(st.homeName) + '</span><span class="shrink-0">📊 Pause — ' + st.homeScore + ' - ' + st.awayScore + '</span><span class="truncate max-w-[42%] text-right">' + xmlEsc(st.awayName) + '</span></div>';
                            let body = '<div class="grid grid-cols-3 gap-2">' + cel('T1', s.perT[0][0], s.perT[0][1], perIdx === 1) + cel('T2', s.perT[1][0], s.perT[1][1], perIdx === 2) + cel('T3', s.perT[2][0], s.perT[2][1], perIdx === 3) + '</div>';
                            body += '<div class="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-xs font-bold text-gray-600 dark:text-gray-300"><span>🎯 Tirs cadrés : <b class="tabular-nums">' + (st.shotsH || 0) + ' - ' + (st.shotsA || 0) + '</b></span><span>⛔ Pénalités : <b class="tabular-nums">' + Math.round(s.penMin[0]) + ' min - ' + Math.round(s.penMin[1]) + ' min</b></span></div>';
                            const goals = s.scorers.map(g => xmlEsc(g.name) + ' <span class="opacity-60">(' + xmlEsc(g.team) + ')</span>').join(' · ');
                            if (goals) body += '<p class="mt-2 pt-2 border-t border-gray-200 dark:border-gray-700 text-[11px] font-semibold text-gray-600 dark:text-gray-300 leading-snug">🚩 Buteurs : ' + goals + '</p>';
                            imsEl.innerHTML = hdr + body;
                            imsEl.classList.remove('hidden');
                        } else { liveSlowUntil = 0; livePauseHold = 0; imsEl.classList.add('hidden'); } // v2.62 : retour en jeu → rythme normal, panneau masqué
                    }
                    liveTabRender(st);
                    liveMvpsRender(st);
                    liveProbRender(st);
                    liveBadgeRender(st);
                    livePPRender(st);

                    // v2.23 : gardien PARTANT — le premier but encaissé indique le gardien qui était en jeu ;
                    // repli : l'unique gardien de l'effectif du flux. Fini de ne voir que « les 2 gardiens ».
                    try {
                        const gkStarter = (ownId) => {
                            const firstA = st.events.find(e2 => e2.type === 'BUT' && e2.teamId !== ownId && e2.gkA);
                            if (firstA) return firstA.gkA;
                            const gks = (st.players || []).filter(p => p && p.isGoalie && p.teamId === ownId).map(p => p.name).filter(Boolean);
                            return gks.length === 1 ? gks[0] : '';
                        };
                        const gkStH = gkStarter(st.homeId), gkStA = gkStarter(st.awayId);
                        const gksEl = document.getElementById('live-gk-start');
                        if (gksEl) {
                            if (gkStH || gkStA) { gksEl.style.display = ''; gksEl.textContent = '🥅 Partant : ' + (String(st.homeName).slice(0, 18) || '?') + ' — ' + (gkStH || '?') + '  ·  ' + (String(st.awayName).slice(0, 18) || '?') + ' — ' + (gkStA || '?'); }
                            else gksEl.style.display = 'none';
                        }
                    } catch (eGK) {}

                    const hLogo = document.getElementById('live-home-logo');
                    if (hLogo) { hLogo.src = getLogo(st.homeName); hLogo.alt = st.homeName; hLogo.style.display = ''; hLogo.onerror = () => { hLogo.style.display = 'none'; }; }
                    const aLogo = document.getElementById('live-away-logo');
                    if (aLogo) { aLogo.src = getLogo(st.awayName); aLogo.alt = st.awayName; aLogo.style.display = ''; aLogo.onerror = () => { aLogo.style.display = 'none'; }; }
                    const chronoEl = document.getElementById('live-chrono');
                    // v2.25 : CHRONO ULTRA-ROBUSTE - Multi-sources avec détection anomalies
                    
                    // === 1. Détecter le début du match ===
                    if (!liveMatchStartTime && !st.paused && (st.events.length > 0 || st.ms > 0)) {
                        liveMatchStartTime = Date.now();
                        liveMatchStartMs = st.ms;
                    }
                    
                    // === 2. Détecter un engagement (reprise après pause) ===
                    const wasPausedBefore = liveSeen?.wasPaused === true;
                    const isNowRunning = !st.paused && !st.finished && !st.tab;
                    if (wasPausedBefore && isNowRunning) {
                        liveLastEngagementTime = Date.now();
                        liveLastEngagementMs = st.ms;
                        liveClockSource = 'engagement';
                    }
                    
                    // === 3. Vérifier cohérence du chrono FFHG ===
                    const prevMs = liveClock?.ms;
                    const timeDiff = Date.now() - (liveClock?.at || Date.now());
                    const expectedMs = prevMs !== null ? prevMs + timeDiff : st.ms;
                    const diff = Math.abs(st.ms - expectedMs);
                    
                    // === 4. Décider de la source du chrono ===
                    if (diff > 10000) {
                        // FFHG trop incohérent (>10s d'écart) → on garde/basculer sur chrono local
                        liveClock = {
                            ms: expectedMs,
                            at: Date.now(),
                            run: isNowRunning,
                            ot: st.isOvertime,
                            source: 'local'
                        };
                        liveClockSource = 'local';
                    } else if (st.paused && !livePrev?.paused) {
                        // Pause détectée → mémoriser
                        liveClockSource = 'ffhg';
                        liveClock = { ms: st.ms, at: Date.now(), run: false, ot: st.isOvertime, source: 'ffhg' };
                    } else {
                        // FFHG cohérent → on le prend
                        liveClock = { ms: st.ms, at: Date.now(), run: isNowRunning, ot: st.isOvertime, source: 'ffhg' };
                        liveClockSource = 'ffhg';
                    }
                    
                    // === 5. Synchronisation périodique avec l'heure (toutes les 30s) ===
                    if (!window.liveLastSync || Date.now() - window.liveLastSync > 30000) {
                        window.liveLastSync = Date.now();
                        
                        if (liveClock?.run && !st.paused && !st.finished && liveMatchStartTime) {
                            // Calculer le temps attendu depuis le début du match
                            const expectedFromStart = liveMatchStartMs + (Date.now() - liveMatchStartTime);
                            const currentPeriod = Math.min(3, Math.floor(expectedFromStart / 1200000));
                            const periodEndMs = (currentPeriod + 1) * 1200000;
                            
                            // Si on dépasse la fin du tiers de >30s → recalibrer
                            if (expectedFromStart > periodEndMs + 30000) {
                                liveClock.ms = periodEndMs;
                                liveClock.at = Date.now();
                                liveClockSource = 'sync';
                            }
                            
                            // Si le chrono est trop en retard (>10s) → recalibrer
                            if (expectedFromStart - liveClock.ms > 10000) {
                                liveClock.ms = Math.min(expectedFromStart, periodEndMs);
                                liveClock.at = Date.now();
                                liveClockSource = 'sync';
                            }
                        }
                    }
                    
                    // === 6. Détection anomalies du flux FFHG ===
                    // Stocker dans l'historique
                    liveClockHistory.push({ ms: st.ms, at: Date.now(), source: liveClockSource });
                    if (liveClockHistory.length > 10) liveClockHistory.shift();
                    
                    // Détecter si chrono FFHG bloqué (même valeur pendant >30s)
                    if (liveClockHistory.length >= 5) {
                        const last5 = liveClockHistory.slice(-5);
                        const allSame = last5.every((v, i, arr) => i === 0 || v.ms === arr[0].ms);
                        const timeElapsed = Date.now() - last5[0].at;
                        
                        if (allSame && timeElapsed > 30000) {
                            // Chrono FFHG bloqué → basculer sur local
                            const localMs = liveClock.ms + timeElapsed;
                            const currentPeriod = Math.floor(localMs / 1200000);
                            const periodEnd = (currentPeriod + 1) * 1200000;
                            liveClock.ms = Math.min(localMs, periodEnd);
                            liveClock.at = Date.now();
                            liveClockSource = 'local';
                        }
                    }
                    
                    // === 7. Détecter si chrono FFHG recule ===
                    if (liveClockHistory.length >= 2) {
                        const last = liveClockHistory[liveClockHistory.length - 1];
                        const prev = liveClockHistory[liveClockHistory.length - 2];
                        if (last.ms < prev.ms && Math.abs(last.at - prev.at) < 10000) {
                            // Chrono FFHG recule → ignorer et garder le chrono local
                            liveClock.ms = prev.ms + (last.at - prev.at);
                            liveClock.at = last.at;
                            liveClockSource = 'local';
                        }
                    }


                    // v2.25 : NORMALISATION du chrono (recalage périodique demandé) — la valeur lissée
                    // (liveClock : avance locale entre deux relevés) devient la vérité affichée ET la base
                    // des chips de tiers ; le flux brut ne fait plus sauter le chrono à chaque relevé.
                    try {
                        let msF = liveClock ? (liveClock.run ? (liveClock.ms + (Date.now() - liveClock.at)) : liveClock.ms) : (st.ms || 0);
                        // pause probable non signalée par le flux (fin de tiers floue) → on fige et on aligne sur la borne du tiers
                        if (!st.paused && livePausePlausible({ paused: true, ms: st.ms })) {
                            const borne = Math.min(3, Math.max(1, Math.ceil((st.evtMax || 0) / 1200))) * 1200 * 1000;
                            msF = Math.min(borne, Math.max(st.ms || 0, borne === 1200000 ? (st.ms || 0) : borne));
                            if (liveClock) { liveClock.run = false; liveClock.ms = msF; liveClock.at = Date.now(); }
                        }
                        if ((st.evtMax || 0) * 1000 > msF) msF = st.evtMax * 1000; // vérité terrain : un événement daté à 25 min prouve qu'au moins 25 min ont été jouées
                        if (!st.finished) {
                            st.ms = msF;
                            st.period = st.tab || st.isOvertime ? 4 : Math.max(1, Math.min(3, Math.floor(msF / 1200000) + 1));
                        }
                    } catch (eC2) {}
                    if (chronoEl) chronoEl.textContent = st.tab ? '—' : liveMmss(st.ms / 1000);
                    // les chips (tiers entouré) sont recalculées APRÈS recalage, avec le chrono lissé
                    try { st._chipCur = 0; if (!st.finished) document.getElementById('live-periods').innerHTML = livePeriodsFrom(st).chips; } catch (eL3) {}


                    // v2.25 : Indicateur visuel du statut du chrono
                    let chronoStatusEl = document.getElementById('live-chrono-status');
                    if (!chronoStatusEl) {
                        chronoStatusEl = document.createElement('span');
                        chronoStatusEl.id = 'live-chrono-status';
                        chronoStatusEl.className = 'text-[10px] ml-2';
                        chronoEl.parentNode.appendChild(chronoStatusEl);
                    }
                    const statusIcons = { 'ffhg': '✓', 'local': '⏱️', 'sync': '↻', 'engagement': '▶️', 'init': '⏳', 'reset': '🔄' };
                    const statusColors = { 'ffhg': 'text-green-500', 'local': 'text-amber-500', 'sync': 'text-blue-500', 'engagement': 'text-purple-500', 'init': 'text-gray-400', 'reset': 'text-red-500' };
                    chronoStatusEl.textContent = statusIcons[liveClockSource] || '❓';
                    chronoStatusEl.className = `text-[10px] ml-2 ${statusColors[liveClockSource] || 'text-gray-400'}`;
                    chronoStatusEl.title = `Source: ${liveClockSource} | Début: ${liveMatchStartTime ? new Date(liveMatchStartTime).toLocaleTimeString() : 'N/A'}`;
                    
                    const btnSaveLive = document.getElementById('live-save-result');
                    if (btnSaveLive) btnSaveLive.style.display = st.finished ? '' : 'none';
                    const mySide = liveIsMyTeam(st.homeName) ? 'home' : (liveIsMyTeam(st.awayName) ? 'away' : '');
                    if (liveFirstPoll) {
                        st.events.forEach(ev => { liveSeen.events.add(ev.id); if (ev.type === 'BUT') liveSeen.goals.add(ev.id); });
                        liveSeen.wasPaused = st.paused ? livePausePlausible(st) : false;
                        liveSeen.started = st.events.length > 0;
                        liveSeen.maxTemps = st.evtMax || 0; // v2.22 : les fins de tiers déjà franchies ne seront pas ré-annoncées
                        liveSeen.perEnded = new Set([1, 2, 3].filter(k => (st.evtMax || 0) >= k * 1200));
                        liveFirstPoll = false;
                        // RATTRAPAGE : on rejoue dans l'ordre tout ce qui s'est passé avant l'ouverture du site
                        const story = [];
                        if (st.events.length) story.push(liveAnimStart(st, true));
                        const synth = [];
                        const maxT = st.events.reduce((mx, ev) => Math.max(mx, ev.temps || 0), 0);
                        if (maxT >= 1200) synth.push({ t: 1200, make: () => liveAnimPeriod(st, 1, true) });
                        if (maxT >= 2400) synth.push({ t: 2400, make: () => liveAnimPeriod(st, 2, true) });
                        if (maxT >= 3600) synth.push({ t: 3600, make: () => liveAnimPeriod(st, 3, true) });
                        st.events.slice().sort((a, b) => (a.temps || 0) - (b.temps || 0)).forEach(ev => {
                            while (synth.length && synth[0].t <= (ev.temps || 0)) story.push(synth.shift().make());
                            if (ev.type === 'BUT') story.push(liveAnimGoal(st, ev, true));
                            else if (ev.type === 'SANCTION') story.push(liveAnimPen(st, ev, true));
                        });
                        while (synth.length) story.push(synth.shift().make());
                        if (st.isOvertime && !st.finished) story.push(liveAnimProl(st, true));
                        if (st.tab && !st.finished) story.push(liveAnimTab(st, true));
                        if (st.finished) story.push(liveAnimEnd(st, true));
                        story.filter(Boolean).slice(0, 30).forEach(it => { if (liveAnimEnabled(it.key)) { it.dur = Math.min(it.dur, 3000); liveAnimQ.push(it); } });
                        liveAnimPump();
                        document.getElementById('live-status-line').textContent = 'ℹ️ Premier relevé : ' + st.homeName + ' ' + st.homeScore + ' - ' + st.awayScore + ' ' + st.awayName + (liveAnimQ.length ? ' — ⏪ rattrapage des moments manqués en cours…' : '');
                        if (st.finished) { liveSaveReport(st); liveScoutHarvest(st); } // match déjà terminé à l'ouverture → on archive le rapport + récolte scouting
                    } else {
                        const nBefore = liveSeen.events.size;
                        let gotGoal = false;
                        st.events.filter(ev => ev.type === 'BUT' && !liveSeen.goals.has(ev.id)).forEach(ev => {
                            liveSeen.goals.add(ev.id); gotGoal = true;
                            const mine = mySide && ev.teamId === (mySide === 'home' ? st.homeId : st.awayId);
                            const otGoal = ev.temps > 3600; // but en prolongation
                            livePlay(mine ? 'goalTeam' : 'goalOpp', mine);
                            liveNotify(mine ? (otGoal ? '🚨 BUUUT en prolongation ' + liveMyTeamLabel() + ' !' : '🚨 BUUUT ' + liveMyTeamLabel() + ' !') : '😬 But pour ' + (ev.team || "l'adversaire"),
                                st.homeName + ' ' + st.homeScore + ' - ' + st.awayScore + ' ' + st.awayName + (ev.detail ? ' — ' + ev.detail : ''), 'goal-' + ev.id);
                            liveEnqueueAnim(liveAnimGoal(st, ev));
                            if (mine) { const c = document.getElementById('live-score-card'); c.classList.add('ring-4', 'ring-orange-500'); setTimeout(() => c.classList.remove('ring-4', 'ring-orange-500'), 2000); liveGoalPunch(st, ev); }
                        });



                        // v2.23 : CHAQUE tir est notifié IMMÉDIATEMENT (fini les regroupés à la fin du tiers) ;
                        // la carte animée reste réservée au dernier tir relevé, sautée si un but arrive dans le même relevé
                        const newShots = st.events.filter(ev => ev.type === 'TIR' && !liveSeen.events.has(ev.id));
                        newShots.forEach((ev, ix) => {
                            const shotMine = mySide && ev.teamId === (mySide === 'home' ? st.homeId : st.awayId);
                            const isLast = ix === newShots.length - 1;
                            if (isLast && liveAnimEnabled('shot') && !gotGoal) {
                                livePlay('shot', shotMine);
                                liveEnqueueAnim(liveAnimShot(st, ev));
                            } else {
                                livePlay('shot', shotMine);
                                liveNotify('🎯 Tir cadré', (ev.team || (shotMine ? liveMyTeamLabel() : '')) + (ev.time ? ' — ' + ev.time : '') + (ix < newShots.length - 1 ? ' + ' + (newShots.length - ix - 1) + ' autre(s)' : ''), 'tir-' + ev.id);
                            }
                        });
                        st.events.filter(ev => !liveSeen.events.has(ev.id)).forEach(ev => { liveSeen.events.add(ev.id); if (ev.type === 'SANCTION') liveEnqueueAnim(liveAnimPen(st, ev)); });



                        if (!liveSeen.started && st.events.length > 0) {
                            liveSeen.started = true;
                            livePlay('matchStart', true);
                            liveNotify("🥅 C'est parti !", st.homeName + ' - ' + st.awayName, 'live-start');
                            liveEnqueueAnim(liveAnimStart(st));
                        }
                        // v2.22 : fins de tiers détectées par les ÉVÉNEMENTS — dès que le temps du dernier
                        // événement franchit 20/40/60 min, le tiers est fini, même si le chrono du flux reste à 00:00.
                        const curMax = st.evtMax || 0, prevMax = liveSeen.maxTemps || 0;
                        if (!st.finished && !st.paused) {
                            for (let k = 1; k <= 3; k++) {
                                if (prevMax < k * 1200 && curMax >= k * 1200 && !liveSeen.perEnded.has(k)) {
                                    liveSeen.perEnded.add(k);
                                    livePlay('periodEnd', true);
                                    liveNotify('⏸ Fin du tiers-temps ' + k, st.homeName + ' ' + st.homeScore + ' - ' + st.awayScore + ' ' + st.awayName, 'live-per' + k);
                                    liveEnqueueAnim(liveAnimPeriod(st, k));
                                }
                            }
                        }
                        if (liveSeen.maxTemps < curMax) liveSeen.maxTemps = curMax;
                        if (liveSeen.wasPaused !== null) {
                            // v2.18 : garde anti-fausses fins de tiers — on ne déclenche que si le chrono est
                            // proche d'une vraie limite (20/40/60 min), sinon le flux peut annoncer « tiers 0 ».
                            const perK = Math.min(3, Math.max(1, Math.round(st.ms / 1200000)));
                            if (liveSeen.wasPaused === false && livePausePlausible(st) && !st.finished && !liveSeen.perEnded.has(perK)) {
                                liveSeen.perEnded.add(perK);
                                livePlay('periodEnd', true);
                                const finTxt = st.ms >= 3600000 ? 'Fin du temps réglementaire' : 'Fin du tiers-temps ' + Math.min(3, Math.round(st.ms / 1200000));
                                liveNotify('⏸ ' + finTxt, st.homeName + ' ' + st.homeScore + ' - ' + st.awayScore + ' ' + st.awayName + ' — vas-y, tire-la !', 'live-per');
                                liveEnqueueAnim(liveAnimPeriod(st, st.ms >= 3600000 ? 3 : Math.min(3, Math.round(st.ms / 1200000))));
                                liveEnqueueAnim(liveAnimStats(st)); // v2.18 : carte stats à la pause
                            } else if (liveSeen.wasPaused === true && !st.paused && !st.finished && liveSeen.started) {
                                livePlay('periodStart', true);
                                const nextP = Math.min(3, Math.round(st.ms / 1200000)) + 1;
                                // v2.22 : prolongation UNIQUEMENT si score égal — à 3-1 (ou tout score non nul)
                                // à la fin du temps réglementaire, une prolongation est impossible, le match est fini.
                                const otReal = nextP > 3 && st.homeScore === st.awayScore;
                                liveNotify(otReal ? '⚔️ Prolongation !' : '▶ Reprise', otReal ? 'On part en prolongation...' : 'Début du tiers-temps ' + Math.min(nextP, 3), 'live-res');
                                if (otReal) liveEnqueueAnim(liveAnimProl(st));
                                else liveEnqueueAnim(liveAnimReprise(st, Math.min(nextP, 3)));
                            }
                        }
                        liveSeen.wasPaused = st.paused ? livePausePlausible(st) : false; // v2.18 : pauses implausibles ignorées (anti-spam reprise)
                        if (st.finished && !liveSeen.finished) {
                            liveSeen.finished = true;
                            const won = mySide ? (mySide === 'home' ? st.homeScore > st.awayScore : st.awayScore > st.homeScore) : null;
                            const mvpEnd = (st.mvps && st.mvps.length) ? ' — ⭐ ' + st.mvps.map(x => x.name).join(' & ') : '';
                            if (won === true) { livePlay('win', true); liveNotify('🏆 VICTOIRE ' + (liveFollowTeam ? 'de ' + liveMyTeamLabel() : 'des Lynx') + ' !', st.homeName + ' ' + st.homeScore + ' - ' + st.awayScore + ' ' + st.awayName + mvpEnd, 'live-end'); }
                            else if (won === false) { livePlay('loss', false); liveNotify('💔 Défaite...', st.homeName + ' ' + st.homeScore + ' - ' + st.awayScore + ' ' + st.awayName + mvpEnd, 'live-end'); }
                            else { livePlay('periodEnd', true); liveNotify('🏁 Match terminé', st.homeName + ' ' + st.homeScore + ' - ' + st.awayScore + ' ' + st.awayName + mvpEnd, 'live-end'); }
                            liveEnqueueAnim(liveAnimEnd(st));
                            liveSaveReport(st); liveScoutHarvest(st); // archivage complet du déroulé en base + récolte scouting
                        }
                        if (liveSeen.events.size > nBefore) { liveSaveReport(st); liveFastUntil = Date.now() + 90000; } // sauvegarde au fil du match + v2.18 : action détectée → poll rapide 90 s (un tir cadré appelle souvent un but dans la foulée)
                    }
                    if (livePrev && !livePrev.isOvertime && st.isOvertime && !st.paused && !st.finished && !liveSeen.wasPaused) liveEnqueueAnim(liveAnimProl(st));
                    if (livePrev && !livePrev.tab && st.tab && !st.finished && !liveSeen.wasPaused) liveEnqueueAnim(liveAnimTab(st));
                    const live = st.finished ? '🏁 Match terminé' : st.paused ? (livePausePlausible(st) ? (st.ms >= 3600000 ? '⏸ Fin du temps réglementaire' : '⏸ Pause — fin du tiers-temps ' + Math.min(3, Math.round(st.ms / 1200000))) : '⏸ Pause (chrono indisponible)') : st.tab ? '⚔️ TIRS AU BUT en cours' : st.isOvertime ? '🔴 PROLONGATION — chrono ' + st.chronoTxt : '🔴 T' + Math.min(st.period, 3) + ' en cours — chrono ' + st.chronoTxt;
                    // v2.22 : gardien sorti (filet vide) signalé dans la ligne d'état
                    const gkOutSide = (st.gkOut && st.gkOut[st.homeId]) ? st.homeName : ((st.gkOut && st.gkOut[st.awayId]) ? st.awayName : null);
                    document.getElementById('live-status-line').textContent = live + (gkOutSide ? ' — 🥅 Gardien de ' + xmlEsc(gkOutSide) + ' sorti !' : '') + ' — ' + new Date().toLocaleTimeString();
                    liveRender(st);
                    livePrev = st;
                    liveChecking = false;
                }).catch(e => {
                    liveChecking = false;
                    liveErrCount++;
                    document.getElementById('live-status-line').textContent = '❌ Erreur (' + liveErrCount + ') : ' + (e && e.message ? e.message : e) + ' — nouvelle tentative dans 20 s.';
                });
            }
            function liveConnectWs(id) {
                try {
                    liveWs = new WebSocket('wss://hockeynet.fr:443/app/gjueanetyvxwlom7o1hdprod?protocol=7&client=js&version=7.0.3&flash=false');
                    liveWs.onopen = () => {
                        ['rencontre.' + id, 'rencontres.' + id, 'live-rencontre.' + id, 'sportif-rencontre.' + id, 'rencontre-' + id, 'match.' + id].forEach(ch => {
                            try { liveWs.send(JSON.stringify({ event: 'pusher:subscribe', data: { auth: '', channel: ch } })); } catch (err) {}
                        });
                    };
                    liveWs.onmessage = () => {
                        const n = Date.now();
                        if (n - liveWsPinged > 4000 && liveTimer) { liveWsPinged = n; liveCheck(); }
                    };
                    liveWs.onclose = () => {};
                    liveWs.onerror = () => {};
                } catch (err) {}
            }
            const btnDetect = document.getElementById('live-btn-detect');
            if (btnDetect) btnDetect.onclick = () => liveAutoDetect();
            const liveTeamInp = document.getElementById('live-follow-team');
            if (liveTeamInp) {
                liveTeamInp.value = liveFollowTeam || '';
                liveTeamInp.oninput = () => { liveFollowTeam = liveTeamInp.value.trim(); try { localStorage.setItem('lynx_live_team', liveFollowTeam); } catch (e) {} };
            }
            // v2.18 : Revivre un match — bouton de rejeu d'un rapport archivé
            const repBtn = document.getElementById('live-replay-btn');
            if (repBtn) repBtn.onclick = async () => {
                const sel = document.getElementById('live-replay-select');
                let reps = window._liveReplayReps || [];
                // v2.22 : la liste est maintenant rafraîchie à la volée — un match enregistré en direct
                // est rejouable immédiatement, sans recharger la page
                if (!reps.length || (sel && !sel.options.length)) { await populateLiveReplay(); reps = window._liveReplayReps || []; }
                const r = sel && reps[Number(sel.value)];
                if (!r) { appAlert("Choisis d'abord un match dans la liste."); return; }
                replayMatchReport(r);
            };
            populateLiveReplay();
            try { loadLiveReportIds(); } catch (e) {} // v2.22 : ids des déroulés archivés → badges 🎬 du calendrier
            populateFixRep();
            if (!liveDetectTried) { liveDetectTried = true; setTimeout(() => { const li0 = document.getElementById('live-match-url'); if (li0 && !li0.value.trim()) liveAutoDetect().catch(() => {}); }, 3000); }
            // ---- v2.13 : mode patinoire — écran allumé pendant le direct (Screen Wake Lock) ----
            let liveWakeLock = null, liveWakeOn = false;
            try { liveWakeOn = localStorage.getItem('lynx_wake_lock') === '1'; } catch (e) {}
            async function liveWakeApply() {
                const on = liveWakeOn && document.visibilityState === 'visible';
                const wbtn = document.getElementById('live-wake-btn');
                try {
                    if (on && !liveWakeLock && navigator.wakeLock) {
                        liveWakeLock = await navigator.wakeLock.request('screen');
                        liveWakeLock.addEventListener('release', () => { liveWakeLock = null; });
                    } else if (!on && liveWakeLock) { try { await liveWakeLock.release(); } catch (e) {} liveWakeLock = null; }
                } catch (e) { liveWakeLock = null; }
                if (wbtn) {
                    wbtn.classList.toggle('bg-amber-100', on);
                    wbtn.classList.toggle('dark:bg-amber-900/40', on);
                    wbtn.classList.toggle('border-amber-500', on);
                    wbtn.classList.toggle('text-amber-800', on);
                    wbtn.textContent = on ? '☀️ Écran allumé ✓' : '☀️ Écran allumé';
                }
            }
            const wakeBtn = document.getElementById('live-wake-btn');
            if (wakeBtn) wakeBtn.onclick = async () => {
                liveWakeOn = !liveWakeOn;
                try { localStorage.setItem('lynx_wake_lock', liveWakeOn ? '1' : '0'); } catch (e) {}
                await liveWakeApply();
                const stl = document.getElementById('live-status-line');
                if (stl && liveWakeOn) stl.textContent = '☀️ Mode patinoire : l\'écran restera allumé pendant que la page est ouverte' + (navigator.wakeLock ? '' : ' — non pris en charge par ce navigateur');
            };
            document.addEventListener('visibilitychange', () => { liveWakeApply(); if (document.visibilityState === 'visible' && liveTimer && Date.now() - liveLastPoll > 15000) { try { liveCheck(); } catch (e) {} } }); // v2.22 : relevé immédiat au retour sur l'app — la fin de match est visible tout de suite
            liveWakeApply();
            document.getElementById('live-btn-start').onclick = async () => {
                const id = liveMatchNum(document.getElementById('live-match-url').value);
                if (!id) { appAlert('Mets le numéro du match FFHG (ex : 82022) ou son URL complète.'); return; }
                if (Notification.permission === 'default') { try { await Notification.requestPermission(); } catch (err) {} }
                liveSaveSettings();
                // v2.22 : la FFHG ne clôture pas toujours un match tout de suite (MVP saisis après coup) —
                // le flux peut ne JAMAIS passer est_terminee. On vérifie la liste officielle : un match
                // d'AVANT aujourd'hui marqué « terminé » (etat = T) est considéré terminé dès le départ.
                liveFfhgDone = false; liveFfhgVp = '';
                ffhgSeasonRows().then(rows => {
                    const row0 = rows.find(x => String(x.id) === String(id));
                    const rd0 = row0 && row0.date ? new Date(row0.date).getTime() : 0;
                    liveFfhgVp = (row0 && row0.vp) ? String(row0.vp) : ''; // v2.22 : victoire_par (PRL/TAB) = la prolongation a vraiment eu lieu
                    if (row0 && row0.done && rd0 && rd0 < new Date().setHours(0, 0, 0, 0)) {
                        liveFfhgDone = true;
                        [400, 1500, 3000, 6000].forEach(d => setTimeout(() => { try { liveCheck(); } catch (e) {} }, d));
                    }
                }).catch(() => {});
                liveFirstPoll = true; livePrev = null; liveErrCount = 0;
                liveSeen = { goals: new Set(), events: new Set(), started: false, wasPaused: null, finished: false, maxTemps: 0, perEnded: new Set() }; // v2.22 : maxTemps/perEnded réinitialisés (leur absence faisait planter chaque relevé dès 20 min de jeu → plus aucun archivage)
                livePunchlines.length = 0;
                document.getElementById('live-btn-start').style.display = 'none';
                document.getElementById('live-btn-stop').style.display = '';
                document.getElementById('live-status-line').textContent = '⏳ Premier relevé en cours...';
                liveConnectWs(id);
                liveCheck();
                // v2.22 : chrono local — avance d'une seconde à l'autre entre les relevés, recalibré à chaque poll,
                // plafonné à la fin du tiers en cours (le chrono du flux peut rester bloqué ou reculer).
                if (liveClockTimer) clearInterval(liveClockTimer);
                liveClockTimer = setInterval(() => {
                    const el = document.getElementById('live-chrono');
                    if (!el || !liveClock || !liveClock.run) return;
                    
                    // v2.25 : Calcul du chrono local avec plafonnage par tiers
                    let msC = liveClock.ms + (Date.now() - liveClock.at);
                    
                    // Plafonner à la fin du tiers en cours (sauf en prolongation)
                    if (!liveClock.ot) {
                        const currentPeriod = Math.floor(liveClock.ms / 1200000);
                        const periodEndMs = (currentPeriod + 1) * 1200000;
                        msC = Math.min(msC, periodEndMs);
                        
                        // Si on atteint la fin du tiers, forcer une vérification
                        if (msC >= periodEndMs - 1000) {
                            liveClockSource = 'sync';
                        }
                    }
                    
                    el.textContent = liveMmss(msC / 1000);

                    // v2.25 : les chips de tiers (entourage) suivent le chrono local entre les relevés —
                    // fini le tiers entouré qui n'avance jamais alors que le chrono tourne
                    try {
                        if (livePrev && !livePrev.finished && !liveClock.ot) {
                            const curC = msC < 1200000 ? 1 : (msC < 2400000 ? 2 : 3);
                            if (curC !== (livePrev._chipCur || 0)) {
                                livePrev._chipCur = curC;
                                livePrev.ms = msC;
                                const pe = document.getElementById('live-periods');
                                if (pe) pe.innerHTML = livePeriodsFrom(livePrev).chips;
                            }
                        }
                    } catch (eTT) {}
                    
                    // v2.25 : Mettre à jour l'indicateur en temps réel
                    const statusEl = document.getElementById('live-chrono-status');
                    if (statusEl) {
                        const statusIcons = { 'ffhg': '✓', 'local': '⏱️', 'sync': '↻', 'engagement': '▶️', 'init': '⏳', 'reset': '🔄' };
                        const statusColors = { 'ffhg': 'text-green-500', 'local': 'text-amber-500', 'sync': 'text-blue-500', 'engagement': 'text-purple-500', 'init': 'text-gray-400', 'reset': 'text-red-500' };
                        statusEl.textContent = statusIcons[liveClockSource] || '❓';
                        statusEl.className = `text-[10px] ml-2 ${statusColors[liveClockSource] || 'text-gray-400'}`;
                    }
                }, 1000);;
                // v2.18 : poll adaptatif — horloge de 5 s : au repos un relevé toutes les 20 s, mais toutes
                // les 5 s pendant 90 s après une action (tir cadré → rebond probable) : le but suit le tir de près.
                liveTimer = setInterval(() => { if (document.visibilityState !== 'visible') return; if (Date.now() < liveFastUntil) return liveCheck(); if (Date.now() < liveSlowUntil) return; if (Date.now() - liveLastPoll >= 20000) liveCheck(); }, 5000); // v2.62 : pendant une pause de tiers-temps, relevé toutes les 2 min (rien ne peut arriver, le panneau reste affiché) ; reprise détectée en ≤ 2 min
            };
            document.getElementById('live-btn-stop').onclick = () => {
                if (livePrev && livePrev.events && livePrev.events.length) liveSaveReport(livePrev); // on archive ce qu'on a vu même si le match n'est pas fini
                clearInterval(liveTimer); liveTimer = null;
                if (liveClockTimer) { clearInterval(liveClockTimer); liveClockTimer = null; } liveClock = null; // v2.22
                if (liveWs) { try { liveWs.close(); } catch (err) {} liveWs = null; }
                document.getElementById('live-btn-start').style.display = '';
                document.getElementById('live-btn-stop').style.display = 'none';
                document.getElementById('live-status-line').textContent = 'Surveillance arrêtée.';
            };
            document.getElementById('live-save-result').onclick = async () => {
                // v2.17 : l'enregistrement du résultat dans le calendrier est réservé à l'Admin déverrouillé
                if(!adminCanEdit()) { appAlert('🔒 Enregistrement du résultat réservé à l\'Admin — déverrouille l\'Admin.'); return; }
                const st = livePrev;
                if (!st || (!st.finished && !liveFfhgDone)) { appAlert('Le match doit être terminé pour enregistrer le résultat.'); return; }
                if (!st.finished && liveFfhgDone) st.finished = true; // v2.22 : terminé officiellement (liste FFHG) même si le flux n'est pas clôturé
                const btnSaveL = document.getElementById('live-save-result');
                if (btnSaveL && btnSaveL.dataset.busy === '1') return; // v2.22 : anti double-clic
                if (btnSaveL) { btnSaveL.dataset.busy = '1'; btnSaveL.disabled = true; }
                try {
                    // v2.22 : date fiable — sur un VIEUX match re-suivi, le flux live ne donne pas la date et
                    // l'enregistrement partait à la date du jour (doublon). On la récupère dans le cache FFHG
                    // par numéro de rencontre (l'ID de l'URL hockeyfrance.com/rencontre/NNNNN/).
                    const rn = liveMatchNum(document.getElementById('live-match-url').value);
                    if (rn && (!st.dateRencontre || !/(\d{2})[\/\-.](\d{2})[\/\-.](\d{4})/.test(String(st.dateRencontre)))) {
                        try { const row = (await ffhgSeasonRows()).find(x => String(x.id) === String(rn)); if (row && row.date) st.dateRencontre = new Date(row.date).toLocaleDateString('fr-FR'); } catch (e) {}
                    }
                    const { dIso, id } = liveResultId(st);
                    // v2.22 : ANTI-DOUBLON élargi — si le match existe déjà au calendrier (mêmes équipes à ±7 jours),
                    // on MET À JOUR ce match au lieu d'en créer un nouveau (les noms du flux diffèrent souvent du calendrier).
                    const sameName = (x, y) => { const nx = normalize(x || ''), ny = normalize(y || ''); return !!(nx && ny && (nx === ny || nx.includes(ny) || ny.includes(nx))); };
                    const exist = (allMatches || []).filter(m => m && m.season === activeSeason &&
                        (((sameName(m.homeTeam, st.homeName) && sameName(m.awayTeam, st.awayName)) || (sameName(m.homeTeam, st.awayName) && sameName(m.awayTeam, st.homeName)))) &&
                        m.date && Math.abs(new Date(m.date).getTime() - new Date(dIso).getTime()) <= 7 * 864e5)
                        .sort((a, b) => Math.abs(new Date(a.date).getTime() - new Date(dIso).getTime()) - Math.abs(new Date(b.date).getTime() - new Date(dIso).getTime()))[0];
                    const m = exist
                        ? { scoreHome: st.homeScore, scoreAway: st.awayScore, isProl: liveHadOvertime(st) }
                        : { date: dIso, season: activeSeason, poule: 'B', homeTeam: st.homeName, awayTeam: st.awayName, scoreHome: st.homeScore, scoreAway: st.awayScore, isProl: liveHadOvertime(st), type: 'Saison' };
                    await setDoc(doc(db, `${basePath}/calendar/${exist ? exist.id : id}`), m, { merge: true });
                    const repOk = await liveSaveReport(st); // même identifiant → le rapport live est rattaché au match du calendrier
                    // v2.22 : UN SEUL message — deux alertes créées d'affilée partageaient le même id de bouton
                    // OK, la seconde (celle visible) n'avait aucun gestionnaire → OK inclicable, écran bloqué.
                    appAlert((exist ? '✅ Résultat enregistré : le match EXISTANT du calendrier a été mis à jour (aucun doublon créé).' : '✅ Résultat enregistré dans le calendrier ! Article publié dès que les données sont complètes (stats joueurs), au plus tard 48h.') + (repOk ? '' : '\n\n⚠️ Le rapport live (déroulé) n\'a pas pu être écrit en base — ' + (window._liveSaveErr ? 'cause signalée : ' + String(window._liveSaveErr).slice(0, 160) : 'vérifie ta connexion et réessaie.')));
                    lastResultCheck = 0; setTimeout(() => { try { autoResultCheck(); } catch(e) { console.warn('article auto live', e); } }, 6000);
                    populateLiveReplay(); // v2.22 : la liste « Revivre un match » est rafraîchie tout de suite
                } catch (e) { console.warn('save live result', e); appAlert('Enregistrement impossible : ' + (e && e.message ? e.message : 'erreur')); }
                finally { if (btnSaveL) { btnSaveL.dataset.busy = '0'; btnSaveL.disabled = false; } }
            };
            // ---- v2.22 : récupération automatique des résultats FFHG ----
            // L'interface JSON officielle (get_rencontres, celle des pages hockeyfrance.com) donne toute la saison :
            // scores, horaires, prolongation (PRL) / tirs au but (TAB). On remplit le calendrier de la SAISON
            // COURANTE uniquement, sans jamais écraser un score saisi différent (divergences signalées), et on
            // archive le déroulé (buteurs, assists, pénalités, MVP) des matchs récents sans rapport.
            async function ffhgSyncResults(opts) {
                const silent = !!(opts && opts.silent);
                const out = { filled: 0, diverge: [], reports: 0, created: 0, err: null };
                try {
                    // v2.41 : récupération FORCÉE — ce bouton sert justement à rafraîchir, inutile de relire
                    // un cache qui peut être tronqué (c'était « numéro introuvable » à tort côté collecte ciblée)
                    const rows = await ffhgSeasonRows(true);
                    const now = Date.now();
                    const sameName = (x, y) => { const nx = normalize(x || ''), ny = normalize(y || ''); return !!(nx && ny && (nx === ny || nx.includes(ny) || ny.includes(nx))); };
                    for (const r of rows) {
                        if (r.gh == null || r.ga == null || !r.done) continue;
                        const rd = new Date(r.date).getTime();
                        if (!isFinite(rd) || rd > now + 864e5 || rd < now - 120 * 864e5) continue; // garde-fou saisons : la saison en cours seulement
                        // v2.22 : appariement d'abord par n° FFHG stocké sur le match (exact, sans ambiguïté de noms),
                        // puis repli sur les noms + date ; chaque correspondance trouvée mémorise son n° pour la fois suivante.
                        let cand = (allMatches || []).find(m => m && m.season === activeSeason && String(m.ffhgId || '') === String(r.id));
                        if (!cand) {
                            cand = (allMatches || []).filter(m => m && m.season === activeSeason && (!m.type || m.type === 'Saison') && m.homeTeam && m.awayTeam
                                && ((sameName(m.homeTeam, r.home) && sameName(m.awayTeam, r.away)) || (sameName(m.homeTeam, r.away) && sameName(m.awayTeam, r.home))))
                                .sort((a, b) => Math.abs(new Date(a.date).getTime() - rd) - Math.abs(new Date(b.date).getTime() - rd))[0];
                            if (cand && !cand.ffhgId) {
                                try { await setDoc(doc(db, `${basePath}/calendar/${cand.id}`), { ffhgId: r.id }, { merge: true }); } catch (e) {}
                                cand.ffhgId = r.id;
                            }
                        }
                        if (!cand || Math.abs(new Date(cand.date).getTime() - rd) > 7 * 864e5) {
                            // v2.22 : match absent du calendrier (import incomplet, effacement…) → recréé depuis le flux officiel,
                            // avec un id DÉTERMINISTE (ffhg-<n° rencontre>) : relancer ne crée jamais de doublon. D1 uniquement.
                            if (r.div === 'D1' && r.id) {
                                const nid = 'ffhg-' + r.id;
                                try {
                                    await setDoc(doc(db, `${basePath}/calendar/${nid}`), { season: activeSeason, type: 'Saison', homeTeam: r.homeFull || r.home, awayTeam: r.awayFull || r.away, date: new Date(r.date).toISOString(), scoreHome: r.gh, scoreAway: r.ga, isProl: r.vp === 'PRL' || r.vp === 'TAB', venue: '', note: '', ffhgId: r.id });
                                    out.created++;
                                } catch (e) {}
                            }
                            continue;
                        }
                        const same = sameName(cand.homeTeam, r.home) && !sameName(cand.homeTeam, r.away);
                        const gh = same ? r.gh : r.ga, ga = same ? r.ga : r.gh;
                        const patch = {};
                        if (cand.scoreHome == null || cand.scoreAway == null) {
                            patch.scoreHome = gh; patch.scoreAway = ga;
                            patch.isProl = r.vp === 'PRL' || r.vp === 'TAB';
                            out.filled++;
                        } else if (Number(cand.scoreHome) !== gh || Number(cand.scoreAway) !== ga) {
                            out.diverge.push(cand.homeTeam + ' ' + cand.scoreHome + '-' + cand.scoreAway + ' ' + cand.awayTeam + ' (FFHG : ' + gh + '-' + ga + ')');
                            continue;
                        }
                        if (/T23:00:00|T00:00:00/.test(String(cand.date)) && r.date) patch.date = new Date(r.date).toISOString(); // vraie heure du flux
                        if (Object.keys(patch).length) { await setDoc(doc(db, `${basePath}/calendar/${cand.id}`), patch, { merge: true }); Object.assign(cand, patch); }
                    }
                    // v2.22 : archivage rétroactif par tranches — 3 matchs par passage en auto quotidien, 8 en manuel
                    out.reports = await ffhgArchiveReports(silent ? 3 : 8);
                } catch (e) { out.err = e && e.message ? e.message : String(e); }
                // v2.22 : les déroulés nouvellement archivés doivent se voir IMMÉDIATEMENT — caches stats invalidés + rafraîchissement
                try { _pstatsCache = { t: 0, v: null }; } catch (e) {}
                try { _stCache = { t: 0, v: null }; } catch (e) {}
                try { scheduleUI(); } catch (e) {}
                if (!silent) {
                    if (out.err) appAlert('❌ Récupération impossible : ' + out.err);
                    else appAlert('🔄 Récupération FFHG terminée.\n\n✅ ' + out.filled + ' résultat(s) ajouté(s) au calendrier\n🆕 ' + out.created + ' match(s) manquant(s) recréé(s)\n🎬 ' + out.reports + ' déroulé(s) archivé(s) (la base se complète par tranches à chaque clic — toute la saison est balayée)' + (out.diverge.length ? '\n\n⚠️ Divergences (score saisi ≠ FFHG — RIEN modifié, à vérifier) :\n' + out.diverge.join('\n') : ''));
                }
                return out;
            }
            async function ffhgArchiveReports(maxN) {
                let n = 0;
                try {
                    const have = new Set((await dbFetchCol('live-reports')).map(d => d.id));
                    // v2.22 : garde partagée (id rencontre → 1) — un match déjà récupéré une fois n'est plus re-fetch,
                    // ce qui permet de balayer TOUTE la saison par petites tranches sans exploser le quota de requêtes.
                    let doneMap = {};
                    try { doneMap = JSON.parse(localStorage.getItem('lynx_ffhg_retro_done') || '{}') || {}; } catch (e) { doneMap = {}; }
                    const rows = await ffhgSeasonRows();
                    const now = Date.now();
                    for (const r of rows) {
                        if (n >= maxN) break;
                        if (!r.done || r.gh == null || !r.id) continue;
                        if (doneMap[String(r.id)]) continue; // déjà récupéré une fois
                        const t = new Date(r.date).getTime();
                        if (!isFinite(t) || t > now || t < now - 120 * 864e5) continue; // v2.22 : toute la saison en cours (avant : 10 jours)
                        let raw = null;
                        try { raw = await liveFetchText('https://www.hockeyfrance.com/competitions/wp-admin/admin-ajax.php?action=live_rencontre_maj&rencontre_id=' + r.id); } catch (e) { continue; }
                        if (!raw) continue;
                        let data = null; try { data = JSON.parse(raw); } catch (e) { continue; }
                        if (!data || !Array.isArray(data.scores)) continue;
                        const st = liveParse(data, raw);
                        if (!st) continue;
                        // v2.22 : la liste officielle dit « terminé » (etat = T) même quand le flux n'est
                        // jamais clôturé (MVP saisis après coup) — elle fait foi sur la fin du match.
                        if (!st.finished && r.done) st.finished = true;
                        if (!st.finished) continue;
                        st.dateRencontre = new Date(t).toLocaleDateString('fr-FR');
                        const rid = liveResultId(st).id;
                        if (have.has(rid)) { doneMap[String(r.id)] = 1; continue; } // déjà archivé (suivi en direct)
                        await liveSaveReport(st); // buteurs, assists, pénalités, MVP, tiers — la base live se remplit toute seule
                        try { liveScoutHarvest(st); } catch (e) {}
                        doneMap[String(r.id)] = 1;
                        try { localStorage.setItem('lynx_ffhg_retro_done', JSON.stringify(doneMap)); } catch (e) {}
                        n++;
                    }
                    try { localStorage.setItem('lynx_ffhg_retro_done', JSON.stringify(doneMap)); } catch (e) {}
                } catch (e) {}
                return n;
            }
            // v2.18 : réparation d'un rapport live (inversion domicile/extérieur du flux, « ap » erroné)
            const btnFixRepSwap = document.getElementById('btn-fixrep-swap');
            if (btnFixRepSwap) btnFixRepSwap.onclick = async () => {
                if (!adminCanEdit()) { appAlert('🔒 Réservé à l\'Admin déverrouillé.'); return; }
                const d = fixRepSel(); if (!d) { appAlert('Choisis d\'abord un rapport dans la liste.'); return; }
                const r = d.data;
                try {
                    const perP = Array.isArray(r.perP) ? [r.perP[1] || 0, r.perP[0] || 0] : r.perP;
                    const patch = { homeTeam: r.awayTeam, awayTeam: r.homeTeam, scoreHome: r.scoreAway, scoreAway: r.scoreHome,
                        perT: (r.perT || []).map(p => Array.isArray(p) ? [p[1], p[0]] : String(p).split('-').reverse().join('-')), perP,
                        shotsH: r.shotsA, shotsA: r.shotsH,
                        events: (r.events || []).map(ev => Object.assign({}, ev, { side: ev.side === 'H' ? 'A' : ev.side === 'A' ? 'H' : ev.side })),
                        mvps: (r.mvps || []).map(m => String(m).split(r.homeTeam).join('\u0001').split(r.awayTeam).join(r.homeTeam).split('\u0001').join(r.awayTeam)) };
                    await setDoc(doc(db, `${basePath}/live-reports/${d.id}`), patch, { merge: true });
                    await fixRepUpdateCal(d.id, { homeTeam: r.awayTeam, awayTeam: r.homeTeam, scoreHome: r.scoreAway, scoreAway: r.scoreHome });
                    appAlert('✅ Rapport réordonné : ' + patch.homeTeam + ' (domicile) ' + (Number(patch.scoreHome) || 0) + '-' + (Number(patch.scoreAway) || 0) + ' ' + patch.awayTeam + ' (extérieur).');
                    populateFixRep();
                } catch (e) { appAlert('Impossible : ' + (e && e.message ? e.message : 'erreur')); }
            };
            const btnFixRepProl = document.getElementById('btn-fixrep-prol');
            if (btnFixRepProl) btnFixRepProl.onclick = async () => {
                if (!adminCanEdit()) { appAlert('🔒 Réservé à l\'Admin déverrouillé.'); return; }
                const d = fixRepSel(); if (!d) { appAlert('Choisis d\'abord un rapport dans la liste.'); return; }
                const r = d.data;
                const perP = Array.isArray(r.perP) ? r.perP : [0, 0];
                const isProl = (r.events || []).some(ev => ev.ty === 'BUT' && (ev.t || 0) > 3600) || (perP[0] + perP[1]) > 0;
                try {
                    await setDoc(doc(db, `${basePath}/live-reports/${d.id}`), { isProl }, { merge: true });
                    await fixRepUpdateCal(d.id, { isProl });
                    appAlert(isProl ? '✅ Rapport marqué « après prolongation ».' : '✅ Prolongation retirée : résultat en temps réglementaire.');
                    populateFixRep();
                } catch (e) { appAlert('Impossible : ' + (e && e.message ? e.message : 'erreur')); }
            };
            const btnFixRepDel = document.getElementById('btn-fixrep-del');
            if (btnFixRepDel) btnFixRepDel.onclick = async () => {
                if (!adminCanEdit()) { appAlert('🔒 Réservé à l\'Admin déverrouillé.'); return; }
                const d = fixRepSel(); if (!d) { appAlert('Choisis d\'abord un rapport dans la liste.'); return; }
                if (!confirm('Supprimer ce rapport live ?')) return;
                try { await deleteDoc(doc(db, `${basePath}/live-reports/${d.id}`)); appAlert('🗑️ Rapport supprimé.'); populateFixRep(); } catch (e) { appAlert('Impossible : ' + (e && e.message ? e.message : 'erreur')); }
            };
            // v2.18 : punchlines maison
            const btnPunch = document.getElementById('btn-save-punchlines');
            if (btnPunch) btnPunch.onclick = async () => {
                if (!adminCanEdit()) { appAlert('🔒 Réservé à l\'Admin déverrouillé.'); return; }
                const list = (document.getElementById('custom-punchlines').value || '').split('\n').map(s => s.trim()).filter(Boolean);
                customPunchlines = list;
                try { await setDoc(doc(db, `${basePath}/settings/general`), { customPunchlines: list }, { merge: true }); appAlert(list.length ? '✅ ' + list.length + ' punchline(s) maison enregistrée(s) — elles remplacent l\'IA sur chaque but.' : '✅ Liste vidée — retour aux punchlines IA.'); } catch (e) { appAlert('Impossible : ' + (e && e.message ? e.message : 'erreur')); }
            };
            document.getElementById('live-volume').oninput = (e) => { liveAudio.volume = Number(e.target.value); liveSaveSettings(); };
            document.getElementById('live-mute').onclick = (e) => { const m = e.currentTarget; m.textContent = m.textContent === '🔊' ? '🔇' : '🔊'; liveSaveSettings(); };
            document.querySelectorAll('.live-chip').forEach(ch => ch.onclick = () => {
                document.querySelectorAll('.live-chip').forEach(x => x.classList.remove('btn-primary'));
                ch.classList.add('btn-primary');
                liveFilter = ch.dataset.f;
                if (livePrev) liveRender(livePrev);
            });
            document.querySelectorAll('.live-sound').forEach(inp => inp.addEventListener('change', liveSaveSettings));
            document.querySelectorAll('.live-anim').forEach(inp => inp.addEventListener('change', liveSaveSettings));
            const btnTestAnim = document.getElementById('live-test-anim');
            if (btnTestAnim) btnTestAnim.onclick = () => {
                liveAnimQ.length = 0;
                liveAnimQ.push(liveAnimGoal({ homeName: 'Lynx de Valence', awayName: 'Adversaire FC', homeId: 1, awayId: 2, homeScore: 2, awayScore: 1, events: [] }, { teamId: 1, time: '32:15', detail: 'N° 17 — Superbe frappe des Lynx (assist. N° 9)', temps: 1935 }));
                liveAnimPump();
            };
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState !== 'visible') return;
                liveAnimPump();
                // v2.18 : au réveil du téléphone / retour sur l'app, relevé immédiat au lieu d'attendre le
                // prochain cycle (20 s) — les moments manqués (buts, fins de tiers) sont rattrapés d'un coup.
                if (liveTimer && livePrev && !livePrev.finished) liveCheck();
            });
            document.querySelectorAll('.live-test').forEach(btn => btn.onclick = () => {
                const key = btn.parentElement.querySelector('input').dataset.key;
                livePlay(key, key !== 'goalOpp' && key !== 'loss');
            });
            document.getElementById('live-reset-sounds').onclick = () => {
                document.querySelectorAll('.live-sound').forEach(inp => inp.value = '');
                liveSaveSettings();
            };
            liveAudio.volume = 0.8;
            liveLoadSettings();
            // Config admin (push serveur) : numéro du match + alertes ON/OFF
            document.getElementById('btn-save-live-config').onclick = async () => {
                const num = liveMatchNum(document.getElementById('admin-live-match-id').value);
                const enabled = document.getElementById('chk-live-alerts').checked;
                const st = document.getElementById('live-config-status');
                try {
                    await setDoc(doc(db, `${basePath}/settings/general`), { liveMatchId: num ? String(num) : '', liveAlertsEnabled: enabled }, { merge: true });
                    st.textContent = '✅ Enregistré' + (num ? ' — match ' + num : '') + (enabled ? ', alertes ON' : ', alertes OFF');
                    st.className = 'text-xs text-emerald-600 mt-1';
                } catch (err) {
                    st.textContent = '❌ Erreur : ' + String(err).slice(0, 120);
                    st.className = 'text-xs text-red-500 mt-1';
                }
            };

            // ============ ADMIN : BASE DE DONNÉES (usage, sauvegarde, nettoyage) ============
            const DB_COLS = ['news', 'rss-items', 'calendar', 'ranking', 'roster', 'league-players', 'push-subs', 'user-predictions', 'live-reports', 'tickets', 'context', 'logos'];
            async function dbFetchCol(name) {
                const snap = await getDocs(collection(db, basePath + '/' + name));
                const out = [];
                snap.forEach(d => out.push({ id: d.id, data: d.data() }));
                return out;
            }
            function dbDocTime(data) {
                if (!data) return null;
                const v = data.pubDate || data.date || data.addedAt || data.createdAt || data.savedAt || data.fetchedAt;
                if (!v) return null;
                const t = new Date(v).getTime();
                return isNaN(t) ? null : t;
            }
            const btnDbUsage = document.getElementById('btn-db-usage');
            if (btnDbUsage) btnDbUsage.onclick = async () => {
                const el = document.getElementById('db-usage-list');
                if (!db || fbLoadFailed) { el.innerHTML = '<div class="text-red-500 font-bold">Base Firebase non disponible.</div>'; return; }
                el.innerHTML = '<div class="text-gray-400">⏳ Analyse des collections en cours...</div>';
                let total = 0; const rows = [];
                for (const c of DB_COLS) {
                    let n = 0, size = 0;
                    try { const docs = await dbFetchCol(c); n = docs.length; size = JSON.stringify(docs).length; } catch (e) {}
                    total += size;
                    rows.push({ c, n, kb: size / 1024 });
                }
                el.innerHTML = rows.map(r => '<div class="flex justify-between gap-2"><span class="font-bold truncate">' + r.c + '</span><span class="tabular-nums shrink-0">' + r.n + ' doc · ' + (r.kb >= 1024 ? (r.kb / 1024).toFixed(2) + ' Mo' : r.kb.toFixed(1) + ' Ko') + '</span></div>').join('') +
                    '<div class="border-t dark:border-gray-700 mt-1 pt-1 flex justify-between font-black"><span>TOTAL</span><span class="tabular-nums">' + (total / 1048576).toFixed(2) + ' Mo / 1 Go offert</span></div>';
            };
            const btnDbExport = document.getElementById('btn-db-export');
            if (btnDbExport) btnDbExport.onclick = async () => {
                if (!db || fbLoadFailed) { appAlert('Base Firebase non disponible.'); return; }
                btnDbExport.disabled = true; btnDbExport.textContent = '⏳ Préparation du fichier...';
                try {
                    const out = { app: 'Les Lynx de Valence - Hub', exportedAt: new Date().toISOString(), season: activeSeason, collections: {} };
                    for (const c of DB_COLS) { try { out.collections[c] = await dbFetchCol(c); } catch (e) { out.collections[c] = []; } }
                    try { out.collections['settings'] = await dbFetchCol('settings'); } catch (e) { out.collections['settings'] = []; }
                    const blob = new Blob([JSON.stringify(out)], { type: 'application/json' });
                    const link = document.createElement('a');
                    link.href = URL.createObjectURL(blob);
                    link.download = 'lynx-sauvegarde-' + new Date().toISOString().slice(0, 10) + '.json';
                    document.body.appendChild(link); link.click(); document.body.removeChild(link);
                    setTimeout(() => { try { URL.revokeObjectURL(link.href); } catch (err) {} }, 8000);
                    appAlert('✅ Sauvegarde JSON téléchargée ! Garde-la précieusement.');
                } catch (e) { appAlert('Export impossible : ' + (e && e.message ? e.message : 'erreur')); }
                btnDbExport.disabled = false; btnDbExport.textContent = '⬇️ Exporter tout en JSON';
            };
            const btnDbClean = document.getElementById('btn-db-clean');
            if (btnDbClean) btnDbClean.onclick = async () => {
                if (!db || fbLoadFailed) { appAlert('Base Firebase non disponible.'); return; }
                const status = document.getElementById('db-clean-status');
                const months = Number((document.getElementById('db-clean-age') || {}).value) || 6;
                const cutoff = Date.now() - months * 30.5 * 86400000;
                const sel = [['rss-items', 'chk-db-rss'], ['news', 'chk-db-news-auto'], ['user-predictions', 'chk-db-preds'], ['live-reports', 'chk-db-reports']].filter(p => { const c = document.getElementById(p[1]); return c && c.checked; });
                if (!sel.length) { status.textContent = '⚠️ Coche au moins une catégorie à nettoyer.'; return; }
                status.textContent = '⏳ Analyse des données...';
                const plan = []; let total = 0;
                for (const [col] of sel) {
                    try {
                        const docs = await dbFetchCol(col);
                        const old = docs.filter(d => {
                            if (col === 'news' && !(d.data && d.data.auto)) return false; // les news manuelles ne sont jamais supprimées
                            const t = dbDocTime(d.data);
                            return t != null && t < cutoff;
                        });
                        plan.push([col, old.map(d => d.id)]); total += old.length;
                    } catch (e) {}
                }
                if (!total) { status.textContent = '✅ Rien à nettoyer : aucune donnée de plus de ' + months + ' mois dans les catégories cochées.'; return; }
                appConfirm('Supprimer ' + total + ' documents de plus de ' + months + ' mois ? Conseil : fais d\'abord l\'export JSON, c\'est ta sauvegarde.', async () => {
                    status.textContent = '⏳ Suppression en cours...';
                    let done = 0;
                    for (const [col, ids] of plan) {
                        for (const id of ids) { try { await deleteDoc(doc(db, basePath + '/' + col + '/' + id)); done++; } catch (e) {} }
                    }
                    status.textContent = '✅ ' + done + ' documents supprimés. Base allégée !';
                });
            };

            // ============ NEW: AUTO RSS REFRESH ============
            // La collecte automatique est faite côté serveur (Action GitHub, toutes les heures).
            // Ici on ne rafraîchit QUE si admin (déverrouillé) pour ne pas marteler les proxys gratuits
            // avec un visiteur sur chaque onglet ouvert.
            const rssAutoOk = () => !adminPassHash || adminUnlocked();
            setTimeout(() => { try { if (rssAutoOk()) refreshRss(false); } catch(e) { console.warn('RSS init error', e); } }, 2500);
            setInterval(() => { try { if (rssAutoOk()) refreshRss(false); } catch(e) {} }, 30 * 60 * 1000); // refresh RSS toutes les 30 min (admin seulement)
            // PRONOSTIC AUTO : publie l'article la veille du prochain match Lynx (déclencheur paresseux)
            setTimeout(() => { try { autoPreviewCheck(); } catch(e) { console.warn('preview check', e); } }, 8000);
            // ARTICLE RÉSULTAT AUTO : publication intelligente (stats complètes sinon 48h max) + RÉCAP MENSUEL auto
            setTimeout(() => { try { autoResultCheck(); autoMonthCheck(); } catch(e) { console.warn('result check', e); } }, 15000);
            setInterval(() => { try { autoResultCheck(); } catch(e) {} }, 10 * 60 * 1000); // re-vérifie toutes les 10 min
            setInterval(() => { try { autoMonthCheck(); } catch(e) {} }, 6 * 3600 * 1000); // récap mensuel : re-vérifie toutes les 6h

            let h2hHome = null, h2hAway = null;
            document.addEventListener('click', (e) => {
                if(e.target.classList.contains('open-h2h')) {
                    h2hHome = e.target.dataset.home; h2hAway = e.target.dataset.away;
                    const updateH2HContent = (filterType = 'season') => { document.getElementById('h2h-modal-content').innerHTML = `<div class="p-4 text-center text-gray-500 italic text-xs mb-2">Pour une analyse complète (Stats, Graphiques), utilisez l'onglet "Comparateur".</div>` + getComparisonHTML(h2hHome, h2hAway, filterType) + '<div id="h2h-radar"></div><div id="h2h-keys"></div>'; try { renderH2HRadar(h2hHome, h2hAway); } catch (e) {} try { renderH2HKeys(h2hHome, h2hAway); } catch (e) {} };
                    updateH2HContent('season'); toggleModal('h2h-modal', true);
                    document.getElementById('h2h-filter-season').onclick = () => updateH2HContent('season'); document.getElementById('h2h-filter-all').onclick = () => updateH2HContent('all');
                }
            });

            // (Formulaire « Pronos du public » supprimé : plus de saisie visiteur)
            
             // --- UPDATED CHAT BOT LOGIC (GLOBAL BRAIN) ---
            document.getElementById('chat-form').onsubmit = async (e) => { 
                e.preventDefault(); 
                const input = document.getElementById('user-input'); 
                const txt = input.value.trim(); 
                if(!txt) return; 
                
                const win = document.getElementById('chat-window'); 
                win.innerHTML += `<div class="flex justify-end"><div class="bg-lynx-red text-white p-3 rounded-lg shadow-sm max-w-[85%]">${txt}</div></div>`; 
                input.value = ''; win.scrollTop = win.scrollHeight; 
                const loadingId = 'bot-loading-' + Date.now(); 
                win.innerHTML += `<div id="${loadingId}" class="flex justify-start"><div class="bg-gray-200 dark:bg-gray-700 p-2 rounded-lg text-xs italic animate-pulse">Consultation de la base de données...</div></div>`; 
                win.scrollTop = win.scrollHeight; 
                
                // DATA PREP (Summarized to save tokens)
                const activeMatches = allMatches.filter(m => m.season === activeSeason);
                const nextMatch = activeMatches.filter(m => !isMatchFinished(m) && (normalize(m.homeTeam).includes('valence') || normalize(m.awayTeam).includes('valence'))).sort((a,b)=>new Date(a.date)-new Date(b.date))[0];
                const lastMatch = activeMatches.filter(m => isMatchFinished(m) && (normalize(m.homeTeam).includes('valence') || normalize(m.awayTeam).includes('valence'))).sort((a,b)=>new Date(b.date)-new Date(a.date))[0];
                
                // Only Top 5 scorers for brevity
                const topScorers = roster.filter(p => p.season === activeSeason).sort((a,b) => (b.goals+b.assists) - (a.goals+a.assists)).slice(0,5).map(p => `${p.name} (${p.goals}B, ${p.assists}A)`);
                // Context Text
                const kbText = knowledgeBase.map(k => `[INFO ${k.title}]: ${k.content}`).join('\n');
                
                // NEW: Bot History Text
                const botHistoryText = botHistory.slice(0, 5).map(h => `- (Le ${new Date(h.date).toLocaleDateString()}): "${h.analysis || h.content}"`).join('\n');
                // v2.81 : BILAN RÉEL des pronos archivés (vainqueur + scores exacts + écart de buts) : l'IA peut enfin s'ajuster sur ses erreurs
                let botTrack = '';
                try {
                    const bh = [...(botHistory || [])].filter(h => h && h.matchId && h.predScoreHome != null && h.predScoreAway != null).sort((a, b) => new Date(b.date) - new Date(a.date));
                    const rows = bh.map(h => {
                        const m = allMatches.find(x => x.season === activeSeason && isMatchFinished(x) && duelKey(x) === h.matchId);
                        if (!m || m.scoreHome == null || m.scoreAway == null) return null;
                        const pSgn = Math.sign(h.predScoreHome - h.predScoreAway), aSgn = Math.sign(m.scoreHome - m.scoreAway);
                        return { ok: pSgn !== 0 && pSgn === aSgn, exact: h.predScoreHome === m.scoreHome && h.predScoreAway === m.scoreAway, gap: Math.abs((h.predScoreHome - h.predScoreAway) - (m.scoreHome - m.scoreAway)), lbl: (h.homeTeam || m.homeTeam) + ' ' + h.predScoreHome + '-' + h.predScoreAway + ' ' + (h.awayTeam || m.awayTeam) + ' (réel ' + m.scoreHome + '-' + m.scoreAway + ')' };
                    }).filter(Boolean);
                    if (rows.length >= 3) {
                        const w = rows.filter(r => r.ok).length, ex = rows.filter(r => r.exact).length, gap = (rows.reduce((s, r) => s + r.gap, 0) / rows.length).toFixed(1);
                        botTrack = 'BILAN RÉEL DE TES PRONOS ARCHIVÉS : vainqueur correct ' + w + '/' + rows.length + ' (' + Math.round(100 * w / rows.length) + '%), scores exacts ' + ex + '/' + rows.length + ', écart de buts moyen ' + gap + '. Tes 5 derniers pronos (plus récent d\'abord) : ' + rows.slice(0, 5).map(r => (r.ok ? '✅ ' : '❌ ') + r.lbl).join(' ; ') + '. TIENS COMPTE de ce bilan : si tu as été trop optimiste sur une équipe, sois plus prudent ; cale l\'écart de buts de ton prono sur ton écart moyen réel.';
                    }
                } catch (e) {}
                // v2.81 : MATCH ANALYSÉ — si la question cite deux équipes d'un match du calendrier, injecte leurs données dédiées (classement, forme, face-à-face, prono Poisson du site)
                let matchFocusTxt = '';
                try {
                    const qN = normalize(txt || '');
                    const cand = allMatches.filter(m => m.season === activeSeason && qN.includes(normalize(m.homeTeam)) && qN.includes(normalize(m.awayTeam)) && normalize(m.homeTeam) !== normalize(m.awayTeam));
                    if (cand.length) {
                        const mf = cand.sort((a, b) => ((isMatchFinished(a) ? 1 : 0) - (isMatchFinished(b) ? 1 : 0)) || (new Date(a.date) - new Date(b.date)))[0];
                        const rk = rankingB.filter(r => r.season === activeSeason).sort((a, b) => b.pts - a.pts);
                        const teamEq = (a, b) => { const x = normalize(a || ''), y = normalize(b || ''); if (!x || !y) return false; if (x === y) return true; const sh = x.length < y.length ? x : y; return sh.length >= 8 && (x.includes(y) || y.includes(x)); };
                        const rH = rk.find(r => teamEq(r.team, mf.homeTeam)), rA = rk.find(r => teamEq(r.team, mf.awayTeam));
                        const form5 = (t) => allMatches.filter(m => m.season === activeSeason && isMatchFinished(m) && (teamEq(m.homeTeam, t) || teamEq(m.awayTeam, t))).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5).map(m => new Date(m.date).toLocaleDateString('fr-FR') + ' ' + m.homeTeam + ' ' + m.scoreHome + '-' + m.scoreAway + ' ' + m.awayTeam).join(' ; ');
                        const h2h = allMatches.filter(m => m.season === activeSeason && isMatchFinished(m) && ((teamEq(m.homeTeam, mf.homeTeam) && teamEq(m.awayTeam, mf.awayTeam)) || (teamEq(m.homeTeam, mf.awayTeam) && teamEq(m.awayTeam, mf.homeTeam)))).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 6).map(m => new Date(m.date).toLocaleDateString('fr-FR') + ' : ' + m.homeTeam + ' ' + m.scoreHome + '-' + m.scoreAway + ' ' + m.awayTeam).join(' ; ');
                        let pronoTxt = '';
                        try {
                            const fc = getForecast(activeSeason);
                            const allPreds = (fc && fc.groups) ? Object.keys(fc.groups).reduce((acc, k) => acc.concat(fc.groups[k].preds || []), []) : [];
                            const pr = allPreds.find(p => p && p.match && (p.match.id === mf.id || (p.match.homeTeam === mf.homeTeam && p.match.date === mf.date)));
                            if (pr && pr.expScore) pronoTxt = 'Score type du site pour CE match : ' + pr.expScore[0] + '-' + pr.expScore[1] + (pr.expDraw ? ' ap' : '') + (pr.pHomeWin != null && pr.pAwayWin != null ? ' (probabilité victoire ' + mf.homeTeam + ' ' + Math.round(pr.pHomeWin * 100) + '%, ' + mf.awayTeam + ' ' + Math.round(pr.pAwayWin * 100) + '%)' : '') + '.';
                        } catch (e) {}
                        const lF = ['Match concerné par la question : ' + mf.homeTeam + ' vs ' + mf.awayTeam + ', le ' + new Date(mf.date).toLocaleDateString('fr-FR') + '.'];
                        if (rH) lF.push('Classement ' + mf.homeTeam + ' : ' + (rk.indexOf(rH) + 1) + 'e avec ' + rH.pts + ' pts.');
                        if (rA) lF.push('Classement ' + mf.awayTeam + ' : ' + (rk.indexOf(rA) + 1) + 'e avec ' + rA.pts + ' pts.');
                        const fH5 = form5(mf.homeTeam); if (fH5) lF.push('5 derniers matchs ' + mf.homeTeam + ' : ' + fH5 + '.');
                        const fA5 = form5(mf.awayTeam); if (fA5) lF.push('5 derniers matchs ' + mf.awayTeam + ' : ' + fA5 + '.');
                        if (h2h) lF.push('Face-à-face : ' + h2h + '.');
                        if (pronoTxt) lF.push(pronoTxt);
                        lF.push('Ces données dédiées font foi comme les autres données internes (règle anti-invention).');
                        matchFocusTxt = lF.join('\n');
                    }
                } catch (e) {}
                
                // Rankings Summary
                const rankSummary = rankingB.filter(r => r.season === activeSeason).sort((a,b)=>b.pts-a.pts).map((r,i) => `${i+1}.${r.team} (${r.pts}pts)`).join(', ');
                
                // NEW: Top Gardiens Ligue (par % Arr)
                const topLeagueGoalies = leagueGoalies.filter(g => g.season === activeSeason).sort((a,b) => (b.pct||0)-(a.pct||0)).slice(0,5).map(g => `${g.name} (${g.team||'?'}): ${typeof g.pct==='number'?g.pct.toFixed(2).replace('.',','):g.pct}%`);
                // NEW: Actus RSS récentes
                const rssSummary = rssItems.slice(0, 10).map(i => `- (${new Date(i.pubDate).toLocaleDateString('fr-FR')}) [${normalize(String(i.source||'RSS')).includes('forum') ? 'FORUM | avis de supporters, PAS un fait | ' : ''}${i.source||'RSS'}] ${i.title}`).join('\n');
                // NEW: Projection
                let forecastSummary = 'Non disponible (pas assez de matchs joués).';
                try { const f = getForecast(activeSeason); if (f && f.groups && Object.keys(f.groups).length) {
                    const gk = Object.keys(f.groups).find(k => f.groups[k].table.some(t => normalize(t.team).includes('valence'))) || Object.keys(f.groups)[0];
                    const tbl = f.groups[gk].table;
                    forecastSummary = `Fiabilité: ${f.reliability ? Math.round(f.reliability*100) + '%' : 'non mesurable'} (${f.backtestSample || 0} matchs backtestés). Projection finale: ${tbl.slice(0,5).map((t,i)=>`${i+1}.${t.team} (~${Math.round(t.projPts)} pts, ${Math.round((t.pPO||0)*100)}% playoffs)`).join(', ')}`;
                } } catch(e) { console.warn(e); }

                // v2.18 : fiches joueurs — si la question cite un joueur (Lynx ou adverse), sa fiche complète est injectée dans le contexte
                let playerSheet = '';
                try {
                    const nq = normalize(txt || '');
                    const lxRoster = (roster || []).filter(p => p.season === activeSeason);
                    const allP = [...lxRoster, ...(leaguePlayers || []).filter(p => p.season === activeSeason)];
                    const hit = allP.find(p => p && p.name && String(p.name).length > 2 && nq.includes(normalize(p.name)));
                    if (hit) {
                        const isLx = lxRoster.includes(hit);
                        const fields = Object.entries(hit).filter(kv => !['id', 'season', 'photo', 'photos'].includes(kv[0]) && (typeof kv[1] === 'number' || typeof kv[1] === 'string' || typeof kv[1] === 'boolean')).map(kv => kv[0] + ' : ' + kv[1]).join(', ');
                        playerSheet = `FICHE DU JOUEUR CITÉ DANS LA QUESTION (données internes du site — PRIORITAIRES sur toute autre source, n'invente rien d'autre le concernant) : ${hit.name}${isLx ? ' (Lynx de Valence)' : ' (' + (hit.team || 'équipe adverse') + ')'} — ${fields || 'stats non importées'}`;
                    }
                } catch (e) {}

                // v2.56 : rencontre type + buteurs pressentis + tempes du prochain match — même calcul que l'image (09) et l'article preview (25)
                let encTypeTxt = '';
                try {
                    if (nextMatch && typeof thScorersPack === 'function') {
                        const spkB = await thScorersPack(nextMatch.homeTeam, nextMatch.awayTeam);
                        const lnB = (arr) => arr.map(p => `${p.name} (${p.goals} but(s)${p.mvp ? ', ' + p.mvp + ' fois joueur du match' : ''})`).join(' · ');
                        const lnmB = [];
                        let expLine = '';
                        try {
                            const gkB = seasonHasPoules(activeSeason) ? (nextMatch.poule || 'B').toUpperCase() : '';
                            const fcB = getForecast(activeSeason);
                            const grpB = fcB && fcB.groups ? fcB.groups[gkB] : null;
                            const pB = grpB && grpB.preds ? grpB.preds.find(x => x.match && (x.match.id === nextMatch.id || (x.match.homeTeam === nextMatch.homeTeam && x.match.date === nextMatch.date))) : null;
                            if (pB && pB.expScore) expLine = `Score type (prono gelé du site, cohérent avec l'image avant-match) : ${pB.expScore[0]}-${pB.expScore[1]}${pB.expDraw ? ' ap' : ''}.`;
                        } catch (e) {}
                        if (spkB.A.press.length) lnmB.push(`Buteurs pressentis ${nextMatch.homeTeam} : ${lnB(spkB.A.press)}`);
                        if (spkB.B.press.length) lnmB.push(`Buteurs pressentis ${nextMatch.awayTeam} : ${lnB(spkB.B.press)}`);
                        const pastAll = [spkB.A.past.map(p => `${p.name} (${p.goals})`).join(', '), spkB.B.past.map(p => `${p.name} (${p.goals})`).join(', ')].filter(Boolean).join(' ; ');
                        if (pastAll) lnmB.push('Déjà buteurs en face-à-face : ' + pastAll);
                        try {
                            if (typeof thLoad === 'function' && typeof thAggregate === 'function') {
                                const repsB = await thLoad();
                                const aggHB = thAggregate(repsB, normalize(nextMatch.homeTeam));
                                const aggAB = thAggregate(repsB, normalize(nextMatch.awayTeam));
                                const lgB = (typeof thLeague === 'function') ? thLeague(repsB) : null;
                                const wB1 = (aggHB.n >= 2 && typeof thWeatherTxt === 'function') ? thWeatherTxt(aggHB, lgB) : null;
                                const wB2 = (aggAB.n >= 2 && typeof thWeatherTxt === 'function') ? thWeatherTxt(aggAB, lgB) : null;
                                if (wB1) lnmB.push(`Météo de forme ${nextMatch.homeTeam} : ${wB1.label}`);
                                if (wB2) lnmB.push(`Météo de forme ${nextMatch.awayTeam} : ${wB2.label}`);
                                const clB = (aggHB.n >= 2 && aggAB.n >= 2 && typeof thClash === 'function') ? thClash(aggHB, aggAB, nextMatch.homeTeam, nextMatch.awayTeam, lgB) : null;
                                if (clB && clB.lines && clB.lines.length) lnmB.push('Tempes (qui marque quand) : ' + clB.lines.join(' ; '));
                            }
                        } catch (e) {}
                        if (lnmB.length) encTypeTxt = (expLine ? expLine + '\n' : '') + lnmB.join('\n') + '\n(Indicateurs de lecture issus des déroulés archivés du site — indicatifs, ne les présente JAMAIS comme des certitudes.)';
                    }
                } catch (e) {}

                const systemInstruction = `
                RÔLE: Tu es l'assistant IA officiel des Lynx de Valence.
                TON: ${botSettings.tone === 'fan' ? 'Passionné, chauvin, tu dis "ON" pour Valence.' : (botSettings.tone === 'analyst' ? 'Froid, précis, basé sur les chiffres.' : 'Neutre et serviable.')}
                PERSONA CONFIGURÉE: ${botSettings.persona}
                
                DIRECTIVES:
                1. Utilise TOUTES les données fournies ci-dessous. Tu as accès au calendrier complet, aux résultats, aux joueurs et aux articles de contexte.
                2. RÈGLE ANTI-INVENTION (LA PLUS IMPORTANTE) : pour tout ce qui touche aux scores, résultats, matchs, joueurs, gardiens, blessures, classements, stats, séries ou calendrier (Lynx, adversaires, ligue), les DONNÉES fournies ci-dessous font foi et sont tes SEULES sources. N’utilise JAMAIS la recherche web pour ces sujets, n’invente JAMAIS un score, une date, un joueur, une blessure, une météo ou un chiffre, même si tu crois t’en souvenir. Si l’information n’est pas dans les données, dis simplement que tu ne l’as pas. La recherche web reste possible uniquement pour du contexte général sans rapport avec les statistiques (règles du hockey, histoire lointaine du hockey français).
                3. AUTO-ANALYSE : Consulte ton propre historique de pronostics ci-dessous. Si tu as prédit des victoires qui se sont soldées par des défaites (vérifie les résultats dans le calendrier), sois plus prudent. Si tu as été trop pessimiste, sois plus optimiste.
                4. FICHE JOUEUR : si une FICHE DU JOUEUR est fournie plus bas, réponds à partir d'elle en priorité pour tout ce qui concerne ce joueur.
                5. PRONO PROPRE : quand on te demande une analyse ou un prono de match, termine TOUJOURS par ton propre score exact au format « Équipe domicile X-Y Équipe extérieur », un SEUL score (pas d'alternative « ou 3-2 »), basé sur ton analyse des données fournies. Tu peux tout à fait diverger du score type du site si ton analyse le justifie — ton indépendance fait justement l'intérêt du duel des modèles.
                6. BASE DE CONNAISSANCES = CONTEXTE DE RÉDACTION, PAS DU CONTENU À RECOPIER. Ces notes existent pour t'éviter les ERREURS (par exemple : on dit « Valentinois » et non « Valencien » pour les habitants, le nom exact du cop et des mascottes, les surnoms du club). Utilise ces infos discrètement dans tes propres phrases, mais ne les cite JAMAIS mot pour mot, ne les mets JAMAIS entre guillemets comme une citation, et ne mentionne JAMAIS l'existence d'une note, d'une base de connaissances ou d'instructions reçues.
                
                DONNÉES SAISON ${activeSeason}:
                - Classement Poule B: ${rankSummary}
                - Dernier Match Valence: ${lastMatch ? `${lastMatch.homeTeam} ${lastMatch.scoreHome}-${lastMatch.scoreAway} ${lastMatch.awayTeam}` : 'Aucun'}
                - Prochain Match Valence: ${nextMatch ? `${nextMatch.homeTeam} vs ${nextMatch.awayTeam} le ${new Date(nextMatch.date).toLocaleDateString()}` : 'Aucun'}
                ${matchFocusTxt ? '- MATCH ANALYSÉ DANS LA QUESTION (données dédiées : classement, forme, face-à-face, prono Poisson du site pour CE match) :\n' + matchFocusTxt.split('\n').map(l => '    ' + l).join('\n') : ''}
                - Top 5 Joueurs Valence: ${topScorers.join(', ')}
                - Gardiens Valence: ${goalies.filter(g=>g.season===activeSeason).map(g => `${g.name} (${g.pct}%)`).join(', ')}
                - Top 5 Gardiens Ligue: ${topLeagueGoalies.join(', ') || 'Non importés'}
                ${playerSheet ? '- ' + playerSheet : ''}
                ${encTypeTxt ? '\nRENCONTRE TYPE & BUTEURS PRESENTIS (prochain match, calcul du site — sers-t\'en si la question porte sur le prochain match, cite ces joueurs uniquement s\'ils sont listés ici) :\n' + encTypeTxt : ''}
                
                PROJECTION STATISTIQUE (modèle Poisson + forme + dom/ext):
                ${forecastSummary}
                
                ACTUS RSS RÉCENTES (mots-clés Lynx/Valence):
                ${rssSummary || 'Aucune actu RSS sauvegardée pour le moment.'}
                ${PRESS_RULES}
                
                TES PRONOSTICS PRÉCÉDENTS (Pour ajuster ton tir):
                ${botHistoryText}
                ${botTrack ? '\n' + botTrack : ''}
                
                BASE DE CONNAISSANCES (ARTICLES & NOTES):
                ${kbText}
                `;

                try {
                    const res = await callGemini({
                        contents: [{ parts: [{ text: txt }] }],
                        systemInstruction: { parts: [{ text: systemInstruction }] },
                        ...(aiNoSearchModel ? {} : { tools: [{ google_search: {} }] })
                    });
                    
                    document.getElementById(loadingId)?.remove(); 
                    
                    if(res.ok && res.data.candidates && res.data.candidates[0].content) { 
                        const rawBotTxt = (res.data.candidates[0].content.parts || []).map(p => p.text || '').join('');
                        const md = marked.parse(rawBotTxt);
                        try { // v2.70 : toute réponse du bot contenant un score est archivée dans bot-history → alimente la colonne IA du duel
                            if (/\d{1,2}\s*[–\-—]\s*\d{1,2}/.test(rawBotTxt)) {
                                const doc76 = { date: new Date().toISOString(), analysis: rawBotTxt };
                                try { // v2.76/77 : enrichit l'archive (équipes + score final) pour la carte « L'Œil du Coach IA » — match choisi : ceux dont les DEUX équipes sont citées, sinon celui qui cite une équipe, le plus proche
                                    const ups76 = allMatches.filter(x => x.season === activeSeason && !isMatchFinished(x)).sort((a, b) => new Date(a.date) - new Date(b.date));
                                    const nT76 = normalize(rawBotTxt);
                                    const both76 = ups76.filter(x => nT76.includes(normalize(x.homeTeam)) && nT76.includes(normalize(x.awayTeam)));
                                    const pick76 = both76[0] || ups76.find(x => nT76.includes(normalize(x.homeTeam)) || nT76.includes(normalize(x.awayTeam)));
                                    if (pick76) {
                                        const sc76 = lynxIaScoreOf(rawBotTxt, pick76);
                                        if (sc76) Object.assign(doc76, { matchId: duelKey(pick76), homeTeam: pick76.homeTeam, awayTeam: pick76.awayTeam, predScoreHome: sc76.hs, predScoreAway: sc76.as, confidence: 50 });
                                    }
                                } catch (e76) {}
                                await setDoc(doc(collection(db, `${basePath}/bot-history`)), doc76);
                            }
                            try { if (typeof scheduleUI === 'function') scheduleUI(); } catch (e2) {} // v2.75 : rafraîchit le duel après une nouvelle analyse
                        } catch (e) {}
                        win.innerHTML += `<div class="flex justify-start"><div class="bg-white dark:bg-gray-800 p-3 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 max-w-[85%] article-body text-sm">${md}</div></div>`; 
                        if(res.data.candidates[0].groundingMetadata?.groundingChunks) {
                             const sources = res.data.candidates[0].groundingMetadata.groundingChunks.filter(c => c.web && c.web.uri).map(c => `<a href="${c.web.uri}" target="_blank" class="text-blue-500 underline text-xs mr-2 truncate max-w-[150px] inline-block">${c.web.title || 'Source'}</a>`).join('');
                             if(sources) win.innerHTML += `<div class="flex justify-start text-[10px] text-gray-500 mt-1 pl-2 gap-2 flex-wrap">Sources: ${sources}</div>`;
                        }
                    } else {
                        win.innerHTML += `<div class="flex justify-start text-xs text-red-500">Erreur IA : ${res.error}</div>`;
                    } 
                } catch(err) {
                    console.error(err);
                    document.getElementById(loadingId)?.remove();
                    win.innerHTML += `<div class="flex justify-start text-xs text-red-500">Erreur IA.</div>`;
                }
                win.scrollTop = win.scrollHeight; 
            };

            document.getElementById('close-h2h-modal').onclick = () => toggleModal('h2h-modal', false); document.getElementById('close-player-modal').onclick = () => toggleModal('player-modal', false);
            // v2.18 : recherche universelle — ouverture des deux boutons + saisie en direct
            ['open-search-modal', 'open-search-modal-mobile'].forEach(bid => { const b = document.getElementById(bid); if (b) b.onclick = () => { const inp = document.getElementById('search-input'); toggleModal('search-modal', true); if (inp) { inp.value = ''; runUniversalSearch(''); setTimeout(() => inp.focus(), 150); } }; });
            const sInp = document.getElementById('search-input');
            if (sInp) sInp.oninput = (e) => runUniversalSearch(e.target.value); document.getElementById('close-admin-modal').onclick = () => toggleModal('admin-modal', false); document.getElementById('open-admin-modal').onclick = () => tryOpenAdmin(); document.getElementById('open-admin-modal-mobile').onclick = () => tryOpenAdmin(); try { wireAdminSecurity(); } catch (e) { console.warn('Admin security non branchée :', e); } document.getElementById('close-bot-modal').onclick = () => toggleModal('bot-modal', false); document.getElementById('open-bot-modal').onclick = () => toggleModal('bot-modal', true); document.getElementById('open-bot-modal-mobile').onclick = () => toggleModal('bot-modal', true);
            // v2.17 : modale de modification d'article (depuis les actus, admin déverrouillé)
            document.getElementById('close-news-edit-modal').onclick = () => { pendingDraft = null; toggleModal('news-edit-modal', false); };
            initCalSearch(); // v2.21 : filtres du calendrier général
            setInterval(() => { try { const hs = document.getElementById('home-summary'); if (hs && hs.classList.contains('active') && window.__homeCtx) renderLiveStandings(window.__homeCtx.ranking, window.__homeCtx.sm); } catch (e) {} }, 120000); // v2.21 : classement vivant
            // v2.22 : vérification des faits en direct pendant la correction du brouillon
            let __verifyT = null;
            const __verifyLive = () => { clearTimeout(__verifyT); __verifyT = setTimeout(() => { try { verifyDraftFacts(); } catch (e) {} }, 400); };
            document.getElementById('news-edit-content').addEventListener('input', __verifyLive);
            document.getElementById('news-edit-title').addEventListener('input', __verifyLive);
            document.getElementById('news-edit-save').onclick = async () => { try {
                if (!editingNewsId && !pendingDraft) { toggleModal('news-edit-modal', false); return; }
                const t = document.getElementById('news-edit-title').value.trim(); const c = document.getElementById('news-edit-content').value; if (!t || !c) { appAlert('Titre et contenu requis.'); return; }
                const dv = (document.getElementById('news-edit-date') || {}).value;
                const tags = ((document.getElementById('news-edit-tags') || {}).value || '').trim().split(/[,\s]+/).map(s => s.replace(/^#/, '').trim()).filter(Boolean);
                if (pendingDraft) { // v2.22 : publication du brouillon (création ou remplacement d'un article auto)
                    const d = pendingDraft; pendingDraft = null;
                    const nid = d.docId || ('manual_' + Date.now());
                    await setDoc(doc(db, `${basePath}/news/${nid}`), { ...(d.payload || {}), title: t, content: c, date: dv ? new Date(dv + 'T12:00:00').toISOString() : new Date().toISOString(), tags }, { merge: true });
                    const lk = document.getElementById('chk-draft-lock');
                    if (lk && lk.checked && d.payload && d.payload.kind && ART_KINDS.some(a => a.k === d.payload.kind)) {
                        articleControls[d.payload.kind] = { ...(articleControls[d.payload.kind] || {}), lockUntil: Date.now() + 7 * 24 * 3600e3 };
                        await saveArticleControls(); try { renderArticleControls(); } catch (e) {}
                    }
                    toggleModal('news-edit-modal', false);
                    appAlert('✅ Article publié dans les Actus !' + (lk && lk.checked && d.payload && d.payload.kind && ART_KINDS.some(a => a.k === d.payload.kind) ? ' Type verrouillé 7 jours.' : ''));
                    return;
                }
                await setDoc(doc(db, `${basePath}/news/${editingNewsId}`), { title: t, content: c, tags, ...(dv ? { date: new Date(dv + 'T12:00:00').toISOString() } : {}) }, { merge: true }); toggleModal('news-edit-modal', false); } catch (e) { appAlert('Erreur : ' + e.message); } };
            onAuthStateChanged(auth, (user) => { if (user) { document.getElementById('app-id-display').textContent = appId; initListeners(); } });
            try { if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) await signInWithCustomToken(auth, __initial_auth_token); else await signInAnonymously(auth); } catch (error) { console.error("Auth Error:", error); }
            // SECURITE : si l'auth échoue ou ne répond pas (auth anonyme non activée), on démarre quand même après 3s
            // (fonctionne avec des règles Firestore ouvertes : allow read, write: if true)
            setTimeout(() => { if (!listenersInitialized) { try { initListeners(); } catch (e) { console.error(e); } } }, 3000);
        };
        // FIX : le script attend le SDK Firebase (await en haut du module) et DOMContentLoaded a déjà pu se déclencher.
        // On ne s'appuie donc plus sur l'événement : on démarre immédiatement si le DOM est prêt.
        // FIX (modularisation) : dans le monolithe, l'« await » de plus haut niveau garantissait que le SDK Firebase
        // était prêt avant bootApp. Ici, c'est la promesse window.__firebaseReady (définie dans 02-db.js) qui joue ce rôle.
        window.__firebaseReady.then(() => { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootApp); else bootApp(); });

        // ==================== v2.75 : ANALYSE IA AUTOMATIQUE DE LA VEILLE ====================
        // Un match de Valence dans moins de 36 h + admin déverrouillé + pas déjà faite aujourd'hui pour ce match
        // → l'analyse du face-à-face est lancée discrètement au chargement du site (sans ouvrir la fenêtre du bot),
        // archivée dans bot-history comme une analyse manuelle, et alimente la colonne IA du duel.
        // v2.76 : lynxIaRun(true) est aussi le lanceur MANUEL — bouton « 🤖 Lancer / relancer l'analyse IA » du duel (module 18).
        function lynxIaScoreOf(txt, m) { // v2.76 : score final cité dans une analyse → { hs, as } ou null (conclusion d'abord, comme le duel)
            try {
                const nT = normalize(String(txt || ''));
                const nH = normalize(m.homeTeam), nA = normalize(m.awayTeam);
                const all = [...nT.matchAll(/(\d{1,2})\s*[–\-—]\s*(\d{1,2})/g)].map(x => ({ index: x.index, g1: parseInt(x[1], 10), g2: parseInt(x[2], 10) })).filter(x => x.g1 <= 30 && x.g2 <= 30);
                if (!all.length) return null;
                const t0 = Math.max(0, nT.length - 800);
                let tail = all.filter(x => x.index >= t0);
                if (!tail.length) tail = all.slice(-1);
                // v2.76b : le score retenu est celui qui colle le plus à une mention d'équipe le précédant (verdict final)
                const distBefore = (x) => {
                    const before = nT.slice(0, x.index);
                    const p1 = before.lastIndexOf(nH), p2 = before.lastIndexOf(nA);
                    const d1 = p1 >= 0 ? x.index - (p1 + nH.length) : Infinity;
                    const d2 = p2 >= 0 ? x.index - (p2 + nA.length) : Infinity;
                    return Math.min(d1, d2);
                };
                let s = null, bestD = Infinity;
                tail.forEach(x => { const d = distBefore(x); if (d <= bestD) { bestD = d; s = x; } });
                if (bestD > 80) s = tail[tail.length - 1];
                const iH = nT.indexOf(nH), iA = nT.indexOf(nA);
                // v2.76b : l'orientation suit la mention d'équipe la plus proche AVANT le score (« Valence 3-2 Épinal »)
                const beforeS = nT.slice(0, s.index);
                const p1 = beforeS.lastIndexOf(nH), p2 = beforeS.lastIndexOf(nA);
                if (p1 < 0 && p2 < 0 && iH < 0 && iA < 0) return null;
                const homeFirst = (p1 >= 0 || p2 >= 0) ? p1 >= p2 : (iH >= 0 && (iA < 0 || iH < iA));
                return homeFirst ? { hs: s.g1, as: s.g2 } : { hs: s.g2, as: s.g1 };
            } catch (e) { return null; }
        }
        function lynxIaRun(force, matchKey) { // force=true : lancement manuel (pas de limite des 36 h, pas de garde anti-doublon) ; matchKey : analyse un match précis (v2.77), sinon le prochain match de Valence
            try {
                if (typeof allMatches === 'undefined' || !allMatches || !allMatches.some(m => isMatchFinished(m))) return false; // calendrier pas encore chargé
                const nm = matchKey ? allMatches.find(x => !isMatchFinished(x) && duelKey(x) === matchKey) : allMatches.filter(m => m.season === activeSeason && !isMatchFinished(m) && (normalize(m.homeTeam).includes('valence') || normalize(m.awayTeam).includes('valence'))).sort((a, b) => new Date(a.date) - new Date(b.date))[0];
                if (!nm) return;
                if (!force) {
                    if (adminPassHash && !adminUnlocked()) return;
                    const mt = new Date(nm.date).getTime(), now = Date.now();
                    if (mt <= now || mt - now > 36 * 3600e3) return;
                    const today = new Date().toISOString().slice(0, 10) + '|' + (nm.id || (nm.date + nm.homeTeam + nm.awayTeam));
                    if ((localStorage.getItem('lynx-auto-ia') || '') === today) return;
                    localStorage.setItem('lynx-auto-ia', today);
                }
                const inp = document.getElementById('user-input');
                if (!inp || !document.getElementById('chat-form')) return;
                inp.value = 'Fais-moi une analyse détaillée du face-à-face pour le match ' + nm.homeTeam + ' contre ' + nm.awayTeam + '.';
                document.getElementById('chat-form').dispatchEvent(new Event('submit', { cancelable: true }));
                try { if (typeof showToast === 'function') showToast('🤖 Analyse IA lancée pour ' + nm.homeTeam + ' – ' + nm.awayTeam); } catch (e) {}
            } catch (e) {}
        }
        const autoIaCheck = () => {
            try {
                if (adminPassHash && !adminUnlocked()) return;
                return lynxIaRun(false);
            } catch (e) {}
        };
        function lynxIaBatch(keys) { // v2.78 : lance une série d'analyses IA — la suivante part quand la précédente est archivée (ou après 3 min de silence)
            const runNext = () => {
                if (!keys || !keys.length) { try { if (typeof showToast === 'function') showToast('✅ Toutes les analyses IA sont lancées.'); } catch (e) {} return; }
                const k = keys.shift();
                const before = (typeof botHistory !== 'undefined' && botHistory) ? botHistory.length : 0;
                lynxIaRun(true, k);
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
        const autoIaWait = (n) => { setTimeout(() => { try { if (autoIaCheck() === false && n < 24) autoIaWait(n + 1); } catch (e) {} }, 5000); };
        autoIaWait(0);const bootApp = async () => {
            // v2.14 : ouverture directe du fichier (file://) → le navigateur bloque l'auth Firebase et les notifications : bandeau d'explication
            if (location.protocol === 'file:') {
                try {
                    const fbw = document.createElement('div');
                    fbw.className = 'fixed bottom-3 left-3 right-3 md:left-auto md:right-3 md:w-96 z-[9999] bg-amber-100 border-2 border-amber-500 text-amber-900 text-xs font-bold rounded-xl p-3 shadow-2xl';
                    fbw.innerHTML = `⚠️ <b>Fichier ouvert en direct (file://)</b> — le navigateur bloque ici la connexion à la base de données (authentification Firebase interdite depuis un fichier local) et les notifications. Les données peuvent rester vides : ouvre le site déployé pour un test complet, ou lance <b>python -m http.server</b> dans le dossier puis charge <b>http://localhost:8000</b>.`;
                    document.body.appendChild(fbw);
                    setTimeout(() => { try { fbw.remove(); } catch (e) {} }, 15000);
                } catch (e) {}
            }
            // v2.41 : EXPOSITION des briques live — elles vivaient enfermées dans bootApp alors que les
            // autres modules en ont besoin via window (14 : fetch frais de la liste FFHG ; 32 : collecteur
            // ligue ; 28 : rattachement des n°). Sans ça, le collecteur ligue ne pouvait JAMAIS démarrer
            // (« Briques du module de démarrage absentes » à chaque clic, même sur un numéro correct).
            try { window.liveFetchText = liveFetchText; } catch (e) {}
            try { window.liveParse = liveParse; } catch (e) {}
            try { window.liveResultId = liveResultId; } catch (e) {}
            try { window.liveSaveReport = liveSaveReport; } catch (e) {}
            try { window.liveScoutHarvest = liveScoutHarvest; } catch (e) {}
            try { window.ffhgSeasonRows = ffhgSeasonRows; } catch (e) {}
            document.getElementById('theme-toggle').onclick = () => document.documentElement.classList.toggle('dark');
            try { initHomeCollapse(); } catch (e) {} // v2.22 : cases de l'accueil réductibles
            // v2.22 : récupération auto des résultats FFHG — une fois par jour (les matchs de la veille
            // se remplissent tout seuls : scores au calendrier, déroulés archivés pour les stats et « Revivre »)
            try {
                const todayKey = new Date().toISOString().slice(0, 10);
                if (localStorage.getItem('lynx_ffhg_sync_day') !== todayKey) {
                    localStorage.setItem('lynx_ffhg_sync_day', todayKey);
                    let tries = 0;
                    const runSync = () => { if ((allMatches || []).length || ++tries >= 3) ffhgSyncResults({ silent: true }).catch(() => {}); else setTimeout(runSync, 30000); };
                    setTimeout(runSync, 15000);
                }
            } catch (e) {}
            
            // MOBILE MODE TOGGLE
            const toggleBtn = document.getElementById('mobile-mode-toggle');
            if(toggleBtn) toggleBtn.onclick = () => document.body.classList.toggle('force-mobile');

            // DESKTOP TAB LOGIC
            document.querySelectorAll('.main-nav-tab').forEach(t => t.onclick = () => { 
                document.querySelectorAll('.main-nav-tab').forEach(x=>x.classList.remove('active')); 
                document.querySelectorAll('.main-content-section').forEach(x=>x.classList.remove('active')); 
                t.classList.add('active'); 
                document.getElementById(t.dataset.content).classList.add('active');
                
                // Sync mobile select
                document.getElementById('mobile-nav-select').value = t.dataset.content;
                scheduleUI(); 
                if (t.dataset.content === 'full-calendar' || t.dataset.content === 'lynx-calendar') scrollSectionToNextMatch(t.dataset.content);
            });
            
            // RANKINGS TOGGLE (Poules vs General)
            document.getElementById('view-poules-btn').onclick = (e) => {
                e.target.classList.add('bg-white', 'dark:bg-gray-600', 'shadow', 'text-lynx-red');
                e.target.classList.remove('text-gray-500');
                const genBtn = document.getElementById('view-general-btn');
                genBtn.classList.remove('bg-white', 'dark:bg-gray-600', 'shadow', 'text-lynx-red');
                genBtn.classList.add('text-gray-500');
                
                document.getElementById('ranking-poules-container').classList.remove('hidden');
                document.getElementById('ranking-general-container').classList.add('hidden');
            };
            document.getElementById('view-general-btn').onclick = (e) => {
                e.target.classList.add('bg-white', 'dark:bg-gray-600', 'shadow', 'text-lynx-red');
                e.target.classList.remove('text-gray-500');
                const pouleBtn = document.getElementById('view-poules-btn');
                pouleBtn.classList.remove('bg-white', 'dark:bg-gray-600', 'shadow', 'text-lynx-red');
                pouleBtn.classList.add('text-gray-500');
                
                document.getElementById('ranking-poules-container').classList.add('hidden');
                document.getElementById('ranking-general-container').classList.remove('hidden');
            };

            // MOBILE NAV LOGIC (DROPDOWN)
            document.getElementById('mobile-nav-select').onchange = (e) => {
                const target = e.target.value;
                document.querySelectorAll('.main-content-section').forEach(x=>x.classList.remove('active'));
                document.getElementById(target).classList.add('active');
                
                // Sync desktop tabs
                document.querySelectorAll('.main-nav-tab').forEach(x=>x.classList.remove('active')); 
                const dTab = document.querySelector(`.main-nav-tab[data-content="${target}"]`);
                if(dTab) dTab.classList.add('active');
                
                scheduleUI();
                if (target === 'full-calendar' || target === 'lynx-calendar') scrollSectionToNextMatch(target);
                else window.scrollTo({ top: 0, behavior: 'smooth' });
            };

            document.getElementById('season-selector').onchange = (e) => { activeSeason = e.target.value; scheduleUI(); };
            document.querySelectorAll('.admin-tab-button').forEach(b => b.onclick = () => { document.querySelectorAll('.admin-tab-button').forEach(x=>x.classList.remove('active')); document.querySelectorAll('.admin-tab-content').forEach(x=>x.classList.remove('active')); b.classList.add('active'); document.getElementById(b.dataset.tab).classList.add('active'); });
            
            // LEAGUE LEADERS SORT
            document.querySelectorAll('.league-sort-btn').forEach(b => { b.onclick = () => { document.querySelectorAll('.league-sort-btn').forEach(x => x.classList.remove('active')); b.classList.add('active'); leagueSort = b.dataset.sort; renderLeagueLeaders(); }; });
            
            // RANKING SORT (NEW)
            document.querySelectorAll('.rank-sort-btn').forEach(b => {
                 b.onclick = () => {
                     document.querySelectorAll('.rank-sort-btn').forEach(x => x.classList.remove('active'));
                     b.classList.add('active');
                     rankSort = b.dataset.sort;
                     scheduleUI();
                 };
            });

            // GLOSSARY SEARCH & FILTERS
            const glossarySearch = document.getElementById('glossary-search');
            if(glossarySearch) {
                glossarySearch.addEventListener('input', (e) => {
                    const activeFilterBtn = document.querySelector('#glossary-filters button.bg-lynx-red');
                    const activeFilter = activeFilterBtn ? activeFilterBtn.dataset.filter : 'all';
                    renderGlossary(activeFilter, e.target.value);
                });
            }

            document.querySelectorAll('#glossary-filters button').forEach(btn => {
                btn.onclick = () => {
                    // Update Active State
                    document.querySelectorAll('#glossary-filters button').forEach(b => {
                        b.classList.remove('bg-lynx-red', 'text-white', 'shadow-md');
                        b.classList.add('bg-gray-200', 'dark:bg-gray-700', 'text-gray-700', 'dark:text-gray-300');
                    });
                    btn.classList.remove('bg-gray-200', 'dark:bg-gray-700', 'text-gray-700', 'dark:text-gray-300');
                    btn.classList.add('bg-lynx-red', 'text-white', 'shadow-md');
                    
                    const searchVal = document.getElementById('glossary-search').value;
                    renderGlossary(btn.dataset.filter, searchVal);
                };
            });

            document.getElementById('qs-cancel').onclick = () => toggleModal('quick-score-modal', false);
            
            // QUICK SCORE SAVE (UPDATED for Phase, Date, Note)
            document.getElementById('qs-form').onsubmit = async (e) => { 
                e.preventDefault(); 
                const id = document.getElementById('qs-id').value; 
                const h = document.getElementById('qs-home').value; 
                const a = document.getElementById('qs-away').value; 
                const p = document.getElementById('qs-prol').checked; 
                const isPlayoff = document.getElementById('qs-playoff').checked;
                const isMaintien = document.getElementById('qs-maintien') ? document.getElementById('qs-maintien').checked : false;
                const phase = document.getElementById('qs-phase').value;
                const date = document.getElementById('qs-date').value;
                const note = document.getElementById('qs-note').value;
                // v2.22 : n° de rencontre FFHG — visible, modifiable, ou à remplir à la main si le scan ne l'a pas trouvé
                const ffhgRaw = (document.getElementById('qs-ffhg') && document.getElementById('qs-ffhg').value.trim()) || '';

                const updates = {
                    scoreHome: h!==''?Number(h):null,
                    scoreAway: a!==''?Number(a):null,
                    isProl: p,
                    type: isPlayoff ? (phase.trim() || 'Playoff') : (isMaintien ? 'Maintien' : 'Saison'),
                    note: note,
                    lastModified: new Date().toISOString()
                };
                updates.ffhgId = ffhgRaw ? (liveMatchNum(ffhgRaw) || ffhgRaw) : null; // URL complète acceptée aussi ; vide = n° retiré
                const tm = (document.getElementById('qs-time') && document.getElementById('qs-time').value) || '20:00';
                if(date) updates.date = new Date(date + 'T' + tm + ':00').toISOString(); // date + heure LOCALES (l'ancien new Date(date) en UTC minuit reculait la date d'un jour et perdait l'heure du match)

                await setDoc(doc(db, `${basePath}/calendar/${id}`), updates, {merge:true}); 
                // ARTICLE AUTO : publication intelligente — l'article sort quand score + stats joueurs sont complets (délai max 48h)
                lastResultCheck = 0; setTimeout(() => { try { autoResultCheck(); } catch(e) { console.warn('article auto', e); } }, 6000);
                toggleModal('quick-score-modal', false); 
            };
            
            // ATTACH QUICK SCORE
            const attachQuickScoreEvents = () => {
                document.querySelectorAll('.quick-score-trigger').forEach(b => {
                    b.addEventListener('click', (e) => {
                       // Prevent triggering when Series Modal handles it
                       if(e.target.closest('#series-modal')) {
                           e.stopPropagation();
                       }
                       // v2.17 : saisie/suppression de match réservée à l'Admin déverrouillé
                       if(!adminCanEdit()) { e.stopPropagation(); e.preventDefault(); appAlert('🔒 La saisie des scores est réservée à l\'Admin — déverrouille l\'Admin pour modifier un match.'); return; }
                       const m = allMatches.find(x => x.id === b.dataset.id);
                       document.getElementById('qs-id').value = b.dataset.id;
                       document.getElementById('qs-label-home').textContent = b.dataset.home.substring(0,3);
                       document.getElementById('qs-label-away').textContent = b.dataset.away.substring(0,3);
                       document.getElementById('qs-match-info').textContent = `${b.dataset.home} vs ${b.dataset.away}`;
                       document.getElementById('qs-home').value = m && isValidScore(m.scoreHome) ? m.scoreHome : '';
                       document.getElementById('qs-away').value = m && isValidScore(m.scoreAway) ? m.scoreAway : '';
                       document.getElementById('qs-prol').checked = m ? m.isProl : false;
                       document.getElementById('qs-note').value = m && m.note ? m.note : '';
                       const qsF = document.getElementById('qs-ffhg'); if (qsF) qsF.value = (m && m.ffhgId) || '';
                       if(m) { const dt = new Date(m.date); const pad = (n) => String(n).padStart(2, '0'); document.getElementById('qs-date').value = dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate()); const qsT = document.getElementById('qs-time'); if (qsT) qsT.value = pad(dt.getHours()) + ':' + pad(dt.getMinutes()); } // date + heure LOCALES (toISOString lisait en UTC : la date reculait d'un jour pour les matchs minuit local)
                       
                       const isPO = m && (m.type === 'Playoff' || m.type === 'Playoffs' || (m.type && m.type !== 'Saison' && !/maintien/i.test(m.type)));
                       document.getElementById('qs-playoff').checked = isPO;
                       const qsMaintienChk = document.getElementById('qs-maintien');
                       if(qsMaintienChk) qsMaintienChk.checked = m ? /maintien/i.test(m.type || '') : false;
                       const phaseContainer = document.getElementById('qs-phase-container');
                       if(isPO) { phaseContainer.classList.remove('hidden'); document.getElementById('qs-phase').value = (m.type !== 'Playoff') ? m.type : ''; } 
                       else { phaseContainer.classList.add('hidden'); }
                       document.getElementById('qs-playoff').onchange = (e) => { e.target.checked ? phaseContainer.classList.remove('hidden') : phaseContainer.classList.add('hidden'); };

                       const delBtn = document.getElementById('qs-delete');
                       if(m) {
                           delBtn.classList.remove('hidden');
                       } else {
                           delBtn.classList.add('hidden');
                       }

                       toggleModal('quick-score-modal', true);
                       const sp = window._smartPaste; // v2.22-b : collage malin — applique le score reconnu sur le formulaire pré-rempli
                       if (sp) { const qh = document.getElementById('qs-home'), qa = document.getElementById('qs-away'), qp = document.getElementById('qs-prol'); if (qh) qh.value = sp.sh; if (qa) qa.value = sp.sa; if (qp) qp.checked = !!sp.prol; window._smartPaste = null; }
                    });
                });
            };
            window.attachQuickScoreEvents = attachQuickScoreEvents; // Global ref
            
            // QUICK SCORE DELETE
            document.getElementById('qs-delete').onclick = () => {
                appConfirm('Es-tu sûr de vouloir supprimer ce match ? Cette action est irréversible.', async () => {
                    const id = document.getElementById('qs-id').value;
                    if(id) {
                        await deleteDoc(doc(db, `${basePath}/calendar/${id}`));
                        toggleModal('quick-score-modal', false);
                    }
                });
            };

            // MANUAL MATCH ADD
            document.getElementById('form-manual-match').onsubmit = async (e) => { e.preventDefault(); const d = document.getElementById('mm-date').value; const tm = (document.getElementById('mm-time') && document.getElementById('mm-time').value) || '20:00'; const h = document.getElementById('mm-home').value; const a = document.getElementById('mm-away').value; const sh = document.getElementById('mm-sh').value; const sa = document.getElementById('mm-sa').value; const isP = document.getElementById('mm-prol').checked; if(!d || !h || !a) return; const m = { date: new Date(d + 'T' + tm + ':00').toISOString(), season: activeSeason, poule: 'B', homeTeam: h.trim(), awayTeam: a.trim(), scoreHome: parseScoreVal(sh), scoreAway: parseScoreVal(sa), isProl: isP, type: 'Saison' }; const id = `${m.date}_${m.homeTeam}_${m.awayTeam}`; await setDoc(doc(db, `${basePath}/calendar/${id}`), m, {merge:true}); appAlert('Match ajouté !'); if(m.scoreHome !== null && m.scoreAway !== null) { lastResultCheck = 0; setTimeout(() => { try { autoResultCheck(); } catch(e) { console.warn('article auto', e); } }, 6000); } e.target.reset(); };

            // Comparator Events
            document.getElementById('comp-team-a').onchange = runComparison;
            document.getElementById('comp-team-b').onchange = runComparison;
            document.getElementById('comp-period').onchange = runComparison; 

            // NEW: Player Comparator Events
            document.getElementById('pcomp-p1').onchange = runPlayerComparison;
            document.getElementById('pcomp-p2').onchange = runPlayerComparison;
            
            document.getElementById('form-add-link').onsubmit = async (e) => { e.preventDefault(); const name = document.getElementById('link-name').value; const url = document.getElementById('link-url').value; if(name && url) { const newLinks = [...usefulLinks, { name, url }]; await setDoc(doc(db, `${basePath}/settings/general`), { links: newLinks }, {merge:true}); e.target.reset(); } };
            document.getElementById('admin-news-form').onsubmit = async (e) => { e.preventDefault(); const title = document.getElementById('news-title').value; const content = document.getElementById('news-content').value; if(title && content) { await setDoc(doc(collection(db, `${basePath}/news`)), { title, content, date: new Date().toISOString() }); e.target.reset(); } };
            // v2.19 : hashtags de partage (persistés dans settings/general)
            const stBtn = document.getElementById('btn-save-share-tags'); if (stBtn) stBtn.onclick = async () => { try { const v = (document.getElementById('admin-share-tags').value || '').trim(); shareTags = v || '#LynxDeValence #Hockey'; await setDoc(doc(db, `${basePath}/settings/general`), { shareTags }, { merge: true }); appAlert('✅ Hashtags de partage enregistrés : ' + shareTags); } catch (e) { appAlert('Impossible : ' + (e && e.message ? e.message : 'erreur')); } };
            // v2.22 : maillot du site — forçage manuel de la direction artistique
            const jsSel0 = document.getElementById('admin-jersey-theme'); if (jsSel0) { jsSel0.value = jerseyTheme; jsSel0.onchange = () => { try { jerseyTheme = jsSel0.value; applyJerseyTheme(); } catch (e) {} }; } // aperçu instantané au changement (sans enregistrer)
            const jsBtn = document.getElementById('btn-save-jersey'); if (jsBtn) jsBtn.onclick = async () => { try { const v = document.getElementById('admin-jersey-theme').value; jerseyTheme = v; applyJerseyTheme(); await setDoc(doc(db, `${basePath}/settings/general`), { jerseyTheme: v }, { merge: true }); appAlert('✅ Maillot du site enregistré : ' + (v === 'auto' ? 'automatique' : JERSEY_LABELS[v] || v)); } catch (e) { appAlert('Impossible : ' + (e && e.message ? e.message : 'erreur')); } };

            // ============ ARTICLES AUTO + RSS + NOTIFICATIONS ============
            const btnGenResult = document.getElementById('btn-gen-result-article');
            if(btnGenResult) btnGenResult.onclick = async () => {
                const done = allMatches.filter(m => isMatchFinished(m) && (normalize(m.homeTeam).includes('valence') || normalize(m.awayTeam).includes('valence'))).sort((a,b) => new Date(b.date) - new Date(a.date))[0];
                if(!done) { appAlert('Aucun résultat Lynx trouvé.'); return; }
                const existingId = `auto_result_${hashId(done.id)}`;
                const already = newsList.some(n => n.id === existingId);
                const go = async () => {
                    btnGenResult.disabled = true; btnGenResult.textContent = 'Génération du brouillon…';
                    draftCapture = {}; // v2.22 : brouillon — rien n'est publié avant validation
                    const r = await generateResultArticle(done.id).catch(() => 'error');
                    const draft = (r === 'draft') ? draftCapture : null; draftCapture = null;
                    btnGenResult.disabled = false; btnGenResult.textContent = 'Article du dernier résultat';
                    if (r === 'draft' && draft) openDraftModal(draft);
                    else appAlert(r === 'ok' ? 'Article publié dans les Actus !' : 'Génération impossible (vérifie la connexion Firebase).');
                };
                if (already) appConfirm('Un article existe déjà pour ce match. Générer un brouillon à jour (stats joueurs, déroulé live) ? L\'article actuel ne sera remplacé qu\'à la publication du brouillon.', go);
                else go();
            };
            const btnGenPreview = document.getElementById('btn-gen-preview-article');
            if(btnGenPreview) btnGenPreview.onclick = async () => {
                btnGenPreview.disabled = true; btnGenPreview.textContent = 'Génération du brouillon…';
                draftCapture = {}; // v2.22 : brouillon
                const r = await generatePreviewArticle(true).catch(() => 'error');
                const draft = (r === 'draft') ? draftCapture : null; draftCapture = null;
                btnGenPreview.disabled = false; btnGenPreview.textContent = 'Pronostic du prochain match';
                if (r === 'draft' && draft) openDraftModal(draft);
                else appAlert(r === 'nomatch' ? 'Aucun match Lynx à venir trouvé.' : (r === 'exists' ? 'Pronostic déjà publié.' : 'Génération impossible (vérifie la connexion Firebase).'));
            };
            const btnGenMonth = document.getElementById('btn-gen-month-article');
            if(btnGenMonth) btnGenMonth.onclick = async () => {
                btnGenMonth.disabled = true; btnGenMonth.textContent = 'Génération du brouillon…';
                draftCapture = {}; // v2.22 : brouillon (force : passe le verrou 7 jours)
                const r = await generateMonthArticle(true).catch(() => 'error');
                const draft = (r === 'draft') ? draftCapture : null; draftCapture = null;
                btnGenMonth.disabled = false; btnGenMonth.textContent = 'Récap du mois dernier';
                if (r === 'draft' && draft) openDraftModal(draft);
                else appAlert(r === 'exists' ? 'Le récap de ce mois est déjà publié.' : (r === 'nomonth' ? 'Moins de 2 matchs joués le mois dernier.' : (r === 'locked' ? 'Type verrouillé 7 jours (déverrouille dans Dates & verrous).' : 'Génération impossible (vérifie la connexion Firebase).')));
            };
            const btnGenPoule = document.getElementById('btn-gen-poule-article');
            if(btnGenPoule) btnGenPoule.onclick = async () => {
                btnGenPoule.disabled = true; btnGenPoule.textContent = 'Génération du brouillon…';
                draftCapture = {}; // v2.22 : brouillon
                const r = await generatePouleArticle().catch(() => 'error');
                const draft = (r === 'draft') ? draftCapture : null; draftCapture = null;
                btnGenPoule.disabled = false; btnGenPoule.textContent = 'Panorama de la poule';
                if (r === 'draft' && draft) openDraftModal(draft);
                else appAlert(r === 'ok' ? 'Panorama publié dans les Actus !' : (r === 'nodata' ? 'Pas assez de données (classement ou calendrier vide).' : (r === 'nodb' ? 'Firebase injoignable.' : 'Génération impossible (vérifie la connexion Firebase).')));
            };
            // v2.22 : article personnalisé — l'admin demande, l'IA rédige un brouillon corrigeable
            const btnGenCustom = document.getElementById('btn-gen-custom-article');
            if (btnGenCustom) btnGenCustom.onclick = async () => {
                const inp = document.getElementById('custom-article-prompt');
                const ask = ((inp && inp.value) || '').trim();
                if (!ask) { appAlert('Écris d\'abord le sujet ou la consigne dans le cadre prévu.'); return; }
                btnGenCustom.disabled = true; btnGenCustom.textContent = 'Génération en cours…';
                try {
                    let ctx = '';
                    try {
                        const done = allMatches.filter(m => isMatchFinished(m) && (normalize(m.homeTeam).includes('valence') || normalize(m.awayTeam).includes('valence'))).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 3);
                        if (done.length) ctx += 'Derniers résultats des Lynx :\n' + done.map(m => `- ${new Date(m.date).toLocaleDateString('fr-FR')} : ${m.homeTeam} ${m.scoreHome}-${m.scoreAway}${m.isProl ? ' (ap)' : ''} ${m.awayTeam}`).join('\n') + '\n';
                        const nx = allMatches.filter(m => !isMatchFinished(m) && (normalize(m.homeTeam).includes('valence') || normalize(m.awayTeam).includes('valence'))).sort((a, b) => new Date(a.date) - new Date(b.date))[0];
                        if (nx) ctx += 'Prochain match : ' + nx.homeTeam + ' - ' + nx.awayTeam + ', le ' + new Date(nx.date).toLocaleDateString('fr-FR') + '.\n';
                        // v2.22 : scénarios du site (modèle interne) — chiffres exacts que l'IA peut reprendre tels quels
                        try {
                            const sc = computeScenariosData(allMatches, null);
                            if (sc && sc.list) {
                                const fmtSc = (s) => { const pT = s.prob != null ? ` (≈ ${s.prob < 0.01 ? '<1' : Math.round(s.prob * 100)} % de chances)` : ''; const det = s.lines.map(l => l.mean ? `${l.m.homeTeam} - ${l.m.awayTeam} : ${(l.eH == null ? '?' : l.eH.toFixed(1))}-${(l.eA == null ? '?' : l.eA.toFixed(1))} pts attendus` : `${l.m.homeTeam} - ${l.m.awayTeam} : victoire de ${l.w}${l.ot ? ' après prolongation (2 pts - 1 pt)' : ''}`).join(' ; '); return `${s.lbl}${pT} : Lynx ${s.pos == null ? '?' : s.pos + (s.pos === 1 ? 'er' : 'e')} — ${det}`; };
                                ctx += 'Scénarios calculés par le site pour les 10 prochains jours (modèle interne — chiffres exacts, reprends-les tels quels si tu les cites) :\n' + sc.list.map(fmtSc).map(x => '- ' + x).join('\n') + '\n';
                                if (sc.dist && sc.dist.length) ctx += 'Place la PLUS PROBABLE des Lynx à l\'issue de ces 10 jours (simulation de 1500 combinaisons de résultats) : ' + sc.dist[0].pos + (sc.dist[0].pos === 1 ? 're' : 'e') + ' place (' + sc.dist[0].pct + ' % des simulations)' + (sc.dist.length > 1 ? ' ; puis ' + sc.dist.slice(1, 4).map(d => d.pos + (d.pos === 1 ? 're' : 'e') + ' (' + d.pct + ' %)').join(', ') : '') + (sc.trend ? '. Tendance : monter ' + sc.trend.up + ' %, garder la place ' + sc.trend.same + ' %, descendre ' + sc.trend.down + ' %' : '') + (sc.watch && sc.watch.length ? '. Matchs des autres équipes à surveiller : ' + sc.watch.slice(0, 2).map(w => w.m.homeTeam + ' – ' + w.m.awayTeam + ' (une victoire de ' + w.fav + ' est la plus favorable aux Lynx)').join(' ; ') : '') + '.\n';
                            }
                        } catch (e) {}
                        // v2.22 : classement du site (position, points, forme) autour des Lynx — pour une vraie analyse
                        try {
                            const csvC = seasonHasPoules(activeSeason) ? rankingA : [...rankingA, ...rankingB];
                            const rkC = sortRankFFHG(computeLiveRanking(activeSeason, 'B', csvC.filter(r => r.season === activeSeason)), activeSeason);
                            const iL = rkC.findIndex(t => normalize(t.team).includes('valence'));
                            if (iL >= 0) {
                                const fFr = (f) => (f || '').split('').map(c => c === 'V' ? 'victoire' : c === 'D' ? 'défaite' : c === 'v' ? 'victoire (ap)' : c === 'd' ? 'défaite (ap)' : 'nul').join('-');
                                const around = rkC.slice(Math.max(0, iL - 2), iL + 3).map((t, k) => `${Math.max(0, iL - 2) + k + 1}. ${t.team} (${t.pts} pts, ${t.mj} MJ, forme : ${fFr(t.form) || '—'})`).join(' · ');
                                ctx += `Classement (extrait autour des Lynx) : ${around}.\n`;
                            }
                        } catch (e) {}
                        // v2.22 : actus presse récentes (≤ 8 jours) — échos externes, à citer avec leur source seulement
                        try {
                            const cutP = Date.now() - 8 * 24 * 3600e3;
                            const prI = (rssItems || []).filter(i => i && i.title && new Date(i.pubDate).getTime() >= cutP).slice(0, 6);
                            if (prI.length) ctx += 'Actus presse récentes (échos externes — mentionne-les seulement avec leur source, jamais comme des faits vérifiés par le site) :\n' + prI.map(i => `- « ${i.title} » (${i.source || 'source inconnue'})`).join('\n') + '\n';
                        } catch (e) {}
                    } catch (e) {}
                    const txt = await aiCompose(
                        `Demande de l'administrateur du site des Lynx de Valence : « ${ask} »\n\nDonnées internes du site (SEULE source autorisée pour les faits hockey — n'invente aucun joueur, score ou résultat absent de ce message) :\n${ctx || 'aucune donnée de match disponible'}`,
                        `Tu es le journaliste du site officiel des Lynx de Valence (hockey sur glace, France). Rédige l'article demandé, en français, en Markdown sans titre ni heading, sous forme d'un VRAI article de site de club : une accroche sur l'enjeu, puis une analyse appuyée sur les chiffres fournis (forme, classement, scénarios et leurs probabilités, points attendus), ce qui arrangerait ou pénaliserait les Lynx dans les prochains jours (interprète les scénarios : quelle combinaison de résultats leur est favorable, à quelles conditions), et une courte conclusion tournée vers la suite. Interprète, compare, déduis les enjeux — mais n'ajoute AUCUN fait extérieur aux données.\nRÈGLES — AUCUNE INVENTION :\n- Tous les faits (scores, dates, adversaires, joueurs, classements, probabilités) viennent UNIQUEMENT des données fournies ; reprends les chiffres exacts.\n- Reste sur la saison en cours, sauf si la demande concerne explicitement l'historique — n'évoque JAMAIS la saison précédente ou les saisons passées de ta propre initiative.\n- Ne décris jamais le déroulé d'un match (buts, tiers, temps forts, ambiance, « domination ») : les données ne contiennent pas de déroulé.\n- N'attribue jamais de parole à qui que ce soit (« les supporters évoquent… », « le staff souhaite… », « l'équipe veut… ») : personne ne t'a cité. Seuls les items de presse fournis peuvent être mentionnés, avec leur source (« selon le Dauphiné »).\n- Si une information manque, ne comble JAMAIS le vide : passe à autre chose ou dis-le simplement.\n- 200 à 400 mots.\n\n${PRESS_RULES}`
                    );
                    const content = (txt || '').trim() || '';
                    btnGenCustom.disabled = false; btnGenCustom.textContent = '✨ Générer avec l\'IA (brouillon corrigeable)';
                    openDraftModal({ docId: null, sources: [ctx, ask].filter(Boolean).join('\n'), payload: { title: ask.length > 70 ? ask.slice(0, 67) + '…' : ask, content, auto: true, kind: 'custom' } });
                } catch (e) { btnGenCustom.disabled = false; btnGenCustom.textContent = '✨ Générer avec l\'IA (brouillon corrigeable)'; appAlert('Génération impossible : ' + (e && e.message ? e.message : 'erreur')); }
            };
            const btnExportRss = document.getElementById('btn-export-rss');
            if(btnExportRss) btnExportRss.onclick = () => exportRssFeed();
            const btnPublishRss = document.getElementById('btn-publish-rss');
            if(btnPublishRss) btnPublishRss.onclick = () => publishRssOnline(false);
            const btnPreviewRss2 = document.getElementById('btn-preview-rss');
            if(btnPreviewRss2) btnPreviewRss2.onclick = () => previewRssFeed();
            const btnCheckGhConfig = document.getElementById('btn-check-gh-config');
            if(btnCheckGhConfig) btnCheckGhConfig.onclick = () => checkGhConfig();
            const chkAutoPublishRss = document.getElementById('chk-auto-publish-rss');
            if(chkAutoPublishRss) chkAutoPublishRss.onchange = async () => {
                rssAutoPublish = chkAutoPublishRss.checked;
                await setDoc(doc(db, `${basePath}/settings/general`), { rssAutoPublish }, { merge: true });
                if (rssAutoPublish) { appAlert('Publication automatique activée : chaque nouvel article republiera le flux en ligne (20 s après, si l\'app est ouverte).'); maybeAutoPublishRss(); }
            };
            const btnNotif = document.getElementById('btn-notif');
            if(btnNotif) {
                const pushSupported = 'serviceWorker' in navigator && 'PushManager' in window && location.protocol === 'https:';
                const notifBusy = (busy) => { document.querySelectorAll('#btn-notif, #btn-notif-mobile').forEach(b => { b.classList.toggle('animate-pulse', busy); b.style.opacity = busy ? '0.6' : '1'; }); };
                const updNotifUi = () => { const on = pushSupported ? (localStorage.getItem('lynx_push') === '1' || newsNotifEnabled()) : newsNotifEnabled(); document.querySelectorAll('#btn-notif, #btn-notif-mobile').forEach(b => { b.classList.toggle('text-green-400', on); b.style.color = on ? '#4ade80' : ''; }); btnNotif.title = on ? 'Notifications activées (cliquer pour désactiver)' : 'Activer les notifications'; };
                const isStandalone = () => { try { return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true; } catch (e) { return false; } };
                const isIOS = () => { try { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); } catch (e) { return false; } };
                const notifToggle = async () => {
                    notifBusy(true);
                    try {
                        if (typeof Notification === 'undefined') { appAlert('Notifications non supportées par ce navigateur.'); return; }
                        // 1) MODE HÉBERGÉ (HTTPS + sw.js) : vraies notifications push, même site fermé
                        if (pushSupported) {
                            const reg = await navigator.serviceWorker.register('sw.js');
                            if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') { appAlert('Permission refusée par le navigateur.'); return; }
                            const existing = await reg.pushManager.getSubscription();
                            if (existing && localStorage.getItem('lynx_push') === '1') {
                                try { await existing.unsubscribe(); } catch (e) {}
                                try { await deleteDoc(doc(db, `${basePath}/push-subs/${hashId(existing.endpoint)}`)); } catch (e) {}
                                localStorage.setItem('lynx_push', '0');
                                updNotifUi(); appAlert('Notifications push désactivées.');
                            } else {
                                const sub = existing || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToU8(VAPID_PUBLIC_KEY) });
                                if (!db || fbLoadFailed) { appAlert('Abonnement impossible : Firebase injoignable.'); return; }
                                await setDoc(doc(db, `${basePath}/push-subs/${hashId(sub.endpoint)}`), { endpoint: sub.endpoint, keys: sub.toJSON().keys, addedAt: new Date().toISOString(), prefs: getNotifPrefs() });
                                localStorage.setItem('lynx_push', '1');
                                updNotifUi(); appAlert('🔔 Notifications push activées ! Rappels de matchs (J-1 et 1h avant) et actus, même site fermé.');
                                try { const rreg = await navigator.serviceWorker.ready; rreg.showNotification('🏒 Lynx de Valence', { body: 'Notifications activées — tu recevras les rappels et actus ici !', tag: 'lynx-test' }); } catch (e2) {}
                            }
                            return;
                        }
                        // 2) MODE LOCAL (fichier ouvert sans hébergement) : seulement site ouvert
                        if (Notification.permission === 'granted') { const on = localStorage.getItem('lynx_notif') === '1'; localStorage.setItem('lynx_notif', on ? '0' : '1'); updNotifUi(); appAlert(on ? 'Notifications désactivées.' : 'Notifications activées (site ouvert uniquement).'); }
                        else {
                            const p = await Notification.requestPermission();
                            if (p === 'granted') { localStorage.setItem('lynx_notif', '1'); updNotifUi(); try { new Notification('🏒 Lynx de Valence', { body: 'Notifications activées ! Tu seras alerté des nouveaux articles (site ouvert).' }); } catch(e) {} appAlert('Notifications activées (site ouvert uniquement). Héberge le site en HTTPS (gratuit via GitHub Pages, voir kit de déploiement) pour les recevoir même fermé.'); }
                            else appAlert('Permission refusée par le navigateur.');
                        }
                    } catch (e) { console.warn('notif', e); appAlert(isIOS() && !isStandalone() ? 'Sur iPhone/iPad, le push exige l\'app installée : bouton Partager → « Sur l\'écran d\'accueil », puis ouvre-la depuis l\'icône et réactive la cloche.' : 'Impossible d\'activer les notifications dans ce contexte.'); }
                    finally { notifBusy(false); updNotifUi(); }
                };
                btnNotif.onclick = notifToggle; const btnNotifMobile = document.getElementById('btn-notif-mobile'); if (btnNotifMobile) btnNotifMobile.onclick = notifToggle;
                updNotifUi();
                const notifPrefsDefault = { reminders: true, goals: true, goalsOpp: true, tiers: true, result: true, articles: true, actus: true, ticket: true, onlyDigest: false, court: false };
                const getNotifPrefs = () => { try { return { ...notifPrefsDefault, ...JSON.parse(localStorage.getItem('lynx_notif_prefs') || '{}') }; } catch (e) { return { ...notifPrefsDefault }; } };
                const saveNotifPrefsRemote = async () => { try { if (!pushSupported || localStorage.getItem('lynx_push') !== '1' || !db || fbLoadFailed) return; const reg = await navigator.serviceWorker.register('sw.js'); const sub = await reg.pushManager.getSubscription(); if (!sub) return; await setDoc(doc(db, `${basePath}/push-subs/${hashId(sub.endpoint)}`), { prefs: getNotifPrefs() }, { merge: true }); } catch (e) { console.warn('prefs sync', e); } };
                const openNotifPrefs = () => { const p = getNotifPrefs(); document.getElementById('chk-pref-reminders').checked = p.reminders; document.getElementById('chk-pref-goals').checked = p.goals; document.getElementById('chk-pref-goals-opp').checked = p.goalsOpp; document.getElementById('chk-pref-tiers').checked = p.tiers; document.getElementById('chk-pref-result').checked = p.result; document.getElementById('chk-pref-articles').checked = p.articles; document.getElementById('chk-pref-actus').checked = p.actus; document.getElementById('chk-pref-ticket').checked = p.ticket; document.getElementById('chk-pref-court').checked = !!p.court; document.getElementById('chk-pref-digest').checked = !!p.onlyDigest; toggleModal('notif-prefs-modal', true); };
                document.querySelectorAll('#btn-notif-cfg, #btn-notif-cfg-mobile').forEach(b => { if (b) b.onclick = openNotifPrefs; });
                const btnSaveNotifPrefs = document.getElementById('btn-save-notif-prefs');
                if (btnSaveNotifPrefs) btnSaveNotifPrefs.onclick = async () => { localStorage.setItem('lynx_notif_prefs', JSON.stringify({ reminders: document.getElementById('chk-pref-reminders').checked, goals: document.getElementById('chk-pref-goals').checked, goalsOpp: document.getElementById('chk-pref-goals-opp').checked, tiers: document.getElementById('chk-pref-tiers').checked, result: document.getElementById('chk-pref-result').checked, articles: document.getElementById('chk-pref-articles').checked, actus: document.getElementById('chk-pref-actus').checked, ticket: document.getElementById('chk-pref-ticket').checked, court: document.getElementById('chk-pref-court').checked, onlyDigest: document.getElementById('chk-pref-digest').checked })); toggleModal('notif-prefs-modal', false); appAlert('🔔 Préférences enregistrées pour cet appareil.'); saveNotifPrefsRemote(); };
                const btnCloseNotifPrefs = document.getElementById('btn-close-notif-prefs');
                if (btnCloseNotifPrefs) btnCloseNotifPrefs.onclick = () => toggleModal('notif-prefs-modal', false);
            }
            document.getElementById('admin-context-form').onsubmit = async (e) => { e.preventDefault(); const title = document.getElementById('context-title').value; const content = document.getElementById('context-content').value; if(content) { await addDoc(collection(db, `${basePath}/context`), { title, content, date: new Date().toISOString() }); e.target.reset(); } };
            document.getElementById('form-add-logo').onsubmit = async (e) => { e.preventDefault(); const team = document.getElementById('logo-team').value; const url = document.getElementById('logo-url').value; if(team && url) { const newMap = {...teamLogos}; newMap[team] = url; await setDoc(doc(db, `${basePath}/logos/main`), { map: newMap }, {merge:true}); e.target.reset(); appAlert('Logo ajouté !'); } };
            
            // NEW: ADMIN GLOSSARY SUBMIT (Manual)
            document.getElementById('admin-glossary-form').onsubmit = async (e) => {
                e.preventDefault();
                const term = document.getElementById('glossary-term').value;
                const type = document.getElementById('glossary-type').value;
                const icon = document.getElementById('glossary-icon').value || '📌';
                const imageUrl = document.getElementById('glossary-img').value;
                const def = document.getElementById('glossary-def').value;
                
                if(term && def) {
                    await addDoc(collection(db, `${basePath}/glossary`), {
                        term, type, icon, imageUrl, def, date: new Date().toISOString()
                    });
                    e.target.reset();
                    // Reset type default
                    document.getElementById('glossary-type').value = 'regle';
                }
            };
            
            // BOT CONFIG SAVE
            document.getElementById('bot-config-form').onsubmit = async (e) => { e.preventDefault(); const t = document.getElementById('bot-tone').value; const p = document.getElementById('bot-persona').value; await setDoc(doc(db, `${basePath}/settings/bot`), { tone: t, persona: p }, {merge:true}); appAlert('Configuration Bot Sauvegardée !'); };
            

            // --- PURGE ACTIONS (DANGER ZONE) ---
            document.getElementById('btn-purge-calendar').onclick = () => {
                appConfirm(`Supprimer TOUS les matchs de la saison ${activeSeason} ? Cette action est irréversible.`, async () => {
                    const toDelete = allMatches.filter(m => m.season === activeSeason);
                    for(const m of toDelete) await deleteDoc(doc(db, `${basePath}/calendar/${m.id}`));
                    appAlert(`${toDelete.length} matchs supprimés.`);
                });
            };
            document.getElementById('btn-purge-ranking').onclick = () => {
                appConfirm(`Supprimer le classement de la saison ${activeSeason} ?`, async () => {
                    const toDelete = [...rankingA, ...rankingB].filter(r => r.season === activeSeason);
                    for(const r of toDelete) await deleteDoc(doc(db, `${basePath}/ranking/${r.season}_${r.poule}_${r.team}`));
                    appAlert(`${toDelete.length} équipes retirées du classement.`);
                });
            };
            document.getElementById('btn-purge-roster').onclick = () => {
                appConfirm(`Supprimer tout l'effectif (Joueurs et Gardiens) de la saison ${activeSeason} ?`, async () => {
                    const pDel = roster.filter(p => p.season === activeSeason);
                    for(const p of pDel) await deleteDoc(doc(db, `${basePath}/players/${p.id}`));
                    const gDel = goalies.filter(g => g.season === activeSeason);
                    for(const g of gDel) await deleteDoc(doc(db, `${basePath}/goalies/${g.id}`));
                    appAlert(`${pDel.length} joueurs et ${gDel.length} gardiens supprimés.`);
                });
            };
            document.getElementById('btn-purge-league').onclick = () => {
                appConfirm(`Supprimer les top joueurs de la ligue pour la saison ${activeSeason} ?`, async () => {
                    const toDelete = leaguePlayers.filter(p => p.season === activeSeason);
                    for(const p of toDelete) await deleteDoc(doc(db, `${basePath}/league-players/${p.season}_${normalize(p.name)}`));
                    appAlert(`${toDelete.length} joueurs de la ligue supprimés.`);
                });
            };
            // v2.20 : dédoublonnage du calendrier — détecte les matchs dupliqués (même jour, mêmes équipes, casse/heure différentes)
            // et supprime les doublons en gardant la version avec score, sinon celle avec l'horaire réel (l'import sans heure écrit à minuit).
            const btnDedupeCal = document.getElementById('btn-dedupe-calendar');
            if (btnDedupeCal) btnDedupeCal.onclick = () => {
                if (!adminCanEdit()) { appAlert('🔒 Réservé à l\'Admin déverrouillé.'); return; }
                const dayKey = m => new Date(new Date(m.date).getTime() + 3600000).toISOString().slice(0, 10);
                const keyOf = m => normalize(m.homeTeam) + '|' + normalize(m.awayTeam) + '|' + dayKey(m);
                const groups = {};
                allMatches.forEach(m => { if (!m.date || !m.homeTeam || !m.awayTeam) return; const k = keyOf(m); (groups[k] = groups[k] || []).push(m); });
                const dups = Object.values(groups).filter(g => g.length > 1);
                const toDelete = []; const seenDel = new Set();
                const rank = m => ((m.scoreHome != null || m.scoreAway != null) ? 2 : 0) + (/T23:00:00/.test(String(m.date)) ? 0 : 1);
                dups.forEach(g => { g.sort((a, b) => rank(b) - rank(a)); g.forEach(m => { if (m.id !== g[0].id && !seenDel.has(m.id)) { toDelete.push(m); seenDel.add(m.id); } }); });
                // v2.22 : doublons à quelques jours d'écart — un vieux match re-suivi en direct s'enregistrait à la
                // date du jour. CORRECTION (le critère initial comparait les SANS les équipes : deux matchs
                // DIFFÉRENTS à une semaine d'écart avec le même score étaient supprimés — c'est ce qui a vidé le
                // calendrier) : désormais, mêmes équipes (dans un sens ou l'autre) OBLIGATOIRE, scores non nuls et égaux,
                // ±7 jours, et on garde le plus ancien.
                const sameTeams = (x, y) => { const nx = [normalize(x.homeTeam), normalize(x.awayTeam)].sort().join('|'), ny = [normalize(y.homeTeam), normalize(y.awayTeam)].sort().join('|'); return nx && ny && nx === ny; };
                const fin = allMatches.filter(m => m && m.date && m.homeTeam && m.awayTeam && isMatchFinished(m) && !seenDel.has(m.id));
                for (let i = 0; i < fin.length; i++) for (let j = i + 1; j < fin.length; j++) {
                    const a = fin[i], b = fin[j];
                    if (seenDel.has(a.id) || seenDel.has(b.id)) continue;
                    if (!sameTeams(a, b)) continue; // PAS les mêmes équipes → PAS un doublon, quoi que soient les scores
                    if (a.scoreHome == null || a.scoreAway == null || b.scoreHome == null || b.scoreAway == null) continue;
                    if (Number(a.scoreHome) !== Number(b.scoreHome) || Number(a.scoreAway) !== Number(b.scoreAway)) continue;
                    if (Math.abs(new Date(a.date).getTime() - new Date(b.date).getTime()) > 7 * 864e5) continue;
                    const pair = [a, b].sort((x, y) => new Date(x.date) - new Date(y.date));
                    const del = pair[1]; // à équipes et score égaux, le plus récent part (le plus ancien = le vrai match, à sa vraie date)
                    if (!seenDel.has(del.id)) { toDelete.push(del); seenDel.add(del.id); }
                }
                if (!toDelete.length) { appAlert('✅ Aucun match en double détecté.'); return; }
                appConfirm(`Supprimer ${toDelete.length} match(s) en double ? On garde la version avec score, sinon celle avec l'horaire réel.`, async () => {
                    let done = 0;
                    for (const m of toDelete) { try { await deleteDoc(doc(db, `${basePath}/calendar/${m.id}`)); done++; } catch (e) {} }
                    appAlert(`✅ ${done} doublon(s) supprimé(s) — calendrier propre.`);
                });
            };

            // v2.22 : bouton « ♻️ Restaurer sauvegarde » — recrée tout document présent dans la sauvegarde mensuelle
            // (backup-AAAA-MM.json, commitée par l'action chaque mois dans lynx-feed) mais absent de la base.
            // Strictement ADDITIF : un document existant n'est jamais touché. Réparable après tout effacement accidentel.
            const btnRestoreBak = document.getElementById('btn-restore-backup');
            if (btnRestoreBak) btnRestoreBak.onclick = () => {
                if (!adminCanEdit()) { appAlert('🔒 Réservé à l\'Admin déverrouillé.'); return; }
                appConfirm('Restaurer les données manquantes depuis la sauvegarde mensuelle ?\n\nRecrée tout document présent dans la sauvegarde mais absent de la base (calendrier, effectifs, classements, gardiens, rapports live…). Rien d\'existant n\'est modifié.', async () => {
                    btnRestoreBak.disabled = true;
                    try {
                        const nowD = new Date();
                        const prevD = new Date(nowD.getFullYear(), nowD.getMonth() - 1, 1);
                        const names = [nowD.getFullYear() + '-' + String(nowD.getMonth() + 1).padStart(2, '0'), prevD.getFullYear() + '-' + String(prevD.getMonth() + 1).padStart(2, '0')];
                        let bak = null;
                        for (const nm of names) {
                            try { const rsp = await fetch('https://raw.githubusercontent.com/gedebelcho7/lynx-feed/main/backup-' + nm + '.json'); if (rsp.ok) { bak = await rsp.json(); break; } } catch (e) {}
                        }
                        if (!bak || !bak.collections) { appAlert('❌ Sauvegarde introuvable dans le dépôt lynx-feed (backup-AAAA-MM.json).'); return; }
                        let restored = 0; const perCol = [];
                        for (const col of Object.keys(bak.collections)) {
                            let have = new Set();
                            try { have = new Set((await dbFetchCol(col)).map(d => d.id)); } catch (e) {}
                            let c1 = 0;
                            for (const d of (bak.collections[col] || [])) {
                                if (!d || !d.id || have.has(d.id)) continue;
                                const data = Object.assign({}, d); delete data.id;
                                try { await setDoc(doc(db, `${basePath}/${col}/${d.id}`), data); c1++; restored++; } catch (e) {}
                            }
                            if (c1) perCol.push('• ' + col + ' : ' + c1 + ' recréé(s)');
                        }
                        appAlert('♻️ Restauration terminée (sauvegarde du ' + new Date(bak.generatedAt).toLocaleDateString('fr-FR') + ') : ' + restored + ' document(s) recréé(s).\n' + perCol.join('\n') + (restored ? '\n\n➡️ Enchaîne sur « 🔄 Résultats FFHG » pour remettre les scores et horaires des derniers matchs (la sauvegarde date de quelques jours).' : '\n\nRien à restaurer — la base contient déjà tout.'));
                    } finally { btnRestoreBak.disabled = false; }
                });
            };

            // v2.22 : bouton « 🔄 Résultats FFHG » — récupération manuelle complète (résultats + déroulés)
            const btnFfhgSync = document.getElementById('btn-ffhg-sync');
            if (btnFfhgSync) btnFfhgSync.onclick = () => {
                if (!adminCanEdit()) { appAlert('🔒 Réservé à l\'Admin déverrouillé.'); return; }
                appConfirm('Récupérer les résultats FFHG maintenant ?\n\nRemplit les scores manquants de la saison en cours (ne touche JAMAIS aux scores déjà saisis), corrige les horaires à minuit, note les prolongations/tirs au but, et archive les déroulés récents (buteurs, pénalités, MVP).', async () => {
                    btnFfhgSync.disabled = true;
                    try { await ffhgSyncResults({}); } finally { btnFfhgSync.disabled = false; }
                });
            };
            // v2.22 : scan des n° de rencontre FFHG — relie chaque match du calendrier de la saison à son numéro officiel.
            // Une fois relié, un match est retrouvé à coup sûr (résultats, direct, archivage) sans recherche par noms.
            async function ffhgScanIds() {
                // v2.41 : scan forcé — rattacher des n° avec une liste tronquée en base laisse des matchs sans n°
                const rows = await ffhgSeasonRows(true);
                if (!rows.length) throw new Error('flux FFHG injoignable (ni le cache en base, ni les relais)');
                const nm = s => normalize(s || '');
                const pair = (x, y) => !!(x && y && (x.includes(y) || y.includes(x)));
                const cands = (allMatches || []).filter(m => m && m.season === activeSeason && (!m.type || m.type === 'Saison') && m.homeTeam && m.awayTeam);
                let attached = 0, known = 0;
                const missed = [];
                for (const m of cands) {
                    if (m.ffhgId) { known++; continue; }
                    if (/^ffhg-(\d+)$/.test(String(m.id))) { // match recréé par la synchro : le n° est déjà dans l'identifiant
                        const nid = m.id.slice(5);
                        try { await setDoc(doc(db, `${basePath}/calendar/${m.id}`), { ffhgId: nid }, { merge: true }); } catch (e) {}
                        m.ffhgId = nid; known++; continue;
                    }
                    const md = new Date(m.date).getTime();
                    const mh = nm(m.homeTeam), ma = nm(m.awayTeam);
                    const hit = rows.find(r => {
                        const rd = new Date(r.date).getTime();
                        if (!isFinite(rd) || !isFinite(md) || Math.abs(rd - md) > 2 * 864e5) return false;
                        const direct = (pair(mh, nm(r.home)) || pair(mh, nm(r.homeFull))) && (pair(ma, nm(r.away)) || pair(ma, nm(r.awayFull)));
                        const swap = (pair(mh, nm(r.away)) || pair(mh, nm(r.awayFull))) && (pair(ma, nm(r.home)) || pair(ma, nm(r.homeFull)));
                        return direct || swap;
                    });
                    if (hit) {
                        try { await setDoc(doc(db, `${basePath}/calendar/${m.id}`), { ffhgId: hit.id }, { merge: true }); } catch (e) {}
                        m.ffhgId = hit.id; attached++;
                    } else if (missed.length < 12) missed.push(m.homeTeam + ' – ' + m.awayTeam + ' (' + new Date(m.date).toLocaleDateString('fr-FR') + ')');
                }
                return { total: cands.length, attached, known, missed };
            }
            const btnFfhgScan = document.getElementById('btn-ffhg-scan');
            if (btnFfhgScan) btnFfhgScan.onclick = () => {
                if (!adminCanEdit()) { appAlert('🔒 Réservé à l\'Admin déverrouillé.'); return; }
                appConfirm('Scanner les n° de match FFHG maintenant ?\n\nRelie chaque match du calendrier de la saison en cours à son numéro officiel FFHG (équipes + date à ±2 jours). Rien n\'est supprimé ni re-noté — seuls les n° sont mémorisés. À faire une fois par saison (ou après un nouvel import de calendrier).', async () => {
                    btnFfhgScan.disabled = true;
                    try {
                        const res = await ffhgScanIds();
                        appAlert('🔗 Scan terminé.\n\n✅ ' + res.attached + ' n° nouvellement attaché(s)\n🔗 ' + res.known + ' match(s) déjà relié(s)\n📋 ' + res.total + ' match(s) de la saison en cours' + (res.missed.length ? '\n\n⚠️ Sans correspondance dans le flux FFHG (' + res.missed.length + ' au total, vérifier équipes/date) :\n' + res.missed.join('\n') : '\n\nTous les matchs sont reliés — résultats et direct passeront par ces numéros.'));
                    } catch (e) { appAlert('❌ Scan impossible : ' + (e && e.message ? e.message : 'erreur') + (e && e.details ? '\n\nDétail des tentatives : ' + e.details : '') + '\n\nLe cache en base se remplira au prochain cycle de l\'action GitHub (ou réessaie plus tard : les relais sont parfois surchargés).'); }
                    finally { btnFfhgScan.disabled = false; }
                });
            };

            // --- EXPORTS (Now filtered by Active Season) ---
            const getActiveRows = (data) => data.filter(d => d.season === activeSeason);
            // v2.22 : export de MASSE — toutes les collections, toutes saisons, en un fichier JSON (le format de sauvegarde)
            document.getElementById('btn-export-all').onclick = async () => {
                const cols = ['calendar', 'players', 'goalies', 'ranking', 'league-players', 'league-goalies', 'news', 'context', 'live-reports', 'scout', 'rss-items'];
                const data = {};
                for (const c of cols) { try { data[c] = await dbFetchCol(c); } catch (e) { data[c] = []; } }
                const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), version: APP_VERSION, collections: data }, null, 1)], { type: 'application/json' });
                const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'lynx_export_complet_' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 5000);
                appAlert('📦 Export complet téléchargé (' + cols.length + ' collections, toutes saisons).');
            };
            document.getElementById('btn-export-calendar').onclick = () => { const rows = getActiveRows(allMatches).map(m => ({ date: new Date(m.date).toLocaleDateString('fr-FR'), saison: m.season, poule: m.poule || 'B', domicile: m.homeTeam, exterieur: m.awayTeam, scoredom: m.scoreHome !== null ? m.scoreHome : '', scoreext: m.scoreAway !== null ? m.scoreAway : '', prol: m.isProl ? 'TRUE' : 'FALSE', type: m.type || 'Saison', note: m.note||'' })); exportToCSV(`calendrier_${activeSeason}.csv`, rows); };
            document.getElementById('btn-export-roster').onclick = () => { const rows = getActiveRows(roster).map(p => ({ saison: p.season, nom: p.name, numero: p.number, position: p.position, buts: p.goals, assist: p.assists, penalite: p.penalties })); exportToCSV(`effectif_${activeSeason}.csv`, rows); };
            // EXPORT GARDIENS CSV (Compatible Excel FR)
            document.getElementById('btn-export-goalies').onclick = () => { 
                const rows = getActiveRows(goalies).map(g => ({
                    RG: g.number || '', // Mapped to Number if used as Rank
                    Nom: g.name,
                    MJ: g.mj || 0,
                    MJE: g.mje || 0,
                    Min: g.min || '',
                    V: g.v || 0,
                    DPrl: g.dprl || 0,
                    D: g.d || 0,
                    Blan: g.blan || 0,
                    BC: g.bc || 0,
                    Moy: (typeof g.moy === 'number' && isFinite(g.moy)) ? g.moy.toFixed(2).replace('.', ',') : '0,00',
                    Arr: g.arr || 0,
                    "% Arr": (typeof g.pct === 'number' && isFinite(g.pct)) ? g.pct.toFixed(2).replace('.', ',') + '%' : '0,00%',
                    Saison: g.season
                }));
                exportToCSV(`gardiens_${activeSeason}.csv`, rows); 
            };
            document.getElementById('btn-export-league').onclick = () => { const rows = getActiveRows(leaguePlayers).map(p => ({ saison: p.season, nom: p.name, equipe: p.team, pts: p.pts, buts: p.goals, assists: p.assists, mj: p.mj })); exportToCSV(`top_joueurs_ligue_${activeSeason}.csv`, rows); };
            document.getElementById('btn-export-links').onclick = () => { exportToCSV(`links_backup.csv`, usefulLinks); };
            document.getElementById('btn-export-context').onclick = () => { exportToCSV(`contexte_ia.csv`, knowledgeBase); };
            
            // NEW EXPORTS
            document.getElementById('btn-export-gestes').onclick = () => {
                // Filter type = 'geste'
                const rows = dbGlossary.filter(i => i.type === 'geste').map(g => ({
                    'France': g.term,
                    'Description du Mouvement': g.movement || '',
                    'Règle': g.rule || '',
                    'Image': g.imageUrl || ''
                }));
                exportToCSV('Gestes.csv', rows);
            };
            
            document.getElementById('btn-export-glossary').onclick = () => {
                // Filter type != 'geste'
                const rows = dbGlossary.filter(i => i.type !== 'geste').map(g => ({
                    'Terme': g.term,
                    'Definition': g.def,
                    'Type': g.type,
                    'Icon': g.icon
                }));
                exportToCSV('Lexique_Global.csv', rows);
            };

            // --- IMPORTS ---
            document.getElementById('btn-upload-csv-logos').onclick = () => { const f = document.getElementById('csv-upload-logos').files[0]; const statusEl = document.getElementById('status-logos'); if(!f) { statusEl.textContent = "Fichier manquant"; return; } const encoding = document.getElementById('csv-encoding').value; statusEl.textContent = "Analyse Logos..."; const r = new FileReader(); r.onload = async (e) => { const text = e.target.result; const lines = text.trim().split(/\r?\n/); let count = 0; let currentLogos = { ...teamLogos }; lines.forEach(line => { if(!line.trim()) return; let parts = line.split(';'); if(parts.length < 2) parts = line.split(','); if(parts.length >= 2) { const name = parts[0].trim().replace(/^"|"$/g, ''); const url = parts[1].trim().replace(/^"|"$/g, ''); if(name && url.startsWith('http')) { currentLogos[name] = url; count++; } } }); if(count > 0) { await setDoc(doc(db, `${basePath}/logos/main`), { map: currentLogos }, {merge:true}); statusEl.textContent = `${count} logos importés !`; } else { statusEl.textContent = "0 logos trouvés. Vérifiez le format (Nom;URL)."; } }; r.readAsText(f, encoding); };
            const wireImport = (btnId, fileId, statusId, handlerFn, getExtraArgs) => { document.getElementById(btnId).onclick = () => { const f = document.getElementById(fileId).files[0]; const statusEl = document.getElementById(statusId); if(!f) { statusEl.textContent = "Fichier manquant"; return; } const encoding = document.getElementById('csv-encoding').value; statusEl.textContent = "Analyse..."; const r = new FileReader(); r.onload = async (e) => { try { const data = parseCSV(e.target.result); const args = getExtraArgs ? getExtraArgs() : []; const count = await handlerFn(data, ...args); statusEl.textContent = `${count} importés.`; scheduleUI(); } catch(err) { console.error(err); statusEl.textContent = "Erreur Import."; } }; r.readAsText(f, encoding); }; };
            wireImport('btn-upload-csv-calendar', 'csv-upload-calendar', 'status-calendar', handleCalendarImport);
            wireImport('btn-upload-csv-ranking', 'csv-upload-ranking', 'status-ranking', handleRankingImport, () => [document.getElementById('imp-rank-season').value, document.getElementById('imp-rank-poule').value]);
            wireImport('btn-upload-csv-lynx-roster', 'csv-upload-lynx-roster', 'status-roster', handleLynxRosterImport);
            wireImport('btn-upload-csv-goalies', 'csv-upload-goalies', 'status-goalies', handleGoaliesImport);
            wireImport('btn-upload-csv-league-players', 'csv-upload-league-players', 'status-league', handleLeaguePlayersImport);
            wireImport('btn-upload-csv-links', 'csv-upload-links', 'status-links', handleLinksImport); 
            wireImport('btn-upload-csv-context', 'csv-upload-context', 'status-context', handleContextImport);
            // NEW IMPORTS
            wireImport('btn-upload-csv-gestes', 'csv-upload-gestes', 'status-gestes', handleGestesImport);
            wireImport('btn-upload-csv-glossary', 'csv-upload-glossary', 'status-glossary', handleGlossaryImport);

            // ============ NEW: LEAGUE GOALIES TOGGLE & SORT ============
            const lgPlayersBtn = document.getElementById('league-view-players');
            const lgGoaliesBtn = document.getElementById('league-view-goalies');
            if(lgPlayersBtn) lgPlayersBtn.onclick = () => switchLeagueView('players');
            if(lgGoaliesBtn) lgGoaliesBtn.onclick = () => switchLeagueView('goalies');
            document.querySelectorAll('.lg-goalie-sort-btn').forEach(b => {
                b.onclick = () => {
                    document.querySelectorAll('.lg-goalie-sort-btn').forEach(x => x.classList.remove('active'));
                    b.classList.add('active');
                    leagueGoalieSort = b.dataset.sort;
                    renderLeagueGoalies();
                };
            });

            // ============ NEW: RSS SECTION EVENTS ============
            const btnRefreshRss = document.getElementById('btn-refresh-rss');
            if(btnRefreshRss) btnRefreshRss.onclick = () => refreshRss(true);
            const btnCopyFeedUrl = document.getElementById('btn-copy-feed-url');
            if(btnCopyFeedUrl) btnCopyFeedUrl.onclick = async () => {
                if (!rssPublicUrl) { alert("Configure d'abord l'URL publique du flux dans Admin → RSS (une fois le kit GitHub déployé)."); return; }
                let done = false;
                try { await navigator.clipboard.writeText(rssPublicUrl); done = true; } catch (e) { /* fallback ci-dessous */ }
                if (!done) { try { const ta = document.createElement('textarea'); ta.value = rssPublicUrl; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); done = true; } catch (e2) { /* rien */ } }
                alert(done ? `URL du flux copiée :\n${rssPublicUrl}\n\nColle-la dans Feedly ou ton lecteur RSS préféré !` : rssPublicUrl);
            };
            const btnSaveFeedUrl = document.getElementById('btn-save-feed-url');
            if(btnSaveFeedUrl) btnSaveFeedUrl.onclick = async () => {
                const u = (document.getElementById('rss-public-url').value || '').trim();
                if (u && !u.startsWith('https://') && !u.startsWith('http://')) { alert("L'URL doit commencer par https://"); return; }
                rssPublicUrl = u;
                await setDoc(doc(db, `${basePath}/settings/general`), { rssPublicUrl: u }, { merge: true });
                alert(u ? 'URL du flux enregistrée ! Le bouton "Copier le flux RSS du site" (onglet Actus RSS) est actif.' : 'URL effacée.');
            };
            const btnRefreshRssAdmin = document.getElementById('btn-refresh-rss-admin');
            if(btnRefreshRssAdmin) btnRefreshRssAdmin.onclick = () => refreshRss(true);
            const rssFeedForm = document.getElementById('form-add-rss-feed');
            if(rssFeedForm) rssFeedForm.onsubmit = (e) => {
                e.preventDefault();
                const name = document.getElementById('rss-feed-name').value.trim();
                const url = document.getElementById('rss-feed-url').value.trim();
                if(!url) return;
                const kwsVal = document.getElementById('rss-feed-kws') ? document.getElementById('rss-feed-kws').value.trim().toLowerCase() : '';
                if(!rssFeeds.some(f => f.url === url)) { rssFeeds.push({ name: name || url.substring(0, 40), url, kws: kwsVal || '' }); saveRssSettings(rssFeeds, rssKeywords); }
                rssFeedForm.reset();
                renderRssAdmin();
            };
            const rssKwForm = document.getElementById('form-add-rss-keyword');
            if(rssKwForm) rssKwForm.onsubmit = (e) => {
                e.preventDefault();
                const kw = document.getElementById('rss-keyword-input').value.trim().toLowerCase();
                if(kw && !rssKeywords.includes(kw)) { rssKeywords.push(kw); saveRssSettings(rssFeeds, rssKeywords); }
                rssKwForm.reset();
                renderRssAdmin();
            };
            // v2.18 : alias d'équipes (ex. « les Corsaires de Nantes » → nantes ; corsaires de nantes)
            const rssAliasForm = document.getElementById('form-add-rss-alias');
            if(rssAliasForm) rssAliasForm.onsubmit = (e) => {
                e.preventDefault();
                const selT = document.getElementById('rss-alias-team'), inp = document.getElementById('rss-alias-input');
                const k = ((selT && selT.value) || '').trim();
                if(!k) { appAlert('Choisis d\'abord une équipe dans la liste.'); return; }
                const vals = (inp.value || '').split(/[;,]/).map(s => s.trim()).filter(Boolean);
                if(!vals.length) return;
                rssTeamAliases[k] = [...new Set([...(rssTeamAliases[k] || []), ...vals])];
                saveRssSettings(rssFeeds, rssKeywords);
                rssAliasForm.reset();
                renderRssAdmin();
            };
            document.addEventListener('click', (e) => {
                const editKws = e.target.closest('.edit-rss-kws-btn');
                if(editKws) { const i = Number(editKws.dataset.idx); if(!isNaN(i) && rssFeeds[i]) { const v = prompt('Mots-clés propres à ce flux (séparés par des ;) — laisser vide pour utiliser les mots-clés globaux :', rssFeeds[i].kws || ''); if(v !== null) { rssFeeds[i].kws = v.trim() ? v.trim().toLowerCase() : ''; saveRssSettings(rssFeeds, rssKeywords); renderRssAdmin(); } } return; }
                const delFeed = e.target.closest('.delete-rss-feed-btn');
                if(delFeed) { const i = Number(delFeed.dataset.idx); if(!isNaN(i)) { rssFeeds = rssFeeds.filter((_, idx) => idx !== i); saveRssSettings(rssFeeds, rssKeywords); renderRssAdmin(); } return; }
                const delAlias = e.target.closest('.delete-rss-alias-btn');
                if(delAlias) { const k = delAlias.dataset.k; delete rssTeamAliases[k]; saveRssSettings(rssFeeds, rssKeywords); renderRssAdmin(); return; }
                const delKw = e.target.closest('.delete-rss-keyword-btn');
                if(delKw) { const i = Number(delKw.dataset.idx); if(!isNaN(i)) { rssKeywords = rssKeywords.filter((_, idx) => idx !== i); saveRssSettings(rssFeeds, rssKeywords); renderRssAdmin(); } }
            });
            const rssSourceFilter = document.getElementById('rss-source-filter');
            if(rssSourceFilter) rssSourceFilter.onchange = () => renderRssSection();
            const rssSearchInput = document.getElementById('rss-search');
            if(rssSearchInput) rssSearchInput.oninput = () => renderRssSection();

            // ============ NEW: FFHG IMPORT (COPIER/COLLER) ============
            let ffhgParsed = null;
            const ffhgStatus = (msg, ok) => { const el = document.getElementById('ffhg-status'); if(el) { el.textContent = msg; el.className = ok === true ? 'text-green-600 font-bold text-xs' : (ok === false ? 'text-red-600 font-bold text-xs' : 'text-blue-600 font-bold text-xs'); } };
            const runFfhgAnalyze = () => {
                const raw = document.getElementById('ffhg-paste-input').value;
                const forcedType = document.getElementById('ffhg-type-select').value;
                if(!raw.trim()) { ffhgStatus("Collez d'abord des données FFHG.", false); return; }
                try {
                    ffhgParsed = parseFFHGPaste(raw, forcedType === 'auto' ? null : forcedType);
                    const rows = mapFFHGRows(ffhgParsed.type, ffhgParsed.rows);
                    const prev = document.getElementById('ffhg-preview');
                    prev.innerHTML = `<div class="text-xs font-bold text-green-700 mb-1">Type détecté : <span class="uppercase">${ffhgParsed.type}</span> — ${rows.length} lignes prêtes</div>` +
                        '<div class="max-h-40 overflow-y-auto border rounded p-1"><table class="w-full text-[10px]">' +
                        '<thead><tr>' + (rows[0] ? Object.keys(rows[0]).map(k=>`<th class="text-left px-1 border-b">${k}</th>`).join('') : '') + '</tr></thead><tbody>' +
                        rows.slice(0, 8).map(r => '<tr>' + Object.values(r).map(v=>`<td class="px-1 border-b dark:border-gray-700">${v ?? ''}</td>`).join('') + '</tr>').join('') +
                        '</tbody></table></div>';
                    ffhgStatus(`Analyse OK : ${rows.length} lignes de type "${ffhgParsed.type}". Cliquez sur Importer.`, true);
                } catch(err) {
                    console.error(err);
                    ffhgStatus("Erreur d'analyse : " + err.message, false);
                }
            };
            const runFfhgImport = async () => {
                if(!ffhgParsed) { runFfhgAnalyze(); if(!ffhgParsed) return; }
                const rows = mapFFHGRows(ffhgParsed.type, ffhgParsed.rows);
                if(!rows.length) { ffhgStatus('Aucune ligne détectée.', false); return; }
                ffhgStatus('Import en cours...', null);
                try {
                    let count = 0;
                    const type = ffhgParsed.type;
                    if(type === 'calendar') {
                        for(const r of ffhgParsed.rows) {
                            const id = `${r.date}_${r.homeTeam}_${r.awayTeam}`;
                            const ex = allMatches.find(m => m.id === id);
                            const scoreHome = (r.scoreHome != null) ? r.scoreHome : (ex && ex.scoreHome != null ? ex.scoreHome : null);
                            const scoreAway = (r.scoreHome != null) ? r.scoreAway : (ex && ex.scoreAway != null ? ex.scoreAway : null);
                            const m = { date: r.date, season: r.season, poule: 'B', homeTeam: r.homeTeam, awayTeam: r.awayTeam, scoreHome, scoreAway, isProl: r.isProl || false, type: 'Saison', journee: r.journee, ...(r.venue ? { venue: r.venue } : {}), ...(r.note ? { note: r.note } : {}) };
                            await setDoc(doc(db, `${basePath}/calendar/${id}`), m, {merge:true});
                            count++;
                        }
                    } else if(type === 'roster-info') {
                        // Infos effectif : fusion (merge) avec les stats joueurs existantes
                        const existing = roster.filter(p => p.season === activeSeason);
                        for(const r of rows) {
                            const id = `${activeSeason}_${normalize(r.name)}`;
                            const base = existing.find(p => normalize(p.name) === normalize(r.name)) || {};
                            const p = { ...base, season: activeSeason, name: r.name, number: r.number, position: r.position || base.position || 'A', birth: r.birth || base.birth || '', height: r.height || base.height || '', weight: r.weight || base.weight || '', nationality: r.nationality || base.nationality || '' };
                            await setDoc(doc(db, `${basePath}/players/${id}`), p, {merge:true});
                            count++;
                        }
                    } else if(type === 'player-stats') {
                        const existing = roster.filter(p => p.season === activeSeason);
                        for(const r of rows) {
                            const id = `${activeSeason}_${normalize(r.name)}`;
                            const base = existing.find(p => normalize(p.name) === normalize(r.name)) || {};
                            const p = { ...base, season: activeSeason, name: r.name, position: r.position || base.position || 'A', number: r.number || base.number || '#', mj: r.mj||0, goals: r.goals||0, assists: r.assists||0, pts: r.pts||((r.goals||0)+(r.assists||0)), plusMinus: r.plusMinus, penalties: r.penalties||0 };
                            await setDoc(doc(db, `${basePath}/players/${id}`), p, {merge:true});
                            count++;
                        }
                    } else if(type === 'goalies') {
                        for(const r of rows) {
                            await setDoc(doc(db, `${basePath}/goalies/${activeSeason}_${normalize(r.name)}`), { ...r, season: activeSeason }, {merge:true});
                            count++;
                        }
                    } else if(type === 'league-players') {
                        for(const r of rows) {
                            await setDoc(doc(db, `${basePath}/league-players/${activeSeason}_${normalize(r.name)}`), { ...r, team: r.team || '', season: activeSeason }, {merge:true});
                            count++;
                        }
                    } else if(type === 'league-goalies') {
                        for(const r of rows) {
                            await setDoc(doc(db, `${basePath}/league-goalies/${activeSeason}_${normalize(r.name)}`), { ...r, team: r.team || '', season: activeSeason }, {merge:true});
                            count++;
                        }
                    }
                    if(type === 'calendar') {
                        const seasons = [...new Set(ffhgParsed.rows.map(r => r.season))].join(', ');
                        ffhgStatus(`${count} matchs importés ! Saison(s) : ${seasons}`, true);
                        lastResultCheck = 0;
                        setTimeout(() => { try { autoResultCheck(); } catch(e) { console.warn('article auto', e); } }, 4000);
                    } else {
                        ffhgStatus(`${count} entrées importées dans "${activeSeason}" !`, true);
                    }
                    // Ré-analyse pour refléter l'état
                    runFfhgAnalyze();
                } catch(err) {
                    console.error(err);
                    ffhgStatus('Erreur import : ' + err.message, false);
                }
            };
            const runFfhgCsv = () => {
                if(!ffhgParsed) { runFfhgAnalyze(); if(!ffhgParsed) return; }
                const rows = mapFFHGRows(ffhgParsed.type, ffhgParsed.rows);
                if(!rows.length) { ffhgStatus('Aucune ligne détectée.', false); return; }
                exportToCSV(`ffhg_${ffhgParsed.type}_${activeSeason}.csv`, rows);
            };
            const btnFfhgAnalyze = document.getElementById('btn-ffhg-analyze');
            if(btnFfhgAnalyze) btnFfhgAnalyze.onclick = runFfhgAnalyze;
            const btnFfhgImport = document.getElementById('btn-ffhg-import');
            if(btnFfhgImport) btnFfhgImport.onclick = runFfhgImport;
            const btnFfhgCsv = document.getElementById('btn-ffhg-csv');
            if(btnFfhgCsv) btnFfhgCsv.onclick = runFfhgCsv;
            const btnGcalAll = document.getElementById('btn-gcal-all');
            if(btnGcalAll) btnGcalAll.onclick = () => exportLynxIcs(false);
            const btnGcalHome = document.getElementById('btn-gcal-home');
            if(btnGcalHome) btnGcalHome.onclick = () => exportLynxIcs(true);
            const btnJumpLynx = document.getElementById('btn-jump-next-lynx');
            if(btnJumpLynx) btnJumpLynx.onclick = () => scrollSectionToNextMatch('lynx-calendar');
            const btnTestPush = document.getElementById('btn-test-push');
            if (btnTestPush) btnTestPush.onclick = async () => { try { await setDoc(doc(db, `${basePath}/settings/push-test`), { requestedAt: new Date().toISOString() }, { merge: true }); appAlert('Test demandé ! L\'action GitHub enverra une vraie notification push d\'ici 5 minutes (même site fermé). Reviens ici : la ligne « Test notifications » affichera le résultat.'); } catch (e) { appAlert('Erreur : ' + e.message); } };
            const btnForceRss = document.getElementById('btn-force-rss');
            if (btnForceRss) btnForceRss.onclick = async () => { try { await setDoc(doc(db, `${basePath}/settings/rss-state`), { lastCollectAt: 0 }, { merge: true }); appAlert('Cycle RSS + billetterie forcé ! L\'action GitHub l\'exécutera d\'ici 5 minutes — le panneau Diagnostic ci-dessus se mettra à jour.'); } catch (e) { appAlert('Erreur : ' + e.message); } };
            const btnTestBanner = document.getElementById('btn-test-banner');
            if (btnTestBanner) btnTestBanner.onclick = () => { renderTicketBanner([{ url: 'https://www.leslynx.com/billetterie', label: 'APERÇU TEST — Samedi 7 novembre 2026 à 20h00 · LES LYNX vs LES CORSAIRES DE NANTES', detectedAt: new Date().toISOString() }]); try { document.getElementById('home-summary').scrollIntoView({ behavior: 'smooth' }); } catch (e) {} appAlert('Aperçu de la bannière affiché en haut de l\'accueil (données de test — recharge la page pour l\'enlever).'); };

            // ---- v2.13 : tests visuels (données fictives — jamais en base) ----
            const mdTestMatch = (offsetMin, withScore) => {
                const d = new Date(Date.now() + offsetMin * 60000);
                const mk = { homeTeam: 'Les Lynx de Valence', awayTeam: 'Les Corsaires de Nantes', date: d.toISOString(), venue: 'Patinoire de Valence (test)' };
                if (withScore) { mk.scoreHome = 3; mk.scoreAway = 2; }
                return mk;
            };
            const mdTestRanking = () => { try { return seasonHasPoules(activeSeason) ? computeLiveRanking(activeSeason, 'B', rankingB.filter(r => r.season === activeSeason)) : computeLiveRanking(activeSeason, 'A', [...rankingA, ...rankingB].filter(r => r.season === activeSeason)); } catch (e) { return []; } };
            const mdShowBanner = (offsetMin, withScore, txt) => {
                const m = mdTestMatch(offsetMin, withScore);
                const dDay = new Date(); dDay.setHours(18, 30, 0, 0);
                const mkOther = (h, a) => ({ homeTeam: h, awayTeam: a, date: dDay.toISOString() });
                renderMatchDay([m], [m, mkOther('Équipe A FC', 'Équipe B HC'), mkOther('Équipe C HC', 'Équipe D HC')], mdTestRanking());
                try { document.getElementById('home-summary').scrollIntoView({ behavior: 'smooth' }); } catch (e) {}
                appAlert(txt + ' (données de test — recharge la page pour l\'enlever).');
            };
            const bMdEve = document.getElementById('btn-test-md-eve');
            if (bMdEve) bMdEve.onclick = () => mdShowBanner(1500, false, 'Bandeau veille de match affiché');
            const bMdDay = document.getElementById('btn-test-md-day');
            if (bMdDay) bMdDay.onclick = () => mdShowBanner(90, false, 'Bandeau Jour de match affiché (coup d\'envoi test dans 1h30)');
            const bMdLive = document.getElementById('btn-test-md-live');
            if (bMdLive) bMdLive.onclick = () => mdShowBanner(-40, true, 'Bandeau EN DIRECT affiché (score live test 3-2)');
            const bMdDone = document.getElementById('btn-test-md-done');
            if (bMdDone) bMdDone.onclick = () => mdShowBanner(-240, true, 'Bandeau match terminé affiché (score test 3-2)');
            const animTestSt = { homeName: 'Lynx de Valence', awayName: 'Les Corsaires de Nantes', homeId: 1, awayId: 2, homeScore: 3, awayScore: 2, events: [], players: [], ms: 3600000, chronoTxt: '60:00', period: 3, finished: false, paused: false, isOvertime: false, tab: false, competition: 'Poule B (test)', dateRencontre: '' };
            const animTestEnqueue = (item) => { liveAnimQ.length = 0; liveAnimQ.push(item); liveAnimPump(); };
            const bAnStart = document.getElementById('btn-test-anim-start');
            if (bAnStart) bAnStart.onclick = () => animTestEnqueue(liveAnimStart(animTestSt));
            const bAnGoal = document.getElementById('btn-test-anim-goal');
            if (bAnGoal) bAnGoal.onclick = () => animTestEnqueue(liveAnimGoal(animTestSt, { type: 'BUT', teamId: 1, time: '32:15', temps: 1935, detail: 'N° 17 Ugo Giffon (assist. N° 9 Jean Test, N° 11 Autre Test)', sit: 'SUP' }));
            const bAnGoalOpp = document.getElementById('btn-test-anim-goal-opp');
            if (bAnGoalOpp) bAnGoalOpp.onclick = () => animTestEnqueue(liveAnimGoal(animTestSt, { type: 'BUT', teamId: 2, time: '25:40', temps: 1540, detail: 'N° 9 Joueur Adverse (assist. N° 4)', sit: null }));
            const bAnPeriod = document.getElementById('btn-test-anim-period');
            if (bAnPeriod) bAnPeriod.onclick = () => animTestEnqueue(liveAnimPeriod(animTestSt, 2));
            const bAnEndWin = document.getElementById('btn-test-anim-end-win');
            if (bAnEndWin) bAnEndWin.onclick = () => animTestEnqueue(liveAnimEnd(animTestSt));
            const bAnEndLoss = document.getElementById('btn-test-anim-end-loss');
            if (bAnEndLoss) bAnEndLoss.onclick = () => animTestEnqueue(liveAnimEnd({ ...animTestSt, homeScore: 2, awayScore: 4 }));
            const bAnProl = document.getElementById('btn-test-anim-prol');
            if (bAnProl) bAnProl.onclick = () => animTestEnqueue(liveAnimProl(animTestSt));
            const bAnShot = document.getElementById('btn-test-anim-shot');
            if (bAnShot) bAnShot.onclick = () => animTestEnqueue(liveAnimShot(animTestSt, { type: 'TIR', teamId: 1, time: '35:12', temps: 2112, detail: 'N° 17 Ugo Giffon', team: 'VAL' }));
            const bAnTab = document.getElementById('btn-test-anim-tab');
            if (bAnTab) bAnTab.onclick = () => animTestEnqueue(liveAnimTab(animTestSt));
            const bInspect = document.getElementById('btn-inspect-ffhg');
            if (bInspect) bInspect.onclick = async () => {
                const box = document.getElementById('ffhg-inspect-result');
                const id = liveMatchNum(document.getElementById('live-match-url').value) || liveMatchNum((document.getElementById('admin-live-match-id') || {}).value || '');
                if (!id) { if (box) { box.classList.remove('hidden'); box.innerHTML = '<span class="text-orange-500 font-bold">Renseigne un numéro de rencontre dans l\'onglet Match Live puis relance.</span>'; } return; }
                if (box) { box.classList.remove('hidden'); box.innerHTML = '<span class="text-gray-400">⏳ Interrogation du flux FFHG…</span>'; }
                try {
                    const raw = await liveFetchText('https://www.hockeyfrance.com/competitions/wp-admin/admin-ajax.php?action=live_rencontre_maj&rencontre_id=' + id);
                    const data = JSON.parse(raw);
                    try { liveCapturePhotos(data); } catch (e) {}
                    const used = ['evenements', 'scores', 'chronometre', 'est_terminee', 'est_en_pause', 'joueurs', 'effectifs', 'competition', 'date_rencontre', 'mvps', 'tirs_aux_but', 'patinoire', 'journee', 'phase', 'periodes'];
                    const rows = Object.keys(data).sort().map(k => {
                        const v = data[k];
                        const t = Array.isArray(v) ? 'liste (' + v.length + ')' : typeof v;
                        let sample = '';
                        try {
                            const sv = Array.isArray(v) ? v[0] : v;
                            if (sv !== null && sv !== undefined) {
                                const j = (typeof sv === 'object') ? JSON.stringify(sv) : String(sv);
                                sample = j.length > 200 ? j.slice(0, 200) + '…' : j;
                            }
                        } catch (e) {}
                        return '<details class="px-2 py-1 rounded bg-white dark:bg-gray-700"><summary class="cursor-pointer font-mono"><b>' + xmlEsc(k) + '</b> — ' + t + (used.includes(k) ? ' — ✅ utilisé par l\'app' : ' — 🆕 non exploité') + '</summary><pre class="text-[10px] whitespace-pre-wrap break-all mt-1 opacity-80 overflow-x-auto">' + xmlEsc(sample) + '</pre></details>';
                    }).join('');
                    if (box) box.innerHTML = '<div class="mb-1 font-bold">Clés du flux (rencontre ' + xmlEsc(String(id)) + ') :</div>' + rows + '<div class="mt-1 text-gray-400">💡 Clique sur une clé pour voir un extrait de son contenu (premier élément des listes). Les clés 🆕 existent dans le flux mais ne sont pas affichées — dis-moi ce qui t\'intéresse et on les exploitera.</div>';
                } catch (e) { if (box) box.innerHTML = '<span class="text-red-500 font-bold">Erreur : ' + xmlEsc(e.message || String(e)) + '</span>'; }
            };
            const btnSavePhotos = document.getElementById('btn-save-player-photos');
            if (btnSavePhotos) btnSavePhotos.onclick = async () => {
                const ta = document.getElementById('player-photos-text');
                const stEl = document.getElementById('player-photos-status');
                if (!ta) return;
                try {
                    await setDoc(doc(db, `${basePath}/settings/player-photos`), { text: ta.value, updatedAt: new Date().toISOString() });
                    if (stEl) { stEl.textContent = '✅ Enregistré — visible immédiatement'; stEl.className = 'text-xs text-green-600 dark:text-green-400 font-bold'; setTimeout(() => { stEl.textContent = ''; }, 4000); }
                } catch (e) { if (stEl) { stEl.textContent = 'Erreur : ' + e.message; stEl.className = 'text-xs text-red-500 font-bold'; } }
            };

            // ============ NEW: FORMAT DE SAISON (ADMIN) ============
            const btnSaveFormat = document.getElementById('btn-save-format');
            if(btnSaveFormat) btnSaveFormat.onclick = async () => {
                const divSel = document.getElementById('season-format-select').value;
                const spots = Number(document.getElementById('season-playoff-spots').value) || 8;
                const mtInput = document.getElementById('season-maintien-spots');
                const mtSpots = mtInput ? (Number(mtInput.value) || 0) : 0;
                if(divSel === 'auto') { const prevDates = (seasonFormats[activeSeason] || {}).dates; if(prevDates) seasonFormats[activeSeason] = { dates: prevDates }; else delete seasonFormats[activeSeason]; }
                else seasonFormats[activeSeason] = { division: divSel, playoffSpots: spots, maintienSpots: mtSpots, hasPoules: (divSel === 'D2'), dates: (seasonFormats[activeSeason] || {}).dates || null };
                await setDoc(doc(db, `${basePath}/settings/general`), { seasonFormats }, {merge:true});
                appAlert(`Format de la saison ${activeSeason} sauvegardé.`);
                scheduleUI();
            };

            // ============ IMPORT RÈGLEMENT FFHG (copier-coller) — v2.17 : dates de phases + format ============
            const btnImportRules = document.getElementById('btn-import-rules');
            if(btnImportRules) btnImportRules.onclick = async () => {
                const raw = (document.getElementById('rules-paste-text').value || '').trim();
                const stEl = document.getElementById('rules-paste-status');
                const setSt = (msg, ok) => { if(stEl) { stEl.textContent = msg; stEl.className = 'text-xs font-bold ' + (ok ? 'text-green-600 dark:text-green-400' : 'text-red-500'); } };
                if(!raw) { setSt('Colle d\'abord le texte du règlement FFHG.', false); return; }
                const t = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                const MOIS = { janvier: 0, fevrier: 1, mars: 2, avril: 3, mai: 4, juin: 5, juillet: 6, aout: 7, septembre: 8, octobre: 9, novembre: 10, decembre: 11 };
                const parseFrDate = (s) => { const m = String(s).match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})/i); if(!m) return null; const mo = MOIS[String(m[2]).toLowerCase()]; return mo === undefined ? null : m[3] + '-' + String(mo + 1).padStart(2, '0') + '-' + m[1].padStart(2, '0'); };
                const phaseDates = (labels) => {
                    for(const lb of labels) {
                        const i = t.toLowerCase().indexOf(lb.toLowerCase());
                        if(i < 0) continue;
                        const seg = t.slice(i, i + 140);
                        const m = seg.match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})\s*[-\u2013\u2014]\s*(\d{1,2})\s+([a-z]+)\s+(\d{4})/i);
                        if(m) { const a = parseFrDate(m[1] + ' ' + m[2] + ' ' + m[3]), b = parseFrDate(m[4] + ' ' + m[5] + ' ' + m[6]); if(a && b) return [a, b]; }
                    }
                    return null;
                };
                const dates = { regular: phaseDates(['Saison reguliere', 'Phase 1']), playoffs: phaseDates(['Playoffs']), maintien: phaseDates(['Phase finale pour le maintien']) };
                const isUnique = /poule unique/i.test(t);
                const mTeams = t.match(/(\d+)\s*equipes/i);
                const mPoules = t.match(/(\d+)\s*poules/i);
                const poulesN = isUnique ? 1 : (mPoules ? Number(mPoules[1]) : 0);
                const teamsPerPoule = poulesN > 0 ? Math.max(2, Math.round((mTeams ? Number(mTeams[1]) : (poulesN === 1 ? 16 : poulesN * 10)) / poulesN)) : 0;
                let spots = 0, mS = t.match(/de la 5\S*me\s+a la (\d+)\S*me/i); if(mS) spots = Number(mS[1]);
                if(!spots && /(huit|8)\s+premieres\s+places/i.test(t)) spots = 8;
                let maint = -1;
                if(/de la 13\S*me\s+a la \d+\S*me/i.test(t) && teamsPerPoule) maint = teamsPerPoule - 12;
                if(maint < 0 && spots && teamsPerPoule) maint = Math.max(0, teamsPerPoule - spots);
                if(!poulesN || !spots) { setSt('Règlement non reconnu : colle la page « Formule » complète (Calendrier + Saison régulière).', false); return; }
                if(maint < 0) maint = 0;
                const hasDates = !!(dates.regular || dates.playoffs || dates.maintien);
                const prev = seasonFormats[activeSeason] || {};
                seasonFormats[activeSeason] = { division: poulesN > 1 ? 'D2' : 'D1', playoffSpots: spots, maintienSpots: maint, hasPoules: poulesN > 1, dates: hasDates ? dates : (prev.dates || null) };
                try { await setDoc(doc(db, `${basePath}/settings/general`), { seasonFormats }, {merge:true}); } catch (e) { setSt('Erreur d\'enregistrement : ' + String(e).slice(0, 120), false); return; }
                setSt('✅ ' + activeSeason + ' : ' + (poulesN > 1 ? 'D2 — ' + poulesN + ' poules de ' + teamsPerPoule : 'D1 — poule unique') + ' — playoffs top ' + spots + ', maintien ' + maint + ' dernière(s) place(s) par poule' + (hasDates ? ' — dates des phases enregistrées.' : ' (dates non trouvées dans le texte).'), true);
                scheduleUI();
            };

            // ============ NEW: EXPORT TOP GARDIENS LIGUE ============
            const btnExportLeagueGoalies = document.getElementById('btn-export-league-goalies');
            if(btnExportLeagueGoalies) btnExportLeagueGoalies.onclick = () => {
                const rows = leagueGoalies.filter(g => g.season === activeSeason).map(g => ({
                    RG: g.number || '', Nom: g.name, Équipe: g.team || '', MJ: g.mj||0, MJE: g.mje||0, Min: g.min||'-',
                    V: g.v||0, DPrl: g.dprl||0, D: g.d||0, Blan: g.blan||0, BC: g.bc||0,
                    Moy: (typeof g.moy === 'number' && isFinite(g.moy)) ? g.moy.toFixed(2).replace('.', ',') : '',
                    Arr: g.arr||0, "% Arr": (typeof g.pct === 'number' && isFinite(g.pct)) ? g.pct.toFixed(2).replace('.', ',') + '%' : '',
                    Saison: g.season
                }));
                exportToCSV(`top_gardiens_ligue_${activeSeason}.csv`, rows);
            };

            // ============ NEW: EXPORT CLASSEMENT ============
            const btnExportRanking = document.getElementById('btn-export-ranking');
            if(btnExportRanking) btnExportRanking.onclick = () => {
                const hasP = seasonHasPoules(activeSeason);
                const mkRows = (list, label) => sortRankFFHG(list, activeSeason).map((t,i) => ({
                    Rg: i+1, Équipe: t.team, Poule: label || (t.poule || ''), MJ: t.mj||0, V: t.v||0, Vp: t.vp||0, Dp: t.dp||0, D: t.d||0,
                    Pts: t.pts||0, BP: t.bp||0, BC: t.bc||0, Diff: t.bp-t.bc, Forme: t.form || '', Saison: activeSeason
                }));
                let rows = [];
                if (hasP) {
                    rows = rows.concat(mkRows(computeLiveRanking(activeSeason, 'A', rankingA.filter(r => r.season === activeSeason)), 'A'));
                    rows = rows.concat(mkRows(computeLiveRanking(activeSeason, 'B', rankingB.filter(r => r.season === activeSeason)), 'B'));
                } else {
                    rows = mkRows(computeLiveRanking(activeSeason, 'A', [...rankingA, ...rankingB].filter(r => r.season === activeSeason)), '');
                }
                exportToCSV(`classement_${activeSeason}.csv`, rows);
            };

            // ============ LIVE FFHG : alertes de buts en direct (sur cet appareil) ============
            let liveAlertsEnabled = false;
            const LIVE_STORE = 'lynx_live_settings';
            let liveTimer = null, liveWs = null, liveWsPinged = 0, liveProxyIdx = 0;
            let liveClock = null, liveClockTimer = null; // v2.22 : chrono qui avance entre les relevés
            let liveMatchStartTime = null, liveMatchStartMs = 0; // v2.25 : heure de début du match pour synchronisation globale
            let liveLastEngagementTime = null, liveLastEngagementMs = 0; // v2.25 : dernier engagement/reprise
            let liveClockSource = 'init'; // v2.25 : 'ffhg' | 'local' | 'sync' | 'engagement' | 'reset'
            let liveClockHistory = []; // v2.25 : historique des relevés pour détection anomalies
            let liveFirstPoll = true, livePrev = null, liveFilter = 'all', liveErrCount = 0, liveTitleTimer = null, livePunchBusy = false, liveDetectTried = false;
            let liveSeen = { goals: new Set(), events: new Set(), started: false, wasPaused: null, finished: false, maxTemps: 0, perEnded: new Set() };
            let liveFfhgDone = false, liveFfhgCheckedAt = 0, liveFfhgVp = ''; try { window.liveFfhgCheckedAt = 0; } catch (e9) {} // v2.55 : miroir global (le module 08 lit l'âge du cache) // v2.22 : la liste officielle FFHG (etat = T) fait foi sur la fin d'un match jamais clôturé dans le flux ; vp = victoire_par (PRL/TAB) pour les vraies prolongations
            let liveFastUntil = 0; // v2.18 : poll rapide (5 s) jusqu'à cette échéance quand une action vient d'être détectée
            let liveLastPoll = 0, liveChecking = false; // v2.18 : anti-chevauchement de relevés + rythme adaptatif
            let liveSlowUntil = 0, livePauseHold = 0, liveHoldMs = 0; // v2.62 : pendant une pause de tiers-temps on releve toutes les 2 min, et le panneau stats reste affiche
            const livePunchlines = [];
            const liveAnimQ = [];
            let liveAnimBusy = false, liveAnimTimer = null;
            const liveAudio = new Audio();

            function liveMatchNum(v) {
                const s = String(v || '').trim();
                const m = s.match(/rencontre\/(\d+)/);
                if (m) return m[1];
                const n = s.match(/^(\d{3,8})$/);
                return n ? n[1] : null;
            }
            const LIVE_PROXIES = [
                { name: 'corslol', build: u => 'https://api.cors.lol/?url=' + encodeURIComponent(u) },
                { name: 'jina', build: u => 'https://r.jina.ai/' + u, parse: t => { const i = t.indexOf('{'); return i > 0 ? t.slice(i) : t; } },
                { name: 'allorigins', build: u => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u) }
            ];
            async function liveFetchText(url) {
                const bust = url + '&_cb=' + Date.now();
                let lastErr = null;
                const errs = [];
                // v2.22 : tentative DIRECTE d'abord — si le site autorise le CORS, zéro intermédiaire ;
                // s'il le ferme, l'échec est immédiat et on enchaîne sur les relais (perte : ~1 s).
                try {
                    const ctrl = new AbortController();
                    const to = setTimeout(() => ctrl.abort(), 6000);
                    const r = await fetch(bust, { cache: 'no-store', signal: ctrl.signal });
                    clearTimeout(to);
                    if (r.ok) {
                        const t = await r.text();
                        if (t && t.length >= 50) return t;
                    }
                } catch (e) { /* attendu quand le CORS est fermé */ }
                for (let i = 0; i < LIVE_PROXIES.length; i++) {
                    const idx = (liveProxyIdx + i) % LIVE_PROXIES.length;
                    const p = LIVE_PROXIES[idx];
                    try {
                        const ctrl = new AbortController();
                        const to = setTimeout(() => ctrl.abort(), 15000);
                        const r = await fetch(p.build(bust), { cache: 'no-store', signal: ctrl.signal });
                        clearTimeout(to);
                        if (!r.ok) throw new Error('HTTP ' + r.status);
                        let t = await r.text();
                        if (p.parse) t = p.parse(t);
                        if (!t || t.length < 50) throw new Error('réponse vide');
                        liveProxyIdx = idx;
                        return t;
                    } catch (e) { lastErr = e; errs.push(p.name + ' : ' + (e && e.message ? e.message : 'erreur')); }
                }
                const err = new Error((lastErr && lastErr.message) || 'tous les relais ont échoué');
                err.details = errs.join(' ; '); // remonte dans les messages d'erreur (scan, synchro) : fini le diagnostic à l'aveugle
                throw err;
            }
            // Le flux FFHG contient parfois PLUSIEURS clés "evenements" (doublons PHP) :
            // JSON.parse ne garde que la dernière. On extrait donc toutes les listes du texte brut.
            function liveExtractEvents(raw) {
                const events = [];
                const key = '"evenements":';
                let pos = 0;
                while (pos < raw.length) {
                    const start = raw.indexOf(key, pos);
                    if (start === -1) break;
                    const arrStart = raw.indexOf('[', start);
                    if (arrStart === -1) break;
                    let depth = 0, inStr = false, escp = false, end = -1;
                    for (let i = arrStart; i < raw.length; i++) {
                        const ch = raw[i];
                        if (inStr) { if (escp) escp = false; else if (ch === '\\') escp = true; else if (ch === '"') inStr = false; continue; }
                        if (ch === '"') inStr = true;
                        else if (ch === '[') depth++;
                        else if (ch === ']') { depth--; if (depth === 0) { end = i; break; } }
                    }
                    if (end === -1) break;
                    try { const arr = JSON.parse(raw.slice(arrStart, end + 1)); if (Array.isArray(arr)) events.push(...arr); } catch (err) {}
                    pos = end + 1;
                }
                const byId = new Map();
                events.forEach(ev => {
                    const k = ev.id || (ev.type + '|' + (ev.temps || 0) + '|' + (ev.equipe && ev.equipe.id));
                    const prev = byId.get(k);
                    if (!prev || JSON.stringify(ev).length > JSON.stringify(prev).length) byId.set(k, ev);
                });
                return [...byId.values()].sort((a, b) => (a.temps || 0) - (b.temps || 0));
            }
            function livePlayerName(p) {
                if (!p) return '';
                const nom = p.nom_complet || ((p.prenom || '') + ' ' + (p.nom || '')).trim();
                const num = p.numero ? 'N°' + p.numero + ' ' : '';
                return (num + nom).trim();
            }
            function liveEvtDetail(ev) {
                // v2.22 : les temps morts EXISTENT dans le flux (vérifié sur Valence-Nantes) — libellé lisible avec l'équipe
                if (ev.type === 'TEMPS_MORT') { const t = ev.equipe ? (ev.equipe.libelle_complet || ev.equipe.libelle || '') : ''; return 'Temps mort' + (t ? ' — ' + t : ''); }
                const actor = ev.tireur || ev.joueur || ev.personne || ev.buteur || ev.gagnant || ev.participant;
                let d = livePlayerName(actor);
                if (ev.type === 'SANCTION') {
                    const t = (ev.type_sanction && (ev.type_sanction.libelle || ev.type_sanction)) || (ev.sanction && (ev.sanction.libelle || ev.sanction)) || '';
                    const dur = ev.duree || ev.temps_sanction || '';
                    if (t) d += (d ? ' — ' : '') + t;
                    if (dur) d += ' (' + dur + (typeof dur === 'number' ? ' min' : '') + ')';
                }
                if (ev.type === 'BUT') {
                    // v2.14 : le flux FFHG fournit les assists dans ev.assistants (liste de joueurs)
                    let ass1 = ev.assistant || ev.assist || (ev.assists && ev.assists[0]);
                    let ass2 = ev.assistant2 || ev.assist2 || (ev.assists && ev.assists[1]);
                    if (Array.isArray(ev.assistants)) { ass1 = ev.assistants[0]; ass2 = ev.assistants[1]; }
                    if (ass1) d += ' (assist. ' + livePlayerName(ass1) + (ass2 ? ', ' + livePlayerName(ass2) : '') + ')';
                }
                return d;
            }
            function liveMmss(sec) {
                sec = Math.max(0, Math.floor(sec));
                return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
            }
            function liveSitTxt(sit) { return sit === 'SUP' ? ' — 🔫 en supériorité numérique' : sit === 'INF' ? ' — 🛡️ but en infériorité !' : ''; }
            function livePenEnd(e) { let d = Number(e.dur); if (!isFinite(d) || d <= 0) d = 2; if (d <= 15) d *= 60; return (e.temps || 0) + d; }
            // Badge en direct : quelle équipe joue en infériorité, et le temps restant de la pénalité
            function livePPRender(st) {
                const el = document.getElementById('live-pp');
                if (!el) return;
                let html = '';
                if (!st.finished) {
                    const now = (st.ms || 0) / 1000;
                    st.events.filter(e => e.type === 'SANCTION').forEach(e => {
                        const end = livePenEnd(e);
                        if (e.teamId == null || (e.temps || 0) > now || now >= end) return;
                        const shortName = e.teamId === st.homeId ? st.homeName : (e.teamId === st.awayId ? st.awayName : e.team);
                        const other = e.teamId === st.homeId ? st.awayName : st.homeName;
                        html += '<span class="inline-flex flex-wrap items-center gap-1 mx-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">🙈 <b>' + xmlEsc(shortName) + '</b> en infériorité — <span class="tabular-nums">' + liveMmss(end - now) + '</span> <span class="text-gray-400 font-normal">· 🔫 sup. numérique ' + xmlEsc(other) + '</span></span>';
                    });
                }
                el.innerHTML = html;
                el.style.display = html ? '' : 'none';
            }
            // ---- v2.14 : MVP « joueur du match » (désignés par les staffs juste après la fin) + séance de fusillade ----
            function liveMvpsRender(st) {
                const el = document.getElementById('live-mvps');
                if (!el) return;
                if (!st.finished || !st.mvps || !st.mvps.length) { el.style.display = 'none'; return; }
                el.style.display = '';
                el.innerHTML = '<div class="text-[10px] font-black text-purple-500 dark:text-purple-300 uppercase tracking-wider mb-2">⭐ Joueur du match</div><div class="flex items-center justify-center flex-wrap gap-2 md:gap-4">' + st.mvps.map(x => {
                    const tn = x.teamId === st.homeId ? st.homeName : (x.teamId === st.awayId ? st.awayName : '');
                    const ph = playerPhotoOf(x.name);
                    return '<span class="inline-flex items-center gap-2 text-xs md:text-sm font-black">' + (ph ? '<img src="' + ph + '" alt="" class="w-8 h-8 md:w-10 md:h-10 rounded-full object-cover border-2 border-purple-300 dark:border-purple-700 shadow">' : '') + xmlEsc(x.name) + '<span class="font-bold text-gray-400">(' + xmlEsc(tn) + ')</span></span>';
                }).join('') + '</div>';
            }
            function liveTabRender(st) {
                const el = document.getElementById('live-tab');
                if (!el) return;
                if (!st.tab || st.finished) { el.style.display = 'none'; return; }
                el.style.display = '';
                const gh = st.events.filter(ev => ev.type === 'BUT' && (ev.temps || 0) >= 3899 && ev.teamId === st.homeId).length;
                const ga = st.events.filter(ev => ev.type === 'BUT' && (ev.temps || 0) >= 3899 && ev.teamId === st.awayId).length;
                el.innerHTML = '⚔️ <b>Fusillade en cours</b> — ' + xmlEsc(st.homeName) + ' <b class="tabular-nums">' + gh + '</b> · <b class="tabular-nums">' + ga + '</b> ' + xmlEsc(st.awayName) + (gh || ga ? ' <span class="text-gray-400">(buts réussis)</span>' : ' <span class="text-gray-400">aux tirs, décision imminente…</span>');
            }
            function liveParse(data, raw) {
                const rawEvents = liveExtractEvents(raw);
                const names = {};
                rawEvents.forEach(ev => { if (ev.equipe && ev.equipe.id != null) names[ev.equipe.id] = ev.equipe.libelle_court || ev.equipe.libelle || ev.equipe.libelle_complet || ''; });
                const scores = data.scores || [];
                // v2.14 : plan participant_id → nom (résolution des MVP et des joueurs sur la glace)
                const partMap = {};
                (Array.isArray(data.joueurs) ? data.joueurs : []).forEach(p => { if (p && p.participant_id != null) { const pmn = livePlayerName(p); if (pmn) partMap[p.participant_id] = pmn; } });
                let home = scores[0] || {}, away = scores[1] || {};
                // v2.18 : correction inversion — le flux FFHG ne garantit PAS l'ordre de scores[] (Valence receveur
                // pouvait sortir en 2e → carte, notifs et punchline IA inversées). On réordonne via le calendrier
                // du site : même paire d'équipes, même date à ±3 jours ; repli = ordre FFHG (comportement antérieur).
                try {
                    const nA = String(names[home.equipe_id] || ''), nB = String(names[away.equipe_id] || '');
                    if (nA && nB && (allMatches || []).length) {
                        const sameName = (x, y) => { const nx = normalize(x || ''), ny = normalize(y || ''); return !!(nx && ny && (nx === ny || nx.includes(ny) || ny.includes(nx))); };
                        const dp = String(data.date_rencontre || '').match(/(\d{2})[\/.-](\d{2})[\/.-](\d{4})/);
                        const evD = dp ? new Date(dp[3] + '-' + dp[2] + '-' + dp[1] + 'T12:00:00') : null;
                        const ref = evD || new Date();
                        const cal = allMatches.filter(m => m && m.date && m.season === activeSeason &&
                                ((sameName(m.homeTeam, nA) && sameName(m.awayTeam, nB)) || (sameName(m.homeTeam, nB) && sameName(m.awayTeam, nA))) &&
                                (!evD || Math.abs(new Date(m.date) - evD) <= 3 * 864e5))
                            .sort((a, b) => Math.abs(new Date(a.date) - ref) - Math.abs(new Date(b.date) - ref))[0];
                        if (cal && sameName(cal.homeTeam, nB) && !sameName(cal.homeTeam, nA)) { const tmp = home; home = away; away = tmp; }
                    }
                } catch (err) {}
                const ms = (data.chronometre && data.chronometre.milisecondes_total) || 0;
                const events = rawEvents.filter(ev => ev.id).map(ev => ({
                    id: ev.id, type: ev.type,
                    time: liveMmss(ev.temps != null ? ev.temps : 0),
                    temps: ev.temps || 0,
                    // v2.22 : sortie/retour de gardien — un REMPLACANT dont l'entrant ou le sortant n'est pas gardien
                    gk: ev.type === 'REMPLACANT' ? (() => { const isGk = (p) => { const pp = p && p.position; return !!pp && (pp.code === 'GB' || /gardien/i.test(String(pp.libelle || ''))); }; const o = ev.sortant, i2 = ev.entrant; if (isGk(o) && !isGk(i2)) return 'out'; if (isGk(i2) && !isGk(o)) return 'in'; return null; })() : null,
                    team: ev.equipe ? (ev.equipe.libelle_court || ev.equipe.libelle || '') : '',
                    teamId: ev.equipe ? ev.equipe.id : null,
                    detail: liveEvtDetail(ev),
                    // v2.22 : le flux référence le GARDIEN qui encaisse chaque but → stats gardiens automatiques
                    gkA: ev.type === 'BUT' && ev.gardien ? livePlayerName(ev.gardien) : null,
                    dur: (ev.duree != null ? ev.duree : ev.temps_sanction) || null,
                    sitRaw: ev.sup_numerique || ev.superiorite || ev.situation || ev.type_but || (ev.surnombre ? String(ev.surnombre.code || '') + ' ' + String(ev.surnombre.libelle || '') : null),
                    onIce: Array.isArray(ev.joueurs_plus_ids) ? ev.joueurs_plus_ids.map(pid => partMap[pid]).filter(Boolean) : null
                }));
                // v2.22 : la période se déduit des ÉVÉNEMENTS (temps du dernier événement) ET du chrono —
                // le chrono du flux peut rester à 00:00 ou reculer, les événements sont la vérité terrain.
                const evtMax = events.reduce((mx, ev) => Math.max(mx, ev.temps || 0), 0);
                const gkOut = {};
                events.forEach(ev => { if (ev.type === 'REMPLACANT' && ev.gk) gkOut[ev.teamId] = ev.gk === 'out'; });
                // v2.22 : prolongation = chrono > 60 min ET score ÉGAL — le chrono du flux peut dépasser 60 min
                // sur un match terminé dans le temps réglementaire (Valence-Nantes 3-1 du 07/11) : un score
                // final non nul rend la prolongation mathématiquement impossible, on ne croit plus le chrono seul.
                const isOvertime = ms > 3600000 && (home.score || 0) === (away.score || 0);
                // v2.14 : correction du détecteur de fusillade — les tirs cadrés du match (type TIR) étaient confondus
                // avec les tirs au but ! Fusillade = clé tirs_aux_but remplie, tentative/but à 65 min+ de chrono,
                // ou chrono arrêté après prolongation sur un score de parité.
                const tabRaw = Array.isArray(data.tirs_aux_but) ? data.tirs_aux_but : [];
                const tab = tabRaw.length > 0 ||
                    rawEvents.some(ev => (String(ev.type || '') === 'TIR' || ev.type === 'BUT') && (ev.temps || 0) >= 3899) ||
                    (!data.est_terminee && data.est_en_pause && ms >= 3899000 && (home.score || 0) === (away.score || 0));
                // ---- Supériorité / infériorité numérique ----
                // Fenêtres de pénalités : une pénalité de D minutes crée une infériorité de D*60 s de chrono
                const pensW = [];
                events.forEach(e => { if (e.type === 'SANCTION') { let d = Number(e.dur); if (!isFinite(d) || d <= 0) d = 2; if (d <= 15) d *= 60; pensW.push({ teamId: e.teamId, start: e.temps || 0, end: (e.temps || 0) + d }); } });
                events.forEach(e => {
                    if (e.type !== 'BUT') return;
                    let sit = null;
                    const rs = e.sitRaw != null ? String(e.sitRaw) : '';
                    if (rs && /sup/i.test(rs)) sit = 'SUP'; else if (rs && /inf/i.test(rs)) sit = 'INF';
                    if (!sit) {
                        // inférence : but pendant une pénalité adverse → sup. numérique ; pendant la sienne → but en infériorité
                        const opp = pensW.some(w => w.teamId != null && w.teamId !== e.teamId && (e.temps || 0) >= w.start && (e.temps || 0) < w.end);
                        const own = pensW.some(w => w.teamId != null && w.teamId === e.teamId && (e.temps || 0) >= w.start && (e.temps || 0) < w.end);
                        if (opp && !own) sit = 'SUP'; else if (own && !opp) sit = 'INF';
                    }
                    e.sit = sit;
                });
                // Joueurs alignés (data.joueurs du flux) — structure variable selon FFHG, on reste défensif
                const players = [];
                const rawPlayers = [];
                if (Array.isArray(data.joueurs)) rawPlayers.push(...data.joueurs);
                if (Array.isArray(data.effectifs)) rawPlayers.push(...data.effectifs);
            // v2.24 : détecter aussi les gardiens depuis data.gardiens si disponible
            if (Array.isArray(data.gardiens)) {
                data.gardiens.forEach(g => {
                    if (g && g.participant && g.participant.id) {
                        const gName = livePlayerName(g.participant);
                        if (gName && !rawPlayers.some(p => p && (p.id === g.participant.id || p.participant_id === g.participant.id || p.equipe_id === g.equipe_id && normalize(p.nom || p.name || '') === normalize(gName)))) {
                            rawPlayers.push({ id: g.participant.id, participant_id: g.participant.id, equipe_id: g.equipe_id, nom: gName, poste: 'Gardien', est_gardien: true, ...g });
                        }
                    }
                });
            }
            // v2.24 : détecter les gardiens depuis les événements (qui encaisse des buts)
            const goalieFromEvents = new Set();
            rawEvents.forEach(ev => {
                if (ev.gardien && ev.gardien.id) {
                    goalieFromEvents.add(String(ev.gardien.id));
                }
                if (ev.type === 'REMPLACANT' && ev.gk) {
                    if (ev.sortant && ev.sortant.id) goalieFromEvents.add(String(ev.sortant.id));
                    if (ev.entrant && ev.entrant.id) goalieFromEvents.add(String(ev.entrant.id));
                }
            });

                rawPlayers.forEach(p => {
                    if (!p || typeof p !== 'object') return;
                    const name = livePlayerName(p);
                    if (!name) return;
                    const teamId = (p.equipe && p.equipe.id) != null ? p.equipe.id : (p.equipe_id != null ? p.equipe_id : null);
                    const posteRaw = p.poste || p.role || p.position || '';
                    const posteStr = (typeof posteRaw === 'object' && posteRaw) ? String(posteRaw.libelle || posteRaw.nom || '') : String(posteRaw || '');
                    const isGoalie = /gardien|goalie/i.test(posteStr) || p.est_gardien === true || (goalieFromEvents && goalieFromEvents.has(String(p.id || p.participant_id || '')));
                    let saves = null, shots = null;
                    const s1 = (typeof p.statistiques === 'object' && p.statistiques) || {};
                    const s2 = (typeof p.stats === 'object' && p.stats) || {};
                    ['arrets', 'arret', 'arrêts', 'saves', 'arrets_total'].forEach(k => { if (saves === null && s1[k] != null) saves = Number(s1[k]) || 0; if (saves === null && s2[k] != null) saves = Number(s2[k]) || 0; if (saves === null && p[k] != null) saves = Number(p[k]) || 0; });
                    ['tirs_recus', 'tirs_reçus', 'tirs recus', 'shots'].forEach(k => { if (shots === null && s1[k] != null) shots = Number(s1[k]) || 0; if (shots === null && s2[k] != null) shots = Number(s2[k]) || 0; if (shots === null && p[k] != null) shots = Number(p[k]) || 0; });
                    players.push({ name, teamId, isGoalie, saves, shots });
                });
                // v2.14 : tirs cadrés par équipe + joueurs du match (MVP désignés par les staffs ~1 min après la fin)
                const shotsH = events.filter(e2 => e2.type === 'TIR' && e2.teamId === home.equipe_id).length;
                const shotsA = events.filter(e2 => e2.type === 'TIR' && e2.teamId === away.equipe_id).length;
                const mvps = (Array.isArray(data.mvps) ? data.mvps : []).map(mv2 => ({ teamId: mv2.equipe_id, name: partMap[mv2.participant_joueur_id] || '' })).filter(x2 => x2.name);
                return { homeName: names[home.equipe_id] || 'Domicile', awayName: names[away.equipe_id] || 'Visiteur',
                    homeId: home.equipe_id, awayId: away.equipe_id,
                    homeScore: home.score || 0, awayScore: away.score || 0,
                    chronoTxt: liveMmss(ms / 1000), period: Math.floor(Math.max(ms, evtMax * 1000) / 1200000) + 1, ms, evtMax, gkOut,
                    isOvertime, tab,
                    paused: !!data.est_en_pause, finished: !!data.est_terminee, events, players,
                    competition: data.competition || '', dateRencontre: data.date_rencontre || '',
                    shotsH, shotsA, mvps, patinoire: data.patinoire || '', journee: data.journee || null, phaseTxt: data.phase || '' };
            }
            // ---- Score par tiers-temps (chips) ----
            function livePeriodsFrom(st) {
                const perT = [[0, 0], [0, 0], [0, 0]], perP = [0, 0];
                st.events.filter(ev => ev.type === 'BUT').forEach(ev => {
                    const side = ev.teamId === st.homeId ? 0 : (ev.teamId === st.awayId ? 1 : -1);
                    if (side < 0) return;
                    const s = ev.temps || 0;
                    if (s < 1200) perT[0][side]++; else if (s < 2400) perT[1][side]++; else if (s < 3600) perT[2][side]++; else perP[side]++;
                });
                // v2.22 : la colonne Prol. n existe que si des buts y ont été marqués ou qu une prolongation est EN COURS —
                // plus de « Prol. 0-0 » fantôme sur un match gagné dans le temps réglementaire (une prolongation sans
                // but n existe pas au hockey : si personne ne marque, il y a des tirs au but, donc des buts en prol.)
                // v2.22 : la liste officielle FFHG (victoire_par) tranche, mais le score reste le juge de paix —
                // 'S' = temps réglementaire : tout temps > 3600 du flux est du bruit, Prol. masquée ;
                // 'PRL'/'TAB' = prolongation/fusillade : le but manquant n est reconstitué (1 au vainqueur, mort
                // subite) QUE si les événements du flux ne couvrent pas le score final — jamais fabriqué sinon.
                let vp = '';
                try { vp = typeof liveFfhgVp === 'string' ? liveFfhgVp : ''; } catch (e) {}
                if (st.finished && vp === 'S') { perP[0] = 0; perP[1] = 0; }
                else if (st.finished && (vp === 'PRL' || vp === 'TAB')) {
                    const evtH = perT[0][0] + perT[1][0] + perT[2][0] + perP[0];
                    const evtA = perT[0][1] + perT[1][1] + perT[2][1] + perP[1];
                    if (perP[0] + perP[1] === 0 && (evtH < (st.homeScore || 0) || evtA < (st.awayScore || 0))) perP[(st.homeScore || 0) > (st.awayScore || 0) ? 0 : 1] = 1;
                }
                const showP = perP[0] + perP[1] > 0 || (!st.finished && (st.isOvertime || st.tab));
let cur = 0;
if (!st.finished && !st.paused) {
    if (st.tab || st.isOvertime) cur = 4;
    else {
        const ms = st.ms || 0;
        if (ms < 1200000) cur = 1;
        else if (ms < 2400000) cur = 2;
        else if (ms < 3600000) cur = 3;
        else cur = 4;
    }
}


                const chip = (lbl, txt, hi) => '<div class="flex-1 py-1.5 rounded-lg text-center ' + (hi ? 'bg-gray-100 dark:bg-gray-800 ring-2 ring-lynx-red' : 'bg-gray-100 dark:bg-gray-800') + '"><div class="text-[9px] font-bold text-gray-400 uppercase tracking-wide">' + lbl + '</div><div class="text-xs md:text-sm font-black tabular-nums">' + txt + '</div></div>';
                let chips = chip('T1', perT[0][0] + '-' + perT[0][1], cur === 1) + chip('T2', perT[1][0] + '-' + perT[1][1], cur === 2) + chip('T3', perT[2][0] + '-' + perT[2][1], cur === 3);
                if (showP) chips += chip('Prol.', perP[0] + '-' + perP[1], cur === 4);
                return { perT, perP, chips };
            }
            // v2.18 : pause plausible = chrono proche d'une vraie limite de tiers (20/40/60 min, ±4 min).
            // Le flux peut basculer est_en_pause avec un chrono vide ou décalé → « fin du tiers-temps 0 » factice.
            function livePausePlausible(st) {
                if (!st.paused) return false;
                if ((st.ms || 0) >= 3600000) return true;
                const perIdx = Math.min(3, Math.round((st.ms || 0) / 1200000));
                return perIdx >= 1 && Math.abs((st.ms || 0) - perIdx * 1200000) <= 240000;
            }
            // v2.18 : stats d'intermission — score par tiers, minutes de pénalité, buteurs du match
            function liveStatsLines(st) {
                const per = livePeriodsFrom(st);
                const penMin = [0, 0];
                st.events.filter(ev => ev.type === 'SANCTION').forEach(ev => {
                    const side = ev.teamId === st.homeId ? 0 : (ev.teamId === st.awayId ? 1 : -1);
                    if (side < 0) return;
                    let d = Number(ev.dur); if (!isFinite(d) || d <= 0) d = 2; if (d > 15) d = d / 60;
                    penMin[side] += d;
                });
                const scorers = [];
                st.events.filter(ev => ev.type === 'BUT').forEach(ev => {
                    const tn = ev.teamId === st.homeId ? st.homeName : (ev.teamId === st.awayId ? st.awayName : '');
                    const mch = String(ev.detail || '').match(/^(.*?)\s*\(assist\..*\)$/i);
                    scorers.push({ name: (mch ? mch[1] : String(ev.detail || 'But')).trim().replace(/\s+/g, ' '), team: tn, temps: ev.temps || 0 });
                });
                return { perT: per.perT, perP: per.perP, penMin, scorers };
            }
            function liveAnimStats(st) {
                const s = liveStatsLines(st);
                const row = (lbl, h, a) => '<div class="flex items-center gap-2 py-0.5"><span class="w-14 shrink-0 text-[9px] md:text-[10px] font-bold text-white/70 uppercase tracking-wide">' + lbl + '</span><span class="flex-1 flex justify-between text-xs md:text-sm font-black tabular-nums"><span>' + h + '</span><span>' + a + '</span></span></div>';
                let rows = row('T1', s.perT[0][0], s.perT[0][1]) + row('T2', s.perT[1][0], s.perT[1][1]) + row('T3', s.perT[2][0], s.perT[2][1]);
                if (s.perP[0] + s.perP[1] > 0) rows += row('Prol.', s.perP[0], s.perP[1]);
                rows += row('Tirs cadrés', st.shotsH || 0, st.shotsA || 0) + row('Pén. (min)', Math.round(s.penMin[0]), Math.round(s.penMin[1]));
                const goals = s.scorers.map(g => xmlEsc(g.name) + ' <span class="opacity-70">(' + xmlEsc(g.team) + ')</span>');
                const goalsHtml = goals.length ? '<p class="m-0 mt-2 pt-2 border-t border-white/15 text-[10px] md:text-[11px] font-bold text-white/90 leading-snug">🚩 Buteurs : ' + goals.slice(0, 6).join(' · ') + (goals.length > 6 ? ' · +' + (goals.length - 6) : '') + '</p>' : '';
                return { key: 'period', dur: 7000, html: '<div class="rounded-2xl shadow-2xl overflow-hidden text-white" style="background:linear-gradient(135deg,#111827,#374151)"><div class="flex items-center justify-between gap-3 px-4 py-2"><div class="min-w-0"><p class="m-0 text-[9px] md:text-[10px] font-black uppercase tracking-[.18em] text-white/80 truncate">' + xmlEsc(st.homeName) + ' - ' + xmlEsc(st.awayName) + '</p><p class="m-0 text-lg md:text-xl font-black leading-tight">📊 STATS À LA PAUSE</p></div><p class="m-0 text-2xl md:text-3xl font-black tabular-nums shrink-0">' + st.homeScore + ' - ' + st.awayScore + '</p></div><div class="px-4 pb-3 pt-1 border-t border-white/15">' + rows + goalsHtml + '</div></div>' };
            }
            // ---- Probabilité de victoire (modèle logistique simple, 0 IA, recalculée à chaque relevé) ----
            function liveWinProb(st) {
                if (st.finished) return st.homeScore === st.awayScore ? 0.5 : (st.homeScore > st.awayScore ? 0.995 : 0.005);
                if (st.tab) return 0.5;
                const d = st.homeScore - st.awayScore;
                const frac = Math.max(0, Math.min(1, (st.ms || 0) / 3600000)); // fraction du temps réglementaire écoulée
                let base = 0.1; // avantage domicile léger
                try { // v2.21 : la base devient la probabilité pré-match du modèle du site (force des équipes, forme, dom/ext)
                    if (!liveProbModel || liveProbModel.season !== activeSeason) {
                        const playedAll = allMatches.filter(x => x.season === activeSeason && (!x.type || x.type === 'Saison') && isMatchFinished(x));
                        if (playedAll.length >= 3) liveProbModel = { season: activeSeason, model: buildPoolModel(playedAll) };
                    }
                    if (liveProbModel) {
                        const p0 = predictMatch(liveProbModel.model, st.homeName, st.awayName, Date.now());
                        const ph = Math.max(0.02, Math.min(0.98, p0.pHomeWin));
                        base = Math.log(ph / (1 - ph));
                    }
                } catch (e) {}
                let logit = base + d * (0.55 + 1.15 * frac); // chaque but pèse plus en fin de match
                if (st.isOvertime) logit = base * 0.3 + d * 0.45; // mort subie : plus anyone's game
                return 1 / (1 + Math.exp(-logit));
            }
            function liveProbRender(st) {
                const p = Math.round(liveWinProb(st) * 100);
                const bar = document.getElementById('live-prob-bar');
                if (bar) bar.style.width = p + '%';
                const h = document.getElementById('live-prob-home-pct'); if (h) h.textContent = p + ' %';
                const a = document.getElementById('live-prob-away-pct'); if (a) a.textContent = (100 - p) + ' %';
            }
            function liveBadgeRender(st) {
                const b = document.getElementById('live-badge');
                if (!b) return;
                let txt = 'EN DIRECT', cls = 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300', dot = '<span class="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse"></span>';
                if (st.finished) { txt = '🏁 TERMINÉ'; cls = 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300'; dot = ''; }
                else if (st.tab) { txt = '⚔️ TIRS AU BUT'; }
                else if (st.paused) { txt = '⏸ PAUSE'; cls = 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300'; dot = ''; }
                else if (st.isOvertime) { txt = '🔴 PROLONGATION'; }
                else if (!st.events.length && (st.ms || 0) < 1000) { txt = '🕐 EN ATTENTE'; cls = 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'; dot = ''; }
                b.className = 'shrink-0 inline-flex items-center gap-1.5 text-[10px] font-black px-2.5 py-1 rounded-full ' + cls;
                b.innerHTML = dot + txt;
            }
            // ---- Punchline IA à chaque but Lynx (courte, sans recherche web → quasi 0 quota) ----
            async function liveGoalPunch(st, ev) {
                // v2.18 : punchlines maison — si l'Admin en a défini, elles priment sur l'IA (0 quota, 0 appel)
                if (Array.isArray(customPunchlines) && customPunchlines.length) {
                    const pool = customPunchlines.map(s => String(s || '').trim()).filter(Boolean);
                    if (pool.length) {
                        livePunchlines.push({ temps: ev.temps || 0, text: pool[Math.floor(Math.random() * pool.length)] });
                        try { if (livePrev) liveRender(livePrev); } catch (e) {}
                        return;
                    }
                }
                if (!apiKey && !mistralApiKey) return; // pas de clé → pas de punchline (silencieux)
                if (livePunchBusy) return;
                try { const today = new Date().toISOString().slice(0, 10); const s = JSON.parse(localStorage.getItem('lynx_punch_quota') || '{}'); if (s.day === today && Number(s.n) >= 12) return; } catch (e) {}
                livePunchBusy = true;
                try {
                    const prompt = 'Match de hockey sur glace' + (liveFollowTeam ? ' — équipe suivie : ' + liveFollowTeam : ' des Lynx de Valence') + '. Situation : ' + st.homeName + ' mène ' + st.homeScore + ' à ' + st.awayScore + ' contre ' + st.awayName + '. But marqué à ' + ev.time + ' par : ' + (ev.detail || 'un joueur') + '. Écris UNE punchline de commentateur sportif français, ton enthousiaste et drôle, MAXIMUM 140 caractères. Réponds uniquement par la punchline, sans guillemets ni hashtags.';
                    const res = await callGemini({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 1.1, maxOutputTokens: 80 } });
                    if (res && res.ok && res.data && res.data.candidates && res.data.candidates[0] && res.data.candidates[0].content) {
                        const raw = (res.data.candidates[0].content.parts || []).map(p => p.text || '').join('');
                        let txt = raw.slice(0, 160);
                        while (txt && ('\u0022\u00AB\u00BB\u201C\u201D\u2018\u2019' + String.fromCharCode(39) + ' \n\t').indexOf(txt[0]) !== -1) txt = txt.slice(1);
                        while (txt && ('\u0022\u00AB\u00BB\u201C\u201D\u2018\u2019' + String.fromCharCode(39) + ' \n\t').indexOf(txt.slice(-1)) !== -1) txt = txt.slice(0, -1);
                        if (txt) {
                            livePunchlines.push({ temps: ev.temps || 0, text: txt });
                            try { const today = new Date().toISOString().slice(0, 10); const s = JSON.parse(localStorage.getItem('lynx_punch_quota') || '{}'); localStorage.setItem('lynx_punch_quota', JSON.stringify({ day: today, n: (s.day === today ? Number(s.n) || 0 : 0) + 1 })); } catch (e) {}
                            if (livePrev) liveRender(livePrev);
                        }
                    }
                } catch (e) { console.warn('punchline', e); } finally { livePunchBusy = false; }
            }
            // ---- Détection auto du match du jour (interface JSON FFHG via proxy, best effort) ----
            async function liveAutoDetect() {
                const btn = document.getElementById('live-btn-detect');
                const inp = document.getElementById('live-match-url');
                if (btn) { btn.disabled = true; btn.innerHTML = '🔍 Recherche…'; }
                let found = null, lastErr = null, foundWhen = '';
                // v2.22 : priorité au calendrier — un match avec n° FFHG attaché se trouve SANS aucun appel réseau.
                const hhmm = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
                try {
                    const nowT = Date.now();
                    const mineC = (allMatches || []).filter(m => m && m.season === activeSeason && m.ffhgId && (!m.type || m.type === 'Saison') && (liveIsMyTeam(m.homeTeam) || liveIsMyTeam(m.awayTeam)))
                        .map(m => ({ m, t: new Date(m.date).getTime() })).filter(x => isFinite(x.t)).sort((a, b) => a.t - b.t);
                    const curC = mineC.find(x => x.t <= nowT && nowT < x.t + 3.5 * 3600e3); // coup d'envoi → +3h30 : en cours probable
                    const d0C = new Date(); d0C.setHours(0, 0, 0, 0);
                    const todayC = mineC.find(x => x.t >= d0C.getTime() && x.t < d0C.getTime() + 24 * 3600e3);
                    const nextC = mineC.find(x => x.t > nowT);
                    const pick = curC || todayC || nextC;
                    if (pick) {
                        found = String(pick.m.ffhgId);
                        foundWhen = curC ? 'EN COURS (probable)' : (todayC ? 'aujourd\'hui à ' + hhmm(pick.t) : 'le ' + new Date(pick.t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + ' à ' + hhmm(pick.t) + ' (' + (pick.m.homeTeam || '') + ' – ' + (pick.m.awayTeam || '') + ')');
                    }
                } catch (e) {}
                if (!found) try {
                    const rows = await ffhgSeasonRows();
                    if (!rows.length) lastErr = new Error('vide');
                    const d0 = new Date(); d0.setHours(0, 0, 0, 0);
                    const d1 = new Date(d0.getTime() + 24 * 3600e3);
                    const mine = rows.filter(r => liveIsMyTeam(r.home) || liveIsMyTeam(r.homeFull) || liveIsMyTeam(r.away) || liveIsMyTeam(r.awayFull));
                    // v2.22 : match EN COURS prioritaire, puis match du jour, puis PROCHAIN match de l'équipe suivie (toutes dates)
                    found = (mine.find(r => r.live) || {}).id || null;
                    if (found) foundWhen = 'EN COURS en ce moment';
                    if (!found) {
                        const today = mine.find(r => { const t = new Date(r.date).getTime(); return t >= d0.getTime() && t < d1.getTime(); });
                        if (today) { found = today.id; foundWhen = 'aujourd\'hui à ' + new Date(today.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }
                    }
                    if (!found) {
                        const next = mine.filter(r => !r.done && !r.live && new Date(r.date).getTime() > Date.now()).sort((a, b) => new Date(a.date) - new Date(b.date))[0];
                        if (next) { found = next.id; foundWhen = 'le ' + new Date(next.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + ' à ' + new Date(next.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + ' (' + (next.homeFull || next.home) + ' – ' + (next.awayFull || next.away) + ')'; }
                    }
                } catch (e) { lastErr = e; }
                if (btn) { btn.disabled = false; btn.innerHTML = '🪄 <span class="hidden md:inline">Trouver le match du jour</span>'; }
                if (found) {
                    if (inp) inp.value = found;
                    const stl = document.getElementById('live-status-line');
                    if (stl) stl.textContent = '🪄 Match ' + (foundWhen || 'détecté') + ' (n° ' + found + ') — pré-rempli automatiquement. « Démarrer la surveillance » le jour J ; les alertes push, elles, se règlent dans Admin → RSS → Alertes buts.';
                } else {
                    const stl = document.getElementById('live-status-line');
                    if (stl) stl.textContent = '🪄 Aucun match de Valence détecté aujourd\'hui' + (lastErr ? ' (flux FFHG indisponible)' : '') + ' — colle le numéro du match à la main.';
                }
                return found;
            }
            // ---- Sons ----
            function liveLoadSettings() {
                try {
                    const s = JSON.parse(localStorage.getItem(LIVE_STORE) || '{}');
                    if (typeof s.volume === 'number') { liveAudio.volume = s.volume; const v = document.getElementById('live-volume'); if (v) v.value = s.volume; }
                    if (s.muted) { const m = document.getElementById('live-mute'); if (m) m.textContent = '🔇'; }
                    document.querySelectorAll('.live-sound').forEach(inp => { if (s.sounds && s.sounds[inp.dataset.key]) inp.value = s.sounds[inp.dataset.key]; });
                    document.querySelectorAll('.live-anim').forEach(inp => { const a = s.anims || {}; inp.checked = inp.dataset.key === 'master' ? a.master !== false : a[inp.dataset.key] !== false; });
                } catch (err) {}
            }
            function liveSaveSettings() {
                const sounds = {};
                document.querySelectorAll('.live-sound').forEach(inp => sounds[inp.dataset.key] = inp.value.trim());
                const anims = {};
                document.querySelectorAll('.live-anim').forEach(inp => anims[inp.dataset.key] = inp.checked);
                const m = document.getElementById('live-mute');
                const v = document.getElementById('live-volume');
                localStorage.setItem(LIVE_STORE, JSON.stringify({ sounds, anims, volume: v ? Number(v.value) : 0.8, muted: m ? m.textContent === '🔇' : false }));
            }
            function liveBeep(own, kind) {
                try {
                    const ctx = new (window.AudioContext || window.webkitAudioContext)();
                    let notes = own ? [523, 659, 784, 1047] : [392, 330, 262];
                    if (kind === 'shot') notes = own ? [880, 1150] : [560, 470]; // tir cadré : claquement court
                    notes.forEach((f, i) => {
                        const o = ctx.createOscillator(), g = ctx.createGain();
                        o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
                        const t = ctx.currentTime + i * 0.18;
                        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
                        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17); o.start(t); o.stop(t + 0.18);
                    });
                } catch (err) {}
            }
            function livePlay(key, own) {
                const m = document.getElementById('live-mute');
                if (m && m.textContent === '🔇') return;
                const inp = document.querySelector('.live-sound[data-key="' + key + '"]');
                const url = inp ? inp.value.trim() : '';
                const fb = () => liveBeep(own, key === 'shot' ? 'shot' : null);
                if (url) { liveAudio.src = url; liveAudio.play().catch(fb); } else fb();
            }
            // v2.18 : filtres de notifications fins — lus à la volée (portée module : le direct en a besoin hors du bloc push)
            function notifWants(key) {
                try { const p = JSON.parse(localStorage.getItem('lynx_notif_prefs') || '{}'); if (p.onlyDigest) return false; return p[key] !== false; } catch (e) { return true; }
            }
            function liveNotify(title, body, tag) {
                // v2.18 : chaque type d'alerte du direct respecte les préférences de l'appareil
                const t = String(tag || '');
                if ((t.startsWith('goal-') || t === 'live-start') && !notifWants('goals')) return; // coup d'envoi = famille « buts »
                if (t.startsWith('goal-') && String(title).startsWith('😬') && !notifWants('goalsOpp')) return; // but adverse
                if ((t === 'live-per' || t === 'live-res') && !notifWants('tiers')) return;
                if (t === 'live-end' && !notifWants('result')) return;
                try {
                    if (Notification.permission === 'granted') {
                        const o64 = { body, tag };
                        // v2.64 : iOS/PWA n'a pas le constructeur Notification → passer par le service worker (repli : constructeur)
                        if (navigator.serviceWorker) { navigator.serviceWorker.ready.then(r => r.showNotification(title, o64)).catch(() => { try { new Notification(title, o64); } catch (e2n) {} }); }
                        else { try { new Notification(title, o64); } catch (e2n) {} }
                    }
                } catch (err) {}
                if (/BUUUT|VICTOIRE|Défaite/i.test(title)) liveBlinkTitle(title);
            }
            function liveBlinkTitle(msg) {
                clearInterval(liveTitleTimer);
                let on = true, n = 0;
                liveTitleTimer = setInterval(() => {
                    document.title = on ? '⚡ ' + msg : 'Les Lynx de Valence - Hub V2026';
                    on = !on; if (++n > 12) { clearInterval(liveTitleTimer); document.title = 'Les Lynx de Valence - Hub V2026'; }
                }, 700);
            }
            // ---- Animations plein écran (direct + rattrapage dans l'ordre) ----
            function liveAnimEnabled(key) {
                try { const s = JSON.parse(localStorage.getItem(LIVE_STORE) || '{}'); const a = s.anims || {}; if (a.master === false) return false; return a[key] !== false; } catch (e) { return true; }
            }
            function liveScoreAt(st, t) {
                let h = 0, a = 0;
                st.events.filter(ev => ev.type === 'BUT' && (ev.temps || 0) <= t).forEach(ev => { if (ev.teamId === st.homeId) h++; else if (ev.teamId === st.awayId) a++; });
                return h + ' - ' + a;
            }
            function liveAnimCard(o) {
                let h = '<div class="rounded-2xl shadow-2xl overflow-hidden text-white text-left" style="background:' + o.grad + '">';
                if (o.catchUp) h += '<div class="bg-black/40 text-center py-0.5 text-[9px] font-black uppercase tracking-[.25em]">⏪ Rattrapage</div>';
                h += '<div class="flex items-center gap-3 p-3 md:p-4">';
                if (o.photo) h += '<img src="' + o.photo + '" alt="" class="h-10 w-10 md:h-14 md:w-14 object-cover rounded-full shrink-0 border-2 border-white/80 shadow-lg">';
                else if (o.logo) h += '<img src="' + o.logo + '" alt="" class="h-10 w-10 md:h-14 md:w-14 object-contain bg-white/95 rounded-full p-1 shrink-0">';
                h += '<div class="flex-1 min-w-0"><p class="m-0 text-[9px] md:text-[10px] font-black uppercase tracking-[.18em] text-white/80">' + (o.kicker || '') + '</p><p class="m-0 text-lg md:text-2xl font-black leading-tight">' + o.title + '</p>' + (o.sub ? '<p class="m-0 text-xs md:text-sm font-bold truncate">' + o.sub + '</p>' : '') + '</div>';
                if (o.score) h += '<div class="text-right shrink-0"><p class="m-0 text-2xl md:text-4xl font-black tabular-nums leading-none">' + o.score + '</p>' + (o.scoreSub ? '<p class="m-0 text-[9px] md:text-[10px] font-bold text-white/80 mt-1">' + o.scoreSub + '</p>' : '') + '</div>';
                h += '</div></div>';
                return h;
            }
            // ---- Takeover : animations immersives plein écran (v2.13) ----
            function liveTakeoverGoal(st, ev) {
                const teamName = ev.teamId === st.homeId ? st.homeName : st.awayName;
                const isLynx = liveIsMyTeam(teamName);
                const grad = isLynx ? 'linear-gradient(135deg,#7f0a1e 0%,#D90429 55%,#ff8a5c 100%)' : 'linear-gradient(135deg,#0f172a 0%,#334155 55%,#64748b 100%)';
                let scorer = ev.detail || '', assists = '';
                const mch = String(ev.detail || '').match(/^(.*?)\s*\((assist\..*)\)$/i);
                if (mch) { scorer = mch[1].trim(); assists = mch[2].trim(); }
                const sitTxt = ev.sit === 'SUP' ? '🔫 EN SUPÉRIORITÉ NUMÉRIQUE' : ev.sit === 'INF' ? '🛡️ BUT EN INFÉRIORITÉ NUMÉRIQUE !' : '';
                const scorerPh = playerPhotoOf(scorer);
                const assistPhs = assists ? assists.replace(/^assist\.\s*/i, '').split(',').map(a => playerPhotoOf(a)).filter(Boolean) : [];
                const icePhs = (ev.onIce || []).map(n2 => playerPhotoOf(n2)).filter(Boolean).slice(0, 6);
                // v2.18 : composition dynamique — photo du buteur en grand filigrane derrière (bien visible),
                // buteur à gauche qui glisse depuis la gauche, logo à droite qui arrive depuis la droite, score géant.
                return { key: 'takeover', dur: 5600, takeHtml: '<div class="takeover-wrap absolute inset-0 flex flex-col items-center justify-center text-center text-white overflow-hidden" style="background:' + grad + '">' +
                    (scorerPh ? '<img src="' + scorerPh + '" alt="" class="takeover-photo absolute left-[-10%] bottom-[-4%] h-[100%] object-contain pointer-events-none">' : '') +
                    '<img src="' + getLogo(teamName) + '" alt="" class="takeover-logo absolute -right-[10%] top-1/2 -translate-y-1/2 w-[60%] max-h-[75%] object-contain opacity-25 pointer-events-none">' +
                    '<div class="takeover-line relative z-10 w-full px-6 text-[10px] md:text-sm font-black uppercase tracking-[.3em] text-white/85">But ' + xmlEsc(teamName) + ' — ' + ev.time + '</div>' +
                    '<div class="takeover-line-2 takeover-pulse relative z-10 w-full px-6 text-5xl md:text-8xl font-black drop-shadow-lg">' + (isLynx ? 'BUUUT&nbsp;! 🏒' : '😬 BUT ADVERSE') + '</div>' +
                    '<div class="relative z-10 w-full flex items-center justify-between gap-2 md:gap-8 px-5 md:px-14 mt-2 md:mt-4">' +
                        '<div class="takeover-meet-l flex flex-col items-center md:items-start min-w-0 max-w-[48%]">' +
                            (scorerPh ? '<img src="' + scorerPh + '" alt="" class="takeover-pop w-24 h-24 md:w-44 md:h-44 rounded-full object-cover border-4 border-white/80 shadow-2xl">' : '') +
                            '<div class="text-base md:text-4xl font-black mt-2 break-words text-center md:text-left">' + xmlEsc(scorer || teamName) + '</div>' +
                            (assists ? '<div class="text-[10px] md:text-lg font-bold text-white/90 mt-0.5 text-center md:text-left">' + xmlEsc(assists) + '</div>' : '') +
                            (assistPhs.length ? '<div class="mt-1">' + assistPhs.map(u => '<img src="' + u + '" alt="" class="w-10 h-10 md:w-14 md:h-14 rounded-full object-cover border-2 border-white/70 inline-block mx-1 shadow-lg">').join('') + '</div>' : '') +
                        '</div>' +
                        '<div class="takeover-meet-r flex flex-col items-center md:items-end min-w-0 max-w-[42%]">' +
                            '<img src="' + getLogo(teamName) + '" alt="" class="w-20 h-20 md:w-44 md:h-44 object-contain drop-shadow-2xl">' +
                            '<div class="text-[10px] md:text-xl font-black mt-1 text-center md:text-right">' + xmlEsc(teamName) + '</div>' +
                        '</div>' +
                    '</div>' +
                    (icePhs.length ? '<div class="takeover-line-4 relative z-10 mt-1 opacity-80 px-4">' + icePhs.map(u => '<img src="' + u + '" alt="" class="w-7 h-7 md:w-9 md:h-9 rounded-full object-cover border border-white/50 inline-block mx-0.5">').join('') + '</div>' : '') +
                    (sitTxt ? '<div class="takeover-line-4 relative z-10 text-[10px] md:text-sm font-black uppercase tracking-widest text-white/90 mt-2">' + sitTxt + '</div>' : '') +
                    '<div class="takeover-line-5 relative z-10 text-4xl md:text-7xl font-black font-mono mt-2 md:mt-3 tabular-nums">' + st.homeScore + ' - ' + st.awayScore + '</div>' +
                    '<div class="takeover-line-5 relative z-10 text-[9px] md:text-xs font-bold uppercase tracking-widest text-white/80 mt-1">' + xmlEsc(st.homeName) + ' - ' + xmlEsc(st.awayName) + '</div>' +
                    '</div><div class="absolute bottom-5 inset-x-0 text-center text-[10px] font-bold text-white/60 uppercase tracking-widest">Toucher pour passer</div>' };
            }
            function liveTakeoverStart(st) {
                return { key: 'takeover', dur: 5000, takeHtml: '<div class="takeover-wrap absolute inset-0 flex flex-col items-center justify-center text-center px-4 text-white overflow-hidden" style="background:linear-gradient(135deg,#111827 0%,#1f2937 55%,#374151 100%)">' +
                    '<div class="flex items-center justify-center w-full">' +
                    '<img src="' + getLogo(st.homeName) + '" alt="" class="takeover-meet-l w-24 h-24 md:w-40 md:h-40 object-contain">' +
                    '<div class="text-2xl md:text-5xl font-black mx-2 md:mx-6">VS</div>' +
                    '<img src="' + getLogo(st.awayName) + '" alt="" class="takeover-meet-r w-24 h-24 md:w-40 md:h-40 object-contain">' +
                    '</div>' +
                    '<div class="takeover-line-2 takeover-pulse text-4xl md:text-7xl font-black mt-4">🥅 COUP D\'ENVOI&nbsp;!</div>' +
                    '<div class="takeover-line-3 text-xs md:text-xl font-bold text-white/85 mt-2">' + xmlEsc(st.homeName) + ' - ' + xmlEsc(st.awayName) + '</div>' +
                    (st.competition ? '<div class="takeover-line-4 text-[9px] md:text-xs font-bold uppercase tracking-widest text-white/60 mt-2">' + xmlEsc(st.competition) + '</div>' : '') +
                    '</div><div class="absolute bottom-5 inset-x-0 text-center text-[10px] font-bold text-white/60 uppercase tracking-widest">Toucher pour passer</div>' };
            }
            function liveTakeoverPeriod(st, n) {
                return { key: 'takeover', dur: 4200, takeHtml: '<div class="takeover-wrap absolute inset-0 flex flex-col items-center justify-center text-center px-6 text-white overflow-hidden" style="background:linear-gradient(135deg,#1e3a8a 0%,#2563eb 55%,#60a5fa 100%)">' +
                    '<div class="takeover-line text-[10px] md:text-sm font-black uppercase tracking-[.3em] text-white/85">Fin du tiers-temps ' + n + '</div>' +
                    '<div class="takeover-line-2 text-5xl md:text-8xl font-black mt-1">⏱ TIERS ' + n + ' TERMINÉ</div>' +
                    '<div class="takeover-line-3 text-4xl md:text-6xl font-black font-mono mt-4 tabular-nums">' + st.homeScore + ' - ' + st.awayScore + '</div>' +
                    '<div class="takeover-line-4 text-[9px] md:text-xs font-bold uppercase tracking-widest text-white/80 mt-1">' + xmlEsc(st.homeName) + ' - ' + xmlEsc(st.awayName) + '</div>' +
                    '</div><div class="absolute bottom-5 inset-x-0 text-center text-[10px] font-bold text-white/60 uppercase tracking-widest">Toucher pour passer</div>' };
            }
            function liveTakeoverProl(st) {
                return { key: 'takeover', dur: 4600, takeHtml: '<div class="takeover-wrap absolute inset-0 flex flex-col items-center justify-center text-center px-6 text-white overflow-hidden" style="background:linear-gradient(135deg,#7f1d1d 0%,#dc2626 55%,#f97316 100%)">' +
                    '<div class="takeover-line text-[10px] md:text-sm font-black uppercase tracking-[.3em] text-white/85">Mort subite — le prochain but gagne</div>' +
                    '<div class="takeover-line-2 takeover-pulse text-4xl md:text-7xl font-black mt-1">🔴 PROLONGATION&nbsp;!</div>' +
                    '<div class="takeover-line-3 text-4xl md:text-6xl font-black font-mono mt-4 tabular-nums">' + st.homeScore + ' - ' + st.awayScore + '</div>' +
                    '<div class="takeover-line-4 text-[9px] md:text-xs font-bold uppercase tracking-widest text-white/80 mt-1">' + xmlEsc(st.homeName) + ' - ' + xmlEsc(st.awayName) + '</div>' +
                    '</div><div class="absolute bottom-5 inset-x-0 text-center text-[10px] font-bold text-white/60 uppercase tracking-widest">Toucher pour passer</div>' };
            }
            function liveTakeoverTab(st) {
                return { key: 'takeover', dur: 4600, takeHtml: '<div class="takeover-wrap absolute inset-0 flex flex-col items-center justify-center text-center px-6 text-white overflow-hidden" style="background:linear-gradient(135deg,#4c1d95 0%,#7c3aed 55%,#c084fc 100%)">' +
                    '<div class="takeover-line text-[10px] md:text-sm font-black uppercase tracking-[.3em] text-white/85">Décision aux tirs</div>' +
                    '<div class="takeover-line-2 takeover-pulse text-4xl md:text-7xl font-black mt-1">⚔️ TIRS AU BUT&nbsp;!</div>' +
                    '<div class="takeover-line-3 text-4xl md:text-6xl font-black font-mono mt-4 tabular-nums">' + st.homeScore + ' - ' + st.awayScore + '</div>' +
                    '<div class="takeover-line-4 text-[9px] md:text-xs font-bold uppercase tracking-widest text-white/80 mt-1">' + xmlEsc(st.homeName) + ' - ' + xmlEsc(st.awayName) + '</div>' +
                    '</div><div class="absolute bottom-5 inset-x-0 text-center text-[10px] font-bold text-white/60 uppercase tracking-widest">Toucher pour passer</div>' };
            }
            function liveTakeoverEnd(st) {
                const mySide = liveIsMyTeam(st.homeName) ? 'home' : (liveIsMyTeam(st.awayName) ? 'away' : '');
                const draw = st.homeScore === st.awayScore;
                const won = draw ? null : (mySide ? (mySide === 'home' ? st.homeScore > st.awayScore : st.awayScore > st.homeScore) : null);
                let grad, title, kick;
                if (draw) { grad = 'linear-gradient(135deg,#111827 0%,#374151 100%)'; title = '🤝 MATCH NUL'; kick = 'Coup de sifflet final'; }
                else if (won === true) { grad = 'linear-gradient(135deg,#14532d 0%,#16a34a 55%,#a3e635 100%)'; title = '🏆 VICTOIRE DES LYNX&nbsp;!'; kick = 'Coup de sifflet final — bien joué&nbsp;!'; }
                else if (won === false) { grad = 'linear-gradient(135deg,#1f2937 0%,#4b5563 100%)'; title = '💔 DÉFAITE…'; kick = 'Coup de sifflet final'; }
                else { grad = 'linear-gradient(135deg,#111827 0%,#4b5563 100%)'; title = '🏁 MATCH TERMINÉ'; kick = 'Coup de sifflet final'; }
                const winName = draw ? '' : (st.homeScore > st.awayScore ? st.homeName : st.awayName);
                const mvpNames = (st.mvps && st.mvps.length) ? xmlEsc(st.mvps.map(x => x.name).join(' & ')) : '';
                return { key: 'takeover', dur: 5500, takeHtml: '<div class="takeover-wrap absolute inset-0 flex flex-col items-center justify-center text-center px-6 text-white overflow-hidden" style="background:' + grad + '">' +
                    '<div class="takeover-line text-[10px] md:text-sm font-black uppercase tracking-[.3em] text-white/85">' + kick + '</div>' +
                    '<div class="takeover-line-2 takeover-pulse text-4xl md:text-8xl font-black mt-1">' + title + '</div>' +
                    (winName ? '<div class="takeover-line-3 text-sm md:text-2xl font-black mt-2 opacity-90">' + xmlEsc(winName) + ' s\'impose</div>' : '') +
                    (mvpNames ? '<div class="takeover-line-3 text-xs md:text-lg font-black mt-2 text-white/90">⭐ Joueur du match : ' + mvpNames + '</div>' : '') +
                    '<div class="takeover-line-4 text-4xl md:text-7xl font-black font-mono mt-3 tabular-nums">' + st.homeScore + ' - ' + st.awayScore + '</div>' +
                    '<div class="takeover-line-5 text-[9px] md:text-xs font-bold uppercase tracking-widest text-white/80 mt-1">' + xmlEsc(st.homeName) + ' - ' + xmlEsc(st.awayName) + (liveHadOvertime(st) ? (st.tab ? ' (fusillade)' : ' (prolongation)') : '') + '</div>' +
                    '</div><div class="absolute bottom-5 inset-x-0 text-center text-[10px] font-bold text-white/60 uppercase tracking-widest">Toucher pour passer</div>' };
            }
            function liveAnimGoal(st, ev, catchUp) {
                const teamName = ev.teamId === st.homeId ? st.homeName : st.awayName;
                // v2.22 : code couleur — but de l'équipe suivie en rouge, but adverse en bleu
                const mine = liveIsMyTeam(teamName);
                const it = { key: 'goal', dur: 5000, html: liveAnimCard({ grad: mine ? 'linear-gradient(135deg,#D90429,#ff8a5c)' : 'linear-gradient(135deg,#1e3a8a,#60a5fa)', kicker: 'But ' + xmlEsc(teamName) + ' — ' + ev.time, title: mine ? 'BUUUT ! 🏒' : '😬 BUT ADVERSE', sub: xmlEsc((ev.detail || '') + (ev.sit === 'SUP' ? ' — 🔫 en supériorité numérique' : ev.sit === 'INF' ? ' — 🛡️ but en infériorité !' : '')), logo: getLogo(teamName), photo: playerPhotoOf(ev.detail), score: catchUp ? liveScoreAt(st, ev.temps || 0) : st.homeScore + ' - ' + st.awayScore, scoreSub: xmlEsc(st.homeName + ' - ' + st.awayName), catchUp }) };
                if (!catchUp) { const tk = liveTakeoverGoal(st, ev); it.takeHtml = tk.takeHtml; it.takeDur = tk.dur; }
                return it;
            }
            function liveAnimPen(st, ev, catchUp) {
                const teamName = ev.teamId === st.homeId ? st.homeName : st.awayName;
                return { key: 'pen', dur: 4200, html: liveAnimCard({ grad: 'linear-gradient(135deg,#b45309,#fbbf24)', kicker: 'Pénalité ' + xmlEsc(teamName) + ' — ' + ev.time, title: '⛔ PÉNALITÉ', sub: xmlEsc(ev.detail || ''), logo: getLogo(teamName), score: catchUp ? liveScoreAt(st, ev.temps || 0) : st.homeScore + ' - ' + st.awayScore, scoreSub: xmlEsc(st.homeName + ' - ' + st.awayName), catchUp }) };
            }
            // v2.14 : tir cadré — carte compacte éclair (jamais plein écran), un seul par relevé
            function liveAnimShot(st, ev) {
                const teamName = ev.teamId === st.homeId ? st.homeName : st.awayName;
                return { key: 'shot', dur: 2200, html: liveAnimCard({ grad: 'linear-gradient(135deg,#374151,#9ca3af)', kicker: 'Tir ' + xmlEsc(teamName) + ' — ' + ev.time, title: '🎯 TIR CADRÉ', sub: xmlEsc(ev.detail || ''), logo: getLogo(teamName), photo: playerPhotoOf(ev.detail) }) };
            }
            function liveAnimStart(st, catchUp) {
                const it = { key: 'start', dur: 4200, html: liveAnimCard({ grad: 'linear-gradient(135deg,#111827,#4b5563)', kicker: xmlEsc(st.competition || 'Match des Lynx'), title: '🥅 COUP D\'ENVOI !', sub: xmlEsc(st.homeName + ' vs ' + st.awayName), catchUp }) };
                if (!catchUp) { const tk = liveTakeoverStart(st); it.takeHtml = tk.takeHtml; it.takeDur = tk.dur; }
                return it;
            }
            function liveAnimPeriod(st, n, catchUp) {
                const it = { key: 'period', dur: 3800, html: liveAnimCard({ grad: 'linear-gradient(135deg,#1e3a8a,#3b82f6)', kicker: 'Fin du tiers-temps ' + n, title: '⏱ FIN DU TIERS ' + n, score: catchUp ? liveScoreAt(st, n * 1200) : st.homeScore + ' - ' + st.awayScore, scoreSub: xmlEsc(st.homeName + ' - ' + st.awayName), catchUp }) };
                if (!catchUp) { const tk = liveTakeoverPeriod(st, n); it.takeHtml = tk.takeHtml; it.takeDur = tk.dur; }
                return it;
            }
            function liveAnimReprise(st, n) {
                return { key: 'reprise', dur: 3600, html: liveAnimCard({ grad: 'linear-gradient(135deg,#065f46,#34d399)', kicker: 'Reprise du tiers ' + n, title: '▶️ C\'EST REPARTI !', score: st.homeScore + ' - ' + st.awayScore, scoreSub: xmlEsc(st.homeName + ' - ' + st.awayName) }) };
            }
            function liveAnimProl(st, catchUp) {
                const it = { key: 'prol', dur: 4200, html: liveAnimCard({ grad: 'linear-gradient(135deg,#7f1d1d,#ef4444)', kicker: 'Mort subite', title: '🔴 PROLONGATION !', score: st.homeScore + ' - ' + st.awayScore, scoreSub: xmlEsc(st.homeName + ' - ' + st.awayName), catchUp }) };
                if (!catchUp) { const tk = liveTakeoverProl(st); it.takeHtml = tk.takeHtml; it.takeDur = tk.dur; }
                return it;
            }
            function liveAnimTab(st, catchUp) {
                const it = { key: 'prol', dur: 4200, html: liveAnimCard({ grad: 'linear-gradient(135deg,#4c1d95,#a855f7)', kicker: 'Décision', title: '⚔️ TIRS AU BUT !', score: st.homeScore + ' - ' + st.awayScore, scoreSub: xmlEsc(st.homeName + ' - ' + st.awayName), catchUp }) };
                if (!catchUp) { const tk = liveTakeoverTab(st); it.takeHtml = tk.takeHtml; it.takeDur = tk.dur; }
                return it;
            }
            function liveAnimEnd(st, catchUp) {
                const win = st.homeScore === st.awayScore ? null : (st.homeScore > st.awayScore ? st.homeName : st.awayName);
                const grad = win ? (liveIsMyTeam(win) ? 'linear-gradient(135deg,#166534,#84cc16)' : 'linear-gradient(135deg,#374151,#6b7280)') : 'linear-gradient(135deg,#111827,#4b5563)';
                const it = { key: 'end', dur: 5000, html: liveAnimCard({ grad, kicker: 'Coup de sifflet final', title: '🏁 MATCH TERMINÉ', sub: win ? 'Victoire ' + xmlEsc(win) : 'Égalité', score: st.homeScore + ' - ' + st.awayScore, scoreSub: xmlEsc(st.homeName + ' - ' + st.awayName), catchUp }) };
                if (!catchUp) { const tk = liveTakeoverEnd(st); it.takeHtml = tk.takeHtml; it.takeDur = tk.dur; }
                return it;
            }
            function liveEnqueueAnim(item) {
                if (!item || !liveAnimEnabled(item.key)) return;
                // v2.23 : un tir éphémère ne s'accumule pas dans la file — on remplace le tir en attente par le nouveau
                if (item.key === 'shot') { for (let qi = liveAnimQ.length - 1; qi >= 0; qi--) { if (liveAnimQ[qi] && liveAnimQ[qi].key === 'shot') liveAnimQ.splice(qi, 1); } }
                liveAnimQ.push(item);
                liveAnimPump();
            }
            function liveAnimPump() {
                if (liveAnimBusy || !liveAnimQ.length) return;
                if (document.visibilityState === 'hidden') return; // en arrière-plan : ça rejouera au retour
                const it = liveAnimQ.shift();
                liveAnimBusy = true;
                if (it.takeHtml && liveAnimEnabled('takeover')) { liveTakeoverShow(it); return; }
                if (!it.html) { liveAnimBusy = false; liveAnimPump(); return; } // v2.22 : takeover désactivé → on saute l'élément au lieu d'afficher une carte vide
                const layer = document.getElementById('live-anim-layer');
                if (!layer) { liveAnimBusy = false; return; } // v2.22 : couche absente → on stoppe net au lieu de vider la file dans le vide
                if (layer) {
                    layer.innerHTML = '';
                    layer.style.display = '';
                    const card = document.createElement('div');
                    card.className = 'live-anim-card pointer-events-none w-full max-w-[94vw] md:max-w-xl';
                    card.innerHTML = it.html;
                    layer.appendChild(card);
                    const skip = document.createElement('button');
                    skip.className = 'pointer-events-auto mt-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-black/60 text-white shadow';
                    skip.textContent = liveAnimQ.length ? '⏭ Passer (+' + liveAnimQ.length + ' en attente)' : '⏭ Passer';
                    skip.onclick = () => { liveAnimQ.length = 0; liveAnimFinish(); };
                    layer.appendChild(skip);
                }
                clearTimeout(liveAnimTimer);
                liveAnimTimer = setTimeout(liveAnimFinish, it.dur);
            }
            function liveAnimFinish() {
                clearTimeout(liveAnimTimer);
                const layer = document.getElementById('live-anim-layer');
                const card = layer ? layer.querySelector('.live-anim-card') : null;
                if (card) card.classList.add('out');
                setTimeout(() => { if (layer) { layer.innerHTML = ''; if (!liveAnimQ.length) layer.style.display = 'none'; } liveAnimBusy = false; liveAnimPump(); }, 380);
            }
            // ---- v2.13 : takeovers plein écran des moments forts ----
            function liveTakeoverShow(it) {
                const ov = document.getElementById('live-takeover');
                if (!ov) { liveAnimFinish(); return; }
                ov.style.display = '';
                ov.innerHTML = it.takeHtml;
                ov.onclick = () => { liveAnimQ.length = 0; liveTakeoverHide(true); };
                clearTimeout(liveAnimTimer);
                liveAnimTimer = setTimeout(() => liveTakeoverHide(false), it.takeDur || it.dur);
            }
            function liveTakeoverHide(now) {
                clearTimeout(liveAnimTimer);
                const ov = document.getElementById('live-takeover');
                const wrap = ov ? ov.querySelector('.takeover-wrap') : null;
                if (!wrap || now) { if (ov) { ov.innerHTML = ''; ov.style.display = 'none'; ov.onclick = null; } liveAnimBusy = false; liveAnimPump(); return; }
                wrap.style.transition = 'opacity .3s ease'; wrap.style.opacity = '0';
                setTimeout(() => { if (ov) { ov.innerHTML = ''; ov.style.display = 'none'; ov.onclick = null; } liveAnimBusy = false; liveAnimPump(); }, 300);
            }
            // ---- v2.18 : Revivre un match — rejoue le déroulé d'un rapport live archivé (animations plein écran) ----
            async function populateLiveReplay() {
                try {
                    const sel = document.getElementById('live-replay-select'); if (!sel) return;
                    // v2.33 : source = lvLiveReportsClean — un match = une entrée dans la liste « Revivre ».
                    const reps = ((typeof lvLiveReportsClean === 'function') ? (await lvLiveReportsClean()).kept.map(k => Object.assign({}, k.rep, { events: k.events, _id: k.id })) : (await dbFetchCol('live-reports')).map(d => ({ ...d.data, _id: d.id })))
                        .filter(r => r && Array.isArray(r.events) && r.events.length && (!r.season || String(r.season) === String(activeSeason)))
                        .sort((x, y) => new Date(y.date || 0) - new Date(x.date || 0));
                    const keep = sel.value;
                    sel.innerHTML = '<option value="">— choisir un match —</option>' + reps.map((r, i) => `<option value="${i}">${new Date(r.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} — ${xmlEsc(r.homeTeam || '?')} ${Number(r.scoreHome) || 0}-${Number(r.scoreAway) || 0} ${xmlEsc(r.awayTeam || '?')}</option>`).join('');
                    if (keep && reps[Number(keep)]) sel.value = keep;
                    window._liveReplayReps = reps;
                } catch (e) { console.warn('populateLiveReplay', e); }
            }
            function replayMatchReport(rep) {
                if (!rep || !rep.events || !rep.events.length) { appAlert('Aucun déroulé enregistré pour ce match.'); return; }
                liveAnimQ.length = 0;
                const st = { homeId: 'H', awayId: 'A', homeName: rep.homeTeam || '?', awayName: rep.awayTeam || '?', homeScore: 0, awayScore: 0, competition: rep.phase || '', isOvertime: !!rep.isProl, tab: !!rep.tab, mvps: (rep.mvps || []).map(x => ({ name: String(x).replace(/\s*\([^)]*\)$/, '') })) };
                liveAnimQ.push(liveTakeoverStart(st));
                const goals = [...rep.events].filter(e => e && e.ty === 'BUT' && (e.side === 'H' || e.side === 'A')).sort((x, y) => (x.t || 0) - (y.t || 0));
                let h = 0, a = 0; const crossed = [false, false];
                goals.forEach(e => {
                    const t = Number(e.t) || 0;
                    if (t >= 20 && !crossed[0]) { crossed[0] = true; liveAnimQ.push(liveTakeoverPeriod(st, 1)); }
                    if (t >= 40 && !crossed[1]) { crossed[1] = true; liveAnimQ.push(liveTakeoverPeriod(st, 2)); }
                    if (e.side === 'H') h++; else a++;
                    st.homeScore = h; st.awayScore = a;
                    const teamName = e.side === 'H' ? st.homeName : st.awayName;
                    const ev = { temps: t, time: e.time || (Math.floor(t) + 'e min'), detail: e.who || '', sit: e.sit || null, onIce: e.ice ? String(e.ice).split(/\s*,\s*/) : [], teamId: e.side };
                    const item = liveTakeoverGoal(st, ev);
                    item.html = liveAnimCard({ grad: 'linear-gradient(135deg,#D90429,#ff8a5c)', kicker: 'But ' + xmlEsc(teamName) + ' — ' + ev.time, title: 'BUUUT ! 🏒', sub: xmlEsc((e.who || '') + (e.sit === 'SUP' ? ' — 🔫 en supériorité numérique' : e.sit === 'INF' ? ' — 🛡️ but en infériorité !' : '')), logo: getLogo(teamName), photo: playerPhotoOf(e.who || ''), score: h + ' - ' + a, scoreSub: xmlEsc(st.homeName + ' - ' + st.awayName) });
                    liveAnimQ.push(item);
                });
                if (goals.length) liveAnimQ.push(liveTakeoverPeriod(st, 3));
                if (rep.isProl) liveAnimQ.push(liveTakeoverProl(st));
                if (rep.tab) liveAnimQ.push(liveTakeoverTab(st));
                st.homeScore = Number(rep.scoreHome) || h; st.awayScore = Number(rep.scoreAway) || a;
                liveAnimQ.push(liveTakeoverEnd(st));
                liveAnimPump();
            }
            // ---- Rendu ----
            // Rapport live : tout le déroulé du match est enregistré en base (live-reports)
            // pour que les articles IA et les stats s'en servent (buts horodatés, assists, pénalités, sup/inf)
            function liveResultId(st) {
                let dIso = new Date().toISOString();
                const dp = String(st.dateRencontre || '').match(/(\d{2})[\/.-](\d{2})[\/.-](\d{4})/);
                if (dp) dIso = new Date(dp[3] + '-' + dp[2] + '-' + dp[1] + 'T20:00:00').toISOString();
                // v2.33 : identifiant STABLE — noms d'équipes normalisés et triés (l'ordre receveur/visiteur
                // a déjà été inversé par le flux, et les libellés FFHG varient). Avant, une dérive du nom ou
                // de la date créait un DEUXIÈME document pour le même match : chaque but compté plusieurs fois.
                const pairId = [normalize(st.homeName || 'domicile'), normalize(st.awayName || 'visiteur')].sort().join('_');
                return { dIso, id: `${dIso}_${pairId}` };
            }
            // v2.18 : prolongation RÉELLE = but après 60 min ou fusillade. Les événements font foi, pas le chrono :
            // une dérive du chrono au-delà de 60 min en fin de temps réglementaire marquait le match
            // « victoire en prolongation » à tort dans le rapport et le calendrier.
            function liveHadOvertime(st) {
                // v2.22 : la liste officielle tranche — 'S' = JAMAIS de prolongation (le bruit du flux est ignoré),
                // 'PRL'/'TAB' = prolongation avérée ; sans info officielle, on se fie aux événements du flux.
                try { if (typeof liveFfhgVp === 'string' && liveFfhgVp === 'S') return false; } catch (e) {}
                try { if (typeof liveFfhgVp === 'string' && (liveFfhgVp === 'PRL' || liveFfhgVp === 'TAB')) return true; } catch (e) {}
                return !!((st.events || []).some(ev => ev.type === 'BUT' && (ev.temps || 0) > 3600) || st.tab);
            }
            // v2.18 : outil Admin de réparation d'un rapport live archivé (équipes inversées par le flux FFHG)
            async function populateFixRep() {
                const sel = document.getElementById('fixrep-select'); if (!sel) return;
                try {
                    window._fixReps = (await dbFetchCol('live-reports'))
                        .filter(d => d.data && (!d.data.season || String(d.data.season) === String(activeSeason)))
                        .sort((x, y) => new Date(y.data.date || 0) - new Date(x.data.date || 0));
                    sel.innerHTML = '<option value="">— choisir un rapport —</option>' + window._fixReps.map((d, i) => `<option value="${i}">${new Date(d.data.date || 0).toLocaleDateString('fr-FR')} — ${xmlEsc(d.data.homeTeam || '?')} ${Number(d.data.scoreHome) || 0}-${Number(d.data.scoreAway) || 0} ${xmlEsc(d.data.awayTeam || '?')}${d.data.isProl ? ' (ap)' : ''}</option>`).join('');
                } catch (e) { console.warn('populateFixRep', e); sel.innerHTML = '<option value="">Erreur de lecture</option>'; }
            }
            function fixRepSel() {
                const d = (window._fixReps || [])[Number(document.getElementById('fixrep-select').value)];
                return d || null;
            }
            async function fixRepUpdateCal(id, patch) {
                const calRef = doc(db, `${basePath}/calendar/${id}`);
                const snap = await getDoc(calRef);
                if (snap.exists()) await setDoc(calRef, patch, { merge: true }); // le résultat du calendrier lié, s'il existe
            }
            async function liveSaveReport(st) {
                try {
                    // v2.22 : on archive même SANS événement (score, tiers, joueur du match) — un rapport
                    // partiel valait mieux que pas de rapport (la base live restait vide). Retourne true/false.
                    if (!db || fbLoadFailed || !st) return false;
                    // v2.22 : date fiable — le flux des VIEUX matchs ne donne pas la date_rencontre ; on la
                    // récupère dans la liste officielle FFHG par n° de rencontre (sinon le rapport part à la
                    // date du jour et ne se raccroche jamais au bon match du calendrier).
                    const rnR = liveMatchNum((document.getElementById('live-match-url') || {}).value || '');
                    if (rnR && (!st.dateRencontre || !/(\d{2})[\/\-.](\d{2})[\/\-.](\d{4})/.test(String(st.dateRencontre)))) {
                        try { const rowR = (await ffhgSeasonRows()).find(x => String(x.id) === String(rnR)); if (rowR && rowR.date) st.dateRencontre = new Date(rowR.date).toLocaleDateString('fr-FR'); } catch (e) {}
                    }
                    const evs = st.events || [];
                    const { dIso, id } = liveResultId(st);
                    const per = livePeriodsFrom({ ...st, events: evs });
                    const rep = {
                        date: dIso, season: activeSeason, savedAt: new Date().toISOString(),
                        homeTeam: st.homeName || 'Domicile', awayTeam: st.awayName || 'Visiteur',
                        scoreHome: st.homeScore, scoreAway: st.awayScore,
                        isProl: liveHadOvertime(st), finished: !!st.finished,
                        ffhgId: liveMatchNum(document.getElementById('live-match-url').value) || null,
                        // v2.22 : perT en chaînes « 1-0 » — Firestore INTERDIT les tableaux de tableaux (c'était la cause
                        // de l'échec d'écriture de TOUS les rapports : « Nested arrays are not supported »)
                        perT: per.perT.map(p => p[0] + '-' + p[1]), perP: per.perP,
                        shotsH: st.shotsH || 0, shotsA: st.shotsA || 0,
                        mvps: (st.mvps || []).map(x => x.name + ' (' + (x.teamId === st.homeId ? st.homeName : st.awayName) + ')'),
                        patinoire: st.patinoire || '', journee: st.journee || null, phase: st.phaseTxt || '',
                        // v2.22 : gardiens alignés (pour les stats auto) + gardien qui encaisse sur chaque but
                        gksH: (st.players || []).filter(p => p && p.isGoalie && p.teamId === st.homeId).map(p => p.name),
                        gksA: (st.players || []).filter(p => p && p.isGoalie && p.teamId === st.awayId).map(p => p.name),
                        // v2.32 : dur = durée de la sanction (minutes de pénalité calculables) et gk = sortie/retour
                        // de gardien (attribution exacte des tirs et arrêts par gardien) — deux données du flux
                        // live qui étaient perdues à l'archivage.
                        events: evs.map(ev => ({ t: ev.temps || 0, time: ev.time || '', ty: ev.type || '', side: ev.teamId === st.homeId ? 'H' : (ev.teamId === st.awayId ? 'A' : '?'), who: ev.detail || '', sit: ev.sit || null, ice: (ev.onIce && ev.onIce.length) ? ev.onIce.join(', ') : null, gkA: ev.gkA || null, dur: ev.dur || null, gk: ev.gk || null }))
                    };
                    // v2.22 : AUCUN champ undefined ne doit partir en base — Firestore rejette tout le document
                    // sinon (c était la cause des rapports non écrits). Nettoyage récursif avant l écriture.
                    const cleanU = (o) => { if (Array.isArray(o)) return o.map(cleanU); if (o && typeof o === 'object') { const r = {}; Object.keys(o).forEach(k => { if (o[k] !== undefined) r[k] = cleanU(o[k]); }); return r; } return o; };
                    await setDoc(doc(db, `${basePath}/live-reports/${id}`), cleanU(rep), { merge: true });
                    try { window._liveSaveErr = ''; } catch (e2) {}
                    // v2.22 : le rapport vient de changer — les stats joueurs/gardiens dérivées sont recalculées au prochain rendu
                    try { _pstatsCache = { t: 0, v: null }; } catch (e) {}
                    return true;
                } catch (e) { console.warn('liveSaveReport', e); try { window._liveSaveErr = (e && e.message) || String(e); } catch (e2) {} return false; }
            }
            // v2.18 : scouting auto — à la fin d'un match suivi, on archive l'effectif vu en direct
            // (joueurs alignés, buts du match, tirs reçus/arrêts des gardiens) dans la collection « scout »,
            // match après match. Une équipe = un document, jamais deux fois le même match (garde par appareil).
            async function liveScoutHarvest(st) {
                try {
                    if (!db || fbLoadFailed || !st || !st.finished || !st.homeName || !st.awayName) return;
                    const { dIso } = liveResultId(st);
                    const guardKey = 'lynx_scout_' + dIso + '_' + normalize(st.homeName) + '_' + normalize(st.awayName);
                    try { if (localStorage.getItem(guardKey)) return; } catch (e) { return; }
                    for (const t of [{ name: st.homeName, id: st.homeId }, { name: st.awayName, id: st.awayId }]) {
                        const squad = (st.players || []).filter(p => p && p.name && (p.teamId === t.id || (p.teamId == null && p.isGoalie)));
                        if (!squad.length) continue;
                        const goals = {};
                        (st.events || []).forEach(ev => {
                            if (!ev || ev.type !== 'BUT' || ev.teamId !== t.id || !ev.detail) return;
                            const nm = cleanPName(String(ev.detail).split('(')[0]);
                            if (nm) goals[normalize(nm)] = (goals[normalize(nm)] || 0) + 1;
                        });
                        const ref = doc(db, `${basePath}/scout/${normalize(t.name)}`);
                        const snap = await getDoc(ref);
                        const cur = (snap.exists() ? (snap.data() || {}) : {});
                        const skaters = (cur.skaters && typeof cur.skaters === 'object' && !Array.isArray(cur.skaters)) ? { ...cur.skaters } : {};
                        const goalies = (cur.goalies && typeof cur.goalies === 'object' && !Array.isArray(cur.goalies)) ? { ...cur.goalies } : {};
                        squad.forEach(p => {
                            const pk = normalize(p.name);
                            if (!pk) return;
                            if (p.isGoalie) {
                                const o = goalies[pk] || { name: p.name, gp: 0, shots: 0, saves: 0 };
                                o.name = p.name;
                                if (Number(p.shots) > 0) { o.gp = (Number(o.gp) || 0) + 1; o.shots = (Number(o.shots) || 0) + (Number(p.shots) || 0); o.saves = (Number(o.saves) || 0) + (Number(p.saves) || 0); }
                                goalies[pk] = o;
                            } else {
                                const o = skaters[pk] || { name: p.name, g: 0, seen: 0 };
                                o.name = p.name;
                                o.g = (Number(o.g) || 0) + (goals[pk] || 0);
                                o.seen = (Number(o.seen) || 0) + 1; // matchs où le joueur était aligné
                                skaters[pk] = o;
                            }
                        });
                        await setDoc(ref, { team: t.name, season: activeSeason, updatedAt: new Date().toISOString(), skaters, goalies }, { merge: true });
                    }
                    try { localStorage.setItem(guardKey, '1'); } catch (e) {}
                } catch (e) { console.warn('liveScoutHarvest', e); }
            }
            function livePanel(el, st, side) {
                const id = side === 'home' ? st.homeId : st.awayId;
                const name = side === 'home' ? st.homeName : st.awayName;
                const score = side === 'home' ? st.homeScore : st.awayScore;
                const goals = st.events.filter(ev => ev.type === 'BUT' && ev.teamId === id);
                const pens = st.events.filter(ev => ev.type === 'SANCTION' && ev.teamId === id);
                const squad = (st.players || []).filter(p => p.teamId === id || (p.teamId == null && p.isGoalie));
                const goalies = squad.filter(p => p.isGoalie);
                const skaters = squad.filter(p => !p.isGoalie);
                let html = '<div class="flex items-center gap-3 mb-3"><img src="' + getLogo(name) + '" alt="' + xmlEsc(name) + '" class="h-8 w-8 object-contain shrink-0"><span class="font-black leading-tight flex-1 min-w-0 truncate">' + xmlEsc(name) + '</span><span class="font-black text-lynx-red text-xl tabular-nums">' + score + '</span></div>';
                if (goalies.length) {
                    html += '<div class="text-[10px] font-bold text-gray-400 uppercase tracking-wide mb-1">🥅 Gardien(s)</div>';
                    html += goalies.map(g => '<div class="text-xs py-1 font-bold text-gray-700 dark:text-gray-200">🧤 ' + xmlEsc(g.name) + (g.saves !== null && g.shots !== null && g.shots > 0 ? ' <span class="text-gray-400 font-normal">— ' + g.saves + ' arrêt' + (g.saves > 1 ? 's' : '') + ' / ' + g.shots + ' tirs (' + Math.round(g.saves * 100 / g.shots) + ' %)</span>' : '') + '</div>').join('');
                }
                html += '<div class="text-[10px] font-bold text-gray-400 uppercase tracking-wide ' + (goalies.length ? 'mt-3' : '') + ' mb-1">🏒 Buteurs</div>';
                html += goals.length ? goals.map(ev => '<div class="text-xs py-1 text-orange-500 font-bold">' + ev.time + ' — ' + xmlEsc(ev.detail || '?') + (ev.sit ? '<span class="text-amber-600 dark:text-amber-400">' + xmlEsc(liveSitTxt(ev.sit)) + '</span>' : '') + '</div>').join('') : '<div class="text-xs text-gray-400">—</div>';
                html += '<div class="text-[10px] font-bold text-gray-400 uppercase tracking-wide mt-3 mb-1">⛔ Pénalités</div>';
                html += pens.length ? pens.map(ev => '<div class="text-xs py-1 text-yellow-600">' + ev.time + ' — ' + xmlEsc(ev.detail || '') + '</div>').join('') : '<div class="text-xs text-gray-400">—</div>';
                if (skaters.length) {
                    html += '<details class="mt-3"><summary class="text-[10px] font-bold text-gray-400 uppercase tracking-wide cursor-pointer hover:text-gray-500">👥 Joueurs alignés (' + skaters.length + ')</summary><div class="flex flex-wrap gap-1 mt-2">' + skaters.map(p => '<span class="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">' + xmlEsc(p.name) + '</span>').join('') + '</div></details>';
                }
                el.innerHTML = html;
            }
            function liveRender(st) {
                livePanel(document.getElementById('live-home-panel'), st, 'home');
                livePanel(document.getElementById('live-away-panel'), st, 'away');
                document.getElementById('live-teams-card').style.display = '';
                const icons = { BUT: '🏒', SANCTION: '⛔', REMPLACANT: '🧤', ENGA: '⚪', TEMPS_MORT: '⏱' };
                const labels = { BUT: 'But', SANCTION: 'Pénalité', REMPLACANT: 'Changement de gardien', ENGA: 'Engagement', TEMPS_MORT: 'Temps mort' };
                const filtered = st.events.filter(ev => liveFilter === 'all' || ev.type === liveFilter);
                const items = [...filtered.slice(-100).map(ev => ({ kind: 'ev', ev })), ...livePunchlines.map(p => ({ kind: 'punch', p }))];
                items.sort((a, b) => {
                    const ta = a.kind === 'ev' ? (a.ev.temps || 0) : (a.p.temps || 0);
                    const tb = b.kind === 'ev' ? (b.ev.temps || 0) : (b.p.temps || 0);
                    return tb - ta; // plus récent en haut
                });
                const box = document.getElementById('live-events-list');
                box.innerHTML = '';
                items.forEach(it => {
                    const row = document.createElement('div');
                    if (it.kind === 'punch') {
                        row.className = 'p-2.5 rounded-lg flex items-start gap-2 bg-lynx-red/10 border border-lynx-red/30';
                        row.innerHTML = '<span class="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-sm bg-white dark:bg-gray-700 shadow">🎙️</span><p class="text-xs md:text-sm italic font-semibold text-gray-700 dark:text-gray-200 m-0 leading-snug">' + xmlEsc(it.p.text) + '</p>';
                    } else {
                        const ev = it.ev;
                        const isGoal = ev.type === 'BUT';
                        const isPen = ev.type === 'SANCTION';
                        // v2.22 : code couleur suivi/adverse sur les buts (rouge = équipe suivie, bleu = adverse)
                        const myHome2 = liveIsMyTeam(st.homeName);
                        const evMine = isGoal && ev.teamId ? (ev.teamId === st.homeId ? myHome2 : !myHome2) : false;
                        row.className = 'p-2 rounded-lg flex items-start gap-2 ' + (isGoal ? (evMine ? 'bg-red-50 dark:bg-red-900/25' : 'bg-blue-50 dark:bg-blue-900/20') : isPen ? 'bg-yellow-50 dark:bg-yellow-900/20' : 'bg-gray-50 dark:bg-gray-800/50');
                        const remLbl = ev.type === 'REMPLACANT' ? (ev.gk === 'out' ? '🧤 Gardien sorti (filet vide)' : ev.gk === 'in' ? '🧤 Gardien de retour dans sa cage' : labels[ev.type]) : labels[ev.type];
                        row.innerHTML = '<span class="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs bg-white dark:bg-gray-700 shadow">' + (icons[ev.type] || 'ℹ️') + '</span><p class="text-xs md:text-sm m-0 leading-snug min-w-0 flex-1"><span class="inline-block font-bold tabular-nums text-gray-400 mr-1">' + ev.time + '</span><span class="' + (isGoal ? (evMine ? 'text-red-600 dark:text-red-400 font-black' : 'text-blue-700 dark:text-blue-300 font-black') : isPen ? 'text-yellow-700 dark:text-yellow-400 font-bold' : 'text-gray-600 dark:text-gray-300') + '">' + (remLbl || xmlEsc(ev.type)) + '</span>' + (ev.team ? ' <span class="text-gray-400 font-semibold">— ' + xmlEsc(ev.team) + '</span>' : '') + (ev.detail ? '<br><span class="text-gray-500 dark:text-gray-400">' + xmlEsc(ev.detail) + '</span>' : '') + (ev.sit ? '<br><span class="text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400">' + (ev.sit === 'SUP' ? '🔫 But en supériorité numérique' : '🛡️ But en infériorité !') + '</span>' : '') + (isGoal && ev.onIce && ev.onIce.length ? '<br><span class="text-[10px] text-gray-400">👥 sur la glace : ' + xmlEsc(ev.onIce.join(', ')) + '</span>' : '') + '</p>';
                    }
                    box.appendChild(row);
                });
                document.getElementById('live-events-card').style.display = '';
            }
            // ---- v2.13 : photos auto — le flux FFHG fournit la photo officielle de chaque joueur (photo_url hockeynet) ----
            let ppAutoLines = {};
            function liveCapturePhotos(data) {
                if (!data || typeof data !== 'object') return 0;
                let n = 0;
                const walk = (o) => {
                    if (!o || typeof o !== 'object') return;
                    if (Array.isArray(o)) { o.forEach(walk); return; }
                    if (o.nom_complet && typeof o.photo_url === 'string' && /^https?:\/\//.test(o.photo_url)) {
                        const k = normPlayerKey(o.nom_complet);
                        if (k && !playerPhotos[k]) { playerPhotos[k] = o.photo_url; if (!ppAutoLines[o.nom_complet]) { ppAutoLines[o.nom_complet] = o.photo_url; n++; } }
                        return;
                    }
                    Object.values(o).forEach(walk);
                };
                walk(data);
                if (n) {
                    scheduleUI();
                    const ta = document.getElementById('player-photos-text');
                    const newText = Object.keys(ppAutoLines).sort().map(nm => nm + ' = ' + ppAutoLines[nm]).join('\n');
                    const merged = (ta && ta.value.trim() ? ta.value.replace(/\s+$/, '') + '\n' : '') + newText;
                    if (ta) ta.value = merged;
                    try { setDoc(doc(db, `${basePath}/settings/player-photos`), { text: merged, updatedAt: new Date().toISOString() }).catch(() => {}); } catch (e) {}
                }
                return n;
            }
            // ---- Boucle ----
            function liveCheck() {
                if (liveChecking) return; // v2.18 : un relevé à la fois (le poll rapide de 5 s peut devancer le précédent)
                const id = liveMatchNum(document.getElementById('live-match-url').value);
                if (!id) { document.getElementById('live-status-line').textContent = '❌ Numéro de match invalide (ex : 82022, ou l\'URL complète du match).'; return; }
                liveChecking = true; liveLastPoll = Date.now();
                liveFetchText('https://www.hockeyfrance.com/competitions/wp-admin/admin-ajax.php?action=live_rencontre_maj&rencontre_id=' + id).then(raw => {
                    let data = null;
                    try { data = JSON.parse(raw); } catch (err) { throw new Error('flux illisible'); }
                    if (!data || !Array.isArray(data.scores)) throw new Error('structure du flux inattendue');
                    const st = liveParse(data, raw);
                    // v2.22 : la liste officielle FFHG dit « terminé » même quand le flux n'est jamais clôturé
                    if (!st.finished && liveFfhgDone) st.finished = true;
                    // v2.22 : match non clôturé par la FFHG — à partir de 60 min de chrono, re-vérification
                    // de la liste officielle toutes les 5 min (etat = T = terminé, même si le flux ne le dit pas)
                    if (!st.finished && (st.ms || 0) >= 3600000 && Date.now() - liveFfhgCheckedAt > 300e3) {
                        liveFfhgCheckedAt = Date.now(); try { window.liveFfhgCheckedAt = liveFfhgCheckedAt; } catch (e9) {}
                        ffhgSeasonRows().then(rows => {
                            const row1 = rows.find(x => String(x.id) === String(id));
                            if (row1 && row1.done && livePrev && !livePrev.finished) {
                                liveFfhgDone = true;
                                [400, 1500, 3000, 6000].forEach(d => setTimeout(() => { try { liveCheck(); } catch (e) {} }, d));
                            }
                        }).catch(() => {});
                    }
                    try { liveCapturePhotos(data); } catch (e) {}
                    // v2.14 : la clé tirs_aux_but (fusillade) est encore mystérieuse — on en garde un échantillon pour la découvrir
                    try { if (Array.isArray(data.tirs_aux_but) && data.tirs_aux_but.length) localStorage.setItem('lynx_tab_sample', JSON.stringify(data.tirs_aux_but).slice(0, 4000)); } catch (e) {}
                    liveErrCount = 0;
                    document.getElementById('live-score-card').style.display = '';
                    document.getElementById('live-home-name').textContent = st.homeName;
                    document.getElementById('live-away-name').textContent = st.awayName;
                    document.getElementById('live-score').textContent = st.homeScore + ' - ' + st.awayScore;
                    document.getElementById('live-comp').textContent = (st.finished ? '🏁 TERMINÉ — ' : '') + (st.competition ? st.competition + ' — ' : '') + st.dateRencontre + (st.journee ? ' — ' + st.journee + 'e journée' : '') + (st.patinoire ? ' — 📍 ' + st.patinoire : '');
                    document.getElementById('live-periods').innerHTML = livePeriodsFrom(st).chips;
                    // v2.14 : compteur de tirs cadrés, séance de fusillade, joueurs du match
                    const shotsEl = document.getElementById('live-shots');
                    if (shotsEl) { if ((st.shotsH || 0) + (st.shotsA || 0) > 0) { shotsEl.style.display = ''; shotsEl.textContent = '🎯 Tirs : ' + (st.shotsH || 0) + ' - ' + (st.shotsA || 0); } else shotsEl.style.display = 'none'; }
                    // v2.18 : bloc stats affiché pendant les pauses (entre deux tiers)
                    const imsEl = document.getElementById('live-intermission-stats');
                    if (imsEl) {
                        const pauseShown62 = (st.paused && !st.finished && livePausePlausible(st)) || (Date.now() < livePauseHold && !st.finished && (st.ms || 0) <= (liveHoldMs || 0) + 60000); // v2.62 : maintenu malgré les faux « jeu » du flux
                        if (st.paused && !st.finished && livePausePlausible(st)) { livePauseHold = Date.now() + 8 * 60e3; liveHoldMs = st.ms || 0; liveSlowUntil = Date.now() + 120e3; } // v2.62 : pause confirmée → relevé toutes les 2 min suffit, pas de but possible
                        if (pauseShown62) {
                            const s = liveStatsLines(st);
                            const perIdx = Math.min(3, Math.round(st.ms / 1200000));
                            const cel = (lbl, h, a, hi) => '<div class="py-1 rounded-lg text-center ' + (hi ? 'bg-lynx-red text-white' : 'bg-white dark:bg-gray-700') + '"><div class="text-[9px] font-bold uppercase tracking-wide opacity-70">' + lbl + '</div><div class="text-sm font-black tabular-nums">' + h + ' - ' + a + '</div></div>';
                            const hdr = '<div class="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-1.5"><span class="truncate max-w-[42%]">' + xmlEsc(st.homeName) + '</span><span class="shrink-0">📊 Pause — ' + st.homeScore + ' - ' + st.awayScore + '</span><span class="truncate max-w-[42%] text-right">' + xmlEsc(st.awayName) + '</span></div>';
                            let body = '<div class="grid grid-cols-3 gap-2">' + cel('T1', s.perT[0][0], s.perT[0][1], perIdx === 1) + cel('T2', s.perT[1][0], s.perT[1][1], perIdx === 2) + cel('T3', s.perT[2][0], s.perT[2][1], perIdx === 3) + '</div>';
                            body += '<div class="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-xs font-bold text-gray-600 dark:text-gray-300"><span>🎯 Tirs cadrés : <b class="tabular-nums">' + (st.shotsH || 0) + ' - ' + (st.shotsA || 0) + '</b></span><span>⛔ Pénalités : <b class="tabular-nums">' + Math.round(s.penMin[0]) + ' min - ' + Math.round(s.penMin[1]) + ' min</b></span></div>';
                            const goals = s.scorers.map(g => xmlEsc(g.name) + ' <span class="opacity-60">(' + xmlEsc(g.team) + ')</span>').join(' · ');
                            if (goals) body += '<p class="mt-2 pt-2 border-t border-gray-200 dark:border-gray-700 text-[11px] font-semibold text-gray-600 dark:text-gray-300 leading-snug">🚩 Buteurs : ' + goals + '</p>';
                            imsEl.innerHTML = hdr + body;
                            imsEl.classList.remove('hidden');
                        } else { liveSlowUntil = 0; livePauseHold = 0; imsEl.classList.add('hidden'); } // v2.62 : retour en jeu → rythme normal, panneau masqué
                    }
                    liveTabRender(st);
                    liveMvpsRender(st);
                    liveProbRender(st);
                    liveBadgeRender(st);
                    livePPRender(st);

                    // v2.23 : gardien PARTANT — le premier but encaissé indique le gardien qui était en jeu ;
                    // repli : l'unique gardien de l'effectif du flux. Fini de ne voir que « les 2 gardiens ».
                    try {
                        const gkStarter = (ownId) => {
                            const firstA = st.events.find(e2 => e2.type === 'BUT' && e2.teamId !== ownId && e2.gkA);
                            if (firstA) return firstA.gkA;
                            const gks = (st.players || []).filter(p => p && p.isGoalie && p.teamId === ownId).map(p => p.name).filter(Boolean);
                            return gks.length === 1 ? gks[0] : '';
                        };
                        const gkStH = gkStarter(st.homeId), gkStA = gkStarter(st.awayId);
                        const gksEl = document.getElementById('live-gk-start');
                        if (gksEl) {
                            if (gkStH || gkStA) { gksEl.style.display = ''; gksEl.textContent = '🥅 Partant : ' + (String(st.homeName).slice(0, 18) || '?') + ' — ' + (gkStH || '?') + '  ·  ' + (String(st.awayName).slice(0, 18) || '?') + ' — ' + (gkStA || '?'); }
                            else gksEl.style.display = 'none';
                        }
                    } catch (eGK) {}

                    const hLogo = document.getElementById('live-home-logo');
                    if (hLogo) { hLogo.src = getLogo(st.homeName); hLogo.alt = st.homeName; hLogo.style.display = ''; hLogo.onerror = () => { hLogo.style.display = 'none'; }; }
                    const aLogo = document.getElementById('live-away-logo');
                    if (aLogo) { aLogo.src = getLogo(st.awayName); aLogo.alt = st.awayName; aLogo.style.display = ''; aLogo.onerror = () => { aLogo.style.display = 'none'; }; }
                    const chronoEl = document.getElementById('live-chrono');
                    // v2.25 : CHRONO ULTRA-ROBUSTE - Multi-sources avec détection anomalies
                    
                    // === 1. Détecter le début du match ===
                    if (!liveMatchStartTime && !st.paused && (st.events.length > 0 || st.ms > 0)) {
                        liveMatchStartTime = Date.now();
                        liveMatchStartMs = st.ms;
                    }
                    
                    // === 2. Détecter un engagement (reprise après pause) ===
                    const wasPausedBefore = liveSeen?.wasPaused === true;
                    const isNowRunning = !st.paused && !st.finished && !st.tab;
                    if (wasPausedBefore && isNowRunning) {
                        liveLastEngagementTime = Date.now();
                        liveLastEngagementMs = st.ms;
                        liveClockSource = 'engagement';
                    }
                    
                    // === 3. Vérifier cohérence du chrono FFHG ===
                    const prevMs = liveClock?.ms;
                    const timeDiff = Date.now() - (liveClock?.at || Date.now());
                    const expectedMs = prevMs !== null ? prevMs + timeDiff : st.ms;
                    const diff = Math.abs(st.ms - expectedMs);
                    
                    // === 4. Décider de la source du chrono ===
                    if (diff > 10000) {
                        // FFHG trop incohérent (>10s d'écart) → on garde/basculer sur chrono local
                        liveClock = {
                            ms: expectedMs,
                            at: Date.now(),
                            run: isNowRunning,
                            ot: st.isOvertime,
                            source: 'local'
                        };
                        liveClockSource = 'local';
                    } else if (st.paused && !livePrev?.paused) {
                        // Pause détectée → mémoriser
                        liveClockSource = 'ffhg';
                        liveClock = { ms: st.ms, at: Date.now(), run: false, ot: st.isOvertime, source: 'ffhg' };
                    } else {
                        // FFHG cohérent → on le prend
                        liveClock = { ms: st.ms, at: Date.now(), run: isNowRunning, ot: st.isOvertime, source: 'ffhg' };
                        liveClockSource = 'ffhg';
                    }
                    
                    // === 5. Synchronisation périodique avec l'heure (toutes les 30s) ===
                    if (!window.liveLastSync || Date.now() - window.liveLastSync > 30000) {
                        window.liveLastSync = Date.now();
                        
                        if (liveClock?.run && !st.paused && !st.finished && liveMatchStartTime) {
                            // Calculer le temps attendu depuis le début du match
                            const expectedFromStart = liveMatchStartMs + (Date.now() - liveMatchStartTime);
                            const currentPeriod = Math.min(3, Math.floor(expectedFromStart / 1200000));
                            const periodEndMs = (currentPeriod + 1) * 1200000;
                            
                            // Si on dépasse la fin du tiers de >30s → recalibrer
                            if (expectedFromStart > periodEndMs + 30000) {
                                liveClock.ms = periodEndMs;
                                liveClock.at = Date.now();
                                liveClockSource = 'sync';
                            }
                            
                            // Si le chrono est trop en retard (>10s) → recalibrer
                            if (expectedFromStart - liveClock.ms > 10000) {
                                liveClock.ms = Math.min(expectedFromStart, periodEndMs);
                                liveClock.at = Date.now();
                                liveClockSource = 'sync';
                            }
                        }
                    }
                    
                    // === 6. Détection anomalies du flux FFHG ===
                    // Stocker dans l'historique
                    liveClockHistory.push({ ms: st.ms, at: Date.now(), source: liveClockSource });
                    if (liveClockHistory.length > 10) liveClockHistory.shift();
                    
                    // Détecter si chrono FFHG bloqué (même valeur pendant >30s)
                    if (liveClockHistory.length >= 5) {
                        const last5 = liveClockHistory.slice(-5);
                        const allSame = last5.every((v, i, arr) => i === 0 || v.ms === arr[0].ms);
                        const timeElapsed = Date.now() - last5[0].at;
                        
                        if (allSame && timeElapsed > 30000) {
                            // Chrono FFHG bloqué → basculer sur local
                            const localMs = liveClock.ms + timeElapsed;
                            const currentPeriod = Math.floor(localMs / 1200000);
                            const periodEnd = (currentPeriod + 1) * 1200000;
                            liveClock.ms = Math.min(localMs, periodEnd);
                            liveClock.at = Date.now();
                            liveClockSource = 'local';
                        }
                    }
                    
                    // === 7. Détecter si chrono FFHG recule ===
                    if (liveClockHistory.length >= 2) {
                        const last = liveClockHistory[liveClockHistory.length - 1];
                        const prev = liveClockHistory[liveClockHistory.length - 2];
                        if (last.ms < prev.ms && Math.abs(last.at - prev.at) < 10000) {
                            // Chrono FFHG recule → ignorer et garder le chrono local
                            liveClock.ms = prev.ms + (last.at - prev.at);
                            liveClock.at = last.at;
                            liveClockSource = 'local';
                        }
                    }


                    // v2.25 : NORMALISATION du chrono (recalage périodique demandé) — la valeur lissée
                    // (liveClock : avance locale entre deux relevés) devient la vérité affichée ET la base
                    // des chips de tiers ; le flux brut ne fait plus sauter le chrono à chaque relevé.
                    try {
                        let msF = liveClock ? (liveClock.run ? (liveClock.ms + (Date.now() - liveClock.at)) : liveClock.ms) : (st.ms || 0);
                        // pause probable non signalée par le flux (fin de tiers floue) → on fige et on aligne sur la borne du tiers
                        if (!st.paused && livePausePlausible({ paused: true, ms: st.ms })) {
                            const borne = Math.min(3, Math.max(1, Math.ceil((st.evtMax || 0) / 1200))) * 1200 * 1000;
                            msF = Math.min(borne, Math.max(st.ms || 0, borne === 1200000 ? (st.ms || 0) : borne));
                            if (liveClock) { liveClock.run = false; liveClock.ms = msF; liveClock.at = Date.now(); }
                        }
                        if ((st.evtMax || 0) * 1000 > msF) msF = st.evtMax * 1000; // vérité terrain : un événement daté à 25 min prouve qu'au moins 25 min ont été jouées
                        if (!st.finished) {
                            st.ms = msF;
                            st.period = st.tab || st.isOvertime ? 4 : Math.max(1, Math.min(3, Math.floor(msF / 1200000) + 1));
                        }
                    } catch (eC2) {}
                    if (chronoEl) chronoEl.textContent = st.tab ? '—' : liveMmss(st.ms / 1000);
                    // les chips (tiers entouré) sont recalculées APRÈS recalage, avec le chrono lissé
                    try { st._chipCur = 0; if (!st.finished) document.getElementById('live-periods').innerHTML = livePeriodsFrom(st).chips; } catch (eL3) {}


                    // v2.25 : Indicateur visuel du statut du chrono
                    let chronoStatusEl = document.getElementById('live-chrono-status');
                    if (!chronoStatusEl) {
                        chronoStatusEl = document.createElement('span');
                        chronoStatusEl.id = 'live-chrono-status';
                        chronoStatusEl.className = 'text-[10px] ml-2';
                        chronoEl.parentNode.appendChild(chronoStatusEl);
                    }
                    const statusIcons = { 'ffhg': '✓', 'local': '⏱️', 'sync': '↻', 'engagement': '▶️', 'init': '⏳', 'reset': '🔄' };
                    const statusColors = { 'ffhg': 'text-green-500', 'local': 'text-amber-500', 'sync': 'text-blue-500', 'engagement': 'text-purple-500', 'init': 'text-gray-400', 'reset': 'text-red-500' };
                    chronoStatusEl.textContent = statusIcons[liveClockSource] || '❓';
                    chronoStatusEl.className = `text-[10px] ml-2 ${statusColors[liveClockSource] || 'text-gray-400'}`;
                    chronoStatusEl.title = `Source: ${liveClockSource} | Début: ${liveMatchStartTime ? new Date(liveMatchStartTime).toLocaleTimeString() : 'N/A'}`;
                    
                    const btnSaveLive = document.getElementById('live-save-result');
                    if (btnSaveLive) btnSaveLive.style.display = st.finished ? '' : 'none';
                    const mySide = liveIsMyTeam(st.homeName) ? 'home' : (liveIsMyTeam(st.awayName) ? 'away' : '');
                    if (liveFirstPoll) {
                        st.events.forEach(ev => { liveSeen.events.add(ev.id); if (ev.type === 'BUT') liveSeen.goals.add(ev.id); });
                        liveSeen.wasPaused = st.paused ? livePausePlausible(st) : false;
                        liveSeen.started = st.events.length > 0;
                        liveSeen.maxTemps = st.evtMax || 0; // v2.22 : les fins de tiers déjà franchies ne seront pas ré-annoncées
                        liveSeen.perEnded = new Set([1, 2, 3].filter(k => (st.evtMax || 0) >= k * 1200));
                        liveFirstPoll = false;
                        // RATTRAPAGE : on rejoue dans l'ordre tout ce qui s'est passé avant l'ouverture du site
                        const story = [];
                        if (st.events.length) story.push(liveAnimStart(st, true));
                        const synth = [];
                        const maxT = st.events.reduce((mx, ev) => Math.max(mx, ev.temps || 0), 0);
                        if (maxT >= 1200) synth.push({ t: 1200, make: () => liveAnimPeriod(st, 1, true) });
                        if (maxT >= 2400) synth.push({ t: 2400, make: () => liveAnimPeriod(st, 2, true) });
                        if (maxT >= 3600) synth.push({ t: 3600, make: () => liveAnimPeriod(st, 3, true) });
                        st.events.slice().sort((a, b) => (a.temps || 0) - (b.temps || 0)).forEach(ev => {
                            while (synth.length && synth[0].t <= (ev.temps || 0)) story.push(synth.shift().make());
                            if (ev.type === 'BUT') story.push(liveAnimGoal(st, ev, true));
                            else if (ev.type === 'SANCTION') story.push(liveAnimPen(st, ev, true));
                        });
                        while (synth.length) story.push(synth.shift().make());
                        if (st.isOvertime && !st.finished) story.push(liveAnimProl(st, true));
                        if (st.tab && !st.finished) story.push(liveAnimTab(st, true));
                        if (st.finished) story.push(liveAnimEnd(st, true));
                        story.filter(Boolean).slice(0, 30).forEach(it => { if (liveAnimEnabled(it.key)) { it.dur = Math.min(it.dur, 3000); liveAnimQ.push(it); } });
                        liveAnimPump();
                        document.getElementById('live-status-line').textContent = 'ℹ️ Premier relevé : ' + st.homeName + ' ' + st.homeScore + ' - ' + st.awayScore + ' ' + st.awayName + (liveAnimQ.length ? ' — ⏪ rattrapage des moments manqués en cours…' : '');
                        if (st.finished) { liveSaveReport(st); liveScoutHarvest(st); } // match déjà terminé à l'ouverture → on archive le rapport + récolte scouting
                    } else {
                        const nBefore = liveSeen.events.size;
                        let gotGoal = false;
                        st.events.filter(ev => ev.type === 'BUT' && !liveSeen.goals.has(ev.id)).forEach(ev => {
                            liveSeen.goals.add(ev.id); gotGoal = true;
                            const mine = mySide && ev.teamId === (mySide === 'home' ? st.homeId : st.awayId);
                            const otGoal = ev.temps > 3600; // but en prolongation
                            livePlay(mine ? 'goalTeam' : 'goalOpp', mine);
                            liveNotify(mine ? (otGoal ? '🚨 BUUUT en prolongation ' + liveMyTeamLabel() + ' !' : '🚨 BUUUT ' + liveMyTeamLabel() + ' !') : '😬 But pour ' + (ev.team || "l'adversaire"),
                                st.homeName + ' ' + st.homeScore + ' - ' + st.awayScore + ' ' + st.awayName + (ev.detail ? ' — ' + ev.detail : ''), 'goal-' + ev.id);
                            liveEnqueueAnim(liveAnimGoal(st, ev));
                            if (mine) { const c = document.getElementById('live-score-card'); c.classList.add('ring-4', 'ring-orange-500'); setTimeout(() => c.classList.remove('ring-4', 'ring-orange-500'), 2000); liveGoalPunch(st, ev); }
                        });



                        // v2.23 : CHAQUE tir est notifié IMMÉDIATEMENT (fini les regroupés à la fin du tiers) ;
                        // la carte animée reste réservée au dernier tir relevé, sautée si un but arrive dans le même relevé
                        const newShots = st.events.filter(ev => ev.type === 'TIR' && !liveSeen.events.has(ev.id));
                        newShots.forEach((ev, ix) => {
                            const shotMine = mySide && ev.teamId === (mySide === 'home' ? st.homeId : st.awayId);
                            const isLast = ix === newShots.length - 1;
                            if (isLast && liveAnimEnabled('shot') && !gotGoal) {
                                livePlay('shot', shotMine);
                                liveEnqueueAnim(liveAnimShot(st, ev));
                            } else {
                                livePlay('shot', shotMine);
                                liveNotify('🎯 Tir cadré', (ev.team || (shotMine ? liveMyTeamLabel() : '')) + (ev.time ? ' — ' + ev.time : '') + (ix < newShots.length - 1 ? ' + ' + (newShots.length - ix - 1) + ' autre(s)' : ''), 'tir-' + ev.id);
                            }
                        });
                        st.events.filter(ev => !liveSeen.events.has(ev.id)).forEach(ev => { liveSeen.events.add(ev.id); if (ev.type === 'SANCTION') liveEnqueueAnim(liveAnimPen(st, ev)); });



                        if (!liveSeen.started && st.events.length > 0) {
                            liveSeen.started = true;
                            livePlay('matchStart', true);
                            liveNotify("🥅 C'est parti !", st.homeName + ' - ' + st.awayName, 'live-start');
                            liveEnqueueAnim(liveAnimStart(st));
                        }
                        // v2.22 : fins de tiers détectées par les ÉVÉNEMENTS — dès que le temps du dernier
                        // événement franchit 20/40/60 min, le tiers est fini, même si le chrono du flux reste à 00:00.
                        const curMax = st.evtMax || 0, prevMax = liveSeen.maxTemps || 0;
                        if (!st.finished && !st.paused) {
                            for (let k = 1; k <= 3; k++) {
                                if (prevMax < k * 1200 && curMax >= k * 1200 && !liveSeen.perEnded.has(k)) {
                                    liveSeen.perEnded.add(k);
                                    livePlay('periodEnd', true);
                                    liveNotify('⏸ Fin du tiers-temps ' + k, st.homeName + ' ' + st.homeScore + ' - ' + st.awayScore + ' ' + st.awayName, 'live-per' + k);
                                    liveEnqueueAnim(liveAnimPeriod(st, k));
                                }
                            }
                        }
                        if (liveSeen.maxTemps < curMax) liveSeen.maxTemps = curMax;
                        if (liveSeen.wasPaused !== null) {
                            // v2.18 : garde anti-fausses fins de tiers — on ne déclenche que si le chrono est
                            // proche d'une vraie limite (20/40/60 min), sinon le flux peut annoncer « tiers 0 ».
                            const perK = Math.min(3, Math.max(1, Math.round(st.ms / 1200000)));
                            if (liveSeen.wasPaused === false && livePausePlausible(st) && !st.finished && !liveSeen.perEnded.has(perK)) {
                                liveSeen.perEnded.add(perK);
                                livePlay('periodEnd', true);
                                const finTxt = st.ms >= 3600000 ? 'Fin du temps réglementaire' : 'Fin du tiers-temps ' + Math.min(3, Math.round(st.ms / 1200000));
                                liveNotify('⏸ ' + finTxt, st.homeName + ' ' + st.homeScore + ' - ' + st.awayScore + ' ' + st.awayName + ' — vas-y, tire-la !', 'live-per');
                                liveEnqueueAnim(liveAnimPeriod(st, st.ms >= 3600000 ? 3 : Math.min(3, Math.round(st.ms / 1200000))));
                                liveEnqueueAnim(liveAnimStats(st)); // v2.18 : carte stats à la pause
                            } else if (liveSeen.wasPaused === true && !st.paused && !st.finished && liveSeen.started) {
                                livePlay('periodStart', true);
                                const nextP = Math.min(3, Math.round(st.ms / 1200000)) + 1;
                                // v2.22 : prolongation UNIQUEMENT si score égal — à 3-1 (ou tout score non nul)
                                // à la fin du temps réglementaire, une prolongation est impossible, le match est fini.
                                const otReal = nextP > 3 && st.homeScore === st.awayScore;
                                liveNotify(otReal ? '⚔️ Prolongation !' : '▶ Reprise', otReal ? 'On part en prolongation...' : 'Début du tiers-temps ' + Math.min(nextP, 3), 'live-res');
                                if (otReal) liveEnqueueAnim(liveAnimProl(st));
                                else liveEnqueueAnim(liveAnimReprise(st, Math.min(nextP, 3)));
                            }
                        }
                        liveSeen.wasPaused = st.paused ? livePausePlausible(st) : false; // v2.18 : pauses implausibles ignorées (anti-spam reprise)
                        if (st.finished && !liveSeen.finished) {
                            liveSeen.finished = true;
                            const won = mySide ? (mySide === 'home' ? st.homeScore > st.awayScore : st.awayScore > st.homeScore) : null;
                            const mvpEnd = (st.mvps && st.mvps.length) ? ' — ⭐ ' + st.mvps.map(x => x.name).join(' & ') : '';
                            if (won === true) { livePlay('win', true); liveNotify('🏆 VICTOIRE ' + (liveFollowTeam ? 'de ' + liveMyTeamLabel() : 'des Lynx') + ' !', st.homeName + ' ' + st.homeScore + ' - ' + st.awayScore + ' ' + st.awayName + mvpEnd, 'live-end'); }
                            else if (won === false) { livePlay('loss', false); liveNotify('💔 Défaite...', st.homeName + ' ' + st.homeScore + ' - ' + st.awayScore + ' ' + st.awayName + mvpEnd, 'live-end'); }
                            else { livePlay('periodEnd', true); liveNotify('🏁 Match terminé', st.homeName + ' ' + st.homeScore + ' - ' + st.awayScore + ' ' + st.awayName + mvpEnd, 'live-end'); }
                            liveEnqueueAnim(liveAnimEnd(st));
                            liveSaveReport(st); liveScoutHarvest(st); // archivage complet du déroulé en base + récolte scouting
                        }
                        if (liveSeen.events.size > nBefore) { liveSaveReport(st); liveFastUntil = Date.now() + 90000; } // sauvegarde au fil du match + v2.18 : action détectée → poll rapide 90 s (un tir cadré appelle souvent un but dans la foulée)
                    }
                    if (livePrev && !livePrev.isOvertime && st.isOvertime && !st.paused && !st.finished && !liveSeen.wasPaused) liveEnqueueAnim(liveAnimProl(st));
                    if (livePrev && !livePrev.tab && st.tab && !st.finished && !liveSeen.wasPaused) liveEnqueueAnim(liveAnimTab(st));
                    const live = st.finished ? '🏁 Match terminé' : st.paused ? (livePausePlausible(st) ? (st.ms >= 3600000 ? '⏸ Fin du temps réglementaire' : '⏸ Pause — fin du tiers-temps ' + Math.min(3, Math.round(st.ms / 1200000))) : '⏸ Pause (chrono indisponible)') : st.tab ? '⚔️ TIRS AU BUT en cours' : st.isOvertime ? '🔴 PROLONGATION — chrono ' + st.chronoTxt : '🔴 T' + Math.min(st.period, 3) + ' en cours — chrono ' + st.chronoTxt;
                    // v2.22 : gardien sorti (filet vide) signalé dans la ligne d'état
                    const gkOutSide = (st.gkOut && st.gkOut[st.homeId]) ? st.homeName : ((st.gkOut && st.gkOut[st.awayId]) ? st.awayName : null);
                    document.getElementById('live-status-line').textContent = live + (gkOutSide ? ' — 🥅 Gardien de ' + xmlEsc(gkOutSide) + ' sorti !' : '') + ' — ' + new Date().toLocaleTimeString();
                    liveRender(st);
                    livePrev = st;
                    liveChecking = false;
                }).catch(e => {
                    liveChecking = false;
                    liveErrCount++;
                    document.getElementById('live-status-line').textContent = '❌ Erreur (' + liveErrCount + ') : ' + (e && e.message ? e.message : e) + ' — nouvelle tentative dans 20 s.';
                });
            }
            function liveConnectWs(id) {
                try {
                    liveWs = new WebSocket('wss://hockeynet.fr:443/app/gjueanetyvxwlom7o1hdprod?protocol=7&client=js&version=7.0.3&flash=false');
                    liveWs.onopen = () => {
                        ['rencontre.' + id, 'rencontres.' + id, 'live-rencontre.' + id, 'sportif-rencontre.' + id, 'rencontre-' + id, 'match.' + id].forEach(ch => {
                            try { liveWs.send(JSON.stringify({ event: 'pusher:subscribe', data: { auth: '', channel: ch } })); } catch (err) {}
                        });
                    };
                    liveWs.onmessage = () => {
                        const n = Date.now();
                        if (n - liveWsPinged > 4000 && liveTimer) { liveWsPinged = n; liveCheck(); }
                    };
                    liveWs.onclose = () => {};
                    liveWs.onerror = () => {};
                } catch (err) {}
            }
            const btnDetect = document.getElementById('live-btn-detect');
            if (btnDetect) btnDetect.onclick = () => liveAutoDetect();
            const liveTeamInp = document.getElementById('live-follow-team');
            if (liveTeamInp) {
                liveTeamInp.value = liveFollowTeam || '';
                liveTeamInp.oninput = () => { liveFollowTeam = liveTeamInp.value.trim(); try { localStorage.setItem('lynx_live_team', liveFollowTeam); } catch (e) {} };
            }
            // v2.18 : Revivre un match — bouton de rejeu d'un rapport archivé
            const repBtn = document.getElementById('live-replay-btn');
            if (repBtn) repBtn.onclick = async () => {
                const sel = document.getElementById('live-replay-select');
                let reps = window._liveReplayReps || [];
                // v2.22 : la liste est maintenant rafraîchie à la volée — un match enregistré en direct
                // est rejouable immédiatement, sans recharger la page
                if (!reps.length || (sel && !sel.options.length)) { await populateLiveReplay(); reps = window._liveReplayReps || []; }
                const r = sel && reps[Number(sel.value)];
                if (!r) { appAlert("Choisis d'abord un match dans la liste."); return; }
                replayMatchReport(r);
            };
            populateLiveReplay();
            try { loadLiveReportIds(); } catch (e) {} // v2.22 : ids des déroulés archivés → badges 🎬 du calendrier
            populateFixRep();
            if (!liveDetectTried) { liveDetectTried = true; setTimeout(() => { const li0 = document.getElementById('live-match-url'); if (li0 && !li0.value.trim()) liveAutoDetect().catch(() => {}); }, 3000); }
            // ---- v2.13 : mode patinoire — écran allumé pendant le direct (Screen Wake Lock) ----
            let liveWakeLock = null, liveWakeOn = false;
            try { liveWakeOn = localStorage.getItem('lynx_wake_lock') === '1'; } catch (e) {}
            async function liveWakeApply() {
                const on = liveWakeOn && document.visibilityState === 'visible';
                const wbtn = document.getElementById('live-wake-btn');
                try {
                    if (on && !liveWakeLock && navigator.wakeLock) {
                        liveWakeLock = await navigator.wakeLock.request('screen');
                        liveWakeLock.addEventListener('release', () => { liveWakeLock = null; });
                    } else if (!on && liveWakeLock) { try { await liveWakeLock.release(); } catch (e) {} liveWakeLock = null; }
                } catch (e) { liveWakeLock = null; }
                if (wbtn) {
                    wbtn.classList.toggle('bg-amber-100', on);
                    wbtn.classList.toggle('dark:bg-amber-900/40', on);
                    wbtn.classList.toggle('border-amber-500', on);
                    wbtn.classList.toggle('text-amber-800', on);
                    wbtn.textContent = on ? '☀️ Écran allumé ✓' : '☀️ Écran allumé';
                }
            }
            const wakeBtn = document.getElementById('live-wake-btn');
            if (wakeBtn) wakeBtn.onclick = async () => {
                liveWakeOn = !liveWakeOn;
                try { localStorage.setItem('lynx_wake_lock', liveWakeOn ? '1' : '0'); } catch (e) {}
                await liveWakeApply();
                const stl = document.getElementById('live-status-line');
                if (stl && liveWakeOn) stl.textContent = '☀️ Mode patinoire : l\'écran restera allumé pendant que la page est ouverte' + (navigator.wakeLock ? '' : ' — non pris en charge par ce navigateur');
            };
            document.addEventListener('visibilitychange', () => { liveWakeApply(); if (document.visibilityState === 'visible' && liveTimer && Date.now() - liveLastPoll > 15000) { try { liveCheck(); } catch (e) {} } }); // v2.22 : relevé immédiat au retour sur l'app — la fin de match est visible tout de suite
            liveWakeApply();
            document.getElementById('live-btn-start').onclick = async () => {
                const id = liveMatchNum(document.getElementById('live-match-url').value);
                if (!id) { appAlert('Mets le numéro du match FFHG (ex : 82022) ou son URL complète.'); return; }
                if (Notification.permission === 'default') { try { await Notification.requestPermission(); } catch (err) {} }
                liveSaveSettings();
                // v2.22 : la FFHG ne clôture pas toujours un match tout de suite (MVP saisis après coup) —
                // le flux peut ne JAMAIS passer est_terminee. On vérifie la liste officielle : un match
                // d'AVANT aujourd'hui marqué « terminé » (etat = T) est considéré terminé dès le départ.
                liveFfhgDone = false; liveFfhgVp = '';
                ffhgSeasonRows().then(rows => {
                    const row0 = rows.find(x => String(x.id) === String(id));
                    const rd0 = row0 && row0.date ? new Date(row0.date).getTime() : 0;
                    liveFfhgVp = (row0 && row0.vp) ? String(row0.vp) : ''; // v2.22 : victoire_par (PRL/TAB) = la prolongation a vraiment eu lieu
                    if (row0 && row0.done && rd0 && rd0 < new Date().setHours(0, 0, 0, 0)) {
                        liveFfhgDone = true;
                        [400, 1500, 3000, 6000].forEach(d => setTimeout(() => { try { liveCheck(); } catch (e) {} }, d));
                    }
                }).catch(() => {});
                liveFirstPoll = true; livePrev = null; liveErrCount = 0;
                liveSeen = { goals: new Set(), events: new Set(), started: false, wasPaused: null, finished: false, maxTemps: 0, perEnded: new Set() }; // v2.22 : maxTemps/perEnded réinitialisés (leur absence faisait planter chaque relevé dès 20 min de jeu → plus aucun archivage)
                livePunchlines.length = 0;
                document.getElementById('live-btn-start').style.display = 'none';
                document.getElementById('live-btn-stop').style.display = '';
                document.getElementById('live-status-line').textContent = '⏳ Premier relevé en cours...';
                liveConnectWs(id);
                liveCheck();
                // v2.22 : chrono local — avance d'une seconde à l'autre entre les relevés, recalibré à chaque poll,
                // plafonné à la fin du tiers en cours (le chrono du flux peut rester bloqué ou reculer).
                if (liveClockTimer) clearInterval(liveClockTimer);
                liveClockTimer = setInterval(() => {
                    const el = document.getElementById('live-chrono');
                    if (!el || !liveClock || !liveClock.run) return;
                    
                    // v2.25 : Calcul du chrono local avec plafonnage par tiers
                    let msC = liveClock.ms + (Date.now() - liveClock.at);
                    
                    // Plafonner à la fin du tiers en cours (sauf en prolongation)
                    if (!liveClock.ot) {
                        const currentPeriod = Math.floor(liveClock.ms / 1200000);
                        const periodEndMs = (currentPeriod + 1) * 1200000;
                        msC = Math.min(msC, periodEndMs);
                        
                        // Si on atteint la fin du tiers, forcer une vérification
                        if (msC >= periodEndMs - 1000) {
                            liveClockSource = 'sync';
                        }
                    }
                    
                    el.textContent = liveMmss(msC / 1000);

                    // v2.25 : les chips de tiers (entourage) suivent le chrono local entre les relevés —
                    // fini le tiers entouré qui n'avance jamais alors que le chrono tourne
                    try {
                        if (livePrev && !livePrev.finished && !liveClock.ot) {
                            const curC = msC < 1200000 ? 1 : (msC < 2400000 ? 2 : 3);
                            if (curC !== (livePrev._chipCur || 0)) {
                                livePrev._chipCur = curC;
                                livePrev.ms = msC;
                                const pe = document.getElementById('live-periods');
                                if (pe) pe.innerHTML = livePeriodsFrom(livePrev).chips;
                            }
                        }
                    } catch (eTT) {}
                    
                    // v2.25 : Mettre à jour l'indicateur en temps réel
                    const statusEl = document.getElementById('live-chrono-status');
                    if (statusEl) {
                        const statusIcons = { 'ffhg': '✓', 'local': '⏱️', 'sync': '↻', 'engagement': '▶️', 'init': '⏳', 'reset': '🔄' };
                        const statusColors = { 'ffhg': 'text-green-500', 'local': 'text-amber-500', 'sync': 'text-blue-500', 'engagement': 'text-purple-500', 'init': 'text-gray-400', 'reset': 'text-red-500' };
                        statusEl.textContent = statusIcons[liveClockSource] || '❓';
                        statusEl.className = `text-[10px] ml-2 ${statusColors[liveClockSource] || 'text-gray-400'}`;
                    }
                }, 1000);;
                // v2.18 : poll adaptatif — horloge de 5 s : au repos un relevé toutes les 20 s, mais toutes
                // les 5 s pendant 90 s après une action (tir cadré → rebond probable) : le but suit le tir de près.
                liveTimer = setInterval(() => { if (document.visibilityState !== 'visible') return; if (Date.now() < liveFastUntil) return liveCheck(); if (Date.now() < liveSlowUntil) return; if (Date.now() - liveLastPoll >= 20000) liveCheck(); }, 5000); // v2.62 : pendant une pause de tiers-temps, relevé toutes les 2 min (rien ne peut arriver, le panneau reste affiché) ; reprise détectée en ≤ 2 min
            };
            document.getElementById('live-btn-stop').onclick = () => {
                if (livePrev && livePrev.events && livePrev.events.length) liveSaveReport(livePrev); // on archive ce qu'on a vu même si le match n'est pas fini
                clearInterval(liveTimer); liveTimer = null;
                if (liveClockTimer) { clearInterval(liveClockTimer); liveClockTimer = null; } liveClock = null; // v2.22
                if (liveWs) { try { liveWs.close(); } catch (err) {} liveWs = null; }
                document.getElementById('live-btn-start').style.display = '';
                document.getElementById('live-btn-stop').style.display = 'none';
                document.getElementById('live-status-line').textContent = 'Surveillance arrêtée.';
            };
            document.getElementById('live-save-result').onclick = async () => {
                // v2.17 : l'enregistrement du résultat dans le calendrier est réservé à l'Admin déverrouillé
                if(!adminCanEdit()) { appAlert('🔒 Enregistrement du résultat réservé à l\'Admin — déverrouille l\'Admin.'); return; }
                const st = livePrev;
                if (!st || (!st.finished && !liveFfhgDone)) { appAlert('Le match doit être terminé pour enregistrer le résultat.'); return; }
                if (!st.finished && liveFfhgDone) st.finished = true; // v2.22 : terminé officiellement (liste FFHG) même si le flux n'est pas clôturé
                const btnSaveL = document.getElementById('live-save-result');
                if (btnSaveL && btnSaveL.dataset.busy === '1') return; // v2.22 : anti double-clic
                if (btnSaveL) { btnSaveL.dataset.busy = '1'; btnSaveL.disabled = true; }
                try {
                    // v2.22 : date fiable — sur un VIEUX match re-suivi, le flux live ne donne pas la date et
                    // l'enregistrement partait à la date du jour (doublon). On la récupère dans le cache FFHG
                    // par numéro de rencontre (l'ID de l'URL hockeyfrance.com/rencontre/NNNNN/).
                    const rn = liveMatchNum(document.getElementById('live-match-url').value);
                    if (rn && (!st.dateRencontre || !/(\d{2})[\/\-.](\d{2})[\/\-.](\d{4})/.test(String(st.dateRencontre)))) {
                        try { const row = (await ffhgSeasonRows()).find(x => String(x.id) === String(rn)); if (row && row.date) st.dateRencontre = new Date(row.date).toLocaleDateString('fr-FR'); } catch (e) {}
                    }
                    const { dIso, id } = liveResultId(st);
                    // v2.22 : ANTI-DOUBLON élargi — si le match existe déjà au calendrier (mêmes équipes à ±7 jours),
                    // on MET À JOUR ce match au lieu d'en créer un nouveau (les noms du flux diffèrent souvent du calendrier).
                    const sameName = (x, y) => { const nx = normalize(x || ''), ny = normalize(y || ''); return !!(nx && ny && (nx === ny || nx.includes(ny) || ny.includes(nx))); };
                    const exist = (allMatches || []).filter(m => m && m.season === activeSeason &&
                        (((sameName(m.homeTeam, st.homeName) && sameName(m.awayTeam, st.awayName)) || (sameName(m.homeTeam, st.awayName) && sameName(m.awayTeam, st.homeName)))) &&
                        m.date && Math.abs(new Date(m.date).getTime() - new Date(dIso).getTime()) <= 7 * 864e5)
                        .sort((a, b) => Math.abs(new Date(a.date).getTime() - new Date(dIso).getTime()) - Math.abs(new Date(b.date).getTime() - new Date(dIso).getTime()))[0];
                    const m = exist
                        ? { scoreHome: st.homeScore, scoreAway: st.awayScore, isProl: liveHadOvertime(st) }
                        : { date: dIso, season: activeSeason, poule: 'B', homeTeam: st.homeName, awayTeam: st.awayName, scoreHome: st.homeScore, scoreAway: st.awayScore, isProl: liveHadOvertime(st), type: 'Saison' };
                    await setDoc(doc(db, `${basePath}/calendar/${exist ? exist.id : id}`), m, { merge: true });
                    const repOk = await liveSaveReport(st); // même identifiant → le rapport live est rattaché au match du calendrier
                    // v2.22 : UN SEUL message — deux alertes créées d'affilée partageaient le même id de bouton
                    // OK, la seconde (celle visible) n'avait aucun gestionnaire → OK inclicable, écran bloqué.
                    appAlert((exist ? '✅ Résultat enregistré : le match EXISTANT du calendrier a été mis à jour (aucun doublon créé).' : '✅ Résultat enregistré dans le calendrier ! Article publié dès que les données sont complètes (stats joueurs), au plus tard 48h.') + (repOk ? '' : '\n\n⚠️ Le rapport live (déroulé) n\'a pas pu être écrit en base — ' + (window._liveSaveErr ? 'cause signalée : ' + String(window._liveSaveErr).slice(0, 160) : 'vérifie ta connexion et réessaie.')));
                    lastResultCheck = 0; setTimeout(() => { try { autoResultCheck(); } catch(e) { console.warn('article auto live', e); } }, 6000);
                    populateLiveReplay(); // v2.22 : la liste « Revivre un match » est rafraîchie tout de suite
                } catch (e) { console.warn('save live result', e); appAlert('Enregistrement impossible : ' + (e && e.message ? e.message : 'erreur')); }
                finally { if (btnSaveL) { btnSaveL.dataset.busy = '0'; btnSaveL.disabled = false; } }
            };
            // ---- v2.22 : récupération automatique des résultats FFHG ----
            // L'interface JSON officielle (get_rencontres, celle des pages hockeyfrance.com) donne toute la saison :
            // scores, horaires, prolongation (PRL) / tirs au but (TAB). On remplit le calendrier de la SAISON
            // COURANTE uniquement, sans jamais écraser un score saisi différent (divergences signalées), et on
            // archive le déroulé (buteurs, assists, pénalités, MVP) des matchs récents sans rapport.
            async function ffhgSyncResults(opts) {
                const silent = !!(opts && opts.silent);
                const out = { filled: 0, diverge: [], reports: 0, created: 0, err: null };
                try {
                    // v2.41 : récupération FORCÉE — ce bouton sert justement à rafraîchir, inutile de relire
                    // un cache qui peut être tronqué (c'était « numéro introuvable » à tort côté collecte ciblée)
                    const rows = await ffhgSeasonRows(true);
                    const now = Date.now();
                    const sameName = (x, y) => { const nx = normalize(x || ''), ny = normalize(y || ''); return !!(nx && ny && (nx === ny || nx.includes(ny) || ny.includes(nx))); };
                    for (const r of rows) {
                        if (r.gh == null || r.ga == null || !r.done) continue;
                        const rd = new Date(r.date).getTime();
                        if (!isFinite(rd) || rd > now + 864e5 || rd < now - 120 * 864e5) continue; // garde-fou saisons : la saison en cours seulement
                        // v2.22 : appariement d'abord par n° FFHG stocké sur le match (exact, sans ambiguïté de noms),
                        // puis repli sur les noms + date ; chaque correspondance trouvée mémorise son n° pour la fois suivante.
                        let cand = (allMatches || []).find(m => m && m.season === activeSeason && String(m.ffhgId || '') === String(r.id));
                        if (!cand) {
                            cand = (allMatches || []).filter(m => m && m.season === activeSeason && (!m.type || m.type === 'Saison') && m.homeTeam && m.awayTeam
                                && ((sameName(m.homeTeam, r.home) && sameName(m.awayTeam, r.away)) || (sameName(m.homeTeam, r.away) && sameName(m.awayTeam, r.home))))
                                .sort((a, b) => Math.abs(new Date(a.date).getTime() - rd) - Math.abs(new Date(b.date).getTime() - rd))[0];
                            if (cand && !cand.ffhgId) {
                                try { await setDoc(doc(db, `${basePath}/calendar/${cand.id}`), { ffhgId: r.id }, { merge: true }); } catch (e) {}
                                cand.ffhgId = r.id;
                            }
                        }
                        if (!cand || Math.abs(new Date(cand.date).getTime() - rd) > 7 * 864e5) {
                            // v2.22 : match absent du calendrier (import incomplet, effacement…) → recréé depuis le flux officiel,
                            // avec un id DÉTERMINISTE (ffhg-<n° rencontre>) : relancer ne crée jamais de doublon. D1 uniquement.
                            if (r.div === 'D1' && r.id) {
                                const nid = 'ffhg-' + r.id;
                                try {
                                    await setDoc(doc(db, `${basePath}/calendar/${nid}`), { season: activeSeason, type: 'Saison', homeTeam: r.homeFull || r.home, awayTeam: r.awayFull || r.away, date: new Date(r.date).toISOString(), scoreHome: r.gh, scoreAway: r.ga, isProl: r.vp === 'PRL' || r.vp === 'TAB', venue: '', note: '', ffhgId: r.id });
                                    out.created++;
                                } catch (e) {}
                            }
                            continue;
                        }
                        const same = sameName(cand.homeTeam, r.home) && !sameName(cand.homeTeam, r.away);
                        const gh = same ? r.gh : r.ga, ga = same ? r.ga : r.gh;
                        const patch = {};
                        if (cand.scoreHome == null || cand.scoreAway == null) {
                            patch.scoreHome = gh; patch.scoreAway = ga;
                            patch.isProl = r.vp === 'PRL' || r.vp === 'TAB';
                            out.filled++;
                        } else if (Number(cand.scoreHome) !== gh || Number(cand.scoreAway) !== ga) {
                            out.diverge.push(cand.homeTeam + ' ' + cand.scoreHome + '-' + cand.scoreAway + ' ' + cand.awayTeam + ' (FFHG : ' + gh + '-' + ga + ')');
                            continue;
                        }
                        if (/T23:00:00|T00:00:00/.test(String(cand.date)) && r.date) patch.date = new Date(r.date).toISOString(); // vraie heure du flux
                        if (Object.keys(patch).length) { await setDoc(doc(db, `${basePath}/calendar/${cand.id}`), patch, { merge: true }); Object.assign(cand, patch); }
                    }
                    // v2.22 : archivage rétroactif par tranches — 3 matchs par passage en auto quotidien, 8 en manuel
                    out.reports = await ffhgArchiveReports(silent ? 3 : 8);
                } catch (e) { out.err = e && e.message ? e.message : String(e); }
                // v2.22 : les déroulés nouvellement archivés doivent se voir IMMÉDIATEMENT — caches stats invalidés + rafraîchissement
                try { _pstatsCache = { t: 0, v: null }; } catch (e) {}
                try { _stCache = { t: 0, v: null }; } catch (e) {}
                try { scheduleUI(); } catch (e) {}
                if (!silent) {
                    if (out.err) appAlert('❌ Récupération impossible : ' + out.err);
                    else appAlert('🔄 Récupération FFHG terminée.\n\n✅ ' + out.filled + ' résultat(s) ajouté(s) au calendrier\n🆕 ' + out.created + ' match(s) manquant(s) recréé(s)\n🎬 ' + out.reports + ' déroulé(s) archivé(s) (la base se complète par tranches à chaque clic — toute la saison est balayée)' + (out.diverge.length ? '\n\n⚠️ Divergences (score saisi ≠ FFHG — RIEN modifié, à vérifier) :\n' + out.diverge.join('\n') : ''));
                }
                return out;
            }
            async function ffhgArchiveReports(maxN) {
                let n = 0;
                try {
                    const have = new Set((await dbFetchCol('live-reports')).map(d => d.id));
                    // v2.22 : garde partagée (id rencontre → 1) — un match déjà récupéré une fois n'est plus re-fetch,
                    // ce qui permet de balayer TOUTE la saison par petites tranches sans exploser le quota de requêtes.
                    let doneMap = {};
                    try { doneMap = JSON.parse(localStorage.getItem('lynx_ffhg_retro_done') || '{}') || {}; } catch (e) { doneMap = {}; }
                    const rows = await ffhgSeasonRows();
                    const now = Date.now();
                    for (const r of rows) {
                        if (n >= maxN) break;
                        if (!r.done || r.gh == null || !r.id) continue;
                        if (doneMap[String(r.id)]) continue; // déjà récupéré une fois
                        const t = new Date(r.date).getTime();
                        if (!isFinite(t) || t > now || t < now - 120 * 864e5) continue; // v2.22 : toute la saison en cours (avant : 10 jours)
                        let raw = null;
                        try { raw = await liveFetchText('https://www.hockeyfrance.com/competitions/wp-admin/admin-ajax.php?action=live_rencontre_maj&rencontre_id=' + r.id); } catch (e) { continue; }
                        if (!raw) continue;
                        let data = null; try { data = JSON.parse(raw); } catch (e) { continue; }
                        if (!data || !Array.isArray(data.scores)) continue;
                        const st = liveParse(data, raw);
                        if (!st) continue;
                        // v2.22 : la liste officielle dit « terminé » (etat = T) même quand le flux n'est
                        // jamais clôturé (MVP saisis après coup) — elle fait foi sur la fin du match.
                        if (!st.finished && r.done) st.finished = true;
                        if (!st.finished) continue;
                        st.dateRencontre = new Date(t).toLocaleDateString('fr-FR');
                        const rid = liveResultId(st).id;
                        if (have.has(rid)) { doneMap[String(r.id)] = 1; continue; } // déjà archivé (suivi en direct)
                        await liveSaveReport(st); // buteurs, assists, pénalités, MVP, tiers — la base live se remplit toute seule
                        try { liveScoutHarvest(st); } catch (e) {}
                        doneMap[String(r.id)] = 1;
                        try { localStorage.setItem('lynx_ffhg_retro_done', JSON.stringify(doneMap)); } catch (e) {}
                        n++;
                    }
                    try { localStorage.setItem('lynx_ffhg_retro_done', JSON.stringify(doneMap)); } catch (e) {}
                } catch (e) {}
                return n;
            }
            // v2.18 : réparation d'un rapport live (inversion domicile/extérieur du flux, « ap » erroné)
            const btnFixRepSwap = document.getElementById('btn-fixrep-swap');
            if (btnFixRepSwap) btnFixRepSwap.onclick = async () => {
                if (!adminCanEdit()) { appAlert('🔒 Réservé à l\'Admin déverrouillé.'); return; }
                const d = fixRepSel(); if (!d) { appAlert('Choisis d\'abord un rapport dans la liste.'); return; }
                const r = d.data;
                try {
                    const perP = Array.isArray(r.perP) ? [r.perP[1] || 0, r.perP[0] || 0] : r.perP;
                    const patch = { homeTeam: r.awayTeam, awayTeam: r.homeTeam, scoreHome: r.scoreAway, scoreAway: r.scoreHome,
                        perT: (r.perT || []).map(p => Array.isArray(p) ? [p[1], p[0]] : String(p).split('-').reverse().join('-')), perP,
                        shotsH: r.shotsA, shotsA: r.shotsH,
                        events: (r.events || []).map(ev => Object.assign({}, ev, { side: ev.side === 'H' ? 'A' : ev.side === 'A' ? 'H' : ev.side })),
                        mvps: (r.mvps || []).map(m => String(m).split(r.homeTeam).join('\u0001').split(r.awayTeam).join(r.homeTeam).split('\u0001').join(r.awayTeam)) };
                    await setDoc(doc(db, `${basePath}/live-reports/${d.id}`), patch, { merge: true });
                    await fixRepUpdateCal(d.id, { homeTeam: r.awayTeam, awayTeam: r.homeTeam, scoreHome: r.scoreAway, scoreAway: r.scoreHome });
                    appAlert('✅ Rapport réordonné : ' + patch.homeTeam + ' (domicile) ' + (Number(patch.scoreHome) || 0) + '-' + (Number(patch.scoreAway) || 0) + ' ' + patch.awayTeam + ' (extérieur).');
                    populateFixRep();
                } catch (e) { appAlert('Impossible : ' + (e && e.message ? e.message : 'erreur')); }
            };
            const btnFixRepProl = document.getElementById('btn-fixrep-prol');
            if (btnFixRepProl) btnFixRepProl.onclick = async () => {
                if (!adminCanEdit()) { appAlert('🔒 Réservé à l\'Admin déverrouillé.'); return; }
                const d = fixRepSel(); if (!d) { appAlert('Choisis d\'abord un rapport dans la liste.'); return; }
                const r = d.data;
                const perP = Array.isArray(r.perP) ? r.perP : [0, 0];
                const isProl = (r.events || []).some(ev => ev.ty === 'BUT' && (ev.t || 0) > 3600) || (perP[0] + perP[1]) > 0;
                try {
                    await setDoc(doc(db, `${basePath}/live-reports/${d.id}`), { isProl }, { merge: true });
                    await fixRepUpdateCal(d.id, { isProl });
                    appAlert(isProl ? '✅ Rapport marqué « après prolongation ».' : '✅ Prolongation retirée : résultat en temps réglementaire.');
                    populateFixRep();
                } catch (e) { appAlert('Impossible : ' + (e && e.message ? e.message : 'erreur')); }
            };
            const btnFixRepDel = document.getElementById('btn-fixrep-del');
            if (btnFixRepDel) btnFixRepDel.onclick = async () => {
                if (!adminCanEdit()) { appAlert('🔒 Réservé à l\'Admin déverrouillé.'); return; }
                const d = fixRepSel(); if (!d) { appAlert('Choisis d\'abord un rapport dans la liste.'); return; }
                if (!confirm('Supprimer ce rapport live ?')) return;
                try { await deleteDoc(doc(db, `${basePath}/live-reports/${d.id}`)); appAlert('🗑️ Rapport supprimé.'); populateFixRep(); } catch (e) { appAlert('Impossible : ' + (e && e.message ? e.message : 'erreur')); }
            };
            // v2.18 : punchlines maison
            const btnPunch = document.getElementById('btn-save-punchlines');
            if (btnPunch) btnPunch.onclick = async () => {
                if (!adminCanEdit()) { appAlert('🔒 Réservé à l\'Admin déverrouillé.'); return; }
                const list = (document.getElementById('custom-punchlines').value || '').split('\n').map(s => s.trim()).filter(Boolean);
                customPunchlines = list;
                try { await setDoc(doc(db, `${basePath}/settings/general`), { customPunchlines: list }, { merge: true }); appAlert(list.length ? '✅ ' + list.length + ' punchline(s) maison enregistrée(s) — elles remplacent l\'IA sur chaque but.' : '✅ Liste vidée — retour aux punchlines IA.'); } catch (e) { appAlert('Impossible : ' + (e && e.message ? e.message : 'erreur')); }
            };
            document.getElementById('live-volume').oninput = (e) => { liveAudio.volume = Number(e.target.value); liveSaveSettings(); };
            document.getElementById('live-mute').onclick = (e) => { const m = e.currentTarget; m.textContent = m.textContent === '🔊' ? '🔇' : '🔊'; liveSaveSettings(); };
            document.querySelectorAll('.live-chip').forEach(ch => ch.onclick = () => {
                document.querySelectorAll('.live-chip').forEach(x => x.classList.remove('btn-primary'));
                ch.classList.add('btn-primary');
                liveFilter = ch.dataset.f;
                if (livePrev) liveRender(livePrev);
            });
            document.querySelectorAll('.live-sound').forEach(inp => inp.addEventListener('change', liveSaveSettings));
            document.querySelectorAll('.live-anim').forEach(inp => inp.addEventListener('change', liveSaveSettings));
            const btnTestAnim = document.getElementById('live-test-anim');
            if (btnTestAnim) btnTestAnim.onclick = () => {
                liveAnimQ.length = 0;
                liveAnimQ.push(liveAnimGoal({ homeName: 'Lynx de Valence', awayName: 'Adversaire FC', homeId: 1, awayId: 2, homeScore: 2, awayScore: 1, events: [] }, { teamId: 1, time: '32:15', detail: 'N° 17 — Superbe frappe des Lynx (assist. N° 9)', temps: 1935 }));
                liveAnimPump();
            };
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState !== 'visible') return;
                liveAnimPump();
                // v2.18 : au réveil du téléphone / retour sur l'app, relevé immédiat au lieu d'attendre le
                // prochain cycle (20 s) — les moments manqués (buts, fins de tiers) sont rattrapés d'un coup.
                if (liveTimer && livePrev && !livePrev.finished) liveCheck();
            });
            document.querySelectorAll('.live-test').forEach(btn => btn.onclick = () => {
                const key = btn.parentElement.querySelector('input').dataset.key;
                livePlay(key, key !== 'goalOpp' && key !== 'loss');
            });
            document.getElementById('live-reset-sounds').onclick = () => {
                document.querySelectorAll('.live-sound').forEach(inp => inp.value = '');
                liveSaveSettings();
            };
            liveAudio.volume = 0.8;
            liveLoadSettings();
            // Config admin (push serveur) : numéro du match + alertes ON/OFF
            document.getElementById('btn-save-live-config').onclick = async () => {
                const num = liveMatchNum(document.getElementById('admin-live-match-id').value);
                const enabled = document.getElementById('chk-live-alerts').checked;
                const st = document.getElementById('live-config-status');
                try {
                    await setDoc(doc(db, `${basePath}/settings/general`), { liveMatchId: num ? String(num) : '', liveAlertsEnabled: enabled }, { merge: true });
                    st.textContent = '✅ Enregistré' + (num ? ' — match ' + num : '') + (enabled ? ', alertes ON' : ', alertes OFF');
                    st.className = 'text-xs text-emerald-600 mt-1';
                } catch (err) {
                    st.textContent = '❌ Erreur : ' + String(err).slice(0, 120);
                    st.className = 'text-xs text-red-500 mt-1';
                }
            };

            // ============ ADMIN : BASE DE DONNÉES (usage, sauvegarde, nettoyage) ============
            const DB_COLS = ['news', 'rss-items', 'calendar', 'ranking', 'roster', 'league-players', 'push-subs', 'user-predictions', 'live-reports', 'tickets', 'context', 'logos'];
            async function dbFetchCol(name) {
                const snap = await getDocs(collection(db, basePath + '/' + name));
                const out = [];
                snap.forEach(d => out.push({ id: d.id, data: d.data() }));
                return out;
            }
            function dbDocTime(data) {
                if (!data) return null;
                const v = data.pubDate || data.date || data.addedAt || data.createdAt || data.savedAt || data.fetchedAt;
                if (!v) return null;
                const t = new Date(v).getTime();
                return isNaN(t) ? null : t;
            }
            const btnDbUsage = document.getElementById('btn-db-usage');
            if (btnDbUsage) btnDbUsage.onclick = async () => {
                const el = document.getElementById('db-usage-list');
                if (!db || fbLoadFailed) { el.innerHTML = '<div class="text-red-500 font-bold">Base Firebase non disponible.</div>'; return; }
                el.innerHTML = '<div class="text-gray-400">⏳ Analyse des collections en cours...</div>';
                let total = 0; const rows = [];
                for (const c of DB_COLS) {
                    let n = 0, size = 0;
                    try { const docs = await dbFetchCol(c); n = docs.length; size = JSON.stringify(docs).length; } catch (e) {}
                    total += size;
                    rows.push({ c, n, kb: size / 1024 });
                }
                el.innerHTML = rows.map(r => '<div class="flex justify-between gap-2"><span class="font-bold truncate">' + r.c + '</span><span class="tabular-nums shrink-0">' + r.n + ' doc · ' + (r.kb >= 1024 ? (r.kb / 1024).toFixed(2) + ' Mo' : r.kb.toFixed(1) + ' Ko') + '</span></div>').join('') +
                    '<div class="border-t dark:border-gray-700 mt-1 pt-1 flex justify-between font-black"><span>TOTAL</span><span class="tabular-nums">' + (total / 1048576).toFixed(2) + ' Mo / 1 Go offert</span></div>';
            };
            const btnDbExport = document.getElementById('btn-db-export');
            if (btnDbExport) btnDbExport.onclick = async () => {
                if (!db || fbLoadFailed) { appAlert('Base Firebase non disponible.'); return; }
                btnDbExport.disabled = true; btnDbExport.textContent = '⏳ Préparation du fichier...';
                try {
                    const out = { app: 'Les Lynx de Valence - Hub', exportedAt: new Date().toISOString(), season: activeSeason, collections: {} };
                    for (const c of DB_COLS) { try { out.collections[c] = await dbFetchCol(c); } catch (e) { out.collections[c] = []; } }
                    try { out.collections['settings'] = await dbFetchCol('settings'); } catch (e) { out.collections['settings'] = []; }
                    const blob = new Blob([JSON.stringify(out)], { type: 'application/json' });
                    const link = document.createElement('a');
                    link.href = URL.createObjectURL(blob);
                    link.download = 'lynx-sauvegarde-' + new Date().toISOString().slice(0, 10) + '.json';
                    document.body.appendChild(link); link.click(); document.body.removeChild(link);
                    setTimeout(() => { try { URL.revokeObjectURL(link.href); } catch (err) {} }, 8000);
                    appAlert('✅ Sauvegarde JSON téléchargée ! Garde-la précieusement.');
                } catch (e) { appAlert('Export impossible : ' + (e && e.message ? e.message : 'erreur')); }
                btnDbExport.disabled = false; btnDbExport.textContent = '⬇️ Exporter tout en JSON';
            };
            const btnDbClean = document.getElementById('btn-db-clean');
            if (btnDbClean) btnDbClean.onclick = async () => {
                if (!db || fbLoadFailed) { appAlert('Base Firebase non disponible.'); return; }
                const status = document.getElementById('db-clean-status');
                const months = Number((document.getElementById('db-clean-age') || {}).value) || 6;
                const cutoff = Date.now() - months * 30.5 * 86400000;
                const sel = [['rss-items', 'chk-db-rss'], ['news', 'chk-db-news-auto'], ['user-predictions', 'chk-db-preds'], ['live-reports', 'chk-db-reports']].filter(p => { const c = document.getElementById(p[1]); return c && c.checked; });
                if (!sel.length) { status.textContent = '⚠️ Coche au moins une catégorie à nettoyer.'; return; }
                status.textContent = '⏳ Analyse des données...';
                const plan = []; let total = 0;
                for (const [col] of sel) {
                    try {
                        const docs = await dbFetchCol(col);
                        const old = docs.filter(d => {
                            if (col === 'news' && !(d.data && d.data.auto)) return false; // les news manuelles ne sont jamais supprimées
                            const t = dbDocTime(d.data);
                            return t != null && t < cutoff;
                        });
                        plan.push([col, old.map(d => d.id)]); total += old.length;
                    } catch (e) {}
                }
                if (!total) { status.textContent = '✅ Rien à nettoyer : aucune donnée de plus de ' + months + ' mois dans les catégories cochées.'; return; }
                appConfirm('Supprimer ' + total + ' documents de plus de ' + months + ' mois ? Conseil : fais d\'abord l\'export JSON, c\'est ta sauvegarde.', async () => {
                    status.textContent = '⏳ Suppression en cours...';
                    let done = 0;
                    for (const [col, ids] of plan) {
                        for (const id of ids) { try { await deleteDoc(doc(db, basePath + '/' + col + '/' + id)); done++; } catch (e) {} }
                    }
                    status.textContent = '✅ ' + done + ' documents supprimés. Base allégée !';
                });
            };

            // ============ NEW: AUTO RSS REFRESH ============
            // La collecte automatique est faite côté serveur (Action GitHub, toutes les heures).
            // Ici on ne rafraîchit QUE si admin (déverrouillé) pour ne pas marteler les proxys gratuits
            // avec un visiteur sur chaque onglet ouvert.
            const rssAutoOk = () => !adminPassHash || adminUnlocked();
            setTimeout(() => { try { if (rssAutoOk()) refreshRss(false); } catch(e) { console.warn('RSS init error', e); } }, 2500);
            setInterval(() => { try { if (rssAutoOk()) refreshRss(false); } catch(e) {} }, 30 * 60 * 1000); // refresh RSS toutes les 30 min (admin seulement)
            // PRONOSTIC AUTO : publie l'article la veille du prochain match Lynx (déclencheur paresseux)
            setTimeout(() => { try { autoPreviewCheck(); } catch(e) { console.warn('preview check', e); } }, 8000);
            // ARTICLE RÉSULTAT AUTO : publication intelligente (stats complètes sinon 48h max) + RÉCAP MENSUEL auto
            setTimeout(() => { try { autoResultCheck(); autoMonthCheck(); } catch(e) { console.warn('result check', e); } }, 15000);
            setInterval(() => { try { autoResultCheck(); } catch(e) {} }, 10 * 60 * 1000); // re-vérifie toutes les 10 min
            setInterval(() => { try { autoMonthCheck(); } catch(e) {} }, 6 * 3600 * 1000); // récap mensuel : re-vérifie toutes les 6h

            let h2hHome = null, h2hAway = null;
            document.addEventListener('click', (e) => {
                if(e.target.classList.contains('open-h2h')) {
                    h2hHome = e.target.dataset.home; h2hAway = e.target.dataset.away;
                    const updateH2HContent = (filterType = 'season') => { document.getElementById('h2h-modal-content').innerHTML = `<div class="p-4 text-center text-gray-500 italic text-xs mb-2">Pour une analyse complète (Stats, Graphiques), utilisez l'onglet "Comparateur".</div>` + getComparisonHTML(h2hHome, h2hAway, filterType) + '<div id="h2h-radar"></div><div id="h2h-keys"></div>'; try { renderH2HRadar(h2hHome, h2hAway); } catch (e) {} try { renderH2HKeys(h2hHome, h2hAway); } catch (e) {} };
                    updateH2HContent('season'); toggleModal('h2h-modal', true);
                    document.getElementById('h2h-filter-season').onclick = () => updateH2HContent('season'); document.getElementById('h2h-filter-all').onclick = () => updateH2HContent('all');
                }
            });

            // (Formulaire « Pronos du public » supprimé : plus de saisie visiteur)
            
             // --- UPDATED CHAT BOT LOGIC (GLOBAL BRAIN) ---
            document.getElementById('chat-form').onsubmit = async (e) => { 
                e.preventDefault(); 
                const input = document.getElementById('user-input'); 
                const txt = input.value.trim(); 
                if(!txt) return; 
                
                const win = document.getElementById('chat-window'); 
                win.innerHTML += `<div class="flex justify-end"><div class="bg-lynx-red text-white p-3 rounded-lg shadow-sm max-w-[85%]">${txt}</div></div>`; 
                input.value = ''; win.scrollTop = win.scrollHeight; 
                const loadingId = 'bot-loading-' + Date.now(); 
                win.innerHTML += `<div id="${loadingId}" class="flex justify-start"><div class="bg-gray-200 dark:bg-gray-700 p-2 rounded-lg text-xs italic animate-pulse">Consultation de la base de données...</div></div>`; 
                win.scrollTop = win.scrollHeight; 
                
                // DATA PREP (Summarized to save tokens)
                const activeMatches = allMatches.filter(m => m.season === activeSeason);
                const nextMatch = activeMatches.filter(m => !isMatchFinished(m) && (normalize(m.homeTeam).includes('valence') || normalize(m.awayTeam).includes('valence'))).sort((a,b)=>new Date(a.date)-new Date(b.date))[0];
                const lastMatch = activeMatches.filter(m => isMatchFinished(m) && (normalize(m.homeTeam).includes('valence') || normalize(m.awayTeam).includes('valence'))).sort((a,b)=>new Date(b.date)-new Date(a.date))[0];
                
                // Only Top 5 scorers for brevity
                const topScorers = roster.filter(p => p.season === activeSeason).sort((a,b) => (b.goals+b.assists) - (a.goals+a.assists)).slice(0,5).map(p => `${p.name} (${p.goals}B, ${p.assists}A)`);
                // Context Text
                const kbText = knowledgeBase.map(k => `[INFO ${k.title}]: ${k.content}`).join('\n');
                
                // NEW: Bot History Text
                const botHistoryText = botHistory.slice(0, 5).map(h => `- (Le ${new Date(h.date).toLocaleDateString()}): "${h.analysis || h.content}"`).join('\n');
                
                // Rankings Summary
                const rankSummary = rankingB.filter(r => r.season === activeSeason).sort((a,b)=>b.pts-a.pts).map((r,i) => `${i+1}.${r.team} (${r.pts}pts)`).join(', ');
                
                // NEW: Top Gardiens Ligue (par % Arr)
                const topLeagueGoalies = leagueGoalies.filter(g => g.season === activeSeason).sort((a,b) => (b.pct||0)-(a.pct||0)).slice(0,5).map(g => `${g.name} (${g.team||'?'}): ${typeof g.pct==='number'?g.pct.toFixed(2).replace('.',','):g.pct}%`);
                // NEW: Actus RSS récentes
                const rssSummary = rssItems.slice(0, 10).map(i => `- (${new Date(i.pubDate).toLocaleDateString('fr-FR')}) [${normalize(String(i.source||'RSS')).includes('forum') ? 'FORUM | avis de supporters, PAS un fait | ' : ''}${i.source||'RSS'}] ${i.title}`).join('\n');
                // NEW: Projection
                let forecastSummary = 'Non disponible (pas assez de matchs joués).';
                try { const f = getForecast(activeSeason); if (f && f.groups && Object.keys(f.groups).length) {
                    const gk = Object.keys(f.groups).find(k => f.groups[k].table.some(t => normalize(t.team).includes('valence'))) || Object.keys(f.groups)[0];
                    const tbl = f.groups[gk].table;
                    forecastSummary = `Fiabilité: ${f.reliability ? Math.round(f.reliability*100) + '%' : 'non mesurable'} (${f.backtestSample || 0} matchs backtestés). Projection finale: ${tbl.slice(0,5).map((t,i)=>`${i+1}.${t.team} (~${Math.round(t.projPts)} pts, ${Math.round((t.pPO||0)*100)}% playoffs)`).join(', ')}`;
                } } catch(e) { console.warn(e); }

                // v2.18 : fiches joueurs — si la question cite un joueur (Lynx ou adverse), sa fiche complète est injectée dans le contexte
                let playerSheet = '';
                try {
                    const nq = normalize(txt || '');
                    const lxRoster = (roster || []).filter(p => p.season === activeSeason);
                    const allP = [...lxRoster, ...(leaguePlayers || []).filter(p => p.season === activeSeason)];
                    const hit = allP.find(p => p && p.name && String(p.name).length > 2 && nq.includes(normalize(p.name)));
                    if (hit) {
                        const isLx = lxRoster.includes(hit);
                        const fields = Object.entries(hit).filter(kv => !['id', 'season', 'photo', 'photos'].includes(kv[0]) && (typeof kv[1] === 'number' || typeof kv[1] === 'string' || typeof kv[1] === 'boolean')).map(kv => kv[0] + ' : ' + kv[1]).join(', ');
                        playerSheet = `FICHE DU JOUEUR CITÉ DANS LA QUESTION (données internes du site — PRIORITAIRES sur toute autre source, n'invente rien d'autre le concernant) : ${hit.name}${isLx ? ' (Lynx de Valence)' : ' (' + (hit.team || 'équipe adverse') + ')'} — ${fields || 'stats non importées'}`;
                    }
                } catch (e) {}

                // v2.56 : rencontre type + buteurs pressentis + tempes du prochain match — même calcul que l'image (09) et l'article preview (25)
                let encTypeTxt = '';
                try {
                    if (nextMatch && typeof thScorersPack === 'function') {
                        const spkB = await thScorersPack(nextMatch.homeTeam, nextMatch.awayTeam);
                        const lnB = (arr) => arr.map(p => `${p.name} (${p.goals} but(s)${p.mvp ? ', ' + p.mvp + ' fois joueur du match' : ''})`).join(' · ');
                        const lnmB = [];
                        let expLine = '';
                        try {
                            const gkB = seasonHasPoules(activeSeason) ? (nextMatch.poule || 'B').toUpperCase() : '';
                            const fcB = getForecast(activeSeason);
                            const grpB = fcB && fcB.groups ? fcB.groups[gkB] : null;
                            const pB = grpB && grpB.preds ? grpB.preds.find(x => x.match && (x.match.id === nextMatch.id || (x.match.homeTeam === nextMatch.homeTeam && x.match.date === nextMatch.date))) : null;
                            if (pB && pB.expScore) expLine = `Score type (prono gelé du site, cohérent avec l'image avant-match) : ${pB.expScore[0]}-${pB.expScore[1]}${pB.expDraw ? ' ap' : ''}.`;
                        } catch (e) {}
                        if (spkB.A.press.length) lnmB.push(`Buteurs pressentis ${nextMatch.homeTeam} : ${lnB(spkB.A.press)}`);
                        if (spkB.B.press.length) lnmB.push(`Buteurs pressentis ${nextMatch.awayTeam} : ${lnB(spkB.B.press)}`);
                        const pastAll = [spkB.A.past.map(p => `${p.name} (${p.goals})`).join(', '), spkB.B.past.map(p => `${p.name} (${p.goals})`).join(', ')].filter(Boolean).join(' ; ');
                        if (pastAll) lnmB.push('Déjà buteurs en face-à-face : ' + pastAll);
                        try {
                            if (typeof thLoad === 'function' && typeof thAggregate === 'function') {
                                const repsB = await thLoad();
                                const aggHB = thAggregate(repsB, normalize(nextMatch.homeTeam));
                                const aggAB = thAggregate(repsB, normalize(nextMatch.awayTeam));
                                const lgB = (typeof thLeague === 'function') ? thLeague(repsB) : null;
                                const wB1 = (aggHB.n >= 2 && typeof thWeatherTxt === 'function') ? thWeatherTxt(aggHB, lgB) : null;
                                const wB2 = (aggAB.n >= 2 && typeof thWeatherTxt === 'function') ? thWeatherTxt(aggAB, lgB) : null;
                                if (wB1) lnmB.push(`Météo de forme ${nextMatch.homeTeam} : ${wB1.label}`);
                                if (wB2) lnmB.push(`Météo de forme ${nextMatch.awayTeam} : ${wB2.label}`);
                                const clB = (aggHB.n >= 2 && aggAB.n >= 2 && typeof thClash === 'function') ? thClash(aggHB, aggAB, nextMatch.homeTeam, nextMatch.awayTeam, lgB) : null;
                                if (clB && clB.lines && clB.lines.length) lnmB.push('Tempes (qui marque quand) : ' + clB.lines.join(' ; '));
                            }
                        } catch (e) {}
                        if (lnmB.length) encTypeTxt = (expLine ? expLine + '\n' : '') + lnmB.join('\n') + '\n(Indicateurs de lecture issus des déroulés archivés du site — indicatifs, ne les présente JAMAIS comme des certitudes.)';
                    }
                } catch (e) {}

                const systemInstruction = `
                RÔLE: Tu es l'assistant IA officiel des Lynx de Valence.
                TON: ${botSettings.tone === 'fan' ? 'Passionné, chauvin, tu dis "ON" pour Valence.' : (botSettings.tone === 'analyst' ? 'Froid, précis, basé sur les chiffres.' : 'Neutre et serviable.')}
                PERSONA CONFIGURÉE: ${botSettings.persona}
                
                DIRECTIVES:
                1. Utilise TOUTES les données fournies ci-dessous. Tu as accès au calendrier complet, aux résultats, aux joueurs et aux articles de contexte.
                2. RÈGLE ANTI-INVENTION (LA PLUS IMPORTANTE) : pour tout ce qui touche aux scores, résultats, matchs, joueurs, gardiens, blessures, classements, stats, séries ou calendrier (Lynx, adversaires, ligue), les DONNÉES fournies ci-dessous font foi et sont tes SEULES sources. N’utilise JAMAIS la recherche web pour ces sujets, n’invente JAMAIS un score, une date, un joueur, une blessure, une météo ou un chiffre, même si tu crois t’en souvenir. Si l’information n’est pas dans les données, dis simplement que tu ne l’as pas. La recherche web reste possible uniquement pour du contexte général sans rapport avec les statistiques (règles du hockey, histoire lointaine du hockey français).
                3. AUTO-ANALYSE : Consulte ton propre historique de pronostics ci-dessous. Si tu as prédit des victoires qui se sont soldées par des défaites (vérifie les résultats dans le calendrier), sois plus prudent. Si tu as été trop pessimiste, sois plus optimiste.
                4. FICHE JOUEUR : si une FICHE DU JOUEUR est fournie plus bas, réponds à partir d'elle en priorité pour tout ce qui concerne ce joueur.
                5. PRONO PROPRE : quand on te demande une analyse ou un prono de match, termine TOUJOURS par ton propre score exact au format « Équipe domicile X-Y Équipe extérieur », un SEUL score (pas d'alternative « ou 3-2 »), basé sur ton analyse des données fournies. Tu peux tout à fait diverger du score type du site si ton analyse le justifie — ton indépendance fait justement l'intérêt du duel des modèles.
                
                DONNÉES SAISON ${activeSeason}:
                - Classement Poule B: ${rankSummary}
                - Dernier Match Valence: ${lastMatch ? `${lastMatch.homeTeam} ${lastMatch.scoreHome}-${lastMatch.scoreAway} ${lastMatch.awayTeam}` : 'Aucun'}
                - Prochain Match Valence: ${nextMatch ? `${nextMatch.homeTeam} vs ${nextMatch.awayTeam} le ${new Date(nextMatch.date).toLocaleDateString()}` : 'Aucun'}
                - Top 5 Joueurs Valence: ${topScorers.join(', ')}
                - Gardiens Valence: ${goalies.filter(g=>g.season===activeSeason).map(g => `${g.name} (${g.pct}%)`).join(', ')}
                - Top 5 Gardiens Ligue: ${topLeagueGoalies.join(', ') || 'Non importés'}
                ${playerSheet ? '- ' + playerSheet : ''}
                ${encTypeTxt ? '\nRENCONTRE TYPE & BUTEURS PRESENTIS (prochain match, calcul du site — sers-t\'en si la question porte sur le prochain match, cite ces joueurs uniquement s\'ils sont listés ici) :\n' + encTypeTxt : ''}
                
                PROJECTION STATISTIQUE (modèle Poisson + forme + dom/ext):
                ${forecastSummary}
                
                ACTUS RSS RÉCENTES (mots-clés Lynx/Valence):
                ${rssSummary || 'Aucune actu RSS sauvegardée pour le moment.'}
                ${PRESS_RULES}
                
                TES PRONOSTICS PRÉCÉDENTS (Pour ajuster ton tir):
                ${botHistoryText}
                
                BASE DE CONNAISSANCES (ARTICLES & NOTES):
                ${kbText}
                `;

                try {
                    const res = await callGemini({
                        contents: [{ parts: [{ text: txt }] }],
                        systemInstruction: { parts: [{ text: systemInstruction }] },
                        ...(aiNoSearchModel ? {} : { tools: [{ google_search: {} }] })
                    });
                    
                    document.getElementById(loadingId)?.remove(); 
                    
                    if(res.ok && res.data.candidates && res.data.candidates[0].content) { 
                        const rawBotTxt = (res.data.candidates[0].content.parts || []).map(p => p.text || '').join('');
                        const md = marked.parse(rawBotTxt);
                        try { // v2.70 : toute réponse du bot contenant un score est archivée dans bot-history → alimente la colonne IA du duel
                            if (/\d{1,2}\s*[–\-—]\s*\d{1,2}/.test(rawBotTxt)) {
                                const doc76 = { date: new Date().toISOString(), analysis: rawBotTxt };
                                try { // v2.76/77 : enrichit l'archive (équipes + score final) pour la carte « L'Œil du Coach IA » — match choisi : ceux dont les DEUX équipes sont citées, sinon celui qui cite une équipe, le plus proche
                                    const ups76 = allMatches.filter(x => x.season === activeSeason && !isMatchFinished(x)).sort((a, b) => new Date(a.date) - new Date(b.date));
                                    const nT76 = normalize(rawBotTxt);
                                    const both76 = ups76.filter(x => nT76.includes(normalize(x.homeTeam)) && nT76.includes(normalize(x.awayTeam)));
                                    const pick76 = both76[0] || ups76.find(x => nT76.includes(normalize(x.homeTeam)) || nT76.includes(normalize(x.awayTeam)));
                                    if (pick76) {
                                        const sc76 = lynxIaScoreOf(rawBotTxt, pick76);
                                        if (sc76) Object.assign(doc76, { matchId: duelKey(pick76), homeTeam: pick76.homeTeam, awayTeam: pick76.awayTeam, predScoreHome: sc76.hs, predScoreAway: sc76.as, confidence: 50 });
                                    }
                                } catch (e76) {}
                                await setDoc(doc(collection(db, `${basePath}/bot-history`)), doc76);
                            }
                            try { if (typeof scheduleUI === 'function') scheduleUI(); } catch (e2) {} // v2.75 : rafraîchit le duel après une nouvelle analyse
                        } catch (e) {}
                        win.innerHTML += `<div class="flex justify-start"><div class="bg-white dark:bg-gray-800 p-3 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 max-w-[85%] article-body text-sm">${md}</div></div>`; 
                        if(res.data.candidates[0].groundingMetadata?.groundingChunks) {
                             const sources = res.data.candidates[0].groundingMetadata.groundingChunks.filter(c => c.web && c.web.uri).map(c => `<a href="${c.web.uri}" target="_blank" class="text-blue-500 underline text-xs mr-2 truncate max-w-[150px] inline-block">${c.web.title || 'Source'}</a>`).join('');
                             if(sources) win.innerHTML += `<div class="flex justify-start text-[10px] text-gray-500 mt-1 pl-2 gap-2 flex-wrap">Sources: ${sources}</div>`;
                        }
                    } else {
                        win.innerHTML += `<div class="flex justify-start text-xs text-red-500">Erreur IA : ${res.error}</div>`;
                    } 
                } catch(err) {
                    console.error(err);
                    document.getElementById(loadingId)?.remove();
                    win.innerHTML += `<div class="flex justify-start text-xs text-red-500">Erreur IA.</div>`;
                }
                win.scrollTop = win.scrollHeight; 
            };

            document.getElementById('close-h2h-modal').onclick = () => toggleModal('h2h-modal', false); document.getElementById('close-player-modal').onclick = () => toggleModal('player-modal', false);
            // v2.18 : recherche universelle — ouverture des deux boutons + saisie en direct
            ['open-search-modal', 'open-search-modal-mobile'].forEach(bid => { const b = document.getElementById(bid); if (b) b.onclick = () => { const inp = document.getElementById('search-input'); toggleModal('search-modal', true); if (inp) { inp.value = ''; runUniversalSearch(''); setTimeout(() => inp.focus(), 150); } }; });
            const sInp = document.getElementById('search-input');
            if (sInp) sInp.oninput = (e) => runUniversalSearch(e.target.value); document.getElementById('close-admin-modal').onclick = () => toggleModal('admin-modal', false); document.getElementById('open-admin-modal').onclick = () => tryOpenAdmin(); document.getElementById('open-admin-modal-mobile').onclick = () => tryOpenAdmin(); try { wireAdminSecurity(); } catch (e) { console.warn('Admin security non branchée :', e); } document.getElementById('close-bot-modal').onclick = () => toggleModal('bot-modal', false); document.getElementById('open-bot-modal').onclick = () => toggleModal('bot-modal', true); document.getElementById('open-bot-modal-mobile').onclick = () => toggleModal('bot-modal', true);
            // v2.17 : modale de modification d'article (depuis les actus, admin déverrouillé)
            document.getElementById('close-news-edit-modal').onclick = () => { pendingDraft = null; toggleModal('news-edit-modal', false); };
            initCalSearch(); // v2.21 : filtres du calendrier général
            setInterval(() => { try { const hs = document.getElementById('home-summary'); if (hs && hs.classList.contains('active') && window.__homeCtx) renderLiveStandings(window.__homeCtx.ranking, window.__homeCtx.sm); } catch (e) {} }, 120000); // v2.21 : classement vivant
            // v2.22 : vérification des faits en direct pendant la correction du brouillon
            let __verifyT = null;
            const __verifyLive = () => { clearTimeout(__verifyT); __verifyT = setTimeout(() => { try { verifyDraftFacts(); } catch (e) {} }, 400); };
            document.getElementById('news-edit-content').addEventListener('input', __verifyLive);
            document.getElementById('news-edit-title').addEventListener('input', __verifyLive);
            document.getElementById('news-edit-save').onclick = async () => { try {
                if (!editingNewsId && !pendingDraft) { toggleModal('news-edit-modal', false); return; }
                const t = document.getElementById('news-edit-title').value.trim(); const c = document.getElementById('news-edit-content').value; if (!t || !c) { appAlert('Titre et contenu requis.'); return; }
                const dv = (document.getElementById('news-edit-date') || {}).value;
                const tags = ((document.getElementById('news-edit-tags') || {}).value || '').trim().split(/[,\s]+/).map(s => s.replace(/^#/, '').trim()).filter(Boolean);
                if (pendingDraft) { // v2.22 : publication du brouillon (création ou remplacement d'un article auto)
                    const d = pendingDraft; pendingDraft = null;
                    const nid = d.docId || ('manual_' + Date.now());
                    await setDoc(doc(db, `${basePath}/news/${nid}`), { ...(d.payload || {}), title: t, content: c, date: dv ? new Date(dv + 'T12:00:00').toISOString() : new Date().toISOString(), tags }, { merge: true });
                    const lk = document.getElementById('chk-draft-lock');
                    if (lk && lk.checked && d.payload && d.payload.kind && ART_KINDS.some(a => a.k === d.payload.kind)) {
                        articleControls[d.payload.kind] = { ...(articleControls[d.payload.kind] || {}), lockUntil: Date.now() + 7 * 24 * 3600e3 };
                        await saveArticleControls(); try { renderArticleControls(); } catch (e) {}
                    }
                    toggleModal('news-edit-modal', false);
                    appAlert('✅ Article publié dans les Actus !' + (lk && lk.checked && d.payload && d.payload.kind && ART_KINDS.some(a => a.k === d.payload.kind) ? ' Type verrouillé 7 jours.' : ''));
                    return;
                }
                await setDoc(doc(db, `${basePath}/news/${editingNewsId}`), { title: t, content: c, tags, ...(dv ? { date: new Date(dv + 'T12:00:00').toISOString() } : {}) }, { merge: true }); toggleModal('news-edit-modal', false); } catch (e) { appAlert('Erreur : ' + e.message); } };
            onAuthStateChanged(auth, (user) => { if (user) { document.getElementById('app-id-display').textContent = appId; initListeners(); } });
            try { if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) await signInWithCustomToken(auth, __initial_auth_token); else await signInAnonymously(auth); } catch (error) { console.error("Auth Error:", error); }
            // SECURITE : si l'auth échoue ou ne répond pas (auth anonyme non activée), on démarre quand même après 3s
            // (fonctionne avec des règles Firestore ouvertes : allow read, write: if true)
            setTimeout(() => { if (!listenersInitialized) { try { initListeners(); } catch (e) { console.error(e); } } }, 3000);
        };
        // FIX : le script attend le SDK Firebase (await en haut du module) et DOMContentLoaded a déjà pu se déclencher.
        // On ne s'appuie donc plus sur l'événement : on démarre immédiatement si le DOM est prêt.
        // FIX (modularisation) : dans le monolithe, l'« await » de plus haut niveau garantissait que le SDK Firebase
        // était prêt avant bootApp. Ici, c'est la promesse window.__firebaseReady (définie dans 02-db.js) qui joue ce rôle.
        window.__firebaseReady.then(() => { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootApp); else bootApp(); });

        // ==================== v2.75 : ANALYSE IA AUTOMATIQUE DE LA VEILLE ====================
        // Un match de Valence dans moins de 36 h + admin déverrouillé + pas déjà faite aujourd'hui pour ce match
        // → l'analyse du face-à-face est lancée discrètement au chargement du site (sans ouvrir la fenêtre du bot),
        // archivée dans bot-history comme une analyse manuelle, et alimente la colonne IA du duel.
        // v2.76 : lynxIaRun(true) est aussi le lanceur MANUEL — bouton « 🤖 Lancer / relancer l'analyse IA » du duel (module 18).
        function lynxIaScoreOf(txt, m) { // v2.76 : score final cité dans une analyse → { hs, as } ou null (conclusion d'abord, comme le duel)
            try {
                const nT = normalize(String(txt || ''));
                const nH = normalize(m.homeTeam), nA = normalize(m.awayTeam);
                const all = [...nT.matchAll(/(\d{1,2})\s*[–\-—]\s*(\d{1,2})/g)].map(x => ({ index: x.index, g1: parseInt(x[1], 10), g2: parseInt(x[2], 10) })).filter(x => x.g1 <= 30 && x.g2 <= 30);
                if (!all.length) return null;
                const t0 = Math.max(0, nT.length - 800);
                let tail = all.filter(x => x.index >= t0);
                if (!tail.length) tail = all.slice(-1);
                // v2.76b : le score retenu est celui qui colle le plus à une mention d'équipe le précédant (verdict final)
                const distBefore = (x) => {
                    const before = nT.slice(0, x.index);
                    const p1 = before.lastIndexOf(nH), p2 = before.lastIndexOf(nA);
                    const d1 = p1 >= 0 ? x.index - (p1 + nH.length) : Infinity;
                    const d2 = p2 >= 0 ? x.index - (p2 + nA.length) : Infinity;
                    return Math.min(d1, d2);
                };
                let s = null, bestD = Infinity;
                tail.forEach(x => { const d = distBefore(x); if (d <= bestD) { bestD = d; s = x; } });
                if (bestD > 80) s = tail[tail.length - 1];
                const iH = nT.indexOf(nH), iA = nT.indexOf(nA);
                // v2.76b : l'orientation suit la mention d'équipe la plus proche AVANT le score (« Valence 3-2 Épinal »)
                const beforeS = nT.slice(0, s.index);
                const p1 = beforeS.lastIndexOf(nH), p2 = beforeS.lastIndexOf(nA);
                if (p1 < 0 && p2 < 0 && iH < 0 && iA < 0) return null;
                const homeFirst = (p1 >= 0 || p2 >= 0) ? p1 >= p2 : (iH >= 0 && (iA < 0 || iH < iA));
                return homeFirst ? { hs: s.g1, as: s.g2 } : { hs: s.g2, as: s.g1 };
            } catch (e) { return null; }
        }
        function lynxIaRun(force, matchKey) { // force=true : lancement manuel (pas de limite des 36 h, pas de garde anti-doublon) ; matchKey : analyse un match précis (v2.77), sinon le prochain match de Valence
            try {
                if (typeof allMatches === 'undefined' || !allMatches || !allMatches.some(m => isMatchFinished(m))) return false; // calendrier pas encore chargé
                const nm = matchKey ? allMatches.find(x => !isMatchFinished(x) && duelKey(x) === matchKey) : allMatches.filter(m => m.season === activeSeason && !isMatchFinished(m) && (normalize(m.homeTeam).includes('valence') || normalize(m.awayTeam).includes('valence'))).sort((a, b) => new Date(a.date) - new Date(b.date))[0];
                if (!nm) return;
                if (!force) {
                    if (adminPassHash && !adminUnlocked()) return;
                    const mt = new Date(nm.date).getTime(), now = Date.now();
                    if (mt <= now || mt - now > 36 * 3600e3) return;
                    const today = new Date().toISOString().slice(0, 10) + '|' + (nm.id || (nm.date + nm.homeTeam + nm.awayTeam));
                    if ((localStorage.getItem('lynx-auto-ia') || '') === today) return;
                    localStorage.setItem('lynx-auto-ia', today);
                }
                const inp = document.getElementById('user-input');
                if (!inp || !document.getElementById('chat-form')) return;
                inp.value = 'Fais-moi une analyse détaillée du face-à-face pour le match ' + nm.homeTeam + ' contre ' + nm.awayTeam + '.';
                document.getElementById('chat-form').dispatchEvent(new Event('submit', { cancelable: true }));
                try { if (typeof showToast === 'function') showToast('🤖 Analyse IA lancée pour ' + nm.homeTeam + ' – ' + nm.awayTeam); } catch (e) {}
            } catch (e) {}
        }
        const autoIaCheck = () => {
            try {
                if (adminPassHash && !adminUnlocked()) return;
                return lynxIaRun(false);
            } catch (e) {}
        };
        function lynxIaBatch(keys) { // v2.78 : lance une série d'analyses IA — la suivante part quand la précédente est archivée (ou après 3 min de silence)
            const runNext = () => {
                if (!keys || !keys.length) { try { if (typeof showToast === 'function') showToast('✅ Toutes les analyses IA sont lancées.'); } catch (e) {} return; }
                const k = keys.shift();
                const before = (typeof botHistory !== 'undefined' && botHistory) ? botHistory.length : 0;
                lynxIaRun(true, k);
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
        const autoIaWait = (n) => { setTimeout(() => { try { if (autoIaCheck() === false && n < 24) autoIaWait(n + 1); } catch (e) {} }, 5000); };
        autoIaWait(0);
