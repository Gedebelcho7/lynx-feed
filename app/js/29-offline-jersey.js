// ===== CACHE HORS LIGNE + THÈMES MAILLOT (rose, Noël, Movember, extérieur) =====
        // NB : applyJerseyTheme() est exécutée au chargement (comme dans le monolithe), tout à la fin de ce module.
        // v2.22 : cache hors ligne — les données principales sont gardées en localStorage ; sans réseau (ou Firestore bloqué),
        // l app s ouvre quand même sur la dernière copie, avec un bandeau « données au … »
        let offlineMode = false, offlineAt = null, offlineSavedAt = 0, dataSeen = false;
        const OFFLINE_KEY = 'lynx_offline_cache_v1';
        function offlineSave() {
            try {
                const now = Date.now();
                if (now - offlineSavedAt < 120000) return;
                offlineSavedAt = now;
                localStorage.setItem(OFFLINE_KEY, JSON.stringify({
                    at: new Date().toISOString(),
                    calendar: (allMatches || []).slice(0, 900),
                    ranking: [...(rankingA || []), ...(rankingB || [])],
                    players: (roster || []).slice(0, 100),
                    goalies: (goalies || []).slice(0, 60),
                    news: (newsList || []).slice(0, 60).map(a => ({ ...a, content: String(a.content || '').slice(0, 2000) }))
                }));
            } catch (e) {}
        }
        function offlineLoadIfDead() {
            if (dataSeen) return;
            try {
                const raw = localStorage.getItem(OFFLINE_KEY);
                if (!raw) return;
                const p = JSON.parse(raw);
                if (Array.isArray(p.calendar)) allMatches = p.calendar;
                if (Array.isArray(p.ranking)) { rankingA = p.ranking.filter(r => r.poule === 'A'); rankingB = p.ranking.filter(r => r.poule === 'B'); }
                if (Array.isArray(p.players)) roster = p.players;
                if (Array.isArray(p.goalies)) goalies = p.goalies;
                if (Array.isArray(p.news)) newsList = p.news;
                offlineMode = true; offlineAt = p.at || null;
                try { offlineBanner(); } catch (e) {}
                scheduleUI();
            } catch (e) {}
        }
        function offlineBanner() {
            const el = document.getElementById('offline-banner'); if (!el) return;
            if (!offlineMode) { el.classList.add('hidden'); el.innerHTML = ''; return; }
            const d = offlineAt ? new Date(offlineAt) : null;
            const ds = d && !isNaN(d) ? d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : 'la visite précédente';
            el.classList.remove('hidden');
            el.innerHTML = `<div class="mb-6 bg-amber-50 dark:bg-amber-900/30 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 text-xs font-semibold p-2.5 rounded-xl text-center">📡 Hors ligne — affichage des données du ${ds} (consultation seule ; tout se mettra à jour au retour du réseau)</div>`;
        }

        // v2.22 : thèmes maillot — la direction artistique du site suit le maillot porté par l équipe.
        // Auto : rose en octobre, moustaches en novembre, Noël en décembre, alternatif (noir) la veille et le jour
        // d un match en extérieur, classique le reste du temps. L admin peut forcer n importe quel maillot.
        let jerseyTheme = 'auto';
        const JERSEY_LABELS = {
            away: '🖤 Maillot alternatif — comme les Lynx en déplacement',
            pink: '🎀 Octobre Rose — le site porte le maillot rose',
            movember: '🥸 Movember — le site porte le maillot moustaches',
            xmas: '🎄 Maillot de Noël — joyeuses fêtes du hockey'
        };
        function effectiveJersey() {
            if (jerseyTheme !== 'auto') return jerseyTheme;
            const mo = new Date().getMonth() + 1;
            if (mo === 10) return 'pink';
            if (mo === 12) return 'xmas';
            if (mo === 11) return 'movember';
            const now = Date.now();
            const nx = (allMatches || []).filter(mm => mm.season === activeSeason && (!mm.type || mm.type === 'Saison') && !isMatchFinished(mm) && (normalize(mm.homeTeam).includes('valence') || normalize(mm.awayTeam).includes('valence'))).sort((a, b) => new Date(a.date) - new Date(b.date))[0];
            if (nx) { const t = new Date(nx.date).getTime(); const away = !normalize(nx.homeTeam).includes('valence'); if (away && t - now < 36 * 3600 * 1000 && t + 3.5 * 3600 * 1000 > now) return 'away'; }
            return 'classic';
        }
        function applyJerseyTheme() {
            try {
                const t = effectiveJersey();
                const b = document.body;
                ['jersey-classic', 'jersey-away', 'jersey-pink', 'jersey-xmas', 'jersey-movember'].forEach(c => b.classList.remove(c));
                b.classList.add('jersey-' + t);
                let extra = '';
                if (t === 'movember') { // clin d oeil : le nombre de moustaches = les victoires des 5 derniers matchs
                    try {
                        const played = (allMatches || []).filter(mm => mm.season === activeSeason && (!mm.type || mm.type === 'Saison') && isMatchFinished(mm) && (normalize(mm.homeTeam).includes('valence') || normalize(mm.awayTeam).includes('valence'))).sort((a, b) => new Date(a.date) - new Date(b.date)).slice(-5);
                        const w = played.filter(mm => { const isV = normalize(mm.homeTeam).includes('valence'); const s = isV ? mm.scoreHome : mm.scoreAway, o = isV ? mm.scoreAway : mm.scoreHome; return s > o; }).length;
                        if (w > 0) extra = ' · ' + w + (w > 1 ? ' moustaches' : ' moustache') + ' en 5 matchs';
                    } catch (e) {}
                }
                const el = document.getElementById('jersey-banner');
                if (el) {
                    if (t === 'classic') { el.classList.add('hidden'); el.innerHTML = ''; }
                    else { el.classList.remove('hidden'); el.innerHTML = `<div class="jersey-strip-${t} text-white text-center text-[11px] font-bold uppercase tracking-widest py-1.5 px-3 rounded-lg shadow mb-4">${(JERSEY_LABELS[t] || '') + extra}</div>`; }
                }
            } catch (e) {}
        }
        try { applyJerseyTheme(); } catch (e) {}