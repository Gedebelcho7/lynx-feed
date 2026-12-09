// ===== COMPARATEURS : évolution des équipes, radar duel, duel de joueurs =====
        let evoTracked = null; // v2.18 : équipes suivies dans le graphique d'évolution (mémo entre rendus)
        function renderEvolutionChart(matches, teams, forecast) {
             const container = document.getElementById('evolution-chart-container');
             if(!container) return;
             const done = matches.filter(m => isMatchFinished(m)).sort((a,b) => new Date(a.date) - new Date(b.date));
             if(!done.length || !teams.length) { container.innerHTML = '<div class="text-center p-4 text-gray-400">Pas assez de données</div>'; return; }

             const keyOf = (t) => normalize(t);
             // FIX BUG : appariement des équipes insensible à la casse/accents (les noms CSV != noms matchs ne s'additionnaient plus)
             const sorted = [...teams].sort((a,b) => (b.pts||0) - (a.pts||0));
             // v2.18 : équipes affichées mémorisées — pastilles cliquables pour choisir qui suivre
             const valT = sorted.find(t => normalize(t.team).includes('valence'));
             if (!Array.isArray(evoTracked) || !evoTracked.length) {
                 evoTracked = sorted.slice(0,5).map(t => t.team);
                 if(valT && !evoTracked.some(t => keyOf(t) === keyOf(valT.team))) evoTracked.push(valT.team);
             }
             evoTracked = evoTracked.filter(t => sorted.some(x => keyOf(x.team) === keyOf(t)));
             if (!evoTracked.length) evoTracked = sorted.slice(0,5).map(t => t.team);
             const tracked = evoTracked;

             const series = {};
             tracked.forEach(t => { series[keyOf(t)] = { team: t, pts: 0, data: [] }; });

             const dates = [...new Set(done.map(m => new Date(m.date).setHours(0,0,0,0)))].sort((a,b)=>a-b);
             dates.forEach(d => {
                 const dayMatches = done.filter(m => new Date(m.date).setHours(0,0,0,0) === d);
                 dayMatches.forEach(m => {
                     const process = (team, score, oppScore) => {
                        const s = series[keyOf(team)];
                        if(s) s.pts += matchPoints(score, oppScore, m.isProl);
                     };
                     process(m.homeTeam, m.scoreHome, m.scoreAway);
                     process(m.awayTeam, m.scoreAway, m.scoreHome);
                 });
                 Object.values(series).forEach(s => s.data.push({ date: d, pts: s.pts }));
             });

             // PROJECTIONS : continuation en pointillés match par match, selon le calendrier réel des matchs restants
             // (chaque point = la date d'un match restant, + les points attendus du modèle Poisson pour CE match)
             const projSteps = {};
             if (forecast && forecast.groups) {
                 Object.values(forecast.groups).forEach(gr => {
                     (gr.preds || []).forEach(p => {
                         if (!p.match || !p.ePts) return;
                         const dd = new Date(p.match.date); if (isNaN(dd)) return;
                         const dt = dd.setHours(0, 0, 0, 0);
                         const kh = normalize(p.match.homeTeam), ka = normalize(p.match.awayTeam);
                         if (series[kh]) { if (!projSteps[kh]) projSteps[kh] = {}; projSteps[kh][dt] = (projSteps[kh][dt] || 0) + p.ePts[0]; }
                         if (series[ka]) { if (!projSteps[ka]) projSteps[ka] = {}; projSteps[ka][dt] = (projSteps[ka][dt] || 0) + p.ePts[1]; }
                     });
                 });
             }
             const futureDates = [...new Set(Object.values(projSteps).flatMap(st => Object.keys(st).map(Number)))].sort((a, b) => a - b);
             const projTotals = {};
             Object.entries(projSteps).forEach(([k, st]) => { projTotals[k] = (series[k] ? series[k].pts : 0) + Object.values(st).reduce((x, y) => x + y, 0); });
             const units = Math.max(dates.length - 1 + futureDates.length, 1);
             const width = 900; const height = 380; const pad = 42;
             const xStep = (width - 2*pad) / units;
             const allMax = [...Object.values(series).map(s => s.pts), ...Object.values(projTotals)];
             const maxPts = Math.max(10, ...allMax);
             const yScale = (height - 2*pad) / maxPts;

             const colors = ['#D90429', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#6B7280'];
             let svg = `<svg width="100%" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">`;
             [0, 0.25, 0.5, 0.75, 1].forEach(p => {
                 const y = height - pad - (p * maxPts * yScale);
                 svg += `<line x1="${pad}" y1="${y}" x2="${width-pad}" y2="${y}" stroke="#e5e7eb" stroke-dasharray="4" /><text x="${pad-6}" y="${y+4}" font-size="11" text-anchor="end" fill="gray">${Math.round(p*maxPts)}</text>`;
             });

             let cIdx = 0; let endLabels = [];
             Object.entries(series).forEach(([k, data]) => {
                 const ptsData = data.data;
                 const isVal = normalize(data.team).includes('valence');
                 const color = isVal ? '#D90429' : colors[(cIdx++)%colors.length];
                 const strokeWidth = isVal ? 4 : 2;

                 let pathD = '';
                 ptsData.forEach((pt, i) => {
                     const x = pad + (i * xStep);
                     const y = height - pad - (pt.pts * yScale);
                     pathD += (i === 0 ? 'M' : 'L') + ` ${x} ${y} `;
                 });
                 svg += `<path d="${pathD}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linejoin="round" stroke-linecap="round" />`;

                 const lastPt = ptsData[ptsData.length - 1];
                 const lx = pad + (ptsData.length - 1) * xStep;
                 const ly = height - pad - (lastPt.pts * yScale);
                 svg += `<circle cx="${lx}" cy="${ly}" r="3" fill="${color}" stroke="white"><title>${data.team}: ${lastPt.pts}pts (${new Date(lastPt.date).toLocaleDateString()})</title></circle>`;

                 const stepsByDate = projSteps[k];
                 let ex = lx, ey = ly, label = data.team;
                 if (stepsByDate) {
                     let cum = lastPt.pts, started = false, projD = '';
                     futureDates.forEach((fd, j) => {
                         const add = stepsByDate[fd] || 0;
                         if (add > 0) {
                             cum += add;
                             const x = pad + (dates.length + j) * xStep;
                             const y = height - pad - (cum * yScale);
                             projD += (started ? 'L ' : `M ${lx} ${ly} L `) + `${x} ${y} `;
                             started = true; ex = x; ey = y;
                         }
                     });
                     if (started) {
                         svg += `<path d="${projD}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-dasharray="5 4" opacity="0.5" />`;
                         svg += `<circle cx="${ex}" cy="${ey}" r="3.5" fill="none" stroke="${color}" stroke-dasharray="2 2"><title>${data.team}: projeté ${Math.round(cum)}pts en fin de saison</title></circle>`;
                         label = `${data.team} ${Math.round(cum)}p`;
                     }
                 }
                 endLabels.push({ label: label.length > 22 ? label.slice(0, 21) + '…' : label, color, ex, ey });
             });
             // v2.18 : anti-chevauchement des étiquettes finales (espacées d'au moins 16 px)
             endLabels.sort((a, b) => a.ey - b.ey);
             for (let i = 1; i < endLabels.length; i++) { if (endLabels[i].ey - endLabels[i - 1].ey < 16) endLabels[i].ey = endLabels[i - 1].ey + 16; }
             endLabels.forEach(l2 => { if (l2.ey > height - 10) l2.ey = height - 10; });
             endLabels.forEach(l2 => { svg += `<text x="${Math.min(l2.ex + 6, width - 155)}" y="${Math.max(l2.ey - 5, 14)}" font-size="11" fill="${l2.color}" font-weight="bold">${xmlEsc(l2.label)}</text>`; });

             // v2.18 : repère « dernier match joué » + dates sur l'axe
             if (dates.length) {
                 const nowX = pad + (dates.length - 1) * xStep;
                 svg += `<line x1="${nowX}" y1="${pad - 12}" x2="${nowX}" y2="${height - pad}" stroke="#9ca3af" stroke-dasharray="3 3" /><text x="${nowX + 4}" y="${pad - 2}" font-size="10" fill="#9ca3af">auj.</text>`;
             }
             [...new Set([0, Math.floor((dates.length - 1) / 2), dates.length - 1])].forEach(i => {
                 if (dates[i] == null) return;
                 svg += `<text x="${pad + i * xStep}" y="${height - pad + 16}" font-size="10" text-anchor="middle" fill="gray">${new Date(dates[i]).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</text>`;
             });
             svg += `</svg>`;
             // v2.18 : pastilles d'équipes cliquables + légende + vue agrandie zoomable
             const chipsRow = sorted.map(t => {
                 const on = tracked.some(x => keyOf(x) === keyOf(t.team));
                 const isV = normalize(t.team).includes('valence');
                 return `<button class="evo-chip px-2 py-0.5 rounded-full text-[10px] font-bold border transition whitespace-nowrap ${on ? 'bg-lynx-red text-white border-lynx-red' : 'bg-white dark:bg-gray-700 text-gray-400 border-gray-300 dark:border-gray-600 hover:text-lynx-red'}" data-team="${xmlEsc(t.team)}">${xmlEsc(t.team)}${isV ? ' 🦁' : ''}</button>`;
             }).join('');
             container.innerHTML = `<div class="flex items-center justify-between gap-2 mb-2 flex-wrap"><div class="flex flex-wrap gap-1 max-w-[85%]">${chipsRow}</div><button id="evo-zoom-btn" class="shrink-0 px-2.5 py-1 rounded-lg border border-gray-300 dark:border-gray-600 text-[11px] font-bold text-gray-500 hover:text-lynx-red hover:border-lynx-red transition">🔍 Agrandir</button></div><p class="text-[10px] text-gray-400 mb-1">Trait plein = points réels · pointillés = projection du modèle · survole les points pour le détail</p><div class="w-full overflow-x-auto">${svg}</div>`;
             container.querySelectorAll('.evo-chip').forEach(btn => btn.onclick = () => {
                 const tm = btn.dataset.team;
                 const i2 = evoTracked.findIndex(x => keyOf(x) === keyOf(tm));
                 if (i2 >= 0) { if (evoTracked.length > 1) evoTracked.splice(i2, 1); } else evoTracked.push(tm);
                 renderEvolutionChart(matches, teams, forecast);
             });
             const zoomBtn = document.getElementById('evo-zoom-btn');
             if (zoomBtn) zoomBtn.onclick = () => {
                 const ov = document.createElement('div');
                 ov.className = 'fixed inset-0 z-[9999] bg-black/90 flex flex-col';
                 const big = svg.replace('width="100%"', 'width="1400"');
                 ov.innerHTML = `<div class="flex items-center justify-between gap-2 p-3 bg-black/80 text-white"><span class="text-sm font-bold">📈 Évolution des points</span><span class="flex gap-2"><button class="evo-z px-3 py-1 rounded-lg bg-white/10 font-bold text-sm" data-z="in">➕</button><button class="evo-z px-3 py-1 rounded-lg bg-white/10 font-bold text-sm" data-z="out">➖</button><button class="evo-z px-3 py-1 rounded-lg bg-white/10 font-bold text-sm" data-z="reset">↺</button><button class="evo-close px-3 py-1 rounded-lg bg-lynx-red font-bold text-sm">✕ Fermer</button></span></div><div class="evo-canvas flex-1 overflow-auto p-2">${big}</div>`;
                 document.body.appendChild(ov);
                 let wCur = 1400;
                 const cv = ov.querySelector('.evo-canvas');
                 const applyW = () => { const sv = cv && cv.querySelector('svg'); if (sv) { sv.setAttribute('width', wCur); sv.setAttribute('height', Math.round(wCur * height / width)); } };
                 ov.querySelectorAll('.evo-z').forEach(b => b.onclick = () => { if (b.dataset.z === 'in') wCur = Math.min(3600, wCur + 400); else if (b.dataset.z === 'out') wCur = Math.max(700, wCur - 400); else wCur = 1400; applyW(); });
                 const cBtn = ov.querySelector('.evo-close'); if (cBtn) cBtn.onclick = () => ov.remove();
                 ov.onclick = (e) => { if (e.target === ov) ov.remove(); };
             };
        }

        // --- NEW: RADAR CHART GENERATOR ---
        function generateRadarChart(p1, p2, p1Stats, p2Stats, maxValues) {
             const size = 260;
             const center = size / 2;
             const radius = size * 0.35;
             const axes = ['Buts', 'Assists', 'Pts', 'Ratio', 'MJ'];
             const keys = ['goals', 'assists', 'pts', 'ratio', 'mj'];
             
             // Points Calculation
             const getPoints = (stats) => {
                 return keys.map((key, i) => {
                     const angle = (Math.PI * 2 * i) / keys.length - Math.PI / 2;
                     const val = stats[key] || 0;
                     const max = maxValues[key] || 1;
                     const normalized = Math.min(val / max, 1);
                     const x = center + radius * normalized * Math.cos(angle);
                     const y = center + radius * normalized * Math.sin(angle);
                     return `${x},${y}`;
                 }).join(' ');
             };
             
             const points1 = getPoints(p1Stats);
             
             let svg = `<svg width="100%" height="100%" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg" class="font-sans">
                 <!-- Background Web -->
                 ${[0.2, 0.4, 0.6, 0.8, 1].map(level => {
                     const pts = keys.map((_, i) => {
                         const angle = (Math.PI * 2 * i) / keys.length - Math.PI / 2;
                         const x = center + radius * level * Math.cos(angle);
                         const y = center + radius * level * Math.sin(angle);
                         return `${x},${y}`;
                     }).join(' ');
                     return `<polygon points="${pts}" fill="none" stroke="#e5e7eb" stroke-width="1" />`;
                 }).join('')}
                 
                 <!-- Axes -->
                 ${keys.map((key, i) => {
                     const angle = (Math.PI * 2 * i) / keys.length - Math.PI / 2;
                     const x = center + radius * Math.cos(angle);
                     const y = center + radius * Math.sin(angle);
                     // Label Position (pushed out slightly)
                     const lx = center + (radius + 20) * Math.cos(angle);
                     const ly = center + (radius + 20) * Math.sin(angle);
                     return `<line x1="${center}" y1="${center}" x2="${x}" y2="${y}" stroke="#d1d5db" stroke-width="1" />
                             <text x="${lx}" y="${ly}" text-anchor="middle" dominant-baseline="middle" font-size="10" font-weight="bold" fill="#6b7280">${axes[i]}</text>`;
                 }).join('')}
                 
                 <!-- Player 1 Data -->
                 <polygon points="${points1}" fill="${p2 ? '#3B82F6' : '#D90429'}" stroke="${p2 ? '#2563EB' : '#991B1B'}" class="radar-poly" />
             `;
             
             // If P2 exists (Comparator Mode), render second poly
             if(p2 && p2Stats) {
                 const points2 = getPoints(p2Stats);
                 svg += `<polygon points="${points2}" fill="#EF4444" stroke="#DC2626" class="radar-poly" />`;
             }
             
             svg += `</svg>`;
             
             svg += `</svg>`; return svg;
        }

        function updatePlayerComparatorSelects() {
            // 1. Joueurs des Lynx
            const lynxPlayers = roster.filter(p => p.season === activeSeason).map(p => ({...p, team: 'Valence (Lynx)', type:'lynx'}));
            
            // 2. Joueurs de la ligue (sans limite de nombre)
            const sortedLeague = leaguePlayers.filter(p => p.season === activeSeason);
            
            // 3. Filtrer les doublons (si un joueur Lynx est aussi dans le top Ligue)
            const uniqueLeague = sortedLeague.filter(tp => !lynxPlayers.some(lp => normalize(lp.name) === normalize(tp.name)));
            const formattedLeague = uniqueLeague.map(p => ({...p, type:'top'}));
            
            // 4. Combiner et trier par ordre alphabétique
            const allPlayers = [...lynxPlayers, ...formattedLeague].sort((a,b) => a.name.localeCompare(b.name));
            
            const options = `<option value="">Choisir un joueur...</option>` + allPlayers.map(p => `<option value="${p.type}_${p.name}">${p.name} (${p.team})</option>`).join('');
            
            const s1 = document.getElementById('pcomp-p1'); 
            const s2 = document.getElementById('pcomp-p2');
            
            // Sauvegarder les valeurs actuelles
            const val1 = s1.value;
            const val2 = s2.value;
            
            // Mettre à jour le HTML
            s1.innerHTML = options;
            s2.innerHTML = options;
            
            // Restaurer les valeurs si elles existent toujours
            if(val1 && s1.querySelector(`option[value="${val1}"]`)) s1.value = val1;
            if(val2 && s2.querySelector(`option[value="${val2}"]`)) s2.value = val2;
        }

        function runPlayerComparison() {
            const val1 = document.getElementById('pcomp-p1').value;
            const val2 = document.getElementById('pcomp-p2').value;
            if(!val1 || !val2) return;
            
            const [type1, name1] = val1.split('_');
            const [type2, name2] = val2.split('_');
            
            const getPData = (t, n) => {
                const list = t === 'lynx' ? roster : leaguePlayers;
                return list.find(p => p.season === activeSeason && p.name === n);
            };
            
            const p1 = getPData(type1, name1);
            const p2 = getPData(type2, name2);
            
            if(!p1 || !p2) return;
            
            document.getElementById('player-comparison-results').classList.remove('hidden');
            
            // Prepare stats for Radar
            const p1Stats = {
                goals: p1.goals || 0,
                assists: p1.assists || 0,
                pts: (p1.goals||0) + (p1.assists||0), 
                mj: p1.mj || (roster.mj ? roster.mj : 14),
                ratio: ((p1.goals||0) + (p1.assists||0)) / (p1.mj || 1)
            };
            if(p1.pts && p1.type !== 'lynx') p1Stats.pts = p1.pts;
            else p1Stats.pts = (p1.goals||0) + (p1.assists||0);

            const p2Stats = {
                goals: p2.goals || 0,
                assists: p2.assists || 0,
                pts: (p2.goals||0) + (p2.assists||0),
                mj: p2.mj || 14,
                ratio: ((p2.goals||0) + (p2.assists||0)) / (p2.mj || 1)
            };
            if(p2.pts && p2.type !== 'lynx') p2Stats.pts = p2.pts;
            else p2Stats.pts = (p2.goals||0) + (p2.assists||0);

            const maxValues = {
                goals: Math.max(p1Stats.goals, p2Stats.goals, 10),
                assists: Math.max(p1Stats.assists, p2Stats.assists, 10),
                pts: Math.max(p1Stats.pts, p2Stats.pts, 20),
                mj: Math.max(p1Stats.mj, p2Stats.mj, 18),
                ratio: Math.max(p1Stats.ratio, p2Stats.ratio, 2.0)
            };

            // Render Radar
            document.getElementById('radar-chart-container').innerHTML = generateRadarChart(p1, p2, p1Stats, p2Stats, maxValues);
            
            // Render Table
            const row = (label, v1, v2, unit='') => `
                <div class="flex justify-between items-center border-b dark:border-gray-700 py-2">
                     <span class="font-black text-lg ${v1>v2?'text-blue-500':''}">${v1}${unit}</span>
                     <span class="text-xs font-bold uppercase text-gray-400">${label}</span>
                     <span class="font-black text-lg ${v2>v1?'text-red-500':''}">${v2}${unit}</span>
                </div>`;
                
            document.getElementById('pcomp-stats-container').innerHTML = `
                <div class="flex justify-between items-center mb-4">
                    <div class="text-center w-1/3">
                        <div class="font-black text-blue-600 truncate">${p1.name}</div>
                        <div class="text-xs text-gray-500">${p1.team || 'Valence'}</div>
                    </div>
                    <div class="text-xs font-bold bg-gray-200 dark:bg-gray-700 px-2 py-1 rounded">STATS</div>
                    <div class="text-center w-1/3">
                        <div class="font-black text-red-600 truncate">${p2.name}</div>
                        <div class="text-xs text-gray-500">${p2.team || 'Valence'}</div>
                    </div>
                </div>
                ${row('Points', p1Stats.pts, p2Stats.pts)}
                ${row('Buts', p1Stats.goals, p2Stats.goals)}
                ${row('Assists', p1Stats.assists, p2Stats.assists)}
                ${row('Ratio (Pts/M)', p1Stats.ratio.toFixed(2), p2Stats.ratio.toFixed(2))}
                ${row('Matchs Joués', p1Stats.mj, p2Stats.mj)}
            `;
        }

        // ==================== v2.26 : LE DOSSIER « VS » (demande d'Ugo) ====================
        // S'ajoute SOUS le comparateur d'équipes, alimenté uniquement par ce qui est déjà en base :
        // calendrier (face-à-face toutes saisons, forme sur 5), déroulés archivés (tirs et buts par
        // tier, buts en fin de match, conversion) et le modèle Poisson (verdict + fiabilité backtest).
        // Rien à charger de plus : zéro import, zéro saisie. Le bloc se repeint à chaque comparaison.
        const _vsNm = (s) => normalize(String(s || ''));
        function vsForme5(team, finished) {
            const ms = finished.filter(m => _vsNm(m.homeTeam) === _vsNm(team) || _vsNm(m.awayTeam) === _vsNm(team))
                .sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);
            let pts = 0, bp = 0, bc = 0;
            const chips = ms.map(m => {
                const me = _vsNm(m.homeTeam) === _vsNm(team);
                const s = Number(me ? m.scoreHome : m.scoreAway) || 0, o = Number(me ? m.scoreAway : m.scoreHome) || 0;
                bp += s; bc += o;
                let lbl = 'N', cls = 'bg-gray-300 text-gray-700';
                if (s > o) { lbl = m.isProl ? 'Vp' : 'V'; pts += m.isProl ? 2 : 3; cls = m.isProl ? 'bg-emerald-300 text-emerald-900' : 'bg-green-500 text-white'; }
                else if (s < o) { lbl = m.isProl ? 'Dp' : 'D'; pts += m.isProl ? 1 : 0; cls = m.isProl ? 'bg-orange-300 text-orange-900' : 'bg-red-500 text-white'; }
                else pts += 1;
                return `<span class="inline-flex items-center justify-center min-w-[28px] h-7 px-1.5 rounded-full text-[10px] font-black ${cls}" title="${xmlEsc((m.homeTeam || '') + ' ' + m.scoreHome + '-' + m.scoreAway + ' ' + (m.awayTeam || '') + ' (' + String(m.date || '').slice(5, 10) + ')')}">${lbl}</span>`;
            }).join('');
            return { chips, pts, bp, bc, n: ms.length };
        }
        async function renderVsHub(tA, tB) {
            try {
                const res = document.getElementById('comparison-results');
                if (!res || !tA || !tB) return;
                const old = document.getElementById('vs-hub-block');
                if (old) old.remove();
                const box = document.createElement('div');
                box.id = 'vs-hub-block';
                box.className = 'mt-8 bg-gradient-to-br from-gray-900 via-gray-800 to-black text-white p-2 md:p-6 rounded-2xl shadow-2xl border border-gray-700 relative overflow-hidden';
                box.innerHTML = '<div class="text-center text-gray-400 italic text-sm py-6">🥊 Préparation du dossier « VS »…</div>';
                res.appendChild(box);
                const nmA = _vsNm(tA), nmB = _vsNm(tB);
                const fin = allMatches.filter(m => m && isMatchFinished(m) && m.date);
                const pair = (m) => (_vsNm(m.homeTeam) === nmA && _vsNm(m.awayTeam) === nmB) || (_vsNm(m.homeTeam) === nmB && _vsNm(m.awayTeam) === nmA);
                const sec = (icon, title, inner) => `<div class="bg-white/5 border border-white/10 rounded-xl p-4"><div class="text-[10px] uppercase font-black tracking-widest text-gray-400 mb-3">${icon} ${title}</div>${inner}</div>`;
                // ---- 1) Face-à-face — toutes saisons en base ----
                const h2h = fin.filter(pair).sort((a, b) => new Date(a.date) - new Date(b.date));
                let wA = 0, wB = 0, nuls = 0;
                h2h.forEach(m => {
                    if (Number(m.scoreHome) === Number(m.scoreAway)) { nuls++; return; }
                    if ((_vsNm(m.homeTeam) === nmA) === (Number(m.scoreHome) > Number(m.scoreAway))) wA++; else wB++;
                });
                const rows6 = [...h2h].reverse().slice(0, 6).map(m => {
                    const homeIsA = _vsNm(m.homeTeam) === nmA;
                    const eq = Number(m.scoreHome) === Number(m.scoreAway);
                    const winHome = Number(m.scoreHome) > Number(m.scoreAway);
                    const col = eq ? 'text-gray-300' : (winHome ? (homeIsA ? 'text-emerald-400' : 'text-red-300') : (homeIsA ? 'text-red-300' : 'text-emerald-400'));
                    return `<div class="flex items-center gap-2 py-1.5 border-b border-white/5 text-sm">
                        <span class="text-[10px] text-gray-400 w-20 shrink-0 font-mono">${String(m.date || '').slice(5, 10)}${m.journee ? ' · J' + m.journee : ''}</span>
                        <span class="flex-1 text-right truncate ${homeIsA ? 'font-bold' : 'text-gray-300'}">${xmlEsc(m.homeTeam || '')}</span>
                        <span class="font-black tabular-nums px-2 ${col}">${m.scoreHome ?? '-'}–${m.scoreAway ?? '-'}</span>
                        <span class="flex-1 truncate ${!homeIsA ? 'font-bold' : 'text-gray-300'}">${xmlEsc(m.awayTeam || '')}</span>
                    </div>`;
                }).join('');
                const h2hHtml = sec('⚔️', 'Face-à-face — toutes saisons en base', `
                    <div class="grid grid-cols-3 gap-2 mb-4 text-center">
                        <div class="bg-white/5 rounded-lg py-2"><div class="text-2xl font-black text-emerald-400 tabular-nums">${wA}</div><div class="text-[9px] text-gray-400 uppercase truncate">${xmlEsc(tA)}</div></div>
                        <div class="bg-white/5 rounded-lg py-2"><div class="text-2xl font-black text-gray-400 tabular-nums">${nuls}</div><div class="text-[9px] text-gray-400 uppercase">Nuls</div></div>
                        <div class="bg-white/5 rounded-lg py-2"><div class="text-2xl font-black text-red-300 tabular-nums">${wB}</div><div class="text-[9px] text-gray-400 uppercase truncate">${xmlEsc(tB)}</div></div>
                    </div>
                    ${rows6 || '<div class="text-xs text-gray-400 italic">Aucune confrontation jouée en base pour le moment.</div>'}`);
                // ---- 2) Forme (5 derniers matchs joués) ----
                const fA = vsForme5(tA, fin), fB = vsForme5(tB, fin);
                const formeCard = (t, f) => `<div class="bg-white/5 border border-white/10 rounded-xl p-4">
                    <div class="text-[10px] uppercase font-black tracking-widest text-gray-400 mb-2">Forme — ${xmlEsc(t)}</div>
                    <div class="flex items-center gap-1.5 mb-2">${f.chips || '<span class="text-xs text-gray-400 italic">Aucun match joué</span>'}</div>
                    ${f.n ? `<div class="text-[11px] text-gray-300">${f.pts} pts sur ${f.n} matchs · ${f.bp} buts pour, ${f.bc} contre (${f.bp - f.bc >= 0 ? '+' : ''}${f.bp - f.bc})</div>` : ''}
                </div>`;
                // ---- 3) Tirs et buts par tier (déroulés archivés de la saison) ----
                let tiers = null, nRep = 0;
                try {
                    // v2.33 : source = lvLiveReportsClean (module 22) — un rapport par match, événements
                    // dédoublonnés. Avant, les doublons gonflaient tirs et buts par tier (« 282 buts / 1422 tirs
                    // en T1 ») et fausaient les radars.
                    const reps = ((typeof lvLiveReportsClean === 'function') ? (await lvLiveReportsClean()).kept.map(k => Object.assign({}, k.rep, { events: k.events, _id: k.id })) : (await dbFetchCol('live-reports')).map(d => Object.assign({}, d.data, { _id: d.id })))
                        .filter(r => r && Array.isArray(r.events))
                        .filter(r => !r.season || String(r.season) === String(activeSeason))
                        .filter(r => _vsNm(r.homeTeam) === nmA || _vsNm(r.homeTeam) === nmB || _vsNm(r.awayTeam) === nmA || _vsNm(r.awayTeam) === nmB);
                    nRep = reps.length;
                    const acc2 = () => ({ s: [0, 0, 0], g: [0, 0, 0], lateS: 0, lateG: 0 });
                    const per = { A: acc2(), B: acc2() };
                    reps.forEach(r => {
                        const aH = _vsNm(r.homeTeam) === nmA, aAw = _vsNm(r.awayTeam) === nmA;
                        const bH = _vsNm(r.homeTeam) === nmB, bAw = _vsNm(r.awayTeam) === nmB;
                        const keyOf = (side) => {
                            if (side === 'H') { if (aH) return 'A'; if (bH) return 'B'; }
                            else { if (aAw) return 'A'; if (bAw) return 'B'; }
                            return null;
                        };
                        (r.events || []).forEach(e => {
                            if (!e) return;
                            const ty = String(e.ty || '').toUpperCase();
                            const isShot = /TIR|SHOT/.test(ty), isGoal = ty === 'BUT';
                            if (!isShot && !isGoal) return;
                            const key = keyOf(e.side);
                            if (!key) return;
                            const t = Number(e.t) || 0;
                            const tier = t < 1200 ? 0 : (t < 2400 ? 1 : 2);
                            per[key].s[tier]++;
                            if (isGoal) { per[key].g[tier]++; if (t >= 3500) per[key].lateG++; }
                            else if (t >= 3500) per[key].lateS++;
                        });
                    });
                    if (nRep) tiers = per;
                } catch (e) { tiers = null; }
                let tiersHtml;
                if (tiers && nRep) {
                    const totA = tiers.A.s.reduce((x, y) => x + y, 0), totB = tiers.B.s.reduce((x, y) => x + y, 0);
                    const tgA = tiers.A.g.reduce((x, y) => x + y, 0), tgB = tiers.B.g.reduce((x, y) => x + y, 0);
                    const tierBlock = (i) => {
                        const sA2 = tiers.A.s[i], sB2 = tiers.B.s[i], gA2 = tiers.A.g[i], gB2 = tiers.B.g[i];
                        const mx = Math.max(sA2, sB2, 1);
                        const row2 = (who, v, g, cls) => `<div class="flex items-center gap-2 my-1"><span class="text-[9px] w-10 font-black text-gray-400 truncate text-right">${who}</span><div class="flex-1 h-3.5 bg-white/10 rounded"><div class="h-full ${cls} rounded" style="width:${Math.round(v / mx * 100)}%"></div></div><span class="text-[10px] font-black tabular-nums w-32 text-right">${v ? g + ' but' + (g > 1 ? 's' : '') + ' / ' + v + ' tirs' : '—'}</span></div>`;
                        return `<div class="mb-3"><div class="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">${['1er tiers', '2e tiers', '3e tiers'][i]}</div>${row2(xmlEsc(String(tA).slice(0, 12)), sA2, gA2, 'bg-sky-400')}${row2(xmlEsc(String(tB).slice(0, 12)), sB2, gB2, 'bg-red-400')}</div>`;
                    };
                    tiersHtml = `${[0, 1, 2].map(tierBlock).join('')}
                        <div class="flex flex-wrap gap-2 justify-center mt-3 text-[11px]">
                            <span class="bg-white/5 rounded-lg px-2 py-1">Conversion : <b class="text-sky-400">${totA ? Math.round(tgA / totA * 100) + ' %' : '—'}</b> vs <b class="text-red-400">${totB ? Math.round(tgB / totB * 100) + ' %' : '—'}</b></span>
                            <span class="bg-white/5 rounded-lg px-2 py-1">Buts dans les 5 dernières min : <b class="text-sky-400">${tiers.A.lateG}</b> vs <b class="text-red-400">${tiers.B.lateG}</b></span>
                            <span class="bg-white/5 rounded-lg px-2 py-1">Tirs dans les 5 dernières min : <b class="text-sky-400">${tiers.A.lateS}</b> vs <b class="text-red-400">${tiers.B.lateS}</b></span>
                        </div>
                        <div class="text-[10px] text-gray-500 mt-2 text-center">Sur ${nRep} déroulé(s) archivé(s) de la saison (ces deux équipes face à n'importe quel adversaire).</div>`;
                } else {
                    tiersHtml = '<div class="text-xs text-gray-400 italic">Pas encore de déroulé archivé cette saison pour ces équipes : les tirs par tier s\'allumeront dès le premier match couvert en direct.</div>';
                }
                // ---- 3bis) BUTS & FAUTES match par match (v2.35 : buts = calendrier, donc TOUTES les équipes ;
                // fautes = minutes de pénalité des déroulés archivés, quand ils existent) ----
                let pmHtml = '';
                try {
                    const playedS = allMatches.filter(m => m.season === activeSeason && (!m.type || m.type === 'Saison') && isMatchFinished(m));
                    const repsAll = ((typeof lvLiveReportsClean === 'function') ? (await lvLiveReportsClean()).kept.map(k => Object.assign({}, k.rep, { events: k.events, _id: k.id })) : (await dbFetchCol('live-reports')).map(d => Object.assign({}, d.data, { _id: d.id })))
                        .filter(r => r && Array.isArray(r.events))
                        .filter(r => !r.season || String(r.season) === String(activeSeason));
                    const penKey = (h, a, d) => normalize(h) + '|' + normalize(a) + '|' + String(d || '').slice(0, 10);
                    const penMap = {};
                    repsAll.forEach(r => {
                        if (!r.homeTeam || !r.awayTeam) return;
                        let p2 = 0, p3 = 0;
                        (r.events || []).forEach(e => {
                            if (!e || !/PEN|PUN|SANCTION/i.test(String(e.ty || ''))) return;
                            let d2 = Number(e.dur); if (!isFinite(d2) || d2 <= 0) { const mm = String(e.who || e.time || '').match(/(\d+)\s*(?:min|x2|x5)/i); d2 = mm ? Number(mm[1]) : 2; }
                            if (d2 > 15) d2 = d2 / 60;
                            if (e.side === 'A') p3 += d2; else p2 += d2;
                        });
                        if (p2 + p3) penMap[penKey(r.homeTeam, r.awayTeam, r.dateRencontre || r.date)] = { h: p2, a: p3 };
                    });
                    const seqOf = (t) => playedS.filter(m => normalize(m.homeTeam) === normalize(t) || normalize(m.awayTeam) === normalize(t)).sort((a2, b2) => new Date(a2.date) - new Date(b2.date)).slice(-16).map(m => {
                        const me = normalize(m.homeTeam) === normalize(t);
                        const pv = penMap[penKey(m.homeTeam, m.awayTeam, m.date)];
                        return { gf: Number(me ? m.scoreHome : m.scoreAway) || 0, ga: Number(me ? m.scoreAway : m.scoreHome) || 0, pen: pv ? (normalize(m.homeTeam) === normalize(t) ? pv.h : pv.a) : null, d: String(m.date || '').slice(5, 10), adv: me ? m.awayTeam : m.homeTeam };
                    });
                    const seqA = seqOf(tA), seqB = seqOf(tB);
                    const mxG = Math.max(1, ...seqA.concat(seqB).map(x => Math.max(x.gf, x.ga)));
                    const mxP = Math.max(1, ...seqA.concat(seqB).map(x => x.pen || 0));
                    const chart = (t, seq, col) => {
                        const cols = seq.map((x, i) => '<div class="flex-1 flex flex-col items-center min-w-0" title="' + xmlEsc((i + 1) + 'e match vs ' + x.adv + ' : ' + x.gf + '-' + x.ga + (x.pen != null ? ' · ' + Math.round(x.pen) + ' min de pénalités' : '')) + '">'
                            + '<div class="w-full rounded-t ' + (x.gf ? col : 'bg-white/10') + '" style="height:' + Math.max(x.gf ? 6 : 2, Math.round(x.gf / mxG * 54)) + 'px"></div>'
                            + '<div class="w-full rounded-b bg-white/25 mt-0.5" style="height:' + Math.max(x.ga ? 6 : 2, Math.round(x.ga / mxG * 54)) + 'px"></div>'
                            + '<div class="w-full rounded mt-1 ' + (x.pen ? 'bg-amber-400/80' : 'bg-white/5') + '" style="height:' + (x.pen ? Math.max(3, Math.round(x.pen / mxP * 26)) : 2) + 'px"></div>'
                            + '<div class="text-[8px] text-gray-500 mt-0.5 truncate w-full text-center">' + (i % 3 === 0 ? x.d : '') + '</div></div>').join('');
                        const moy = seq.length ? seq.reduce((s2, x) => s2 + x.gf, 0) / seq.length : 0;
                        const withPen = seq.filter(x => x.pen != null);
                        return '<div><div class="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1"><span class="truncate">' + xmlEsc(t) + '</span><span class="shrink-0">' + (seq.length ? moy.toFixed(1).replace('.', ',') + ' buts/m' : '—') + '</span></div>'
                            + '<div class="flex items-start gap-0.5">' + cols + '</div>'
                            + '<div class="text-[9px] text-gray-500 mt-1">' + (withPen.length ? Math.round(seq.reduce((s2, x) => s2 + (x.pen || 0), 0) / withPen.length * 10) / 10 + ' min de pénalités/match (déroulés archivés)' : 'Minutes de pénalités : aucun déroulé archivé pour cette équipe') + '</div></div>';
                    };
                    pmHtml = sec('📊', 'Buts & fautes — match par match (saison)', '<div class="grid grid-cols-1 md:grid-cols-2 gap-4">' + chart(tA, seqA, 'bg-sky-400') + chart(tB, seqB, 'bg-red-400') + '</div><div class="flex flex-wrap gap-3 justify-center mt-2 text-[10px] text-gray-400"><span><b class="text-sky-400">■</b> haut : buts marqués</span><span>■ bas : buts encaissés</span><span class="text-amber-300">■ pénalités (min)</span></div>');
                } catch (e2) { pmHtml = ''; }
                // ---- 3ter) ADVERSAIRES COMMUNS (v2.35 : qui a le mieux tiré son épingle du jeu face aux mêmes adversaires ?) ----
                let oppHtml = '';
                try {
                    const playedS2 = allMatches.filter(m => m.season === activeSeason && (!m.type || m.type === 'Saison') && isMatchFinished(m));
                    const oppsOf = (t) => { const s2 = new Set(); playedS2.forEach(m => { const mh = normalize(m.homeTeam) === normalize(t), mo = normalize(m.awayTeam) === normalize(t); if (mh) s2.add(normalize(m.awayTeam)); else if (mo) s2.add(normalize(m.homeTeam)); }); return s2; };
                    const com = [...oppsOf(tA)].filter(o => oppsOf(tB).has(o) && o !== normalize(tA) && o !== normalize(tB));
                    const disp2 = (o) => { const r2 = playedS2.find(m => normalize(m.homeTeam) === o || normalize(m.awayTeam) === o); return r2 ? (normalize(r2.homeTeam) === o ? r2.homeTeam : r2.awayTeam) : o; };
                    const recOf = (t, o) => { let w = 0, wp = 0, n2 = 0, dp = 0, l = 0, gf = 0, ga = 0; playedS2.forEach(m => { const mh = normalize(m.homeTeam) === normalize(t), mo = normalize(m.awayTeam) === normalize(t); if (!mh && !mo) return; if ((mh ? normalize(m.awayTeam) : normalize(m.homeTeam)) !== o) return; const s1 = Number(mh ? m.scoreHome : m.scoreAway) || 0, s3 = Number(mh ? m.scoreAway : m.scoreHome) || 0; gf += s1; ga += s3; if (s1 > s3) { w++; if (m.isProl) wp++; } else if (s1 < s3) { l++; if (m.isProl) dp++; } else n2++; }); return { w, wp, n: n2, dp, l, gf, ga, pts: (w - wp) * 3 + wp * 2 + n2 + dp }; };
                    const mxPts = Math.max(1, ...com.slice(0, 6).flatMap(o => [recOf(tA, o).pts, recOf(tB, o).pts]));
                    const rows2 = com.slice(0, 6).map(o => {
                        const rA = recOf(tA, o), rB = recOf(tB, o);
                        const d2 = rA.pts - rB.pts;
                        const recTxt = (r) => r.w + '-' + r.n + '-' + r.l + ' (' + (r.gf - r.ga >= 0 ? '+' : '') + (r.gf - r.ga) + ')';
                        const bar2 = (r, col, right) => '<div class="flex items-center gap-2 ' + (right ? 'flex-row-reverse' : '') + '"><span class="text-[11px] font-mono w-[104px] ' + (right ? 'text-left' : 'text-right') + '">' + recTxt(r) + '</span><div class="flex-1 h-2 bg-white/10 rounded"><div class="h-full ' + (d2 === 0 ? 'bg-white/20' : col) + ' rounded" style="width:' + Math.max(4, Math.round(100 * r.pts / mxPts)) + '%"></div></div></div>';
                        return '<div class="py-1.5 border-b border-white/5"><div class="text-[11px] text-center text-gray-300 font-bold mb-1 truncate">' + xmlEsc(disp2(o)) + '</div><div class="grid grid-cols-2 gap-3">' + bar2(rA, 'bg-sky-400', false) + bar2(rB, 'bg-red-400', true) + '</div></div>';
                    }).join('');
                    if (com.length) {
                        let avA = 0, avB = 0, avN = 0;
                        com.forEach(o => { const d2 = recOf(tA, o).pts - recOf(tB, o).pts; if (d2 > 0) avA++; else if (d2 < 0) avB++; else avN++; });
                        oppHtml = sec('🧭', 'Adversaires communs — qui en a tiré le mieux ?', (rows2 || '') + '<div class="text-xs font-bold text-center mt-2">Avantage : <b class="text-sky-400">' + xmlEsc(tA) + ' ' + avA + '</b> · <b class="text-red-400">' + xmlEsc(tB) + ' ' + avB + '</b>' + (avN ? ' · équilibré ' + avN : '') + '</div>' + (com.length > 6 ? '<div class="text-[10px] text-gray-500 text-center mt-1">+ ' + (com.length - 6) + ' autre(s) adversaire(s) commun(s)…</div>' : ''));
                    }
                } catch (e3) { oppHtml = ''; }
                // ---- 3quater) LES 3 MEILLEURS JOUEURS — face-à-face + dépendance + forme + duos (v2.39) ----
                // Données : déroulés archivés en priorité (buts + assists réels, toujours à jour, zéro import),
                // import officiel (leaguePlayers) en secours. form5/prev5 = points sur les 5 derniers matchs
                // du joueur vs les 5 d'avant ; duo = paire buteur → assistant la plus fréquente.
                let plyHtml = '';
                try {
                    let pls = null;
                    try { if (typeof playerLiveStats === 'function') pls = await playerLiveStats(); } catch (eP) { pls = null; }
                    const pkgOf = (t) => (pls && pls.teams && pls.teams[normalize(t)]) || null;
                    const lps = (leaguePlayers || []).filter(q => q && String(q.season) === String(activeSeason));
                    const t3Of = (t) => {
                        const pkg = pkgOf(t);
                        if (pkg && pkg.players.length) return pkg.players.slice(0, 3).map(q => ({ ...q, live: true }));
                        return lps.filter(q => normalize(q.team) === normalize(t))
                            .sort((a, b) => (Number(b.pts) || 0) - (Number(a.pts) || 0)).slice(0, 3)
                            .map(q => ({ name: q.name, g: Number(q.goals) || 0, a: Math.max(0, (Number(q.pts) || 0) - (Number(q.goals) || 0)), pts: Number(q.pts) || 0, form5: null, prev5: null, live: false }));
                    };
                    const t3A = t3Of(tA), t3B = t3Of(tB);
                    const pkgA = pkgOf(tA), pkgB = pkgOf(tB);
                    if (t3A.length || t3B.length) {
                        const teamGoalsOf = (t) => playedS2.filter(m => normalize(m.homeTeam) === normalize(t) || normalize(m.awayTeam) === normalize(t)).reduce((s2, m) => s2 + (normalize(m.homeTeam) === normalize(t) ? (Number(m.scoreHome) || 0) : (Number(m.scoreAway) || 0)), 0);
                        const depOf = (t, t3, pkg) => {
                            const g3 = t3.reduce((s2, q) => s2 + (q.g || 0), 0);
                            if (pkg && pkg.goals) return Math.round(100 * g3 / pkg.goals);
                            const tg = teamGoalsOf(t);
                            return (tg && g3) ? Math.round(100 * g3 / tg) : null;
                        };
                        const dA = depOf(tA, t3A, pkgA), dB = depOf(tB, t3B, pkgB);
                        const mxP = Math.max(1, ...t3A.concat(t3B).map(q => q.pts || 0));
                        const formTag = (q) => {
                            if (q.form5 == null) return '';
                            if (q.form5 >= 5) return ' <span class="text-[10px] font-bold text-orange-400" title="Points sur les 5 derniers matchs">🔥 ' + q.form5 + '/5</span>';
                            if (q.form5 <= 1) return ' <span class="text-[10px] font-bold text-sky-300" title="Points sur les 5 derniers matchs">❄️ ' + q.form5 + '/5</span>';
                            return ' <span class="text-[10px] text-gray-500" title="Points sur les 5 derniers matchs">' + q.form5 + '/5</span>';
                        };
                        // v2.40 : présentation lisible — en-tête d'équipe, nom large, badge de forme détaché,
                        // barre, puis « G b · A a · P p ». Mêmes lignes des deux côtés, plus de miroir illisible.
                        const col3 = (t3, col, right, teamLabel) => {
                            const head = '<div class="text-[11px] font-black uppercase tracking-wider mb-1" style="color:' + (right ? '#F87171' : '#60A5FA') + '">' + xmlEsc(teamLabel || '') + '</div>';
                            if (!t3.length) return head + '<div class="text-xs text-gray-400 italic">Aucun déroulé archivé avec buts pour cette équipe, et import officiel manquant (Admin → Import FFHG → Top pointeurs ligue).</div>';
                            return head + t3.map((q, i) => {
                                const ftag = q.form5 == null ? '' : '<span class="text-[9px] font-bold shrink-0 w-9 ' + (q.form5 >= 5 ? 'text-orange-400' : (q.form5 <= 1 ? 'text-sky-300' : 'text-gray-500')) + '" title="Points sur les 5 derniers matchs">' + (q.form5 >= 5 ? '🔥' : (q.form5 <= 1 ? '❄️' : '')) + ' ' + q.form5 + '/5</span>';
                                return '<div class="flex items-center gap-2 py-0.5">'
                                    + '<span class="text-xs w-40 truncate shrink-0 ' + (i === 0 ? 'font-black text-white' : 'text-gray-300') + '" title="' + xmlEsc(String(q.name || '?')) + '">' + xmlEsc(String(q.name || '?')) + '</span>'
                                    + ftag
                                    + '<div class="flex-1 h-2.5 bg-white/10 rounded min-w-[40px]"><div class="h-full ' + col + ' rounded" style="width:' + Math.max(3, Math.round(100 * (q.pts || 0) / mxP)) + '%"></div></div>'
                                    + '<span class="text-[10px] font-mono w-[92px] shrink-0 text-right text-gray-400">' + (q.g || 0) + ' b · ' + (q.a || 0) + ' a · ' + (q.pts || 0) + ' p</span>'
                                    + '</div>';
                            }).join('');
                        };
                        const duoOf = (pkg) => (pkg && pkg.duos && pkg.duos[0]) ? pkg.duos[0].label + ' (' + pkg.duos[0].n + 'x)' : null;
                        const duoA = duoOf(pkgA), duoB = duoOf(pkgB);
                        const hotOf = (t3) => {
                            const live = t3.filter(q => q.form5 != null);
                            if (!live.length) return null;
                            const best = live.slice().sort((a, b) => (b.form5 - a.form5) || (b.pts - a.pts))[0];
                            return best.name + ' (' + best.form5 + ' pts sur les 5 derniers)';
                        };
                        const hotA = hotOf(t3A), hotB = hotOf(t3B);
                        const best6 = [...t3A, ...t3B].sort((a, b) => (b.pts || 0) - (a.pts || 0))[0];
                        const srcTxt = (pkgA || pkgB) ? '<div class="text-[10px] text-center text-gray-500 mt-1">Source : déroulés archivés (buts + assists, ' + (pls ? pls.n : 0) + ' déroulé(s) cette saison) · 🔥/❄️ = points sur les 5 derniers matchs' + ((!pkgA || !pkgB) ? ' · une équipe sans déroulé retombe sur l’import officiel' : '') + '</div>' : '';
                        plyHtml = sec('🥇', 'Les 3 meilleurs joueurs — face-à-face, dépendance & forme',
                            '<div class="grid grid-cols-1 md:grid-cols-2 gap-4">' + col3(t3A, 'bg-sky-400', false, tA) + col3(t3B, 'bg-red-400', true, tB) + '</div>'
                            + '<div class="grid grid-cols-2 gap-4 mt-3 text-center text-xs">'
                            + '<div class="bg-white/5 rounded-lg py-2">Dépendance au top 3 : <b class="text-sky-400">' + (dA != null ? dA + ' % des buts' : '—') + '</b></div>'
                            + '<div class="bg-white/5 rounded-lg py-2">Dépendance au top 3 : <b class="text-red-400">' + (dB != null ? dB + ' % des buts' : '—') + '</b></div></div>'
                            + ((hotA || hotB || duoA || duoB) ? '<div class="grid grid-cols-2 gap-4 mt-2 text-[11px] text-center">'
                                + '<div class="bg-white/5 rounded-lg py-2">' + (hotA ? '🔥 En forme : <b class="text-orange-300">' + xmlEsc(hotA) + '</b>' : 'Forme individuelle : —') + (duoA ? '<br>🤝 Meilleur duo : <b class="text-white">' + xmlEsc(duoA) + '</b>' : '') + '</div>'
                                + '<div class="bg-white/5 rounded-lg py-2">' + (hotB ? '🔥 En forme : <b class="text-orange-300">' + xmlEsc(hotB) + '</b>' : 'Forme individuelle : —') + (duoB ? '<br>🤝 Meilleur duo : <b class="text-white">' + xmlEsc(duoB) + '</b>' : '') + '</div></div>' : '')
                            + (best6 ? '<div class="text-[11px] text-center mt-2 text-gray-300">⭐ Meilleur joueur sur la glace : <b class="text-white">' + xmlEsc(String(best6.name || '?')) + '</b> (' + (best6.pts || 0) + ' pts)' + ((dA != null && dB != null) ? ' — l’équipe la plus dépendante de son top 3 : <b class="text-white">' + xmlEsc(dA >= dB ? tA : tB) + '</b>' : '') + '</div>' : '')
                            + srcTxt);
                    }
                } catch (e4) { plyHtml = ''; }
                // ---- 3quinquies) DUEL DES GARDIENS — qui a l'avantage entre les poteaux ? (v2.36) ----
                let gkDuelHtml = '';
                try {
                    const lgs = (leagueGoalies || []).filter(q => q && String(q.season) === String(activeSeason));
                    const gkTop = (t) => lgs.filter(q => normalize(q.team) === normalize(t)).sort((a, b) => (Number(b.mj) || Number(b.mje) || 0) - (Number(a.mj) || Number(a.mje) || 0))[0] || null;
                    const gA2 = gkTop(tA), gB2 = gkTop(tB);
                    if (gA2 || gB2) {
                        const mj1 = (q) => Number(q.mj) || Number(q.mje) || 0;
                        const pct1 = (q) => (q && isFinite(Number(q.pct))) ? Number(q.pct) : null;
                        const moy1 = (q) => (q && isFinite(Number(q.moy))) ? Number(q.moy) : null;
                        const head = '<div class="grid grid-cols-3 gap-2 items-center mb-1"><span class="text-xs font-black text-sky-400 truncate text-right">' + xmlEsc(gA2 ? String(gA2.name || '?') : '—') + '</span><span class="text-[10px] uppercase font-bold text-gray-500 text-center">Titulaire</span><span class="text-xs font-black text-red-400 truncate">' + xmlEsc(gB2 ? String(gB2.name || '?') : '—') + '</span></div>';
                        const row3 = (lab, v1, v2, who) => '<div class="grid grid-cols-3 gap-2 items-center py-1 border-b border-white/5 text-xs"><span class="text-right ' + (who === 1 ? 'font-black text-sky-400' : 'text-gray-300') + '">' + v1 + '</span><span class="text-center text-[10px] uppercase font-bold text-gray-500">' + lab + '</span><span class="' + (who === 2 ? 'font-black text-red-400' : 'text-gray-300') + '">' + v2 + '</span></div>';
                        const cP = (pct1(gA2) != null && pct1(gB2) != null) ? (Math.abs(pct1(gA2) - pct1(gB2)) < 0.3 ? 0 : (pct1(gA2) > pct1(gB2) ? 1 : 2)) : 0;
                        const cM = (moy1(gA2) != null && moy1(gB2) != null) ? (Math.abs(moy1(gA2) - moy1(gB2)) < 0.1 ? 0 : (moy1(gA2) < moy1(gB2) ? 1 : 2)) : 0;
                        const cMJ = (mj1(gA2 || {}) && mj1(gB2 || {})) ? (Math.abs(mj1(gA2) - mj1(gB2)) < 1 ? 0 : (mj1(gA2) > mj1(gB2) ? 1 : 2)) : 0;
                        const gkName = (g) => g ? String(g.name || '?') : '';
                        let verdict4 = 'Avantage équilibré entre les poteaux.';
                        if (cP === 1 || (cP === 0 && cM === 1)) verdict4 = 'Avantage ' + gkName(gA2) + ' (' + tA + ').';
                        else if (cP === 2 || (cP === 0 && cM === 2)) verdict4 = 'Avantage ' + gkName(gB2) + ' (' + tB + ').';
                        gkDuelHtml = sec('🥅', 'Le duel des gardiens — qui a l\'avantage ?',
                            head
                            + row3('Matchs joués', mj1(gA2 || {}) || '—', mj1(gB2 || {}) || '—', cMJ)
                            + row3('% d\'arrêts', pct1(gA2) != null ? pct1(gA2).toFixed(1).replace('.', ',') + ' %' : '—', pct1(gB2) != null ? pct1(gB2).toFixed(1).replace('.', ',') + ' %' : '—', cP)
                            + row3('Buts/match', moy1(gA2) != null ? moy1(gA2).toFixed(2).replace('.', ',') : '—', moy1(gB2) != null ? moy1(gB2).toFixed(2).replace('.', ',') : '—', cM)
                            + row3('Blans', (gA2 && Number(gA2.blan)) || 0, (gB2 && Number(gB2.blan)) || 0, ((Number(gA2 && gA2.blan) || 0) > (Number(gB2 && gB2.blan) || 0)) ? 1 : (((Number(gB2 && gB2.blan) || 0) > (Number(gA2 && gA2.blan) || 0)) ? 2 : 0))
                            + '<div class="text-[11px] text-center mt-2 font-bold text-gray-200">🏆 ' + verdict4 + '</div>'
                            + '<div class="text-[10px] text-gray-500 text-center mt-1">Stats officielles importées (Admin → Import FFHG → Top gardiens ligue). Seuil de sévérité : 0,3 pt d’arrêts, 0,1 but/match.</div>');
                    }
                } catch (e5) { gkDuelHtml = ''; }
                // ---- 4) Verdict du modèle pour la prochaine confrontation ----
                let verdictHtml = '';
                let vExpS = null, vExpDr = false, vTarget = null; // v2.53 : partagé avec la rencontre type
                try {
                    const played = allMatches.filter(m => m.season === activeSeason && (!m.type || m.type === 'Saison') && isMatchFinished(m));
                    if (played.length >= 3) {
                        const upNext = allMatches.filter(m => m.season === activeSeason && !isMatchFinished(m) && pair(m)).sort((a, b) => new Date(a.date) - new Date(b.date))[0];
                        const target = upNext || h2h[h2h.length - 1];
                        if (target) {
                            // v2.33 : UN SEUL verdict — le pronostic OFFICIEL du site (celui du calendrier, gelé
                            // par journée). Avant, le dossier VS recalculait avec tous les matchs joués à
                            // l'instant → deux prévisions différentes pour le même match. Même modèle, même
                            // photo dans le temps : la référence reste le pronostic gelé avant match.
                            let pHv = null, pAv = null, absNv = null, pFv = null;
                            try {
                                const gkF = seasonHasPoules(activeSeason) ? (target.poule || 'B').toUpperCase() : '';
                                const fcF = getForecast(activeSeason);
                                const grpF = fcF && fcF.groups ? fcF.groups[gkF] : null;
                                pFv = grpF && grpF.preds ? grpF.preds.find(x => x.match && (x.match.id === target.id || (x.match.date === target.date && x.match.homeTeam === target.homeTeam && x.match.awayTeam === target.awayTeam))) : null;
                                if (pFv) { pHv = Number(pFv.pHomeWin) || 0; pAv = Number(pFv.pAwayWin) || 0; lamH = Number(pFv.lamH) || 0; lamA = Number(pFv.lamA) || 0; absNv = pFv.absN != null ? pFv.absN : null; }
                            } catch (e) {}
                            // Buts attendus / +5,5 / BTTS : estimations AVANT-match (données d'avant la rencontre),
                            // seulement si la prédiction gelée n'en contient pas déjà.
                            let lamH = null, lamA = null;
                            if (lamH == null) try {
                                const t0F = new Date(target.date).getTime();
                                const inPouleF = seasonHasPoules(activeSeason) ? (x) => (x.poule || 'B').toUpperCase() === (target.poule || 'B').toUpperCase() : () => true;
                                const priorF = (allMatches || []).filter(x => x && x.season === activeSeason && (!x.type || x.type === 'Saison') && isMatchFinished(x) && new Date(x.date).getTime() < t0F && inPouleF(x));
                                if (priorF.length >= 3) { const pF2 = predictMatch(buildPoolModel(priorF), target.homeTeam, target.awayTeam, t0F); lamH = pF2.lamH; lamA = pF2.lamA; if (pHv == null) { pHv = pF2.pHomeWin || 0; pAv = pF2.pAwayWin || 0; } absNv = pF2.absN != null ? pF2.absN : null; }
                            } catch (e) {}
                            // Repli final (modèle complet à jour) si l'approche avant-match n'a rien donné
                            if (pHv == null) { const pFb = predictMatch(buildPoolModel(played), target.homeTeam, target.awayTeam, new Date(target.date).getTime()); pHv = pFb.pHomeWin || 0; pAv = pFb.pAwayWin || 0; lamH = lamH == null ? pFb.lamH : lamH; lamA = lamA == null ? pFb.lamA : lamA; absNv = pFb.absN != null ? pFb.absN : null; }
                            const p = { pHomeWin: pHv, pAwayWin: pAv, lamH: lamH || 0, lamA: lamA || 0, absN: absNv };
                            // v2.33d : « Score le + probable » aligné sur le calendrier. On prend l'expScore du prono
                            // GELÉ (même source que le badge 🔮), sinon celui des replis avant-match, sinon on retombe
                            // sur les buts attendus arrondis (l'ancien affichage, qui divergeait du calendrier).
                            let expSv = null, expDrV = false, expWnV = null;
                            if (pFv && pFv.expScore) { expSv = pFv.expScore; expDrV = !!pFv.expDraw; expWnV = pFv.expWinner || null; }
                            else try { const pv2 = predictMatch(buildPoolModel(played), target.homeTeam, target.awayTeam, new Date(target.date).getTime()); expSv = pv2.expScore; expDrV = !!pv2.expDraw; expWnV = pv2.expWinner; } catch (e2) {}
                            // v2.43 : jamais de score à égalité — le vainqueur prédit reçoit le but de la victoire (a.p.)
                            if (expSv && expDrV && expSv[0] === expSv[1]) { if (expWnV === 'A') expSv = [expSv[0], expSv[1] + 1]; else expSv = [expSv[0] + 1, expSv[1]]; }
                            vExpS = expSv; vExpDr = expDrV; vTarget = target; // v2.53 : la rencontre type reste cohérente avec ce verdict
                            const fc = getForecast(activeSeason);
                            const rel = (fc && fc.reliability != null) ? Math.round(fc.reliability * 100) : null;
                            const pH = Math.round((p.pHomeWin || 0) * 100), pAw = Math.round((p.pAwayWin || 0) * 100);
                            const pN = Math.max(0, 100 - pH - pAw);
                            const fav = pH >= pAw;
                            const lamT = (p.lamH || 0) + (p.lamA || 0);
                            let over = '—', btts = '—';
                            if (lamT > 0.2) {
                                let cum = 0; for (let k = 0; k <= 5; k++) cum += poissonPmf(lamT, k);
                                over = Math.round((1 - cum) * 100) + ' %';
                                btts = Math.round((1 - Math.exp(-(p.lamH || 0))) * (1 - Math.exp(-(p.lamA || 0))) * 100) + ' %';
                            }
                            verdictHtml = sec('🔮', 'Verdict du modèle — ' + (upNext ? 'prochaine confrontation (le ' + String(target.date || '').slice(5, 10) + ')' : 'dernière confrontation'), `
                                <div class="flex items-center justify-between text-xs font-bold mb-1"><span class="${fav ? 'text-emerald-400' : 'text-gray-300'} truncate">${xmlEsc(target.homeTeam || '')}</span><span class="text-gray-500 shrink-0 px-2">${pN} % de nul</span><span class="${!fav ? 'text-emerald-400' : 'text-gray-300'} truncate text-right">${xmlEsc(target.awayTeam || '')}</span></div>
                                <div class="flex h-4 rounded-full overflow-hidden mb-3 text-[9px] font-black">
                                    <div class="bg-emerald-500 flex items-center justify-center" style="width:${pH}%">${pH >= 15 ? pH + '%' : ''}</div>
                                    <div class="bg-gray-600 flex items-center justify-center" style="width:${pN}%"></div>
                                    <div class="bg-red-400 text-gray-900 flex items-center justify-center" style="width:${pAw}%">${pAw >= 15 ? pAw + '%' : ''}</div>
                                </div>
                                <div class="grid grid-cols-2 md:grid-cols-4 gap-2 text-center text-xs">
                                    <div class="bg-white/5 rounded-lg py-2"><div class="text-[9px] text-gray-400 uppercase">Vainqueur le + probable</div><div class="font-black ${fav ? 'text-emerald-400' : 'text-red-300'} truncate">${xmlEsc(fav ? (target.homeTeam || '') : (target.awayTeam || ''))} ${Math.max(pH, pAw)} %</div></div>
                                    <div class="bg-white/5 rounded-lg py-2"><div class="text-[9px] text-gray-400 uppercase">Score le + probable</div><div class="font-black tabular-nums">${(expSv && expSv[0] != null) ? `${expSv[0]}–${expSv[1]}${expDrV ? ' <span class="text-[9px] text-gray-400 font-bold">ap</span>' : ''}` : `${Math.round(p.lamH || 0)}–${Math.round(p.lamA || 0)}`}</div></div>
                                    <div class="bg-white/5 rounded-lg py-2"><div class="text-[9px] text-gray-400 uppercase">Buts attendus</div><div class="font-black tabular-nums">${lamT.toFixed(1).replace('.', ',')}</div></div>
                                    <div class="bg-white/5 rounded-lg py-2"><div class="text-[9px] text-gray-400 uppercase">Fiabilité (backtest)</div><div class="font-black">${rel != null ? rel + ' %' : '—'}</div></div>
                                </div>
                                <div class="mt-2 text-[11px] text-gray-400 text-center">+5,5 buts dans le match : <b class="text-white">${over}</b> · les deux marquent : <b class="text-white">${btts}</b>${p.absN ? ' · absents pris en compte : ' + p.absN : ''}</div>`);
                        }
                    }
                } catch (e) { verdictHtml = ''; }
                // ---- v2.50 : Tempes — météo de forme + « qui marque quand » (indicateur de lecture) ----
                let tempoHtml = '';
                try {
                    if (typeof thAggregate === 'function' && typeof thLoad === 'function') {
                        const reps9 = await thLoad();
                        const aggA9 = thAggregate(reps9, _vsNm(tA)), aggB9 = thAggregate(reps9, _vsNm(tB));
                        const lg9 = (typeof thLeague === 'function') ? thLeague(reps9) : null;
                        const pctRow = (ag, f) => { const s = thSum(ag.matches, 0, ag.n, f); return s.tot ? s.per.map(v => Math.round(v / s.tot * 100)) : null; };
                        const wA9 = (aggA9.n >= 2 && typeof thWeatherTxt === 'function') ? thWeatherTxt(aggA9, lg9) : null;
                        const wB9 = (aggB9.n >= 2 && typeof thWeatherTxt === 'function') ? thWeatherTxt(aggB9, lg9) : null;
                        const clash9 = (aggA9.n >= 2 && aggB9.n >= 2 && typeof thClash === 'function') ? thClash(aggA9, aggB9, tA, tB, lg9) : null;
                        const typA9 = (aggA9.n >= 2 && typeof thTypical === 'function') ? thTypical(aggA9, reps9, _vsNm(tA)) : null;
                        const typB9 = (aggB9.n >= 2 && typeof thTypical === 'function') ? thTypical(aggB9, reps9, _vsNm(tB)) : null;
                        const spk9 = (typeof thScorersPack === 'function') ? await thScorersPack(tA, tB) : null; // v2.54
                        const tlDots9 = (typ) => typ ? typ.evs.map(e9 => { const l9 = Math.min(99.2, Math.max(0, e9.t / 3600 * 100)); return e9.ty === 'BUT' ? '<div class="absolute w-2.5 h-2.5 rounded-full" style="left:' + l9 + '%;top:calc(50% - 5px);background:' + (e9.side === 'H' ? '#34d399' : '#fca5a5') + '"></div>' : '<div class="absolute w-2 h-2 rotate-45" style="left:' + l9 + '%;top:calc(50% - 4px);background:#f59e0b"></div>'; }).join('') : '';
                        const lgRow = (lg9 && lg9.tot) ? lg9.per.map(v => Math.round(v / lg9.tot * 100)) : null;
                        const cell9 = (v, i) => { const hot = lgRow && i < 3 && v != null && v >= lgRow[i] + 6; return '<td class="px-1 py-0.5 text-center font-black ' + (hot ? 'text-amber-400' : 'text-gray-200') + '">' + (v == null ? '—' : v + ' %') + '</td>'; };
                        const tbl9 = [];
                        [['Marque', pctRow(aggA9, 'gf'), pctRow(aggB9, 'gf')], ['Encaisse', pctRow(aggA9, 'ga'), pctRow(aggB9, 'ga')]].forEach(rr9 => {
                            tbl9.push('<tr><td class="text-left px-1 text-[11px] text-gray-300">' + rr9[0] + ' — ' + xmlEsc(tA) + '</td>' + [0, 1, 2, 3].map(i => cell9(rr9[1] ? rr9[1][i] : null, i)).join('') + '</tr>');
                            tbl9.push('<tr><td class="text-left px-1 text-[11px] text-gray-300">' + rr9[0] + ' — ' + xmlEsc(tB) + '</td>' + [0, 1, 2, 3].map(i => cell9(rr9[2] ? rr9[2][i] : null, i)).join('') + '</tr>');
                        });
                        if (lgRow) tbl9.push('<tr><td class="text-left px-1 text-[11px] text-gray-400">Ligue entière</td>' + lgRow.map(v => '<td class="px-1 py-0.5 text-center text-gray-400">' + v + ' %</td>').join('') + '</tr>');
                        tempoHtml = sec('⏱️', 'Tempes — météo de forme et « qui marque quand »',
                            (wA9 || wB9 ? '<div class="flex flex-wrap gap-2 mb-3 text-xs font-bold">'
                                + (wA9 ? '<span class="bg-white/5 rounded-lg px-2 py-1">' + wA9.emoji + ' ' + xmlEsc(tA) + ' : ' + wA9.label + '</span>' : '')
                                + (wB9 ? '<span class="bg-white/5 rounded-lg px-2 py-1">' + wB9.emoji + ' ' + xmlEsc(tB) + ' : ' + wB9.label + '</span>' : '')
                                + '</div>' : '')
                            + ((aggA9.n >= 2 || aggB9.n >= 2)
                                ? '<table class="w-full text-xs mb-2"><thead><tr><th class="text-left text-[10px] uppercase text-gray-400 px-1">Buts</th><th class="text-[10px] uppercase text-gray-400">T1</th><th class="text-[10px] uppercase text-gray-400">T2</th><th class="text-[10px] uppercase text-gray-400">T3</th><th class="text-[10px] uppercase text-gray-400">Prol.</th></tr></thead><tbody>' + tbl9.join('') + '</tbody></table>'
                                : '<div class="text-xs text-gray-400 italic mb-2">Pas encore assez de déroulés archivés pour ces équipes.</div>')
                            + (clash9 ? clash9.lines.map(s9 => '<div class="text-xs text-gray-200 mb-1">• ' + xmlEsc(s9) + '</div>').join('') : '')
                            + (() => { // v2.53 : LA RENCONTRE TYPE croisée, cohérente avec le verdict du modèle
                                const useV = !!(vTarget && vExpS);
                                if (!useV && !(aggA9.n >= 2 && aggB9.n >= 2)) return '';
                                const hNm = useV ? vTarget.homeTeam : tA, aNm = useV ? vTarget.awayTeam : tB;
                                const tAisH = normalize(hNm) === normalize(tA);
                                const shareH = clash9 ? (tAisH ? clash9.shareA : clash9.shareB) : null;
                                const shareO = clash9 ? (tAisH ? clash9.shareB : clash9.shareA) : null;
                                const gfA9 = aggA9.n ? thSum(aggA9.matches, 0, aggA9.n, 'gf').tot / aggA9.n : 0;
                                const gaA9 = aggA9.n ? thSum(aggA9.matches, 0, aggA9.n, 'ga').tot / aggA9.n : 0;
                                const gfB9 = aggB9.n ? thSum(aggB9.matches, 0, aggB9.n, 'gf').tot / aggB9.n : 0;
                                const gaB9 = aggB9.n ? thSum(aggB9.matches, 0, aggB9.n, 'ga').tot / aggB9.n : 0;
                                const eH9 = useV ? vExpS[0] : Math.round((gfA9 + gaB9) / 2); // attaque de l'un contre défense de l'autre
                                const eO9 = useV ? vExpS[1] : Math.round((gfB9 + gaA9) / 2);
                                if (eH9 + eO9 <= 0) return '';
                                const dist9 = (tot, sh) => {
                                    if (!sh || !sh.length) { const b9 = Math.floor(tot / 3), r9 = tot - 3 * b9; return [b9 + (r9 > 0 ? 1 : 0), b9 + (r9 > 1 ? 1 : 0), b9, 0]; }
                                    const raw9 = [0, 1, 2, 3].map(i => tot * (Number(sh[i]) || 0));
                                    const fl9 = raw9.map(Math.floor);
                                    const rest9 = tot - fl9.reduce((a, b) => a + b, 0);
                                    [0, 1, 2, 3].sort((a, b) => (raw9[b] - fl9[b]) - (raw9[a] - fl9[a])).slice(0, Math.max(0, Math.min(4, rest9))).forEach(i => fl9[i]++);
                                    return fl9;
                                };
                                const isAp15 = useV && vExpDr;
                                const winH15 = isAp15 && eH9 > eO9, winO15 = isAp15 && eO9 > eH9;
                                let pH15, pO15;
                                if (isAp15) { // nul prédit : le but de la victoire a.p. tombe en prolongation
                                    pH15 = dist9(eH9 - (winH15 ? 1 : 0), shareH); pO15 = dist9(eO9 - (winO15 ? 1 : 0), shareO);
                                    if (winH15) pH15[3] = 1; else pO15[3] = 1;
                                } else { pH15 = dist9(eH9, shareH); pO15 = dist9(eO9, shareO); }
                                const scH15 = (tAisH ? typA9 : typB9), scO15 = (tAisH ? typB9 : typA9);
                                const penAvg15 = (ag) => { const o9 = [0, 0, 0, 0]; if (ag && ag.matches && ag.n) { ag.matches.forEach(r9 => { (r9.pm || []).forEach((v9, i9) => { o9[i9] += Number(v9) || 0; }); }); for (let i9 = 0; i9 < 4; i9++) o9[i9] /= ag.n; } return o9; };
                                const paH15 = penAvg15(tAisH ? aggA9 : aggB9), paO15 = penAvg15(tAisH ? aggB9 : aggA9);
                                const ev15 = [];
                                let cH15 = 0, cO15 = 0;
                                for (let p9 = 0; p9 < 4; p9++) {
                                    for (let i9 = 0; i9 < pH15[p9]; i9++) { const t9 = Math.min(p9 === 3 ? 3850 : p9 * 1200 + 1195, p9 * 1200 + Math.round((i9 + 1) * 1200 / (pH15[p9] + 1))); ev15.push({ t: t9, home: true, who: cH15++ === 0 && scH15 && scH15.scorer ? scH15.scorer : '' }); }
                                    for (let i9 = 0; i9 < pO15[p9]; i9++) { const t9 = Math.min(p9 === 3 ? 3870 : p9 * 1200 + 1197, p9 * 1200 + Math.round((i9 + 1) * 1200 / (pO15[p9] + 1)) + 40); ev15.push({ t: t9, home: false, who: cO15++ === 0 && scO15 && scO15.scorer ? scO15.scorer : '' }); }
                                }
                                for (let p9 = 0; p9 < 4; p9++) {
                                    for (let i9 = 0; i9 < Math.min(3, Math.round(paH15[p9])); i9++) ev15.push({ t: p9 === 3 ? 3660 + i9 * 60 : p9 * 1200 + 600 + i9 * 120, pen: true });
                                    for (let i9 = 0; i9 < Math.min(3, Math.round(paO15[p9])); i9++) ev15.push({ t: p9 === 3 ? 3690 + i9 * 60 : p9 * 1200 + 660 + i9 * 120, pen: true });
                                }
                                ev15.sort((a, b) => a.t - b.t);
                                for (let i9 = 1; i9 < ev15.length; i9++) if (ev15[i9].t - ev15[i9 - 1].t < 40) ev15[i9].t = Math.min(3880, ev15[i9 - 1].t + 40);
                                const dots15 = ev15.map(e9 => {
                                    const l9 = Math.min(99.2, Math.max(0, e9.t / 3840 * 100));
                                    if (e9.pen) return '<div class="absolute w-2 h-2 rotate-45" style="left:' + l9 + '%;top:calc(50% - 4px);background:#f59e0b" title="Pénalité — minute ' + Math.floor(e9.t / 60) + '"></div>';
                                    return '<div class="absolute w-2.5 h-2.5 rounded-full" style="left:' + l9 + '%;top:' + (e9.home ? 'calc(22% - 5px)' : 'calc(78% - 5px)') + ';background:' + (e9.home ? '#34d399' : '#fca5a5') + '" title="' + xmlEsc((e9.home ? 'But ' + hNm : 'But ' + aNm) + ' — minute ' + Math.floor(e9.t / 60) + (e9.who ? ' · ' + e9.who : '')) + '"></div>';
                                }).join('');
                                return '<div class="mt-3 pt-3 border-t border-white/10">'
                                    + '<div class="text-[10px] uppercase font-black tracking-widest text-gray-400 mb-2">🎭 La rencontre type — HYPOTHÉTIQUE ' + (useV ? '(cohérente avec le verdict)' : '(moyennes croisées)') + '</div>'
                                    + '<div class="flex items-center gap-3 mb-2"><span class="text-xl font-black tabular-nums">' + eH9 + ' – ' + eO9 + (isAp15 ? ' ap' : '') + '</span>'
                                    + '<span class="text-[10px] text-gray-400">' + xmlEsc(hNm) + ' vs ' + xmlEsc(aNm) + (useV ? ' · score identique à la prédiction du modèle' : ' · attaque de l\'un contre défense de l\'autre') + '</span></div>'
                                    + '<div class="relative h-14 bg-white/5 rounded-lg mb-1">'
                                    + '<div class="absolute left-[23%] top-0 bottom-0 border-l border-dashed border-white/10"></div><div class="absolute left-[45%] top-0 bottom-0 border-l border-dashed border-white/10"></div><div class="absolute left-[67%] top-0 bottom-0 border-l border-dashed border-white/10"></div><div class="absolute left-[80%] top-0 bottom-0 border-l border-dashed border-white/10"></div>'
                                    + '<div class="absolute top-[22%] left-0 right-0 border-t border-white/10"></div><div class="absolute top-[78%] left-0 right-0 border-t border-white/10"></div>'
                                    + dots15 + '</div>'
                                    + '<div class="flex justify-between text-[9px] text-gray-500 mb-1"><span>0’</span><span>20’</span><span>40’</span><span>60’</span><span>ap</span></div>'
                                    + '<p class="text-[10px] text-gray-500">🟢 buts ' + xmlEsc(hNm) + ' (couloir du haut) · 🔴 buts ' + xmlEsc(aNm) + ' (couloir du bas) · ◆ pénalités (au centre)'
                                    + (scH15 && scH15.shots ? ' · ≈ ' + scH15.shots + ' tirs cadrés (' + xmlEsc(hNm) + ') / ' + scO15.shots + ' (' + xmlEsc(aNm) + ')' : '')
                                    + (scH15 && scH15.scorer ? ' · ' + xmlEsc(hNm) + ' : <b>' + xmlEsc(scH15.scorer) + '</b>' : '')
                                    + (scO15 && scO15.scorer ? ' · ' + xmlEsc(aNm) + ' : <b>' + xmlEsc(scO15.scorer) + '</b>' : '') + '</p></div>';
                            })()
                            + (spk9 && (spk9.A.press.length || spk9.B.press.length) ? '<div class="mt-3 pt-3 border-t border-white/10">'
                                + '<div class="text-[10px] uppercase font-black tracking-widest text-gray-400 mb-2">🎯 Buteurs pressentis — et déjà vus en face-à-face</div>'
                                + '<div class="grid grid-cols-1 md:grid-cols-2 gap-2">'
                                + '<div class="bg-white/5 rounded-lg p-2"><div class="font-black text-sky-300 text-[11px] mb-1 truncate">' + xmlEsc(tA) + '</div>'
                                + (spk9.A.press.map(p9 => '<div class="text-[11px] text-gray-200">• ' + xmlEsc(p9.name) + ' — ' + p9.goals + ' but' + (p9.goals > 1 ? 's' : '') + (p9.mvp ? ' <span class="text-amber-300">⭐ ' + p9.mvp + ' joueur du match</span>' : '') + '</div>').join(''))
                                + (spk9.A.past.length ? '<div class="text-[10px] text-gray-500 mt-1">Face-à-face : ' + spk9.A.past.map(p9 => xmlEsc(p9.name) + ' (' + p9.goals + ')').join(', ') + '</div>' : '')
                                + '</div>'
                                + '<div class="bg-white/5 rounded-lg p-2"><div class="font-black text-red-300 text-[11px] mb-1 truncate">' + xmlEsc(tB) + '</div>'
                                + (spk9.B.press.map(p9 => '<div class="text-[11px] text-gray-200">• ' + xmlEsc(p9.name) + ' — ' + p9.goals + ' but' + (p9.goals > 1 ? 's' : '') + (p9.mvp ? ' <span class="text-amber-300">⭐ ' + p9.mvp + ' joueur du match</span>' : '') + '</div>').join(''))
                                + (spk9.B.past.length ? '<div class="text-[10px] text-gray-500 mt-1">Face-à-face : ' + spk9.B.past.map(p9 => xmlEsc(p9.name) + ' (' + p9.goals + ')').join(', ') + '</div>' : '')
                                + '</div></div>'
                                + '<div class="text-[10px] text-gray-500 mt-1">Buts crédités depuis les déroulés archivés de la saison (csc exclus) · ⭐ = élu joueur du match · indicatif.</div>' : '')
                            + '<div class="text-[10px] text-gray-500 mt-1">Indicateur de lecture (déroulés archivés) — ça ne change pas le calcul du modèle.</div>');
                    }
                } catch (e) { tempoHtml = ''; }
                // ---- Assemblage ----
                box.innerHTML = `
                    <div class="flex items-center justify-between mb-4 flex-wrap gap-1">
                        <div class="text-[10px] uppercase font-black tracking-[0.25em] text-gray-400">🥊 Le Dossier VS</div>
                        <div class="text-[10px] text-gray-500">${h2h.length} confrontation(s) en base · ${nRep} déroulé(s) archivé(s) cette saison</div>
                    </div>
                    <div class="space-y-4">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">${h2hHtml}${sec('🎯', 'Tirs & buts par tier', tiersHtml)}</div>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">${formeCard(tA, fA)}${formeCard(tB, fB)}</div>
                        ${tempoHtml}
                        ${pmHtml}
                        ${verdictHtml}
                        ${oppHtml}
                        ${plyHtml}
                        ${gkDuelHtml}
                    </div>
                    <div class="mt-3 text-[10px] text-gray-500 text-center">Le dossier VS se remet à jour à chaque changement d'équipe ou de période, uniquement avec les données déjà en base (calendrier, déroulés archivés, modèle Poisson). Aucune donnée supplémentaire à charger.</div>`;
            } catch (e) {}
        }
