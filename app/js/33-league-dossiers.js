// ===== DOSSIERS — RÉSUMÉS & ÉQUIPES (v2.26, éd. v2.38) =====
        // Idée (07/12) : un SEUL endroit pour relire tous les déroulés archivés (base live-reports) :
        //  - onglet « Matchs » : une carte dépliable par match (score, tiers, buts minute par minute,
        //    pénalités, tirs, MVP, gardiens) — le détail vit ICI, pour ne pas surcharger l'accueil ni les live ;
        //  - onglet « Équipes » : une fiche par équipe (bilan V/D, buts pour/contre, « qui marque quand »
        //    = buts par tiers, top buteurs des déroulés) avec la liste de ses matchs archivés dépliables.
        // Injection 100 % JS (onglet bureau + option mobile + section) : aucun HTML statique à modifier.
        // Briques réutilisées : dbFetchCol (02), normalize + xmlEsc (06), activeSeason (03),
        // leagueScoutRun (32) pour le bouton « Collecter les manquants ».

        const ldCanonMap = {};
        const ldState = { tab: 'matchs', team: null, docs: null, at: 0 };
        const ldIsLynx = (n) => { const s = normalize(n || ''); return s.includes('valence') || s.includes('lynx'); };

        // Regroupe les libellés d'une même équipe (« VAL », « Valence », « Lynx de Valence »…)
        function ldCanon(name) {
            const raw = String(name || '').trim(); if (!raw) return '';
            const n = normalize(raw);
            if (!n) return raw;
            for (const k of Object.keys(ldCanonMap)) {
                if (k.includes(n) || n.includes(k)) { if (raw.length > (ldCanonMap[k] || '').length) ldCanonMap[k] = raw; return k; }
            }
            ldCanonMap[n] = raw; return n;
        }

        async function ldLoad(force) {
            if (!ldState.docs || force || Date.now() - ldState.at > 120e3) {
                try { ldState.docs = (await dbFetchCol('live-reports')) || []; } catch (e) { ldState.docs = []; }
                ldState.at = Date.now();
            }
            return ldState.docs.map(d => ({ ...(d.data || {}), _id: d.id }))
                .filter(r => r && (!r.season || String(r.season) === String(activeSeason)))
                .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
        }

        function ldDateTxt(rep) {
            const d = String(rep.date || '');
            const m = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
            return m ? m[3] + '/' + m[2] + '/' + m[1] : (d || 'date ?');
        }

        // ===== v2.40 : diagnostic des manquants — quels matchs terminés du calendrier n'ont pas de déroulé =====
        function ldTs(s) {
            const str = String(s || '');
            let m = str.match(/(\d{4})-(\d{2})-(\d{2})/);
            if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
            m = str.match(/(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/);
            if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])).getTime();
            const t = new Date(str).getTime();
            return isFinite(t) ? t : null;
        }

        async function ldRenderMissing() {
            const box = document.getElementById('ld-miss-panel');
            if (!box) return;
            box.classList.remove('hidden');
            box.innerHTML = '<div class="bg-white dark:bg-dark-card rounded-xl shadow border border-gray-200 dark:border-gray-700 p-4 text-xs text-gray-500">Analyse des manquants…</div>';
            try {
                const reps = await ldLoad(true);
                const nm = normalize;
                const repOf = (m) => reps.find(r => {
                    if (m.ffhgId && r.ffhgId != null && String(r.ffhgId) !== '' && String(r.ffhgId) === String(m.ffhgId)) return true;
                    const pA = [nm(r.homeTeam || ''), nm(r.awayTeam || '')].sort().join('|');
                    const pM = [nm(m.homeTeam || ''), nm(m.awayTeam || '')].sort().join('|');
                    if (pA !== pM) return false;
                    const dr = ldTs(r.date), dm = ldTs(m.date);
                    return dr && dm && Math.abs(dr - dm) <= 2 * 864e5;
                });
                const fin = (allMatches || []).filter(x => x && String(x.season) === String(activeSeason) && (!x.type || x.type === 'Saison') && isMatchFinished(x) && x.homeTeam && x.awayTeam);
                const teams = {};
                fin.forEach(m => {
                    [m.homeTeam, m.awayTeam].forEach(t => {
                        const k = nm(t);
                        if (!teams[k]) teams[k] = { name: t, tot: 0, ok: 0, miss: [] };
                        teams[k].tot++;
                        if (repOf(m)) teams[k].ok++; else teams[k].miss.push(m);
                    });
                });
                const hors = reps.filter(r => r.ffhgId && String(r.ffhgId) !== '' && !(allMatches || []).some(x => String(x.ffhgId) === String(r.ffhgId)));
                const teamBlocks = Object.values(teams).filter(t => t.miss.length)
                    .sort((a, b) => b.miss.length - a.miss.length)
                    .map(t => '<div class="border border-gray-200 dark:border-gray-700 rounded p-2">'
                        + '<div class="text-xs font-black mb-1">' + xmlEsc(t.name) + ' <span class="font-normal text-gray-400">— ' + t.ok + '/' + t.tot + ' match(s) terminé(s) archivé(s) · ' + t.miss.length + ' manquant(s)</span></div>'
                        + t.miss.slice(0, 14).map(m => '<div class="flex items-center justify-between gap-2 bg-gray-50 dark:bg-gray-900 rounded px-2 py-1 text-[11px]">'
                            + '<span class="min-w-0 truncate">' + xmlEsc(String(m.date || '')) + ' · ' + xmlEsc(m.homeTeam || '?') + ' – ' + xmlEsc(m.awayTeam || '?') + ' (' + (m.scoreHome != null ? m.scoreHome + '–' + m.scoreAway : '?') + ')' + (m.ffhgId ? ' · n° ' + xmlEsc(String(m.ffhgId)) : ' · <b class="text-orange-500">sans n°</b>') + '</span>'
                            + (m.ffhgId ? '<button data-collect="' + xmlEsc(String(m.ffhgId)) + '" class="shrink-0 bg-sky-600 hover:bg-sky-700 text-white font-bold px-2 py-0.5 rounded" title="Récupérer le déroulé de CE match depuis le flux FFHG">🎬 collecter</button>' : '')
                            + '</div>').join('')
                        + (t.miss.length > 14 ? '<div class="text-[10px] text-gray-400 mt-1">… et ' + (t.miss.length - 14) + ' autre(s)</div>' : '')
                        + '</div>').join('');
                box.innerHTML = '<div class="bg-white dark:bg-dark-card rounded-xl shadow border border-gray-200 dark:border-gray-700 p-4 space-y-2">'
                    + '<div class="flex items-center justify-between gap-2"><div class="text-sm font-black">🩹 Manquants par équipe — matchs terminés au calendrier sans déroulé archivé</div><button id="ld-miss-close" class="text-xs font-bold px-2 py-1 rounded bg-gray-200 dark:bg-gray-700">Fermer</button></div>'
                    + (hors.length ? '<div class="text-[11px] text-amber-600 dark:text-amber-400">ℹ️ ' + hors.length + ' déroulé(s) archivé(s) HORS calendrier de la saison (autre poule de la compétition côté FFHG, ou match hors championnat) : normal — ils nourrissent les stats de la ligue mais ne correspondent à aucune ligne de ton calendrier.</div>' : '')
                    + (teamBlocks || (fin.length ? '<div class="text-xs text-green-600">🎉 Rien à signaler : tous les matchs terminés du calendrier ont leur déroulé archivé.</div>' : '<div class="text-xs text-gray-500">Aucun match terminé au calendrier pour cette saison.</div>'))
                    + '</div>';
                const cl = box.querySelector('#ld-miss-close');
                if (cl) cl.onclick = () => box.classList.add('hidden');
                box.querySelectorAll('[data-collect]').forEach(b => {
                    b.onclick = async () => {
                        b.disabled = true; b.textContent = '⏳';
                        try { if (typeof leagueScoutCollectOne === 'function') await leagueScoutCollectOne(b.getAttribute('data-collect')); else appAlert('Collecteur (module 32) non chargé sur cette page.'); } catch (e) {}
                        await ldRenderMissing();
                        ldRenderAll(true);
                    };
                });
            } catch (e) {
                box.innerHTML = '<div class="bg-white dark:bg-dark-card rounded-xl shadow p-4 text-xs text-red-500">❌ Analyse impossible : ' + xmlEsc(String((e && e.message) || e)) + '</div>';
            }
        }

        function ldBadge(rep) {
            const h = rep.homeTeam || '', a = rep.awayTeam || '';
            const sh = Number(rep.scoreHome), sa = Number(rep.scoreAway);
            if (!isFinite(sh) || !isFinite(sa)) return '';
            const lynxSide = ldIsLynx(h) ? 'H' : (ldIsLynx(a) ? 'A' : null);
            if (!lynxSide) return '';
            const my = lynxSide === 'H' ? sh : sa, opp = lynxSide === 'H' ? sa : sh;
            let b = '';
            if (my > opp) b = '<span class="bg-green-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full">VICTOIRE</span>';
            else if (my < opp) b = '<span class="bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full">DÉFAITE</span>';
            else b = '<span class="bg-gray-400 text-white text-[10px] font-black px-2 py-0.5 rounded-full">NUL</span>';
            if (rep.isProl) b += ' <span class="text-[10px] font-bold text-gray-500 dark:text-gray-400">a.p./TAB</span>';
            return b;
        }

        function ldButsParSide(rep) {
            let bh = 0, ba = 0;
            (rep.events || []).forEach(ev => { if (String(ev.ty || '').toUpperCase().startsWith('BUT')) { if (ev.side === 'H') bh++; else if (ev.side === 'A') ba++; } });
            return [bh, ba];
        }

        function ldScorer(ev) { // « N°15 PRENOM Nom (assist. X, Y) » → « PRENOM Nom » (v2.60 : numéro de maillot retiré, sinon la fiche joueur ne s'ouvre pas)
            return String(ev.who || '').replace(/^N°\s*\d+\s*/i, '').split(' (assist')[0].split(' — ')[0].trim();
        }

        // ===== v2.38 : édition & suppression Admin, directement sur les cartes =====
        // Un match mal daté (ou mal étiqueté) se corrige ICI, sans repasser par la base : ✏️ ouvre un
        // petit formulaire (date, équipes, score) qui réécrit le rapport en base ; 🗑 supprime le rapport
        // après confirmation. Réservé à l'Admin déverrouillé.
        function ldAdminOn() { try { return typeof adminCanEdit === 'function' && adminCanEdit(); } catch (e) { return false; } }

        function ldResetStatCaches() {
            try { if (typeof _pstatsCache !== 'undefined') _pstatsCache = { t: 0, v: null }; } catch (e) {}
            try { _stCache = { t: 0, v: null }; } catch (e) {}
            try { if (typeof _lvCleanCache !== 'undefined') _lvCleanCache = { t: 0, v: null }; } catch (e) {}
        }

        async function ldAdminDeleteReport(id) {
            if (!id || !ldAdminOn()) return;
            const d0 = (ldState.docs || []).find(d => d && d.id === id);
            const rep = (d0 && d0.data) || {};
            appConfirm('Supprimer le rapport « ' + (rep.homeTeam || '?') + ' – ' + (rep.awayTeam || '?') + ' (' + ldDateTxt(rep) + ') » ?\n\nIl disparaît des dossiers et des stats live. Irréversible.', async () => {
                try {
                    await deleteDoc(doc(db, `${basePath}/live-reports/${id}`));
                    ldResetStatCaches();
                    ldState.docs = null;
                    ldRenderAll(true);
                } catch (e) { appAlert('Suppression impossible : ' + (e && e.message ? e.message : e)); }
            });
        }

        async function ldAdminSaveReport(panel) {
            const id = panel.getAttribute('data-id');
            if (!id || !ldAdminOn()) return;
            const d0 = (ldState.docs || []).find(d => d && d.id === id);
            const rep = (d0 && d0.data) || {};
            const iso = String((panel.querySelector('.ld-edit-date') || {}).value || '').trim();
            if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) { appAlert('Date invalide : choisis une date dans le champ.'); return; }
            const h = String((panel.querySelector('.ld-edit-home') || {}).value || '').trim();
            const a = String((panel.querySelector('.ld-edit-away') || {}).value || '').trim();
            const sh = parseInt((panel.querySelector('.ld-edit-sh') || {}).value, 10);
            const sa = parseInt((panel.querySelector('.ld-edit-sa') || {}).value, 10);
            if (!h || !a) { appAlert('Les deux équipes doivent avoir un nom.'); return; }
            const patch = { date: iso, homeTeam: h, awayTeam: a };
            if (isFinite(sh)) patch.scoreHome = sh;
            if (isFinite(sa)) patch.scoreAway = sa;
            try {
                await setDoc(doc(db, `${basePath}/live-reports/${id}`), patch, { merge: true });
                ldResetStatCaches();
                ldState.docs = null;
                ldRenderAll(true);
            } catch (e) { appAlert('Enregistrement impossible : ' + (e && e.message ? e.message : e)); }
        }

        // Carte de match dépliable (liste générale ET fiches équipe)
        function ldMatchCard(rep) {
            const h = rep.homeTeam || '?', a = rep.awayTeam || '?';
            const sh = Number(rep.scoreHome), sa = Number(rep.scoreAway);
            const score = (isFinite(sh) ? sh : '?') + ' - ' + (isFinite(sa) ? sa : '?');
            const perT = (rep.perT || []).map(p => String(p).split('-').map(x => parseInt(x, 10) || 0));
            const otH = (rep.perP && Number(rep.perP[0])) || 0, otA = (rep.perP && Number(rep.perP[1])) || 0;
            const evs = (rep.events || []).slice().sort((x, y) => (x.t || 0) - (y.t || 0));
            const isBut = (ev) => String(ev.ty || '').toUpperCase().startsWith('BUT');
            const isPen = (ev) => String(ev.ty || '').toUpperCase() === 'SANCTION';
            const [bh, ba] = ldButsParSide(rep);
            const pensH = evs.filter(ev => isPen(ev) && ev.side === 'H').length;
            const pensA = evs.filter(ev => isPen(ev) && ev.side === 'A').length;
            const shT = Number(rep.shotsH) || 0, saT = Number(rep.shotsA) || 0;
            const conv = (g, t) => t > 0 ? ' <span class="text-gray-400">(' + Math.round(100 * g / t) + ' % de conversion)</span>' : '';
            const chips = [];
            ['T1', 'T2', 'T3'].forEach((lab, i) => { if (perT[i]) chips.push('<span class="bg-gray-100 dark:bg-gray-700 rounded px-2 py-0.5 font-bold">' + lab + ' ' + perT[i][0] + '-' + perT[i][1] + '</span>'); });
            if (otH + otA > 0) chips.push('<span class="bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 rounded px-2 py-0.5 font-bold">PROL. ' + otH + '-' + otA + '</span>');
            const mvps = Array.isArray(rep.mvps) && rep.mvps.length ? '<div class="text-[11px] text-gray-500 dark:text-gray-400 mt-1">⭐ ' + xmlEsc(rep.mvps.join(' · ')) + '</div>' : '';
            const dot = (s) => s === 'H' ? 'bg-lynx-red' : (s === 'A' ? 'bg-blue-500' : 'bg-gray-400');
            const butsL = evs.filter(isBut).map(ev =>
                '<div class="flex items-start gap-2 py-0.5 text-xs">'
                + '<span class="w-11 text-right font-mono text-gray-400 flex-shrink-0">' + xmlEsc(ev.time || '') + '</span>'
                + '<span class="w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ' + dot(ev.side) + '"></span>'
                + '<span class="flex-1">' + (ev.side === 'H' || ev.side === 'A' ? '<b>' + xmlEsc((ev.side === 'H' ? h : a).slice(0, 16)) + '</b> — ' : '')
                + xmlEsc(ev.who || 'But') + (ev.sit ? ' <span class="text-[10px] font-bold text-amber-600 dark:text-amber-400">(' + xmlEsc(String(ev.sit)) + ')</span>' : '') + '</span></div>').join('');
            const pensL = evs.filter(isPen).map(ev =>
                '<div class="flex items-start gap-2 py-0.5 text-xs">'
                + '<span class="w-11 text-right font-mono text-gray-400 flex-shrink-0">' + xmlEsc(ev.time || '') + '</span>'
                + '<span class="w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ' + dot(ev.side) + '"></span>'
                + '<span class="flex-1">' + (ev.side === 'H' || ev.side === 'A' ? '<b>' + xmlEsc((ev.side === 'H' ? h : a).slice(0, 16)) + '</b> — ' : '') + xmlEsc(ev.who || 'Pénalité') + '</span></div>').join('');
            const gks = (rep.gksH && rep.gksH.length) || (rep.gksA && rep.gksA.length)
                ? '<div class="text-[11px] text-gray-500 dark:text-gray-400">🥅 ' + xmlEsc((rep.gksH || []).join(', ') || '?') + ' / ' + xmlEsc((rep.gksA || []).join(', ') || '?') + '</div>' : '';
            const det = (chips.length || butsL || pensL || shT + saT) ?
                '<div class="mt-3 border-t border-gray-200 dark:border-gray-600 pt-3 space-y-2">'
                + (chips.length ? '<div class="flex flex-wrap gap-1.5">' + chips.join('') + '</div>' : '')
                + (shT + saT ? '<div class="text-xs text-gray-600 dark:text-gray-300">🎯 Tirs cadrés : <b>' + shT + '</b> (domicile)' + conv(bh, shT) + ' vs <b>' + saT + '</b> (visiteur)' + conv(ba, saT) + '</div>' : '')
                + (pensH + pensA ? '<div class="text-xs text-gray-600 dark:text-gray-300">⏱️ Pénalités : ' + pensH + ' (domicile) vs ' + pensA + ' (visiteur)</div>' : '')
                + gks
                + (butsL ? '<div><div class="text-[11px] font-black uppercase text-gray-400 mb-1">🚨 Buts</div>' + butsL + '</div>' : '')
                + (pensL ? '<details class="mt-1"><summary class="text-[11px] font-black uppercase text-gray-400 cursor-pointer">⏱️ Pénalités détaillées</summary><div class="mt-1">' + pensL + '</div></details>' : '')
                + ldMicroTimeline(evs)
                + '</div>' : '';
            const adm = ldAdminOn();
            const editHtml = (adm && rep._id) ? (
                '<div class="ld-edit-panel hidden mt-2 mb-2 border-2 border-sky-400 rounded-lg p-3 bg-sky-50 dark:bg-gray-800" data-id="' + xmlEsc(rep._id) + '">'
                + '<div class="text-xs font-black uppercase text-gray-500 dark:text-gray-400 mb-2">✏️ Modifier le rapport</div>'
                + '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">'
                + '<label>Date <input type="date" class="ld-edit-date w-full border rounded px-2 py-1 dark:bg-gray-900 dark:border-gray-600" value="' + xmlEsc(String(rep.date || '').slice(0, 10)) + '"></label>'
                + '<label>Équipe domicile <input class="ld-edit-home w-full border rounded px-2 py-1 dark:bg-gray-900 dark:border-gray-600" value="' + xmlEsc(rep.homeTeam || '') + '"></label>'
                + '<label>Équipe visiteur <input class="ld-edit-away w-full border rounded px-2 py-1 dark:bg-gray-900 dark:border-gray-600" value="' + xmlEsc(rep.awayTeam || '') + '"></label>'
                + '<label>Score final <span class="flex items-center gap-1"><input type="number" class="ld-edit-sh w-16 border rounded px-2 py-1 dark:bg-gray-900 dark:border-gray-600" value="' + (isFinite(sh) ? sh : '') + '"> – <input type="number" class="ld-edit-sa w-16 border rounded px-2 py-1 dark:bg-gray-900 dark:border-gray-600" value="' + (isFinite(sa) ? sa : '') + '"></span></label>'
                + '</div>'
                + '<div class="flex gap-2 mt-2"><button class="ld-edit-save bg-green-600 hover:bg-green-700 text-white text-xs font-bold px-3 py-1.5 rounded">💾 Enregistrer</button>'
                + '<button class="ld-edit-cancel text-xs font-bold px-3 py-1.5 rounded bg-gray-200 dark:bg-gray-700">Annuler</button></div>'
                + '<div class="text-[10px] text-gray-400 mt-1">La date corrige le classement et les stats. Le score est utilisé tel quel (les buts minute par minute du déroulé ne sont pas réécrits).</div>'
                + '</div>') : '';
            return '<details class="bg-white dark:bg-dark-card rounded-xl shadow border border-gray-200 dark:border-gray-700 overflow-hidden">'
                + '<summary class="cursor-pointer px-4 py-3 flex flex-wrap items-center gap-x-3 gap-y-1 hover:bg-gray-50 dark:hover:bg-gray-700/40">'
                + '<span class="text-[11px] text-gray-400 font-mono w-20">' + ldDateTxt(rep) + '</span>'
                + '<span class="text-sm font-bold">' + xmlEsc(h) + ' <span class="text-lynx-red text-base mx-1">' + score + '</span> ' + xmlEsc(a) + '</span>'
                + ldBadge(rep)
                + (rep.ffhgId && !(allMatches || []).some(x => String(x.ffhgId) === String(rep.ffhgId)) ? ' <span class="text-[10px] font-bold text-amber-600 dark:text-amber-400" title="Ce n° FFHG n’existe pas dans le calendrier de la saison : autre poule de la compétition ou match hors championnat.">🏷️ hors calendrier</span>' : '')
                + (adm && rep._id ? '<span class="ml-auto flex items-center gap-1 shrink-0">'
                    + '<button class="ld-act-edit text-sm px-1 hover:scale-110 transition" data-id="' + xmlEsc(rep._id) + '" title="Modifier (date, équipes, score)">✏️</button>'
                    + '<button class="ld-act-del text-sm px-1 hover:scale-110 transition" data-id="' + xmlEsc(rep._id) + '" title="Supprimer ce rapport">🗑</button></span>' : '')
                + '</summary>'
                + '<div class="px-4 pb-4">' + editHtml + mvps + det + '</div></details>';
        }

        // Agrégat par équipe (bilan + buts par tiers + buteurs) à partir des déroulés
        function ldTeamsAgg(docs) {
            const map = {};
            const get = (k) => map[k] || (map[k] = { key: k, disp: ldCanonMap[k] || k, mj: 0, v: 0, vap: 0, d: 0, dap: 0, bp: 0, bc: 0, t: [[0, 0], [0, 0], [0, 0]], ot: [0, 0], form: [], scorers: {}, dnaF: new Array(12).fill(0), dnaA: new Array(12).fill(0), penB: new Array(12).fill(0), penN: 0, penMin: 0, pm: [] });
            const seenLd = {}; // v2.83 : un même match peut être archivé deux fois (collecte relancée, n° FFHG différent) — on ne le compte qu'une fois
            for (const rep of docs) {
                const hk = ldCanon(rep.homeTeam), ak = ldCanon(rep.awayTeam);
                if (!hk || !ak || hk === ak) continue;
                const dk = [hk, ak].sort().join('|') + '|' + String(rep.date || '').slice(0, 10);
                if (seenLd[dk]) continue;
                seenLd[dk] = 1;
                const sh = Number(rep.scoreHome), sa = Number(rep.scoreAway);
                if (!isFinite(sh) || !isFinite(sa)) continue;
                const perT = (rep.perT || []).map(p => String(p).split('-').map(x => parseInt(x, 10) || 0));
                const otH = (rep.perP && Number(rep.perP[0])) || 0, otA = (rep.perP && Number(rep.perP[1])) || 0;
                [[hk, 'H', sh, sa], [ak, 'A', sa, sh]].forEach(([k, side, gf, ga]) => {
                    const t = get(k);
                    t.mj++; t.bp += gf; t.bc += ga;
                    const prol = !!rep.isProl;
                    if (gf > ga) { t.v++; if (prol) t.vap++; t.form.push('V'); }
                    else if (gf < ga) { t.d++; if (prol) t.dap++; t.form.push('D'); }
                    const gF = (i) => (perT[i] ? (side === 'H' ? perT[i][0] : perT[i][1]) : 0);
                    const gA = (i) => (perT[i] ? (side === 'H' ? perT[i][1] : perT[i][0]) : 0);
                    for (let i = 0; i < 3; i++) { t.t[i][0] += gF(i); t.t[i][1] += gA(i); }
                    t.ot[0] += side === 'H' ? otH : otA; t.ot[1] += side === 'H' ? otA : otH;
                    // v2.35 : ADN offensif (buts par tranche de 5 min), discipline (minutes par tranche), tendance par match
                    let penMinM = 0;
                    (rep.events || []).forEach(ev => {
                        if (!ev) return;
                        const ty = String(ev.ty || '').toUpperCase();
                        const tt = Number(ev.t) || 0;
                        let s2 = ev.side === 'A' ? 'A' : (ev.side === 'H' ? 'H' : side);
                        if (ty.startsWith('BUT')) {
                            if (/\bcsc\b/i.test(String(ev.who || ''))) s2 = s2 === 'H' ? 'A' : 'H';
                            const b = Math.min(11, Math.floor(tt / 300));
                            if (s2 === side) { t.dnaF[b]++; const who = ldScorer(ev); if (who) t.scorers[who] = (t.scorers[who] || 0) + 1; }
                            else t.dnaA[b]++;
                        } else if (ty === 'SANCTION' || /PEN|PUN/.test(ty)) {
                            if (s2 !== side) return;
                            let d2 = Number(ev.dur); if (!isFinite(d2) || d2 <= 0) { const mm = String(ev.who || ev.time || '').match(/(\d+)\s*(?:min|x2|x5)/i); d2 = mm ? Number(mm[1]) : 2; }
                            if (d2 > 15) d2 = d2 / 60;
                            t.penN++; t.penMin += d2; penMinM += d2;
                            t.penB[Math.min(11, Math.floor(tt / 300))] += d2;
                        }
                    });
                    t.pm.push({ gf, ga, pen: penMinM, d: rep.date || '' });
                });
            }
            return Object.values(map).sort((x, y) => (y.v - x.v) || ((y.bp - y.bc) - (x.bp - x.bc)));
        }

        function ldBar(pct, color) {
            return '<div class="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden"><div class="h-full ' + color + ' rounded-full" style="width:' + Math.max(2, Math.min(100, pct)) + '%"></div></div>';
        }

        // v2.35 : graphiques buts & fautes (même esprit que l'ADN offensif des Lynx)
        function ldDnaChart(dnaF, dnaA) {
            const mx = Math.max(1, ...dnaF, ...dnaA);
            const bar = (arr, onCol, faded) => arr.map((n, i) => '<div class="flex-1 flex flex-col justify-end items-center" title="' + (i * 5) + '-' + ((i + 1) * 5) + ' min : ' + n + ' but(s)"><div class="w-full rounded-t" style="height:' + Math.max(n ? 6 : 2, Math.round(n / mx * 48)) + 'px;background:' + (n ? onCol : 'rgba(128,128,128,.22)') + (faded ? ';opacity:.55' : '') + '"></div></div>').join('');
            const lab = arr => arr.map((_, i) => '<div class="flex-1 text-center text-[8px] text-gray-400">' + (i % 2 === 0 ? (i * 5) + "'" : '') + '</div>').join('');
            return '<div class="flex items-end gap-0.5 h-14">' + bar(dnaF, '#ef4444', false) + '</div><div class="flex items-end gap-0.5 h-10 mt-1">' + bar(dnaA, '#64748b', true) + '</div><div class="flex gap-0.5 mt-0.5">' + lab(dnaF) + '</div>';
        }
        function ldPenChart(penB) {
            const mx = Math.max(1, ...penB);
            return '<div class="flex items-end gap-0.5 h-10">' + penB.map((n, i) => '<div class="flex-1 flex flex-col justify-end items-center" title="' + (i * 5) + '-' + ((i + 1) * 5) + ' min : ' + Math.round(n * 10) / 10 + ' min de pénalités"><div class="w-full rounded-t" style="height:' + Math.max(n ? 5 : 2, Math.round(n / mx * 32)) + 'px;background:' + (n ? '#f59e0b' : 'rgba(128,128,128,.22)') + '"></div></div>').join('') + '</div>';
        }
        function ldTrendChart(pm) {
            const seq = (pm || []).slice(-16);
            if (!seq.length) return '<div class="text-xs text-gray-400">Pas encore de matchs archivés pour la tendance.</div>';
            const mx = Math.max(1, ...seq.map(x => Math.max(x.gf, x.ga)));
            const mxP = Math.max(1, ...seq.map(x => x.pen || 0));
            const cols = seq.map((x, i) => '<div class="flex-1 flex flex-col items-center min-w-0" title="' + xmlEsc(String(x.d || '').slice(0, 10) + ' : ' + x.gf + '-' + x.ga + (x.pen ? ' · ' + Math.round(x.pen) + ' min' : '')) + '">'
                + '<div class="w-full rounded-t" style="height:' + Math.max(x.gf ? 6 : 2, Math.round(x.gf / mx * 40)) + 'px;background:' + (x.gf ? '#ef4444' : 'rgba(128,128,128,.22)') + '"></div>'
                + '<div class="w-full rounded-b mt-px" style="height:' + Math.max(x.ga ? 6 : 2, Math.round(x.ga / mx * 40)) + 'px;background:' + (x.ga ? '#3b82f6' : 'rgba(128,128,128,.18)') + '"></div>'
                + '<div class="w-full rounded mt-0.5" style="height:' + (x.pen ? Math.max(3, Math.round(x.pen / mxP * 16)) : 2) + 'px;background:' + (x.pen ? '#f59e0b' : 'rgba(128,128,128,.15)') + '"></div>'
                + '</div>').join('');
            return '<div class="flex items-start gap-0.5">' + cols + '</div><div class="flex gap-3 text-[9px] text-gray-400 mt-1"><span>■ <b class="text-lynx-red">buts pour</b></span><span>■ <b class="text-blue-400">buts contre</b></span><span>■ <b class="text-amber-400">pénalités</b></span></div>';
        }
        function ldMicroTimeline(evs) {
            const gH = new Array(12).fill(0), gA = new Array(12).fill(0), pM = new Array(12).fill(0);
            (evs || []).forEach(ev => {
                if (!ev) return;
                const ty = String(ev.ty || '').toUpperCase();
                const b = Math.min(11, Math.floor((Number(ev.t) || 0) / 300));
                if (ty.startsWith('BUT')) { const s2 = /\bcsc\b/i.test(String(ev.who || '')) ? (ev.side === 'H' ? 'A' : 'H') : (ev.side === 'H' ? 'H' : 'A'); if (s2 === 'H') gH[b]++; else gA[b]++; }
                else if (ty === 'SANCTION' || /PEN|PUN/.test(ty)) { let d2 = Number(ev.dur); if (!isFinite(d2) || d2 <= 0) { const mm = String(ev.who || ev.time || '').match(/(\d+)\s*(?:min|x2|x5)/i); d2 = mm ? Number(mm[1]) : 2; } if (d2 > 15) d2 = d2 / 60; pM[b] += d2; }
            });
            const anyG = gH.reduce((x, y) => x + y, 0) + gA.reduce((x, y) => x + y, 0), anyP = pM.reduce((x, y) => x + y, 0);
            if (!anyG && !anyP) return '';
            const row = (arr, colOn) => { const mx = Math.max(1, ...arr); return '<div class="flex items-end gap-px h-6">' + arr.map(n => '<div class="flex-1 rounded-sm" style="height:' + Math.max(n ? 4 : 1, Math.round(n / mx * 22)) + 'px;background:' + (n ? colOn : 'rgba(128,128,128,.2)') + '"></div>').join('') + '</div>'; };
            return '<div class="mt-2 border-t border-gray-200 dark:border-gray-600 pt-2"><div class="text-[11px] font-black uppercase text-gray-400 mb-1">📊 Répartition dans le match (tranches de 5 min)</div>'
                + row(gH, '#ef4444') + row(gA, '#3b82f6') + row(pM, '#f59e0b')
                + '<div class="flex gap-3 text-[9px] text-gray-400"><span>■ buts domicile</span><span>■ buts visiteur</span><span>■ pénalités (min)</span></div></div>';
        }

        function ldRenderTeams(docs) {
            const teams = ldTeamsAgg(docs);
            if (!teams.length) return '<div class="bg-white dark:bg-dark-card rounded-xl shadow p-6 text-center text-gray-500">Aucune équipe exploitable : aucun déroulé archivé avec un score. Lance « ⬇️ Collecter les manquants » ci-dessus.</div>';
            const cards = teams.map(t => {
                const f5 = t.form.slice(0, 5).map(x => {
                    const c = x === 'V' ? 'bg-green-500' : (x === 'N' ? 'bg-gray-400' : 'bg-red-500');
                    return '<span class="w-6 h-6 rounded-full ' + c + ' text-white text-[10px] font-black inline-flex items-center justify-center">' + x + '</span>';
                }).join('');
                const tot = t.bp + t.bc || 1;
                return '<button data-team="' + xmlEsc(t.key) + '" class="ld-team-btn text-left bg-white dark:bg-dark-card rounded-xl shadow border border-gray-200 dark:border-gray-700 p-4 hover:ring-2 hover:ring-lynx-red transition">'
                    + '<div class="flex items-center justify-between mb-2"><span class="font-black">' + xmlEsc(t.disp) + '</span><span class="flex gap-1">' + f5 + '</span></div>'
                    + '<div class="text-xs text-gray-500 dark:text-gray-400 mb-2">' + t.mj + ' match(s) · <b class="text-green-600">' + t.v + '</b> V' + (t.vap ? ' (dont ' + t.vap + ' a.p.)' : '') + ' · <b class="text-red-500">' + t.d + '</b> D' + (t.dap ? ' (dont ' + t.dap + ' a.p.)' : '') + '</div>'
                    + '<div class="text-xs">Buts : <b>' + t.bp + '</b> pour · <b>' + t.bc + '</b> contre (' + (t.bp - t.bc >= 0 ? '+' : '') + (t.bp - t.bc) + ')</div>'
                    + '<div class="mt-2 space-y-1 text-[10px] text-gray-400">'
                    + '<div class="flex items-center gap-2"><span class="w-10">T1</span><div class="flex-1">' + ldBar(100 * t.t[0][0] / tot, 'bg-lynx-red') + '</div><span>' + t.t[0][0] + '-' + t.t[0][1] + '</span></div>'
                    + '<div class="flex items-center gap-2"><span class="w-10">T2</span><div class="flex-1">' + ldBar(100 * t.t[1][0] / tot, 'bg-lynx-red') + '</div><span>' + t.t[1][0] + '-' + t.t[1][1] + '</span></div>'
                    + '<div class="flex items-center gap-2"><span class="w-10">T3</span><div class="flex-1">' + ldBar(100 * t.t[2][0] / tot, 'bg-lynx-red') + '</div><span>' + t.t[2][0] + '-' + t.t[2][1] + '</span></div>'
                    + (t.ot[0] + t.ot[1] ? '<div class="flex items-center gap-2"><span class="w-10">PROL.</span><div class="flex-1">' + ldBar(100 * t.ot[0] / tot, 'bg-amber-500') + '</div><span>' + t.ot[0] + '-' + t.ot[1] + '</span></div>' : '')
                    + '</div></button>';
            }).join('');
            return '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">' + cards + '</div>';
        }

        function ldTeamSheet(docs, key) {
            const t = ldTeamsAgg(docs).find(x => x.key === key);
            if (!t) return '<div class="text-gray-500">Équipe introuvable.</div>';
            const mine = docs.filter(r => ldCanon(r.homeTeam) === key || ldCanon(r.awayTeam) === key);
            // v2.36 : la fiche fusionne déroulés archivés ET calendrier officiel — une équipe peu suivie
            // en direct (ex. Cholet) a quand même son bilan complet de saison depuis les scores en base.
            const calMine = (allMatches || []).filter(x => x && String(x.season) === String(activeSeason) && (!x.type || x.type === 'Saison') && isMatchFinished(x) && (normalize(x.homeTeam) === key || normalize(x.awayTeam) === key));
            let cv2 = 0, cvp = 0, cn = 0, cdp = 0, cd = 0, cbp = 0, cbc = 0;
            calMine.forEach(x => {
                const me = normalize(x.homeTeam) === key;
                const s1 = Number(me ? x.scoreHome : x.scoreAway) || 0, s2 = Number(me ? x.scoreAway : x.scoreHome) || 0;
                cbp += s1; cbc += s2;
                if (s1 > s2) { if (x.isProl) cvp++; else cv2++; } else if (s1 < s2) { if (x.isProl) cdp++; else cd++; } else cn++;
            });
            const calTxt = calMine.length
                ? '📅 Saison complète (calendrier officiel) : <b>' + (cv2 * 3 + cvp * 2 + cn + cdp) + ' pts en ' + calMine.length + ' matchs</b> · ' + cv2 + ' V' + (cvp ? ' dont ' + cvp + ' a.p.' : '') + (cn ? ' · ' + cn + ' nul(s)' : '') + ' · ' + cd + ' D' + (cdp ? ' dont ' + cdp + ' a.p.' : '') + ' · buts ' + cbp + '-' + cbc + ' (' + (cbp - cbc >= 0 ? '+' : '') + (cbp - cbc) + ')'
                : '';
            // v2.57 : classement, météo, rangs ligue, gardien, trophées — le dossier équipe complet
            let envHtml = '';
            try {
                const allT33 = ldTeamsAgg(docs);
                const rank33 = (typeof vcStandings === 'function') ? vcStandings(activeSeason) : [];
                const i33 = rank33.findIndex(r => normalize(r.team) === key);
                const spots33 = (getFormat(activeSeason).playoffSpots) || 8;
                const envLines33 = [];
                if (i33 >= 0) envLines33.push('<div class="flex items-center justify-between text-xs py-1"><span class="text-gray-500">📊 Classement (calendrier officiel)</span><span class="font-bold">' + xmlEsc((i33 + 1) + 'ᵉ sur ' + rank33.length + ' · ' + (rank33[i33].pts || 0) + ' pts') + ' <span class="' + (i33 < spots33 ? 'text-green-600' : 'text-gray-400') + '">' + (i33 < spots33 ? '· zone playoffs ✓' : '· hors zone') + '</span></span></div>');
                try {
                    if (typeof thAggregate === 'function' && typeof thWeatherTxt === 'function' && t.mj >= 2) {
                        const ag33 = thAggregate(docs, key);
                        const lg33 = (typeof thLeague === 'function') ? thLeague(docs) : null;
                        const w33 = ag33.n >= 2 ? thWeatherTxt(ag33, lg33) : null;
                        if (w33) envLines33.push('<div class="py-1"><span class="rounded-lg px-2 py-1 text-xs font-bold" style="background:' + w33.col + '22;color:' + w33.col + '">' + w33.emoji + ' Météo de forme : ' + xmlEsc(w33.label) + '</span></div>');
                    }
                } catch (e) {}
                const att33 = t.mj ? t.bp / t.mj : null, def33 = t.mj ? t.bc / t.mj : null, disc33 = t.mj ? t.penMin / t.mj : null;
                const attArr33 = allT33.filter(x => x.mj).map(x => x.bp / x.mj);
                const defArr33 = allT33.filter(x => x.mj).map(x => x.bc / x.mj);
                const discArr33 = allT33.filter(x => x.mj).map(x => x.penMin / x.mj);
                const fPts33 = (r) => (r && r.form ? r.form.slice(0, 5) : []).reduce((s, c) => s + (c === 'V' ? 3 : c === 'Vp' ? 2 : (c === 'N' || c === 'Dp') ? 1 : 0), 0);
                const f5Pts33 = i33 >= 0 ? fPts33(rank33[i33]) : null;
                const fArr33 = rank33.map(fPts33);
                const rline33 = (lab, v, arr, txt, lowerBetter) => {
                    if (v == null || !arr || arr.length < 2) return '';
                    const rk = lowerBetter ? (1 + arr.filter(x => x < v - 1e-9).length) : (1 + arr.filter(x => x > v + 1e-9).length);
                    const col33 = rk <= 4 ? 'text-green-600' : (rk >= arr.length - 3 ? 'text-amber-500' : 'text-gray-400');
                    return '<div class="flex items-center justify-between text-xs border-b border-gray-100 dark:border-gray-700/60 py-1"><span class="text-gray-500">' + lab + '</span><span class="font-bold">' + xmlEsc(txt) + ' <span class="' + col33 + '">(ᐧ' + rk + 'ᵉ/' + arr.length + ')</span></span></div>';
                };
                envLines33.push(rline33('⚔️ Attaque', att33, attArr33, att33 != null ? att33.toFixed(2).replace('.', ',') + ' buts/match' : '', false));
                envLines33.push(rline33('🛡️ Défense', def33, defArr33, def33 != null ? def33.toFixed(2).replace('.', ',') + ' encaissés/match' : '', true));
                envLines33.push(rline33('🟨 Discipline', disc33, discArr33, disc33 != null ? disc33.toFixed(1).replace('.', ',') + ' min/match' : '', true));
                envLines33.push(rline33('📈 Forme (5 derniers)', f5Pts33, fArr33, f5Pts33 != null ? f5Pts33 + ' pts/5' : '', false));
                const gk33 = (leagueGoalies || []).filter(q => q && String(q.season) === String(activeSeason) && normalize(q.team) === key).sort((a, b) => (Number(b.mj) || 0) - (Number(a.mj) || 0))[0];
                if (gk33) {
                    const pct33 = Number(gk33.pct) || 0;
                    envLines33.push('<div class="flex items-center justify-between text-xs border-b border-gray-100 dark:border-gray-700/60 py-1"><span class="text-gray-500">🥅 Gardien n°1</span><span class="font-bold">' + xmlEsc(gk33.name || '?') + (pct33 > 0 ? ' · ' + xmlEsc(pct33.toFixed(1).replace('.', ',')) + ' % d\'arrêts' : '') + '</span></div>');
                }
                const leadSc33 = Object.entries(t.scorers).sort((a, b) => b[1] - a[1])[0];
                if (leadSc33) envLines33.push('<div class="text-xs py-1 font-bold text-lynx-red">👑 Meilleur buteur (déroulés) : ' + xmlEsc(leadSc33[0]) + ' — ' + leadSc33[1] + ' but' + (leadSc33[1] > 1 ? 's' : '') + '</div>');
                let bigW33 = 0;
                t.pm.forEach(m => { if (m.gf - m.ga > bigW33) bigW33 = m.gf - m.ga; });
                if (bigW33 >= 2) envLines33.push('<div class="text-xs py-1 font-bold text-amber-600 dark:text-amber-400">🏆 Plus large victoire : +' + bigW33 + ' buts</div>');
                const calS33 = calMine.slice().sort((a, b) => new Date(b.date) - new Date(a.date));
                if (calS33.length >= 2) {
                    const res0 = calS33.map(x => { const me = normalize(x.homeTeam) === key; const s1 = Number(me ? x.scoreHome : x.scoreAway) || 0, s2 = Number(me ? x.scoreAway : x.scoreHome) || 0; return s1 > s2 ? 1 : (s1 < s2 ? -1 : 0); });
                    let k33 = 1; while (k33 < res0.length && res0[k33] === res0[0]) k33++;
                    if (k33 >= 2) envLines33.push('<div class="text-xs py-1 font-bold ' + (res0[0] > 0 ? 'text-green-600' : 'text-red-400') + '">' + (res0[0] > 0 ? '🔥 Série en cours : ' + k33 + ' victoires de suite' : (res0[0] < 0 ? '❄️ Série en cours : ' + k33 + ' défaites de suite' : '⚖️ ' + k33 + ' nuls de suite')) + '</div>');
                }
                envHtml = envLines33.filter(Boolean).join('');
            } catch (eE33) {}
            const top = Object.entries(t.scorers).sort((a, b) => b[1] - a[1]).slice(0, 8)
                .map(([n, c]) => '<button data-name="' + xmlEsc(n) + '" class="ld-scorer-chip bg-gray-100 dark:bg-gray-700 rounded-full px-3 py-1 text-xs font-bold hover:ring-2 hover:ring-lynx-red transition" title="Ouvrir la fiche du joueur">🚨 ' + xmlEsc(n) + ' <span class="text-lynx-red">' + c + '</span></button>').join(' ') || '<span class="text-xs text-gray-400">Aucun buteur dans les déroulés archivés.</span>';
            const tot = t.bp + t.bc || 1;
            const timing = (lab, i, col) => '<div class="flex items-center gap-2 text-xs"><span class="w-12 font-bold">' + lab + '</span><div class="flex-1">' + ldBar(100 * t.t[i][0] / tot, 'bg-lynx-red') + '</div><span class="w-16 text-right font-mono">' + t.t[i][0] + ' pour / ' + t.t[i][1] + ' contre</span></div>';
            return '<div>'
                + '<button id="ld-back" class="mb-3 text-sm font-bold text-lynx-red hover:underline"><i class="fa-solid fa-arrow-left mr-1"></i>Toutes les équipes</button>'
                + '<div class="bg-white dark:bg-dark-card rounded-xl shadow border border-gray-200 dark:border-gray-700 p-5 mb-4">'
                + '<h3 class="text-xl font-black mb-1">🏒 ' + xmlEsc(t.disp) + '</h3>'
                + '<div class="text-sm text-gray-500 dark:text-gray-400 mb-1">' + t.mj + ' déroulé(s) archivé(s) · bilan <b class="text-green-600">' + t.v + '</b> V' + (t.vap ? ' (' + t.vap + ' a.p.)' : '') + ' / <b class="text-red-500">' + t.d + '</b> D' + (t.dap ? ' (' + t.dap + ' a.p.)' : '') + ' · <b>' + t.bp + '</b> buts pour, <b>' + t.bc + '</b> contre (' + (t.bp - t.bc >= 0 ? '+' : '') + (t.bp - t.bc) + ')</div>'
                + (calTxt ? '<div class="text-xs text-gray-500 dark:text-gray-400 mb-3">' + calTxt + '</div>' : '<div class="mb-3"></div>')
                + (envHtml ? '<div class="bg-gray-50 dark:bg-gray-800/60 rounded-lg p-3 mb-4 space-y-1">' + envHtml + '</div>' : '')
                + '<div class="text-[11px] font-black uppercase text-gray-400 mb-1">⏱️ Qui marque quand (buts marqués / encaissés par tiers)</div>'
                + '<div class="space-y-1 mb-4">' + timing('1er tiers', 0) + timing('2e tiers', 1) + timing('3e tiers', 2) + (t.ot[0] + t.ot[1] ? '<div class="flex items-center gap-2 text-xs"><span class="w-12 font-bold">PROL.</span><div class="flex-1">' + ldBar(100 * t.ot[0] / tot, 'bg-amber-500') + '</div><span class="w-16 text-right font-mono">' + t.ot[0] + ' / ' + t.ot[1] + '</span></div>' : '') + '</div>'
                + '<div class="text-[11px] font-black uppercase text-gray-400 mb-1">🧬 ADN offensif — buts par tranche de 5 minutes (déroulés archivés)</div>'
                + '<div class="mb-1">' + ldDnaChart(t.dnaF, t.dnaA) + '</div>'
                + '<div class="flex gap-3 text-[9px] text-gray-400 mb-3"><span>■ <b class="text-lynx-red">buts marqués</b></span><span class="opacity-60">■ <b>butsencaissés</b></span></div>'
                + '<div class="text-[11px] font-black uppercase text-gray-400 mb-1">⏱️ Discipline — minutes de pénalité par tranche de 5 minutes</div>'
                + '<div class="mb-1">' + ldPenChart(t.penB) + '</div>'
                + '<div class="text-[10px] text-gray-400 mb-3">' + (t.mj ? Math.round(t.penMin / t.mj * 10) / 10 : 0) + ' min de pénalités par match · ' + t.penN + ' faute(s) sifflée(s) dans les déroulés archivés</div>'
                + '<div class="text-[11px] font-black uppercase text-gray-400 mb-1">📈 Buts & fautes, match par match (16 derniers)</div>'
                + '<div class="mb-1">' + ldTrendChart(t.pm) + '</div>'
                + '<div class="text-[11px] font-black uppercase text-gray-400 mb-1">🚨 Buteurs les plus fréquents (déroulés archivés)</div>'
                + '<div class="flex flex-wrap gap-2 mb-1">' + top + '</div>'
                + '</div>'
                + '<div class="text-[11px] font-black uppercase text-gray-400 mb-2">📄 Matchs archivés (' + mine.length + ') — clique pour déplier</div>'
                + '<div class="space-y-2">' + (mine.map(ldMatchCard).join('') || '<div class="text-gray-500">Aucun match archivé pour cette équipe.</div>') + '</div>'
                + '</div>';
        }

        function ldRenderMatchs(docs) {
            if (!docs.length) return '<div class="bg-white dark:bg-dark-card rounded-xl shadow p-6 text-center text-gray-500">Aucun déroulé archivé pour l\'instant.<br><span class="text-sm">Suis un match en direct (il s\'archivera tout seul à la fin) ou lance « ⬇️ Collecter les manquants » ci-dessus.</span></div>';
            return '<div class="space-y-2">' + docs.map(ldMatchCard).join('') + '</div>';
        }

        async function ldRenderAll(force) {
            const box = document.getElementById('ld-content');
            if (!box) return;
            const docs = await ldLoad(force);
            const st = document.getElementById('ld-stats');
            if (st) st.textContent = docs.length + ' déroulé(s) archivé(s) cette saison · ' + new Set(docs.map(r => ldCanon(r.homeTeam)).concat(docs.map(r => ldCanon(r.awayTeam)))).size + ' équipe(s) couverte(s)';
            const tM = document.getElementById('ld-tab-matchs'), tE = document.getElementById('ld-tab-equipes');
            if (tM && tE) {
                tM.className = 'ld-tab px-4 py-2 rounded-lg text-sm font-bold transition ' + (ldState.tab === 'matchs' ? 'bg-lynx-red text-white' : 'bg-white dark:bg-gray-700 text-gray-600 dark:text-gray-300');
                tE.className = 'ld-tab px-4 py-2 rounded-lg text-sm font-bold transition ' + (ldState.tab === 'equipes' ? 'bg-lynx-red text-white' : 'bg-white dark:bg-gray-700 text-gray-600 dark:text-gray-300');
            }
            if (ldState.tab === 'equipes' && ldState.team) { box.innerHTML = ldTeamSheet(docs, ldState.team); const b = document.getElementById('ld-back'); if (b) b.onclick = () => { ldState.team = null; ldRenderAll(); }; box.querySelectorAll('.ld-scorer-chip').forEach(c => c.onclick = () => { try { const nm = c.dataset.name || ''; const nk = normalize(nm); const hit = (leaguePlayers || []).find(p => p && String(p.season) === String(activeSeason) && (normalize(p.name) === nk || nk.includes(normalize(p.name)) || normalize(p.name).includes(nk))); if (hit && typeof openPlayerModal === 'function') openPlayerModal(hit, normalize(hit.team).includes('valence')); } catch (e) {} }); }
            else if (ldState.tab === 'equipes') {
                box.innerHTML = ldRenderTeams(docs);
                box.querySelectorAll('.ld-team-btn').forEach(b => { b.onclick = () => { ldState.team = b.dataset.team; ldRenderAll(); }; });
            }
            else box.innerHTML = ldRenderMatchs(docs);
        }

        function ldSwitch() {
            document.querySelectorAll('.main-nav-tab').forEach(x => x.classList.remove('active'));
            document.querySelectorAll('.main-content-section').forEach(x => x.classList.remove('active'));
            const btn = document.querySelector('.main-nav-tab[data-content="league-dossiers"]');
            const sec = document.getElementById('league-dossiers');
            if (btn) btn.classList.add('active');
            if (sec) sec.classList.add('active');
            const sel = document.getElementById('mobile-nav-select'); if (sel) sel.value = 'league-dossiers';
            ldState.team = null; ldState.tab = 'matchs';
            ldRenderAll();
            try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
        }

        function ensureLeagueDossiersUI() {
            if (document.getElementById('league-dossiers')) return;
            const main = document.querySelector('main');
            const refTab = document.querySelector('.main-nav-tab[data-content="live-match"]');
            const mobRef = document.querySelector('#mobile-nav-select option[value="live-match"]');
            if (!main || !refTab || !mobRef || typeof dbFetchCol !== 'function') { setTimeout(ensureLeagueDossiersUI, 700); return; }
            const sec = document.createElement('section');
            sec.id = 'league-dossiers'; sec.className = 'main-content-section';
            sec.innerHTML = '<div class="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4">'
                + '<h2 class="text-2xl md:text-3xl font-black">📁 Dossiers <span class="text-lynx-red">— Résumés & Équipes</span></h2>'
                + '<div class="flex gap-2">'
                + '<button id="ld-collect" class="bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold px-3 py-2 rounded-lg transition" title="Récupère les déroulés manquants de toute la ligue (même bouton que dans l\'Admin)"><i class="fa-solid fa-download mr-1"></i>Collecter les manquants</button>'
                + '<button id="ld-miss-btn" class="bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold px-3 py-2 rounded-lg transition" title="Liste des matchs terminés au calendrier sans déroulé archivé, équipe par équipe — collecte ciblée possible match par match">🩹 Manquants</button>'
                + '<button id="ld-refresh" class="bg-white dark:bg-gray-700 text-gray-600 dark:text-gray-200 text-xs font-bold px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 transition"><i class="fa-solid fa-rotate mr-1"></i>Actualiser</button>'
                + '</div></div>'
                + '<div id="ld-stats" class="text-xs text-gray-500 dark:text-gray-400 mb-3">Chargement de la base…</div>'
                + '<div id="ld-miss-panel" class="hidden mb-4"></div>'
                + '<div class="flex gap-2 mb-4"><button id="ld-tab-matchs" class="px-4 py-2 rounded-lg text-sm font-bold">📄 Matchs archivés</button>'
                + '<button id="ld-tab-equipes" class="px-4 py-2 rounded-lg text-sm font-bold">🏒 Équipes</button></div>'
                + '<div id="ld-content"></div>';
            main.appendChild(sec);
            const btn = document.createElement('button');
            btn.className = 'main-nav-tab'; btn.dataset.content = 'league-dossiers';
            btn.innerHTML = '<i class="fa-solid fa-folder-open mr-2"></i>Dossiers';
            btn.onclick = ldSwitch;
            refTab.parentElement.insertBefore(btn, refTab);
            const opt = document.createElement('option');
            opt.value = 'league-dossiers'; opt.textContent = '📁 Dossiers Matchs';
            mobRef.parentElement.insertBefore(opt, mobRef);
            document.getElementById('ld-tab-matchs').onclick = () => { ldState.tab = 'matchs'; ldState.team = null; ldRenderAll(); };
            document.getElementById('ld-tab-equipes').onclick = () => { ldState.tab = 'equipes'; ldRenderAll(); };
            // Le menu mobile passe par le gestionnaire générique : on ajoute notre rendu quand c'est notre section
            const sel2 = document.getElementById('mobile-nav-select');
            if (sel2) sel2.addEventListener('change', (e) => { if (e.target.value === 'league-dossiers') ldSwitch(); });
            document.getElementById('ld-refresh').onclick = () => ldRenderAll(true);
            // v2.40 : panneau des manquants (par équipe, avec collecte ciblée par match)
            const mb = document.getElementById('ld-miss-btn');
            if (mb) mb.onclick = () => {
                const p = document.getElementById('ld-miss-panel');
                if (!p) return;
                if (p.classList.contains('hidden')) ldRenderMissing();
                else p.classList.add('hidden');
            };
            // v2.38 : délégation des clics édition/suppression — un seul écouteur, survit aux re-rendus
            document.getElementById('ld-content').addEventListener('click', (e) => {
                const t = e.target;
                if (!t || !t.closest) return;
                const del = t.closest('.ld-act-del');
                if (del) { e.preventDefault(); e.stopPropagation(); ldAdminDeleteReport(del.getAttribute('data-id')); return; }
                const ed = t.closest('.ld-act-edit');
                if (ed) {
                    e.preventDefault(); e.stopPropagation();
                    const id = ed.getAttribute('data-id');
                    document.querySelectorAll('.ld-edit-panel').forEach(p => p.classList.toggle('hidden', p.getAttribute('data-id') !== id));
                    return;
                }
                if (t.closest('.ld-edit-cancel')) { e.preventDefault(); e.stopPropagation(); const p = t.closest('.ld-edit-panel'); if (p) p.classList.add('hidden'); return; }
                const sv = t.closest('.ld-edit-save');
                if (sv) { e.preventDefault(); e.stopPropagation(); const p = sv.closest('.ld-edit-panel'); if (p) ldAdminSaveReport(p); }
            });
            document.getElementById('ld-collect').onclick = () => {
                if (typeof leagueScoutRun === 'function') { try { leagueScoutRun(); } catch (e) { appAlert('Collecteur indisponible : ' + (e && e.message || e)); } }
                else appAlert('Le collecteur (module 32) n\'est pas chargé sur cette page.');
            };
        }
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(ensureLeagueDossiersUI, 900));
        else setTimeout(ensureLeagueDossiersUI, 900);
