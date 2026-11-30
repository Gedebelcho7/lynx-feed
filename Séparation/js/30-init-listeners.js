// ===== INIT & EVENTS : ABONNEMENTS FIREBASE (temps réel) PAR COLLECTION =====
        function initListeners() {
            if(listenersInitialized) return; listenersInitialized = true;
            onSnapshot(collection(db, `${basePath}/calendar`), (s) => { allMatches = s.docs.map(d=>({...d.data(), id:d.id})); dataSeen = true; try { offlineSave(); } catch (e) {} if (offlineMode) { offlineMode = false; try { offlineBanner(); } catch (e) {} } scheduleUI(); try { applyJerseyTheme(); } catch (e) {} });
            setTimeout(() => { try { offlineLoadIfDead(); } catch (e) {} }, (navigator.onLine === false) ? 3000 : 8000); // v2.22 : sans nouvelle donnée sous ce délai → bascule sur le cache local
            onSnapshot(collection(db, `${basePath}/ranking`), (s) => { const d = s.docs.map(x=>x.data()); rankingA=d.filter(r=>r.poule==='A'); rankingB=d.filter(r=>r.poule==='B'); dataSeen = true; try { offlineSave(); } catch (e) {} scheduleUI(); });
            onSnapshot(collection(db, `${basePath}/players`), (s) => { roster = s.docs.map(d=>({...d.data(), id:d.id})); dataSeen = true; try { offlineSave(); } catch (e) {} scheduleUI(); lastResultCheck = 0; setTimeout(() => { try { autoResultCheck(); } catch(e) {} }, 4000); }); // stats joueurs saisies → publie l'article en attente dans la foulée (délai anti-spam contourné)
            onSnapshot(collection(db, `${basePath}/goalies`), (s) => { goalies = s.docs.map(d=>({...d.data(), id:d.id})); dataSeen = true; try { offlineSave(); } catch (e) {} scheduleUI(); });
            onSnapshot(collection(db, `${basePath}/league-players`), (s) => { leaguePlayers = s.docs.map(d=>d.data()); scheduleUI(); });
            onSnapshot(collection(db, `${basePath}/league-goalies`), (s) => { leagueGoalies = s.docs.map(d=>d.data()); scheduleUI(); });
            onSnapshot(doc(db, `${basePath}/logos/main`), (docSnap) => { if (docSnap.exists()) teamLogos = docSnap.data().map || {}; scheduleUI(); });
            onSnapshot(doc(db, `${basePath}/settings/general`), (docSnap) => { 
                if(docSnap.exists()) { 
                    const d = docSnap.data(); 
                    usefulLinks = d.links || []; 
                    if(Array.isArray(d.rssFeeds)) {
                        rssFeeds = d.rssFeeds;
                        // v2.18 : flux EliteProspects D1/D2 (transactions de la ligue) — ajoutés une seule fois
                        // aux installations existantes (l'utilisateur peut les supprimer ensuite, ils ne reviendront pas).
                        if (d.epFeedsMerged !== true && !rssFeeds.some(f => String(f.url || '').includes('/rss/league/france2/'))) {
                            rssFeeds = [...rssFeeds,
                                { name: 'EliteProspects D1 (transactions)', url: 'https://www.eliteprospects.com/rss/league/france2/transactions', kws: '' },
                                { name: 'EliteProspects D2 (transactions)', url: 'https://www.eliteprospects.com/rss/league/france3/transactions', kws: '' }];
                            try { setDoc(doc(db, `${basePath}/settings/general`), { rssFeeds, epFeedsMerged: true }, { merge: true }).catch(() => {}); } catch (e) {}
                        }
                    }
                    if(Array.isArray(d.rssKeywords)) rssKeywords = d.rssKeywords;
                    if(d.rssTeamAliases && typeof d.rssTeamAliases === 'object' && !Array.isArray(d.rssTeamAliases)) rssTeamAliases = d.rssTeamAliases;
                    if(d.articleControls && typeof d.articleControls === 'object' && !Array.isArray(d.articleControls)) { articleControls = d.articleControls; try { renderArticleControls(); } catch (e) {} } // v2.21 : verrous articles
                    if(typeof d.rssPublicUrl === 'string' && d.rssPublicUrl) { rssPublicUrl = d.rssPublicUrl; const inp = document.getElementById('rss-public-url'); if (inp && !inp.value) inp.value = rssPublicUrl; }
                    if(typeof d.rssAutoPublish === 'boolean') { rssAutoPublish = d.rssAutoPublish; const chk = document.getElementById('chk-auto-publish-rss'); if (chk) chk.checked = rssAutoPublish; }
                    if(typeof d.rssLastPublishedAt === 'string') { rssLastPublishedAt = d.rssLastPublishedAt; updateRssPublishStatus(); }
                    if(typeof d.liveMatchId === 'string' && d.liveMatchId) { const li = document.getElementById('live-match-url'); if (li && !li.value.trim()) li.value = d.liveMatchId; const ai = document.getElementById('admin-live-match-id'); if (ai && !ai.value.trim()) ai.value = d.liveMatchId; }
                    if(typeof d.liveAlertsEnabled === 'boolean') { liveAlertsEnabled = d.liveAlertsEnabled; const lc = document.getElementById('chk-live-alerts'); if (lc) lc.checked = d.liveAlertsEnabled; }
                    if(typeof d.adminPassHash === 'string') { adminPassHash = d.adminPassHash; updateAdminPassStatus(); }
                    if(d.seasonFormats && typeof d.seasonFormats === 'object') seasonFormats = d.seasonFormats;
                    // v2.18 : cotes bookmakers du prochain match (jauge comparée au modèle)
                    if(d.oddsNext && typeof d.oddsNext === 'object' && Number(d.oddsNext.cH) > 1) {
                        oddsNext = d.oddsNext;
                        const ohIn = document.getElementById('odds-home'), onIn = document.getElementById('odds-draw'), oaIn = document.getElementById('odds-away');
                        if (ohIn && !ohIn.value) { ohIn.value = d.oddsNext.cH; onIn.value = d.oddsNext.cN; oaIn.value = d.oddsNext.cA; }
                    } else { oddsNext = null; } 
                    // v2.18 : punchlines maison
                    if (Array.isArray(d.absences)) absentPlayers = d.absences;
                    if (Array.isArray(d.customPunchlines)) customPunchlines = d.customPunchlines;
                    // v2.19 : hashtags de partage (articles + presse), éditables en Admin → News
                    if (typeof d.shareTags === 'string' && d.shareTags.trim()) shareTags = d.shareTags.trim();
                    const stIn = document.getElementById('admin-share-tags'); if (stIn && !stIn.value) stIn.value = shareTags;
                    // v2.22 : maillot du site (direction artistique choisie en Admin, appliquée chez tous les visiteurs)
                    if (typeof d.jerseyTheme === 'string' && ['auto', 'classic', 'away', 'pink', 'xmas', 'movember'].includes(d.jerseyTheme)) { jerseyTheme = d.jerseyTheme; try { applyJerseyTheme(); } catch (e) {} }
                    const jsSel = document.getElementById('admin-jersey-theme'); if (jsSel) jsSel.value = jerseyTheme;
                    const cpTa = document.getElementById('custom-punchlines');
                    if (cpTa && !cpTa.value && customPunchlines.length) cpTa.value = customPunchlines.join('\n');
                } 
                scheduleUI(); 
            }); 
            onSnapshot(collection(db, `${basePath}/rss-items`), (s) => { rssItems = s.docs.map(d=>({...d.data(), id:d.id})).sort((a,b)=>new Date(b.pubDate)-new Date(a.pubDate)); try { notifyNewRssItems(rssItems); } catch(e) {} renderRssSection(); });
            onSnapshot(collection(db, `${basePath}/tickets`), (s) => { ticketItems = s.docs.map(d=>({...d.data(), id:d.id})).sort((a,b)=>new Date(b.detectedAt||0)-new Date(a.detectedAt||0)); try { renderTicketBanner(); } catch(e) {} });
            onSnapshot(collection(db, `${basePath}/scout`), (s) => { scoutDocs = {}; s.docs.forEach(d => { scoutDocs[d.id] = d.data(); }); }); // v2.18 : scouting auto des effectifs adverses (récolté sur les matchs suivis en direct)
            onSnapshot(doc(db, `${basePath}/settings/health`), (d) => { actionHealth = d.exists() ? d.data() : null; try { renderDiagPanel(); } catch(e) {} });
            onSnapshot(doc(db, `${basePath}/settings/push-test`), (d) => { pushTestState = d.exists() ? d.data() : null; try { renderDiagPanel(); } catch(e) {} });
            onSnapshot(collection(db, `${basePath}/press-clips`), (s) => { pressClips = s.docs.map(d => ({ ...d.data(), id: d.id })); try { renderRssSection(); } catch (e) {} }); // v2.22 : échos presse collés à la main
            let ppInit = false;
            onSnapshot(doc(db, `${basePath}/settings/player-photos`), (d) => { const ppTxt = d.exists() ? (d.data().text || '') : ''; playerPhotos = parsePlayerPhotos(ppTxt); if (!ppInit) { ppInit = true; const ppTa = document.getElementById('player-photos-text'); if (ppTa) ppTa.value = ppTxt; } scheduleUI(); });
            onSnapshot(doc(db, `${basePath}/settings/bot`), (docSnap) => { if(docSnap.exists()) botSettings = docSnap.data(); else botSettings = { tone: 'fan' }; scheduleUI(); }); 
            onSnapshot(collection(db, `${basePath}/news`), (s) => { const nd = s.docs.map(d=>({...d.data(), id:d.id})); dataSeen = true; try { offlineSave(); } catch (e) {} try { notifyNewArticles(nd); } catch(e) {} newsList = nd; scheduleUI(); try { renderArticleControls(); } catch(e) {} try { maybeAutoPublishRss(); } catch(e) {} });
            onSnapshot(collection(db, `${basePath}/context`), (s) => { knowledgeBase = s.docs.map(d=>({...d.data(), id:d.id})); scheduleUI(); });
            // (Pronos du public supprimés : plus d'écoute ni de saisie ; les anciennes données restent purgables/exportables via l'onglet Base de données)
            onSnapshot(collection(db, `${basePath}/bot-history`), (s) => { botHistory = s.docs.map(d=>({...d.data(), id:d.id})).sort((a,b)=>new Date(b.date)-new Date(a.date)); scheduleUI(); });
            onSnapshot(collection(db, `${basePath}/glossary`), (s) => { dbGlossary = s.docs.map(d=>({...d.data(), id:d.id})); scheduleUI(); });
        }