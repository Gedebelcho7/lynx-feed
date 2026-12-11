// ===== CARTES PARTAGEABLES (PNG 1200×630, aucune image externe) =====
        // Carte résultat (makeResultCard) puis carte stats de saison (makeStatsCard, à la fin). Extrait d'origine ;
        // à l'origine, makeStatsCard se trouvait après le quiz/ADN : déplacé ici pour regrouper les deux cartes.
        // --- Carte résultat partageable (canvas 1200x630, aucune image externe) ---
        async function makeResultCard() {
            const prev = document.getElementById('result-card-preview');
            if (prev) { prev.classList.remove('hidden'); prev.innerHTML = '<div class="text-xs text-gray-400">Génération…</div>'; }
            const ms = (allMatches || []).filter(m => m && m.season === activeSeason && (!m.type || m.type === 'Saison') && isMatchFinished(m) && m.scoreHome != null && (normalize(m.homeTeam).includes('valence') || normalize(m.awayTeam).includes('valence'))).sort((a, b) => new Date(b.date) - new Date(a.date));
            const m = ms[0];
            if (!m) { if (prev) prev.innerHTML = '<div class="text-xs text-orange-500">Aucun match joué avec un score.</div>'; return; }
            let rep = null;
            try { rep = (await dbFetchCol('live-reports')).map(d => ({ ...d.data, _id: d.id })).find(r => r._id === m.id) || null; } catch (e) {}
            const isH = normalize(m.homeTeam).includes('valence');
            const lxS = Number(isH ? m.scoreHome : m.scoreAway), opS = Number(isH ? m.scoreAway : m.scoreHome);
            const opName = isH ? m.awayTeam : m.homeTeam;
            const c = document.createElement('canvas'); c.width = 1200; c.height = 630;
            const x = c.getContext('2d');
            const grd = x.createLinearGradient(0, 0, 0, 630); grd.addColorStop(0, '#101828'); grd.addColorStop(1, '#1b2740');
            x.fillStyle = grd; x.fillRect(0, 0, 1200, 630);
            x.fillStyle = '#D90429'; x.fillRect(0, 0, 1200, 10);
            x.textAlign = 'center';
            x.fillStyle = '#9aa7bd'; x.font = 'bold 24px Arial';
            x.fillText((rep && rep.phase ? String(rep.phase).toUpperCase() : 'MATCH') + (m.isProl ? '  •  APRÈS PROLONGATION' : ''), 600, 80);
            x.fillStyle = '#ffffff'; x.font = 'bold 36px Arial'; x.fillText('LYNX DE VALENCE', 600, 132);
            x.font = 'bold 44px Arial';
            x.fillText('LYNX', 280, 250); x.fillText(String(opName).toUpperCase().slice(0, 24), 920, 250);
            x.font = 'bold 130px Arial';
            x.fillStyle = lxS > opS ? '#D90429' : '#ffffff';
            x.fillText(lxS + '  -  ' + opS, 600, 385);
            x.fillStyle = '#ffffff';
            if (rep && Array.isArray(rep.perT) && rep.perT.length) {
                const pp = (v) => { const a2 = perPair2(v); return isH ? a2[0] + '-' + a2[1] : a2[1] + '-' + a2[0]; };
                x.font = 'bold 26px Arial'; x.fillStyle = '#9aa7bd';
                x.fillText('T1 ' + pp(rep.perT[0]) + '   T2 ' + pp(rep.perT[1]) + (rep.perT[2] ? '   T3 ' + pp(rep.perT[2]) : ''), 600, 445);
            }
            if (rep) {
                const cnt = {};
                (rep.events || []).forEach(e => { if (e && e.ty === 'BUT' && e.who) { let sd = e.side === 'A' ? 'A' : 'H'; if (/\bcsc\b/i.test(String(e.who))) sd = sd === 'H' ? 'A' : 'H'; if (sd === (isH ? 'H' : 'A')) { const n = parseScorer(e.who).g; if (n) cnt[n] = (cnt[n] || 0) + 1; } } });
                const top = Object.keys(cnt).sort((a2, b2) => cnt[b2] - cnt[a2]).slice(0, 3).map(n => n + (cnt[n] > 1 ? ' ×' + cnt[n] : ''));
                if (top.length) { x.font = 'bold 26px Arial'; x.fillStyle = '#e5e9f0'; x.fillText('🏒 ' + top.join('  •  '), 600, 505); }
            }
            x.font = '22px Arial'; x.fillStyle = '#9aa7bd';
            x.fillText(new Date(m.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), 600, 565);
            x.font = 'bold 20px Arial'; x.fillStyle = '#D90429'; x.fillText('🦌 LYNX DE VALENCE — HOCKEY SUR GLACE', 600, 608);
            const url = c.toDataURL('image/png');
            if (prev) prev.innerHTML = '<img src="' + url + '" alt="Carte résultat" class="w-full rounded-xl shadow-lg mb-2"><a href="' + url + '" download="resultat-lynx.png" class="block w-full py-2 bg-lynx-red text-white rounded-xl text-sm font-bold text-center">⬇️ Télécharger le PNG</a><div id="result-card-clip" class="text-[10px] text-gray-400 mt-1"></div>';
            try {
                c.toBlob(async (blob) => {
                    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); const s = document.getElementById('result-card-clip'); if (s) s.textContent = '✅ Image aussi copiée dans le presse-papiers'; } catch (e) {}
                });
            } catch (e) {}
        }

        // 4) Carte « stats de saison » partageable (PNG 1200×630, sans image externe)
        async function makeStatsCard() {
            let S; try { S = await seasonLiveStats(); } catch (e) { return; }
            const L = S.lx;
            if (!L) { appAlert("Stats de saison indisponibles pour l\'instant."); return; }
            const cv = document.createElement("canvas"); cv.width = 1200; cv.height = 630;
            const ctx = cv.getContext("2d");
            const g = ctx.createLinearGradient(0, 0, 1200, 630);
            g.addColorStop(0, "#0f172a"); g.addColorStop(1, "#1e293b");
            ctx.fillStyle = g; ctx.fillRect(0, 0, 1200, 630);
            ctx.fillStyle = "#D90429"; ctx.fillRect(0, 0, 1200, 10);
            ctx.fillStyle = "#94a3b8"; ctx.font = "bold 26px sans-serif"; ctx.textAlign = "center";
            ctx.fillText("LYNX DE VALENCE — SAISON " + String(activeSeason || "").replace("-", "/"), 600, 80);
            const pp = L.ppOcc ? Math.round(L.supG / L.ppOcc * 100) + "%" : "—";
            const pk = L.penN ? Math.round((1 - L.infGa / L.penN) * 100) + "%" : "—";
            const cells = [
                ["Points", String(L.pts)], ["Bilan", L.w + "-" + L.l + ((L.wot || L.lot) ? " (" + (L.wot || 0) + "pp/" + (L.lot || 0) + "po)" : "")],
                ["Buts", L.gf + " / " + L.ga], ["Supériorité", pp], ["Infériorité", pk],
                ["1er but", pctOrDash(L.fbW, L.fbN)], ["Matchs serrés", String(L.closeN || 0)], ["Tirs/match", L.shotsN ? (L.shotsF / L.shotsN).toFixed(1) : "—"]
            ];
            cells.forEach((c, i) => {
                const x = 90 + (i % 4) * 260, y = 150 + Math.floor(i / 4) * 190;
                ctx.fillStyle = "#334155"; ctx.beginPath();
                if (ctx.roundRect) ctx.roundRect(x, y, 220, 140, 16); else ctx.rect(x, y, 220, 140);
                ctx.fill();
                ctx.fillStyle = "#cbd5e1"; ctx.font = "bold 20px sans-serif"; ctx.fillText(c[0].toUpperCase(), x + 110, y + 46);
                ctx.fillStyle = "#ffffff"; ctx.font = "bold 44px sans-serif"; ctx.fillText(c[1], x + 110, y + 104);
            });
            ctx.fillStyle = "#64748b"; ctx.font = "16px sans-serif";
            ctx.fillText("Stats calculées depuis les déroulés archivés — Lynx Data Hub", 600, 600);
            const url = cv.toDataURL("image/png");
            const prev = document.getElementById("stats-card-preview");
            if (prev) { prev.classList.remove("hidden"); prev.innerHTML = `<img src="${url}" alt="Carte stats de saison" class="w-full rounded-xl shadow-lg">`; }
            try { const a = document.createElement("a"); a.href = url; a.download = "lynx-stats-saison.png"; a.click(); } catch (e) {}
        }

        // ==================== v2.28 : DOSSIERS AVANT-MATCH & APRÈS-MATCH (images partageables) ====================
        // Deux grandes images verticales générées en local, hauteur ajustée au contenu.
        // Données 100 % en base : calendrier, classement recalculé depuis les matchs, stats live de saison
        // (déroulés archivés), top pointeurs/buteurs de la saison (leaguePlayers), gardiens (leagueGoalies),
        // modèle Poisson. Logos réels quand le navigateur les autorise ; blason Lynx dessiné sinon.
        const VC_W = 1200;
        const _vcLogoCache = {};
        // 2 tentatives : chargement direct, puis relais images.weserv.nl (qui autorise le partage) pour
        // les serveurs qui refusent le CORS (c'est le cas de leslynx.com pour le logo officiel des Lynx).
        const vcLogo = (team) => new Promise((resolve) => {
            const n = normalize(team);
            if (_vcLogoCache[n] !== undefined) return resolve(_vcLogoCache[n]);
            let url = '';
            try { url = getLogo(team) || ''; } catch (e) { url = ''; }
            if (url && /^data:image/.test(url)) { // v2.53 : logos en data: (Firestore logos/main) — pas de fetch ni de CORS
                const imD = new Image();
                imD.onload = () => { _vcLogoCache[n] = imD; resolve(imD); };
                imD.onerror = () => { _vcLogoCache[n] = null; resolve(null); };
                imD.src = url;
                return;
            }
            if (!url || !/^https?:/.test(url)) { _vcLogoCache[n] = null; return resolve(null); }
            const done = (v) => { _vcLogoCache[n] = v; resolve(v); };
            const tryLoad = (src, ok, ko) => {
                try {
                    const ctl = new AbortController();
                    const tm = setTimeout(() => { try { ctl.abort(); } catch (e) {} }, 4500);
                    fetch(src, { signal: ctl.signal, mode: 'cors' }).then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.blob(); }).then(b => {
                        clearTimeout(tm);
                        const im = new Image();
                        im.onload = () => ok(im); im.onerror = () => ko();
                        im.src = URL.createObjectURL(b);
                    }).catch(() => { clearTimeout(tm); ko(); });
                } catch (e) { ko(); }
            };
            tryLoad(url, done, () => tryLoad('https://images.weserv.nl/?url=' + encodeURIComponent(url.replace(/^https?:\/\//, '')) + '&w=400', done, () => done(null)));
        });
        const rr = (ctx, x, y, w, h, r) => { if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); };
        const vcCtx = (cv) => { const ctx = cv.getContext('2d'); ctx.font = '16px Inter, sans-serif'; return ctx; };
        const vcBg = (ctx, H) => {
            const g = ctx.createLinearGradient(0, 0, VC_W, H);
            g.addColorStop(0, '#0B1220'); g.addColorStop(0.55, '#101826'); g.addColorStop(1, '#1a0b10');
            ctx.fillStyle = g; ctx.fillRect(0, 0, VC_W, H);
            const r1 = ctx.createRadialGradient(150, 120, 20, 150, 120, 720);
            r1.addColorStop(0, 'rgba(217,4,41,0.22)'); r1.addColorStop(1, 'rgba(217,4,41,0)');
            ctx.fillStyle = r1; ctx.fillRect(0, 0, VC_W, H);
            const r2 = ctx.createRadialGradient(VC_W - 150, H - 130, 20, VC_W - 150, H - 130, 720);
            r2.addColorStop(0, 'rgba(59,130,246,0.13)'); r2.addColorStop(1, 'rgba(59,130,246,0)');
            ctx.fillStyle = r2; ctx.fillRect(0, 0, VC_W, H);
            ctx.save(); ctx.globalAlpha = 0.045; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 24;
            for (let x0 = -H; x0 < VC_W + H; x0 += 130) { ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x0 + H, H); ctx.stroke(); }
            ctx.restore();
            // vignette : bords légèrement assombris pour faire ressortir le contenu
            const vg = ctx.createRadialGradient(VC_W / 2, H / 2, H * 0.35, VC_W / 2, H / 2, H * 0.85);
            vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.38)');
            ctx.fillStyle = vg; ctx.fillRect(0, 0, VC_W, H);
            ctx.fillStyle = '#D90429'; ctx.fillRect(0, 0, VC_W, 10); ctx.fillRect(0, H - 10, VC_W, 10);
        };
        const vcRender = async (build) => {
            const tmp = document.createElement('canvas'); tmp.width = VC_W; tmp.height = 6400; // v2.55 : 4200 → 6400, l'image avait grandi (essentiel + rencontre type + buteurs) et était coupée en silence
            const ctx = tmp.getContext('2d');
            const yEnd = await build(ctx);
            const H = Math.max(1000, Math.min(6400, Math.round(yEnd + 60)));
            const cv = document.createElement('canvas'); cv.width = VC_W; cv.height = H;
            const ctx2 = cv.getContext('2d');
            vcBg(ctx2, H);
            ctx2.drawImage(tmp, 0, 0);
            return cv;
        };
        const vcTxt = (ctx, s, x, y, size, color, weight, align, maxW) => {
            ctx.font = (weight || 400) + ' ' + size + 'px Inter, sans-serif'; ctx.fillStyle = color || '#F9FAFB';
            ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic';
            if (maxW) { let t = String(s); while (t.length > 1 && ctx.measureText(t).width > maxW) t = t.slice(0, -2) + '…'; s = t; }
            ctx.fillText(String(s), x, y);
        };
        const vcPanel = (ctx, y, h) => {
            ctx.beginPath(); rr(ctx, 50, y, VC_W - 100, h, 18);
            ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill();
            ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.09)'; ctx.stroke();
        };
        const vcEmblem = async (ctx, team, x, y, r) => {
            const img = await vcLogo(team);
            const isVal = /valence/i.test(String(team || ''));
            const ring = (w, c) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(); };
            if (img) {
                ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
                ctx.fillStyle = '#fff'; ctx.fillRect(x - r, y - r, r * 2, r * 2);
                const s = Math.min(img.width, img.height);
                ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, x - r, y - r, r * 2, r * 2);
                ctx.restore();
                ring(4, 'rgba(255,255,255,0.35)');
                return;
            }
            if (isVal) { // blason Lynx dessiné (le site officiel bloque le chargement direct)
                const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.2, x, y, r);
                g.addColorStop(0, '#E5384F'); g.addColorStop(1, '#8E0217');
                ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
                ring(4, 'rgba(255,255,255,0.9)'); ring(2, 'rgba(255,214,102,0.9)');
                ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                ctx.font = '900 ' + Math.round(r * 1.05) + 'px Inter, sans-serif'; ctx.fillStyle = '#fff';
                ctx.fillText('L', x, y - r * 0.06);
                ctx.font = '700 ' + Math.round(r * 0.2) + 'px Inter, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.85)';
                ctx.fillText('LYNX', x, y + r * 0.48);
                ctx.textBaseline = 'alphabetic';
                return;
            }
            ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = '#334155'; ctx.fill();
            ring(3, 'rgba(255,255,255,0.35)');
            vcTxt(ctx, String(team).slice(0, 3).toUpperCase(), x, y + r * 0.36, r * 0.9, '#fff', 900, 'center');
        };
        const vcSection = (ctx, y, icon, title) => {
            ctx.fillStyle = 'rgba(217,4,41,0.9)'; ctx.fillRect(60, y + 8, 4, 22);
            vcTxt(ctx, icon + '  ' + title, 76, y + 28, 19, '#F9FAFB', 900, 'left', VC_W - 200);
            return y + 52;
        };
        const vcBar = (ctx, x, y, w, h, ratio, color, label, val) => {
            ctx.beginPath(); rr(ctx, x, y, w, h, h / 2); ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fill();
            if (ratio > 0.01) { ctx.beginPath(); rr(ctx, x, y, Math.max(w * Math.min(ratio, 1), h), h, h / 2); ctx.fillStyle = color; ctx.fill(); }
            if (label) vcTxt(ctx, label, x + 14, y + h / 2 + 6, 14, 'rgba(255,255,255,0.92)', 700, 'left', w - 110);
            if (val !== undefined && val !== null) vcTxt(ctx, String(val), x + w - 14, y + h / 2 + 6, 15, '#fff', 900, 'right');
        };
        const vcSave = (cv, name, previewId) => {
            let data = '';
            try { data = cv.toDataURL('image/png'); } catch (e) { appAlert("L'image n'a pas pu être finalisée (sécurité du navigateur)."); return; }
            try { // téléchargement en blob (plus léger en mémoire sur téléphone), repli sur le dataURL
                cv.toBlob((b) => {
                    if (!b) { try { const a0 = document.createElement('a'); a0.href = data; a0.download = name; a0.click(); } catch (e2) {} return; }
                    const u = URL.createObjectURL(b);
                    const a = document.createElement('a'); a.href = u; a.download = name; a.click();
                    setTimeout(() => { try { URL.revokeObjectURL(u); } catch (e2) {} }, 8000);
                }, 'image/png');
            } catch (e) { try { const a = document.createElement('a'); a.href = data; a.download = name; a.click(); } catch (e2) {} }
            let prev = document.getElementById(previewId);
            if (!prev) { const host = document.getElementById(previewId === 'vs-recap-preview' ? 'btn-vs-recap' : 'btn-vs-preview'); if (host) { prev = document.createElement('div'); prev.id = previewId; prev.className = 'mt-3 hidden'; host.parentNode.insertBefore(prev, host.nextSibling); } }
            if (prev) { prev.classList.remove('hidden'); prev.innerHTML = '<img src="' + data + '" alt="' + name + '" class="w-full rounded-xl shadow-lg">'; }
            appAlert('Image générée : ' + name + ' (téléchargée et affichée juste en dessous).');
        };
        const vcStandings = (season) => {
            const rows = {};
            (allMatches || []).filter(x => x && x.season === season && isMatchFinished(x) && (!x.type || x.type === 'Saison')).forEach(x => {
                const h = rows[normalize(x.homeTeam)] = rows[normalize(x.homeTeam)] || { team: x.homeTeam, pts: 0, mj: 0, bp: 0, bc: 0, form: [] };
                const a = rows[normalize(x.awayTeam)] = rows[normalize(x.awayTeam)] || { team: x.awayTeam, pts: 0, mj: 0, bp: 0, bc: 0, form: [] };
                const s1 = Number(x.scoreHome) || 0, s2 = Number(x.scoreAway) || 0;
                h.mj++; a.mj++; h.bp += s1; h.bc += s2; a.bp += s2; a.bc += s1;
                if (s1 > s2) { h.pts += x.isProl ? 2 : 3; h.form.push(x.isProl ? 'Vp' : 'V'); a.pts += x.isProl ? 1 : 0; a.form.push(x.isProl ? 'Dp' : 'D'); }
                else if (s2 > s1) { a.pts += x.isProl ? 2 : 3; a.form.push(x.isProl ? 'Vp' : 'V'); h.pts += x.isProl ? 1 : 0; h.form.push(x.isProl ? 'Dp' : 'D'); }
                else { h.pts += 1; a.pts += 1; h.form.push('N'); a.form.push('N'); }
            });
            return Object.values(rows).sort((p, q) => q.pts - p.pts || (q.bp - q.bc) - (p.bp - p.bc) || q.bp - p.bp || String(p.team).localeCompare(String(q.team)));
        };
        const vcForme5 = (season, team) => (allMatches || []).filter(x => x && x.season === season && isMatchFinished(x) && (!x.type || x.type === 'Saison') && (normalize(x.homeTeam) === normalize(team) || normalize(x.awayTeam) === normalize(team))).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5).map(x => { const me = normalize(x.homeTeam) === normalize(team); const s = Number(me ? x.scoreHome : x.scoreAway) || 0, o = Number(me ? x.scoreAway : x.scoreHome) || 0; return s > o ? { l: x.isProl ? 'Vp' : 'V', c: x.isProl ? '#34D399' : '#10B981' } : (s < o ? { l: x.isProl ? 'Dp' : 'D', c: x.isProl ? '#FBBF24' : '#EF4444' } : { l: 'N', c: '#6B7280' }); });
        const vcDots = (ctx, x, y, season, team, rev) => {
            let f = vcForme5(season, team); if (rev) f = [...f].reverse();
            f.forEach((d, i) => { const xx = x + i * 40; ctx.beginPath(); ctx.arc(xx + 15, y, 15, 0, Math.PI * 2); ctx.fillStyle = d.c; ctx.fill(); vcTxt(ctx, d.l, xx + 15, y + 5, 12, '#fff', 900, 'center'); });
            if (!f.length) vcTxt(ctx, 'Pas de match joué', x, y + 5, 13, '#9CA3AF', 600);
        };
        const vcScen = (rank, tN, oppN) => {
            const pos = (dv, do_) => {
                const i0 = rank.findIndex(r => normalize(r.team) === tN);
                if (i0 < 0) return '-';
                const rows = rank.map(r => ({ p: (r.pts || 0) + (normalize(r.team) === tN ? dv : 0) + (normalize(r.team) === oppN ? do_ : 0) }));
                let p = 1;
                rows.forEach((r, i) => { if (i !== i0 && (r.p > rows[i0].p || (r.p === rows[i0].p && i < i0))) p++; });
                return p;
            };
            return { v: pos(3, 0), n: pos(1, 1), d: pos(0, 3) };
        };
        const vcTable = async (ctx, rank, y, season, spots) => {
            const N = Math.min(rank.length, 8);
            const lynxIdx = rank.findIndex(r => /valence/i.test(r.team));
            const show = [];
            for (let i = 0; i < N; i++) if (!show.includes(i)) show.push(i);
            if (lynxIdx >= 0 && lynxIdx >= N) show.push(lynxIdx);
            vcTxt(ctx, '#', 78, y, 13, '#6B7280', 800);
            vcTxt(ctx, 'ÉQUIPE', 152, y, 13, '#6B7280', 800);
            vcTxt(ctx, 'MJ', 640, y, 13, '#6B7280', 800, 'right');
            vcTxt(ctx, 'BP', 720, y, 13, '#6B7280', 800, 'right');
            vcTxt(ctx, 'BC', 790, y, 13, '#6B7280', 800, 'right');
            vcTxt(ctx, 'PTS', 880, y, 13, '#6B7280', 800, 'right');
            vcTxt(ctx, 'FORME', 1120, y, 13, '#6B7280', 800, 'right');
            y += 12;
            for (const i of show) {
                const r = rank[i];
                const isL = /valence/i.test(r.team);
                y += 38;
                if (isL) { ctx.beginPath(); rr(ctx, 64, y - 26, VC_W - 128, 34, 8); ctx.fillStyle = 'rgba(217,4,41,0.28)'; ctx.fill(); }
                if (i === spots) { ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(60, y - 9); ctx.lineTo(VC_W - 60, y - 9); ctx.stroke(); ctx.setLineDash([]); }
                const hot = i < spots;
                vcTxt(ctx, String(i + 1), 78, y, 15, hot ? '#34D399' : '#9CA3AF', 900);
                await vcEmblem(ctx, r.team, 116, y - 5, 13);
                vcTxt(ctx, r.team, 138, y, 15, isL ? '#F9FAFB' : '#D1D5DB', isL ? 900 : 600, 'left', 470);
                vcTxt(ctx, String(r.mj), 640, y, 14, '#D1D5DB', 600, 'right');
                vcTxt(ctx, String(r.bp), 720, y, 14, '#D1D5DB', 600, 'right');
                vcTxt(ctx, String(r.bc), 790, y, 14, '#D1D5DB', 600, 'right');
                vcTxt(ctx, String(r.pts), 880, y, 15, '#F9FAFB', 900, 'right');
                let fx = 1140;
                (r.form || []).slice(-5).reverse().forEach(f => {
                    const c = f[0] === 'V' ? (f === 'Vp' ? '#34D399' : '#10B981') : (f[0] === 'D' ? (f === 'Dp' ? '#FBBF24' : '#EF4444') : '#6B7280');
                    ctx.beginPath(); ctx.arc(fx, y - 5, 6, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill(); fx -= 18;
                });
            }
            return y + 10;
        };
        const fmt1 = (v) => (v == null || !isFinite(v)) ? '—' : v.toFixed(1).replace('.', ',');
        const fmtPct = (v) => (v == null || !isFinite(v)) ? '—' : Math.round(v) + ' %';
        const vcRanksRow = (ctx, y, lab, vH, vA, hotH, hotA) => {
            ctx.beginPath(); ctx.moveTo(600, y - 20); ctx.lineTo(600, y + 6); ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1; ctx.stroke();
            vcTxt(ctx, lab.toUpperCase(), 90, y, 12, '#6B7280', 800);
            vcTxt(ctx, vH, 566, y, 15, hotH ? '#93C5FD' : '#64748B', hotH ? 800 : 600, 'right', 440);
            vcTxt(ctx, vA, 634, y, 15, hotA ? '#FCA5A5' : '#64748B', hotA ? 800 : 600, 'left', 440);
            return y + 32;
        };
        // v2.49 : lecture des tempes (module « Tempes ») — indicateur de lecture, PAS dans le modèle Poisson
        const thPctOf = (ag, field) => {
            const s = thSum(ag.matches, 0, ag.n, field);
            return s.tot ? s.per.map(v => Math.round(v / s.tot * 100)) : null;
        };
        const thLgPct = (lg) => (lg && lg.tot) ? lg.per.map(v => Math.round(v / lg.tot * 100)) : null;
        const thReadLine = (aggH, aggA, hN, aN, lg) => {
            if (typeof thSum !== 'function') return '';
            const lp = thLgPct(lg) || [25, 25, 27, 12];
            const bits = [];
            const scan = (ag, name, field, verb) => {
                if (!ag || ag.n < 2) return;
                const p9 = thPctOf(ag, field);
                if (!p9) return;
                let bi = -1, bd = 5;
                for (let i = 0; i < 3; i++) { const dv = p9[i] - lp[i]; if (dv > bd) { bd = dv; bi = i; } }
                if (bi >= 0) bits.push(name + ' ' + verb + ' surtout dans le ' + ['1ᵉʳ', '2ᵉ', '3ᵉ'][bi] + ' tiers');
            };
            scan(aggH, hN, 'gf', 'marque'); scan(aggA, aN, 'gf', 'marque');
            scan(aggH, hN, 'ga', 'prend'); scan(aggA, aN, 'ga', 'prend');
            if (!bits.length) return '';
            return 'D’après les déroulés archivés : ' + bits.join(' · ') + '.';
        };
        const thLoadPair = async (hN, aN) => {
            const out = { h: null, a: null, lg: null, reps: null };
            try {
                if (typeof thLoad !== 'function') return out;
                const reps9 = await thLoad();
                if (reps9 && reps9.length) { out.h = thAggregate(reps9, normalize(hN)); out.a = thAggregate(reps9, normalize(aN)); out.lg = thLeague(reps9); out.reps = reps9; }
            } catch (e) { out.h = null; out.a = null; out.lg = null; out.reps = null; }
            return out;
        };
        async function makePreviewCard(mF) { // v2.53 : mF optionnel — match imposé (bouton « Image avant-match » du direct)
            const btn = document.getElementById('btn-vs-preview');
            if (btn) { btn.disabled = true; btn.innerHTML = '⏳ Génération…'; }
            try {
                const S = await seasonLiveStats();
                const cal = (allMatches || []).filter(x => x && x.season === activeSeason && (!x.type || x.type === 'Saison'));
                const played = cal.filter(x => isMatchFinished(x));
                const m = (mF && mF.homeTeam) ? mF : cal.filter(x => !isMatchFinished(x) && /valence/i.test((x.homeTeam || '') + (x.awayTeam || ''))).sort((a, b) => new Date(a.date) - new Date(b.date))[0];
                if (!m) { appAlert('Aucun match à venir pour les Lynx dans le calendrier de la saison.'); return; }
                const hN = m.homeTeam || '', aN = m.awayTeam || '';
                const rank = vcStandings(activeSeason);
                const spots = (getFormat(activeSeason).playoffSpots) || 8;
                const idxOf = (t) => rank.findIndex(r => normalize(r.team) === normalize(t));
                const posOf = (t) => { const i = idxOf(t); return i >= 0 ? (i + 1) + 'ᵉ · ' + (rank[i].pts || 0) + ' pts' : '—'; };
                const p = played.length >= 3 ? predictMatch(buildPoolModel(played), hN, aN, new Date(m.date).getTime()) : null;
                // v2.34 : « Score le plus probable » = celui du prono GELÉ du calendrier (même source que le badge 🔮),
                // plus aucune divergence entre la carte et le calendrier. Repli : modèle avant-match, puis buts attendus.
                let expS = null, expDr = false, expWn = null;
                try {
                    const gkF = seasonHasPoules(activeSeason) ? (m.poule || 'B').toUpperCase() : '';
                    const fcF = getForecast(activeSeason);
                    const grpF = fcF && fcF.groups ? fcF.groups[gkF] : null;
                    const pF = grpF && grpF.preds ? grpF.preds.find(x => x.match && (x.match.id === m.id || (x.match.date === m.date && normalize(x.match.homeTeam) === normalize(hN) && normalize(x.match.awayTeam) === normalize(aN)))) : null;
                    if (pF && pF.expScore) { expS = pF.expScore; expDr = !!pF.expDraw; expWn = pF.expWinner || null; }
                    else if (played.length >= 3) { const pm9 = predictMatch(buildPoolModel(played), hN, aN, new Date(m.date).getTime()); expS = pm9.expScore; expDr = !!pm9.expDraw; expWn = pm9.expWinner; }
                } catch (e) { expS = null; }
                const thP = await thLoadPair(hN, aN); // v2.49 : tempes des deux équipes (indicatif)
                const typH = (thP.h && thP.h.n >= 2 && typeof thTypical === 'function') ? thTypical(thP.h, thP.reps || [], normalize(hN)) : null;
                const typA = (thP.a && thP.a.n >= 2 && typeof thTypical === 'function') ? thTypical(thP.a, thP.reps || [], normalize(aN)) : null;
                const fc = getForecast(activeSeason);
                const rel = (fc && fc.reliability != null) ? Math.round(fc.reliability * 100) : null;
                const stOf = (t) => (S.teams || []).find(x => normalize(x.name) === normalize(t)) || null;
                const avgOf = (t, f) => { let g = 0, n = 0; played.forEach(x => { if (normalize(x.homeTeam) === normalize(t)) { g += f(Number(x.scoreHome), Number(x.scoreAway)); n++; } else if (normalize(x.awayTeam) === normalize(t)) { g += f(Number(x.scoreAway), Number(x.scoreHome)); n++; } }); return n ? g / n : null; };
                const h2h = played.filter(x => (normalize(x.homeTeam) === normalize(hN) && normalize(x.awayTeam) === normalize(aN)) || (normalize(x.homeTeam) === normalize(aN) && normalize(x.awayTeam) === normalize(hN)));
                const plyOf = (t) => (leaguePlayers || []).filter(q => q && String(q.season) === String(activeSeason) && normalize(q.team) === normalize(t));
                const gkOf = (t) => (leagueGoalies || []).filter(q => q && String(q.season) === String(activeSeason) && normalize(q.team) === normalize(t)).sort((a, b) => (Number(b.mj) || 0) - (Number(a.mj) || 0))[0] || null;
                const topL = (leaguePlayers || []).filter(q => q && String(q.season) === String(activeSeason)).sort((a, b) => (Number(b.pts) || 0) - (Number(a.pts) || 0))[0] || null;
                const num = (v) => { const x = Number(v); return isFinite(x) ? x : null; };
                // ---- v2.34 : données des nouvelles sections (radar, bilan, adversaires communs, top 10, enjeux) ----
                const nrm = (t) => normalize(t);
                const bilOf = (t) => {
                    let v = 0, vp = 0, nul = 0, dp = 0, df = 0, bp = 0, bc = 0, hv = 0, hn = 0, hd = 0, av = 0, an = 0, ad = 0;
                    played.forEach(x => {
                        const mh = nrm(x.homeTeam) === nrm(t), mo = nrm(x.awayTeam) === nrm(t);
                        if (!mh && !mo) return;
                        const s = Number(mh ? x.scoreHome : x.scoreAway) || 0, o = Number(mh ? x.scoreAway : x.scoreHome) || 0;
                        bp += s; bc += o;
                        if (s > o) { if (x.isProl) vp++; else v++; if (mh) hv++; else av++; }
                        else if (s < o) { if (x.isProl) dp++; else df++; if (mh) hd++; else ad++; }
                        else { nul++; if (mh) hn++; else an++; }
                    });
                    return { v, vp, nul, dp, df, bp, bc, hv, hn, hd, av, an, ad, pts: v * 3 + vp * 2 + nul + dp, mj: v + vp + nul + dp + df };
                };
                const bilH = bilOf(hN), bilA = bilOf(aN);
                const form5Pts = (t) => {
                    const ms = played.filter(x => nrm(x.homeTeam) === nrm(t) || nrm(x.awayTeam) === nrm(t)).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);
                    let p = 0; ms.forEach(x => { const me = nrm(x.homeTeam) === nrm(t); const s = Number(me ? x.scoreHome : x.scoreAway) || 0, o = Number(me ? x.scoreAway : x.scoreHome) || 0; p += s > o ? (x.isProl ? 2 : 3) : (s < o ? (x.isProl ? 1 : 0) : 1); });
                    return { p, n: ms.length };
                };
                const streakOf = (t) => {
                    const ms = played.filter(x => nrm(x.homeTeam) === nrm(t) || nrm(x.awayTeam) === nrm(t)).sort((a, b) => new Date(b.date) - new Date(a.date));
                    if (!ms.length) return null;
                    const res = ms.map(x => { const me = nrm(x.homeTeam) === nrm(t); const s = Number(me ? x.scoreHome : x.scoreAway) || 0, o = Number(me ? x.scoreAway : x.scoreHome) || 0; return s > o ? 1 : (s < o ? -1 : 0); });
                    let k = 1; while (k < res.length && res[k] === res[0]) k++;
                    return { r: res[0], k };
                };
                // radar : valeur brute par axe pour une équipe, puis normalisation min-max sur TOUTE la ligue
                const axisRaw = {
                    att: (t) => avgOf(t, (a, b) => a || 0),
                    def: (t) => avgOf(t, (a, b) => b || 0),
                    form: (t) => form5Pts(t).p,
                    pp: (t) => { const s = stOf(t); return s && s.ppOcc ? (s.supG / s.ppOcc * 100) : null; },
                    pk: (t) => { const s = stOf(t); return s && s.penN ? ((1 - s.infGa / s.penN) * 100) : null; },
                    disc: (t) => { const s = stOf(t); return s && s.mj ? (s.penMin / s.mj) : null; }
                };
                const axisKeys = ['att', 'def', 'form', 'pp', 'pk', 'disc'];
                const axisLowerBetter = { att: false, def: true, form: false, pp: false, pk: false, disc: true };
                const axisNorm = axisKeys.map((k) => {
                    const vals = (rank || []).map(r => axisRaw[k](r.team)).filter(v => v != null);
                    if (vals.length < 2) return { f: () => null };
                    const mn = Math.min(...vals), mx = Math.max(...vals);
                    if (mx - mn < 1e-9) return { f: () => 0.5 };
                    const lb = axisLowerBetter[k];
                    return { f: (v) => v == null ? null : Math.min(1, Math.max(0.12, 0.12 + 0.88 * ((lb ? mx - v : v - mn) / (mx - mn)))) };
                });
                const radarVals = (t) => axisKeys.map((k, i) => axisNorm[i].f(axisRaw[k](t)));
                const radarPartial = axisKeys.some(k => axisRaw[k](hN) == null || axisRaw[k](aN) == null);
                const hasRadar = bilH.mj > 0 && bilA.mj > 0 && rank && rank.length >= 2;
                const rawStr = (k, v) => v == null ? '—' : (k === 'form' ? Math.round(v) + ' pts/5' : (k === 'pp' || k === 'pk' ? fmtPct(v) : fmt1(v) + (k === 'disc' ? ' min/m' : ' buts/m')));
                const radarHex = (ctx, cx, cy, R) => {
                    const vH2 = radarVals(hN), vA2 = radarVals(aN);
                    for (let kk = 1; kk <= 4; kk++) {
                        ctx.beginPath();
                        for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 3, r2 = R * kk / 4, px = cx + Math.cos(a) * r2, py = cy + Math.sin(a) * r2; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
                        ctx.strokeStyle = kk === 4 ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1; ctx.stroke();
                    }
                    for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 3; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.stroke(); }
                    const poly = (vals, col) => {
                        ctx.beginPath();
                        for (let i = 0; i <= 6; i++) { const j = i % 6, a = -Math.PI / 2 + j * Math.PI / 3, v = vals[j] == null ? 0.5 : vals[j], px = cx + Math.cos(a) * R * v, py = cy + Math.sin(a) * R * v; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
                        ctx.closePath(); ctx.fillStyle = col + '40'; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.stroke();
                        for (let j = 0; j < 6; j++) { const a = -Math.PI / 2 + j * Math.PI / 3, v = vals[j] == null ? 0.5 : vals[j]; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R * v, cy + Math.sin(a) * R * v, 3.5, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); }
                    };
                    poly(vH2, '#60A5FA'); poly(vA2, '#F87171');
                    ['ATTAQUE', 'DÉFENSE', 'FORME', 'SUPÉ.', 'INFÉ.', 'DISCIPL.'].forEach((lab, j) => { const a = -Math.PI / 2 + j * Math.PI / 3, lx = cx + Math.cos(a) * (R + 34), ly = cy + Math.sin(a) * (R + 34); vcTxt(ctx, lab, lx, ly + 4, 11, '#9CA3AF', 800, 'center', 120); });
                };
                // adversaires communs
                const oppsSet = (t) => { const s2 = new Set(); played.forEach(x => { const mh = nrm(x.homeTeam) === nrm(t), mo = nrm(x.awayTeam) === nrm(t); if (mh) s2.add(nrm(x.awayTeam)); else if (mo) s2.add(nrm(x.homeTeam)); }); return s2; };
                const setH = oppsSet(hN), setA = oppsSet(aN);
                const commonOpps = [...setH].filter(o => setA.has(o) && o !== nrm(hN) && o !== nrm(aN));
                const dispOf = (o) => { const r2 = (rank || []).find(x => nrm(x.team) === o); return r2 ? r2.team : o; };
                const recVs = (t, opp) => {
                    let w = 0, wp = 0, nn = 0, dp2 = 0, l = 0, gf = 0, ga = 0;
                    played.forEach(x => {
                        const mh = nrm(x.homeTeam) === nrm(t), mo = nrm(x.awayTeam) === nrm(t);
                        if (!mh && !mo) return;
                        if ((mh ? nrm(x.awayTeam) : nrm(x.homeTeam)) !== nrm(opp)) return;
                        const s = Number(mh ? x.scoreHome : x.scoreAway) || 0, o = Number(mh ? x.scoreAway : x.scoreHome) || 0;
                        gf += s; ga += o;
                        if (s > o) { w++; if (x.isProl) wp++; } else if (s < o) { l++; if (x.isProl) dp2++; } else nn++;
                    });
                    return { w, wp, n: nn, dp: dp2, l, gf, ga, pts: (w - wp) * 3 + wp * 2 + nn + dp2 };
                };
                // ---- v2.35 : buts & fautes match par match (buts = calendrier, fautes = minutes de pénalité des déroulés archivés) ----
                let repsLive = [];
                try {
                    repsLive = ((typeof lvLiveReportsClean === 'function') ? (await lvLiveReportsClean()).kept.map(k => Object.assign({}, k.rep, { events: k.events, _id: k.id })) : (await dbFetchCol('live-reports')).map(d => Object.assign({}, d.data, { _id: d.id })))
                        .filter(r => r && Array.isArray(r.events))
                        .filter(r => !r.season || String(r.season) === String(activeSeason));
                } catch (e) { repsLive = []; }
                const penKey2 = (h, a, d) => normalize(h) + '|' + normalize(a) + '|' + String(d || '').slice(0, 10);
                const penMap2 = {};
                repsLive.forEach(r => {
                    if (!r.homeTeam || !r.awayTeam) return;
                    let p2 = 0, p3 = 0;
                    (r.events || []).forEach(e => {
                        if (!e || !/PEN|PUN|SANCTION/i.test(String(e.ty || ''))) return;
                        let d2 = Number(e.dur); if (!isFinite(d2) || d2 <= 0) { const mm = String(e.who || e.time || '').match(/(\d+)\s*(?:min|x2|x5)/i); d2 = mm ? Number(mm[1]) : 2; }
                        if (d2 > 15) d2 = d2 / 60;
                        if (e.side === 'A') p3 += d2; else p2 += d2;
                    });
                    if (p2 + p3) penMap2[penKey2(r.homeTeam, r.awayTeam, r.dateRencontre || r.date)] = { h: p2, a: p3 };
                });
                const seqOf2 = (t) => played.filter(m => normalize(m.homeTeam) === normalize(t) || normalize(m.awayTeam) === normalize(t)).sort((a, b) => new Date(a.date) - new Date(b.date)).slice(-16).map(m => {
                    const me = normalize(m.homeTeam) === normalize(t);
                    const pv = penMap2[penKey2(m.homeTeam, m.awayTeam, m.date)];
                    return { gf: Number(me ? m.scoreHome : m.scoreAway) || 0, ga: Number(me ? m.scoreAway : m.scoreHome) || 0, pen: pv ? (normalize(m.homeTeam) === normalize(t) ? pv.h : pv.a) : null, adv: me ? m.awayTeam : m.homeTeam, d: String(m.date || '').slice(5, 10) };
                });
                const seqH2 = seqOf2(hN), seqA2 = seqOf2(aN);
                // ---- v2.39 : joueurs depuis les DÉROULÉS archivés (buts + assists réels, zéro import), import officiel en secours ----
                let plLive = null;
                try { if (typeof playerLiveStats === 'function') plLive = await playerLiveStats(); } catch (eP) { plLive = null; }
                const plPkg = (t) => (plLive && plLive.teams && plLive.teams[normalize(t)]) || null;
                // ---- v2.36 : dépendance au top 3 (part des buts de l'équipe signée par ses 3 meilleurs pointeurs) ----
                const lpsI = (leaguePlayers || []).filter(q => q && String(q.season) === String(activeSeason));
                const top3Of2 = (t) => {
                    const pkg = plPkg(t);
                    if (pkg && pkg.players.length) return pkg.players.slice(0, 3);
                    return lpsI.filter(q => normalize(q.team) === normalize(t)).sort((a, b) => (Number(b.pts) || 0) - (Number(a.pts) || 0)).slice(0, 3).map(q => ({ name: q.name, g: Number(q.goals) || 0, pts: Number(q.pts) || 0, form5: null }));
                };
                const teamGoalsOf2 = (t) => played.filter(m => normalize(m.homeTeam) === normalize(t) || normalize(m.awayTeam) === normalize(t)).reduce((s2, m) => s2 + (normalize(m.homeTeam) === normalize(t) ? (Number(m.scoreHome) || 0) : (Number(m.scoreAway) || 0)), 0);
                const depOf2 = (t) => {
                    const t3 = top3Of2(t);
                    const pkg = plPkg(t);
                    const g3 = t3.reduce((s2, q) => s2 + (q.g || 0), 0);
                    if (pkg && pkg.goals) return Math.round(100 * g3 / pkg.goals);
                    const tg = teamGoalsOf2(t);
                    return (tg && g3) ? Math.round(100 * g3 / tg) : null;
                };
                const depH2 = depOf2(hN), depA2 = depOf2(aN);
                const cv = await vcRender(async (ctx) => {
                    let y = 0;
                    await vcEmblem(ctx, 'Valence', 82, 62, 20);
                    vcTxt(ctx, 'LYNX DATA HUB — DOSSIER AVANT-MATCH', 116, 70, 24, '#F9FAFB', 900, 'left', 660);
                    vcTxt(ctx, 'Journée ' + (m.journee != null ? String(m.journee).replace(/^J/i, '') : '?') + ' · ' + String(m.date || '').slice(5, 10) + ' · saison ' + activeSeason, VC_W - 60, 68, 15, '#9CA3AF', 700, 'right', 380);
                    // ---- HÉRO ----
                    y = 122;
                    await vcEmblem(ctx, hN, 150, y + 62, 58);
                    await vcEmblem(ctx, aN, VC_W - 150, y + 62, 58);
                    vcTxt(ctx, hN, 240, y + 42, 26, '#F9FAFB', 800, 'left', 300);
                    vcTxt(ctx, posOf(hN), 240, y + 68, 15, '#9CA3AF', 700, 'left', 300);
                    vcDots(ctx, 240, y + 96, activeSeason, hN, true);
                    vcTxt(ctx, aN, VC_W - 240, y + 42, 26, '#F9FAFB', 800, 'right', 300);
                    vcTxt(ctx, posOf(aN), VC_W - 240, y + 68, 15, '#9CA3AF', 700, 'right', 300);
                    vcDots(ctx, VC_W - 430, y + 96, activeSeason, aN, true);
                    ctx.save(); ctx.shadowColor = 'rgba(217,4,41,0.85)'; ctx.shadowBlur = 30;
                    vcTxt(ctx, 'VS', VC_W / 2, y + 76, 44, '#D90429', 900, 'center');
                    ctx.restore();
                    y += 138;
                    const iH = idxOf(hN), iA = idxOf(aN);
                    const gap = (iH >= 0 && iA >= 0) ? Math.abs((rank[iH].pts || 0) - (rank[iA].pts || 0)) : null;
                    vcTxt(ctx, '⚔️ ' + posOf(hN) + ' reçoit ' + posOf(aN) + (gap != null ? ' · écart de ' + gap + ' pt' + (gap > 1 ? 's' : '') : ''), VC_W / 2, y, 15, '#E5E7EB', 800, 'center', VC_W - 140);
                    y += 42;
                    // ---- BANDEAU PRONO (v2.58) : l'info n°1 — vainqueur en couleur + score, visibles immédiatement ----
                    {
                        const tie58 = !!(expS && expDr && expS[0] === expS[1]);
                        const ds58 = tie58 ? (expWn === 'A' ? [expS[0], expS[1] + 1] : [expS[0] + 1, expS[1]]) : (expS || null);
                        const wn58 = ds58 ? (tie58 ? (expWn === 'A' ? aN : hN) : (ds58[0] > ds58[1] ? hN : aN)) : null;
                        vcPanel(ctx, y - 8, 92);
                        if (ds58 && wn58) {
                            const seg58 = [
                                { t: 'PRONO :  ', c: '#9CA3AF' },
                                { t: String(wn58).toUpperCase(), c: (wn58 === hN) ? '#60A5FA' : '#F87171' },
                                { t: '   ' + ds58[0] + ' – ' + ds58[1] + (expDr ? '  a.p.' : ''), c: '#F9FAFB' }
                            ];
                            const f58 = '900 32px Inter, sans-serif';
                            ctx.font = f58; ctx.textAlign = 'left';
                            const tw58 = seg58.reduce((s, g) => s + ctx.measureText(g.t).width, 0);
                            let px58 = (VC_W - tw58) / 2;
                            seg58.forEach(g => { ctx.font = f58; ctx.fillStyle = g.c; ctx.fillText(g.t, px58, y + 42); px58 += ctx.measureText(g.t).width; });
                            vcTxt(ctx, 'Score le plus probable du modèle' + (rel != null ? ' · fiabilité ' + rel + ' %' : '') + (p ? ' · buts attendus ' + fmt1((p.lamH || 0) + (p.lamA || 0)) : ''), VC_W / 2, y + 72, 12, '#9CA3AF', 600, 'center', VC_W - 160);
                        } else {
                            vcTxt(ctx, 'PRONO : pas de vainqueur désigné — buts attendus ' + (p ? Math.round(p.lamH || 0) + ' – ' + Math.round(p.lamA || 0) : '—'), VC_W / 2, y + 44, 24, '#E5E7EB', 900, 'center', VC_W - 120);
                            vcTxt(ctx, 'Score le plus probable du modèle', VC_W / 2, y + 70, 12, '#9CA3AF', 600, 'center', VC_W - 160);
                        }
                        y += 100;
                    }
                    // ---- L'ESSENTIEL (v2.51) : analyse rapide de TOUTES les données + verdict en une ligne ----
                    {
                        const ess = [];
                        let advH = 0, advA = 0, ties9 = 0;
                        const advPush = (lab, side, detail) => {
                            if (side === 'H') advH++; else if (side === 'A') advA++; else ties9++;
                            ess.push('• ' + lab + ' : ' + (side === 'H' ? 'avantage ' + hN : (side === 'A' ? 'avantage ' + aN : 'équilibré')) + (detail ? ' — ' + detail : ''));
                        };
                        const iH9 = idxOf(hN), iA9 = idxOf(aN);
                        if (iH9 >= 0 && iA9 >= 0) {
                            const pm9 = (r) => (r.mj ? (r.pts || 0) / r.mj : 0);
                            const d9 = pm9(rank[iH9]) - pm9(rank[iA9]);
                            advPush('Classement', d9 > 0.02 ? 'H' : (d9 < -0.02 ? 'A' : null), posOf(hN) + ' vs ' + posOf(aN));
                        }
                        const attH9 = avgOf(hN, (a) => a || 0), attA9 = avgOf(aN, (a) => a || 0), defH9 = avgOf(hN, (a, b) => b || 0), defA9 = avgOf(aN, (a, b) => b || 0);
                        if (attH9 != null && attA9 != null) advPush('Attaque', attH9 > attA9 + 0.05 ? 'H' : (attA9 > attH9 + 0.05 ? 'A' : null), fmt1(attH9) + ' vs ' + fmt1(attA9) + ' buts/match');
                        if (defH9 != null && defA9 != null) advPush('Défense', defH9 < defA9 - 0.05 ? 'H' : (defA9 < defH9 + 0.05 ? 'A' : null), fmt1(defH9) + ' vs ' + fmt1(defA9) + ' buts encaissés/match');
                        const fH9 = form5Pts(hN), fA9 = form5Pts(aN);
                        if (fH9.n && fA9.n) advPush('Forme (5 derniers)', fH9.p > fA9.p ? 'H' : (fA9.p > fH9.p ? 'A' : null), fH9.p + ' pts vs ' + fA9.p + ' pts');
                        const ppH9 = axisRaw.pp(hN), ppA9 = axisRaw.pp(aN), pkH9 = axisRaw.pk(hN), pkA9 = axisRaw.pk(aN);
                        if (ppH9 != null && ppA9 != null) advPush('Supériorité numérique', ppH9 > ppA9 + 1 ? 'H' : (ppA9 > ppH9 + 1 ? 'A' : null), fmtPct(ppH9) + ' vs ' + fmtPct(ppA9) + ' de réussite');
                        if (pkH9 != null && pkA9 != null) advPush('Infériorité numérique', pkH9 > pkA9 + 1 ? 'H' : (pkA9 > pkH9 + 1 ? 'A' : null), fmtPct(pkH9) + ' vs ' + fmtPct(pkA9) + ' de pénalités tuées');
                        const dcH9 = axisRaw.disc(hN), dcA9 = axisRaw.disc(aN);
                        if (dcH9 != null && dcA9 != null) advPush('Discipline (fautes)', dcH9 < dcA9 - 0.2 ? 'H' : (dcA9 < dcH9 + 0.2 ? 'A' : null), fmt1(dcH9) + ' vs ' + fmt1(dcA9) + ' min de pénalité/match');
                        const g1 = gkOf(hN), g2 = gkOf(aN);
                        if (g1 && g2 && num(g1.pct) != null && num(g2.pct) != null && Math.abs(num(g1.pct) - num(g2.pct)) > 0.3) advPush('Gardiens', num(g1.pct) > num(g2.pct) ? 'H' : 'A', (g1.name || '?') + ' ' + num(g1.pct).toFixed(1).replace('.', ',') + ' % vs ' + (g2.name || '?') + ' ' + num(g2.pct).toFixed(1).replace('.', ',') + ' % d’arrêts');
                        else if (g1 && g2 && num(g1.moy) != null && num(g2.moy) != null && Math.abs(num(g1.moy) - num(g2.moy)) > 0.1) advPush('Gardiens', num(g1.moy) < num(g2.moy) ? 'H' : 'A', (g1.name || '?') + ' ' + fmt1(g1.moy) + ' vs ' + (g2.name || '?') + ' ' + fmt1(g2.moy) + ' but/match');
                        else if (g1 && g2) { ties9++; ess.push('• Gardiens : duel équilibré entre les poteaux.'); }
                        const sOf9 = (t) => { const t3 = top3Of2(t); return t3 && t3.length ? t3.slice().sort((a, b) => (b.pts || b.g || 0) - (a.pts || a.g || 0))[0] : null; };
                        const sH9 = sOf9(hN), sA9 = sOf9(aN);
                        if (sH9 || sA9) {
                            ess.push('⭐ Joueurs à surveiller : ' + (sH9 ? sH9.name + ' (' + hN + (sH9.pts ? ', ' + sH9.pts + ' pts' : '') + (sH9.g ? ', ' + sH9.g + ' buts' : '') + ')' : '?') + (sH9 && sA9 ? '  face à  ' : '') + (sA9 ? sA9.name + ' (' + aN + (sA9.pts ? ', ' + sA9.pts + ' pts' : '') + (sA9.g ? ', ' + sA9.g + ' buts' : '') + ')' : '?'));
                        }
                        const prH9 = (thP.h && typeof thProfile === 'function') ? thProfile(thP.h, thP.lg) : [];
                        const prA9 = (thP.a && typeof thProfile === 'function') ? thProfile(thP.a, thP.lg) : [];
                        if (prH9.length) ess.push('🎭 Style ' + hN + ' : ' + prH9.join(', ') + '.');
                        if (prA9.length) ess.push('— Style ' + aN + ' : ' + prA9.join(', ') + '.');
                        if (typH && typH.badBoy && typA && typA.badBoy) ess.push('🤬 Punitions : ' + typH.badBoy + ' (' + hN + ') et ' + typA.badBoy + ' (' + aN + ') prennent souvent des pénalités — à surveiller aux moments chauds.');
                        else if (typH && typH.badBoy) ess.push('🤬 Punitions : ' + typH.badBoy + ' (' + hN + ') prend souvent des pénalités — à surveiller aux moments chauds.');
                        else if (typA && typA.badBoy) ess.push('🤬 Punitions : ' + typA.badBoy + ' (' + aN + ') prend souvent des pénalités — à surveiller aux moments chauds.');
                        if (depH2 != null && depA2 != null) advPush('Dépendance au top 3', depH2 < depA2 - 4 ? 'H' : (depA2 < depH2 + 4 ? 'A' : null), depH2 + ' % vs ' + depA2 + ' % des buts signés par 3 joueurs — moins dépendant = marque à plusieurs');
                        if (h2h.length) {
                            let vH9 = 0, vA9 = 0;
                            h2h.forEach(x => {
                                const h9 = normalize(x.homeTeam) === normalize(hN);
                                const f9 = h9 ? Number(x.scoreHome) : Number(x.scoreAway), a9 = h9 ? Number(x.scoreAway) : Number(x.scoreHome);
                                if (matchPoints(f9, a9, x.isProl) === 3) vH9++; else if (matchPoints(a9, f9, x.isProl) === 3) vA9++;
                            });
                            if (vH9 !== vA9) advPush('Face-à-face', vH9 > vA9 ? 'H' : 'A', vH9 + ' victoire' + (vH9 > 1 ? 's' : '') + ' vs ' + vA9 + ' en ' + h2h.length + ' confrontation' + (h2h.length > 1 ? 's' : '') + ' cette saison');
                            else { ties9++; ess.push('• Face-à-face : ' + vH9 + ' victoire' + (vH9 > 1 ? 's' : '') + ' partout en ' + h2h.length + ' confrontation' + (h2h.length > 1 ? 's' : '') + ' cette saison.'); }
                        } else ess.push('• Face-à-face : première confrontation de la saison, aucun repère direct.');
                        const hw9 = bilH.hv + bilH.hn + bilH.hd, aw9 = bilA.av + bilA.an + bilA.ad;
                        if (hw9 && aw9) {
                            const hr9 = bilH.hv / hw9, ar9 = bilA.av / aw9;
                            advPush('Le terrain', hr9 > ar9 + 0.08 ? 'H' : (ar9 > hr9 + 0.08 ? 'A' : null), hN + ' ' + bilH.hv + '-' + bilH.hn + '-' + bilH.hd + ' à domicile · ' + aN + ' ' + bilA.av + '-' + bilA.an + '-' + bilA.ad + ' à l’extérieur');
                        }
                        const rlE = thReadLine(thP.h, thP.a, hN, aN, thP.lg);
                        if (rlE) ess.push('⏱️ ' + rlE.replace('D’après les déroulés archivés : ', 'Tempes : '));
                        const tot9 = advH + advA + ties9;
                        ess.push('🏆 CONCLUSION : sur ' + tot9 + ' faces comparées, ' + hN + ' en remporte ' + advH + ', ' + aN + ' en remporte ' + advA + (ties9 ? ', ' + ties9 + ' équilibrée' + (ties9 > 1 ? 's' : '') : '') + ' — l’avantage global penche pour ' + (advH > advA + 1 ? hN : (advA > advH + 1 ? aN : 'aucune des deux : match très ouvert')) + '.');
                        y = vcSection(ctx, y, '📌', 'L’ESSENTIEL — L’ANALYSE COMPLÈTE DU MATCH, EN SIMPLE');
                        // v2.58 : retour à la ligne propre — plus aucune phrase coupée par « … »
                        const wrapTxt58 = (s9, sz9, w9, mw9) => {
                            ctx.font = w9 + ' ' + sz9 + 'px Inter, sans-serif';
                            const out9 = [];
                            let cur9 = '';
                            String(s9).split(' ').forEach(wd9 => { const tst9 = cur9 ? cur9 + ' ' + wd9 : wd9; if (cur9 && ctx.measureText(tst9).width > mw9) { out9.push(cur9); cur9 = wd9; } else cur9 = tst9; });
                            if (cur9) out9.push(cur9);
                            return out9.length ? out9 : [String(s9)];
                        };
                        const rows58 = ess.map((s9, i9) => ({ last9: i9 === ess.length - 1, lines9: wrapTxt58(s9, i9 === ess.length - 1 ? 15 : 14, i9 === ess.length - 1 ? 900 : 600, VC_W - 210) }));
                        const panelH58 = rows58.reduce((a, r) => a + r.lines9.length * 20 + 12, 16);
                        vcPanel(ctx, y - 10, panelH58);
                        let ey58 = y + 20;
                        rows58.forEach(r => {
                            r.lines9.forEach((ln, li) => { vcTxt(ctx, ln, li === 0 ? 90 : 112, ey58, r.last9 ? 15 : 14, r.last9 ? '#FBBF24' : '#E5E7EB', r.last9 ? 900 : 600, 'left', VC_W - 220); ey58 += 20; });
                            ey58 += 12;
                        });
                        y += panelH58 + 8;
                    }
                    // ---- VERDICT ----
                    y = vcSection(ctx, y, '🔮', 'LE VERDICT DU MODÈLE (Poisson : attaque, défense, forme, dom/ext)');
                    vcPanel(ctx, y - 10, 128);
                    if (p) {
                        const pH = Math.round((p.pHomeWin || 0) * 100), pAw = Math.round((p.pAwayWin || 0) * 100), pN = Math.max(0, 100 - pH - pAw);
                        const seg = (w, c, lab, bold) => { if (w < 1) return; ctx.beginPath(); rr(ctx, 110, y + 4, 980 * (w / 100), 38, 10); ctx.fillStyle = c; ctx.fill(); if (w >= 12) vcTxt(ctx, lab + ' ' + w + '%', 110 + 980 * (w / 100) / 2, y + 29, 14, '#fff', bold ? 900 : 700, 'center'); };
                        seg(pH, '#3B82F6', String(hN).slice(0, 10).toUpperCase(), pH >= pAw); seg(pN, '#4B5563', '', false); seg(pAw, '#EF4444', String(aN).slice(0, 10).toUpperCase(), pAw > pH);
                        // v2.43 : jamais de score à égalité — le vainqueur prédit reçoit le but de la victoire (a.p.)
                        const tie9 = !!(expS && expDr && expS[0] === expS[1]);
                        const ds9 = tie9 ? (expWn === 'A' ? [expS[0], expS[1] + 1] : [expS[0] + 1, expS[1]]) : expS;
                        const apWin9 = tie9 ? '   ·   Vainqueur a.p. : ' + String(expWn === 'A' ? aN : hN).toUpperCase().slice(0, 16) : '';
                        vcTxt(ctx, 'Score le plus probable ' + (ds9 ? ds9[0] + ' – ' + ds9[1] + (expDr ? ' ap' : '') : Math.round(p.lamH || 0) + ' – ' + Math.round(p.lamA || 0)) + apWin9 + '   ·   Buts attendus ' + fmt1((p.lamH || 0) + (p.lamA || 0)) + (rel != null ? '   ·   Fiabilité ' + rel + ' %' : ''), VC_W / 2, y + 78, 15, '#E5E7EB', 700, 'center', VC_W - 120);
                    } else vcTxt(ctx, 'Pas encore assez de matchs joués pour chiffrer un pronostic.', VC_W / 2, y + 24, 15, '#9CA3AF', 600, 'center');
                    y += 136;
                    // ---- RADAR COMPARATIF (v2.34 : relatif à la ligue, repli calendrier pour toutes les équipes) ----
                    if (hasRadar) {
                        y = vcSection(ctx, y, '🕸️', 'RADAR COMPARATIF — RELATIF À LA LIGUE (100 % = LE MEILLEUR SUR L’AXE)');
                        vcPanel(ctx, y - 10, 330);
                        radarHex(ctx, 310, y + 158, 116);
                        vcTxt(ctx, hN, 800, y + 14, 14, '#93C5FD', 900, 'right', 260);
                        vcTxt(ctx, aN, 830, y + 14, 14, '#FCA5A5', 900, 'left', 260);
                        let ry = y + 46;
                        axisKeys.forEach((k, i) => {
                            vcTxt(ctx, ['ATTAQUE', 'DÉFENSE', 'FORME (5 DER.)', 'SUPÉRIORITÉ', 'INFÉRIORITÉ', 'DISCIPLINE'][i], 590, ry, 11, '#6B7280', 800, 'left', 150);
                            vcTxt(ctx, rawStr(k, axisRaw[k](hN)), 800, ry, 14, '#93C5FD', 800, 'right', 170);
                            vcTxt(ctx, rawStr(k, axisRaw[k](aN)), 830, ry, 14, '#FCA5A5', 800, 'left', 170);
                            ry += 44;
                        });
                        if (radarPartial) vcTxt(ctx, 'Axes à « — » : stats officielles non importées pour ces équipes (Admin → Import FFHG) — le radar reste à mi-rayon sur ces axes.', VC_W / 2, y + 314, 11, '#6B7280', 600, 'center', VC_W - 160);
                        y += 344;
                    }
                    // ---- FORME ----
                    y = vcSection(ctx, y, '📈', 'LA FORME — 5 DERNIERS MATCHS');
                    vcPanel(ctx, y - 10, 96);
                    vcTxt(ctx, hN, 90, y + 18, 15, '#D1D5DB', 700, 'left', 230);
                    vcDots(ctx, 330, y + 12, activeSeason, hN, true);
                    vcDots(ctx, VC_W - 530, y + 12, activeSeason, aN, true);
                    vcTxt(ctx, aN, VC_W - 90, y + 18, 15, '#D1D5DB', 700, 'right', 220);
                    y += 106;
                    // ---- BILAN DE LA SAISON (v2.34 : victoires, prolongs, buts, série, dom/ext) ----
                    if (bilH.mj > 0 || bilA.mj > 0) {
                        y = vcSection(ctx, y, '🏅', 'BILAN DE LA SAISON (Tous les matchs joués, barème FFHG : V 3 · Vp 2 · N/Dp 1)');
                        vcPanel(ctx, y - 10, 8 * 32 + 30);
                        y += 8;
                        y = vcRanksRow(ctx, y, 'Points', bilH.pts + ' pts en ' + bilH.mj + ' mj', bilA.pts + ' pts en ' + bilA.mj + ' mj', true, true);
                        y = vcRanksRow(ctx, y, 'Victoires (dont en prol)', bilH.v + ' V (' + bilH.vp + ' en prol)', bilA.v + ' V (' + bilA.vp + ' en prol)', true, true);
                        y = vcRanksRow(ctx, y, 'Matchs nuls', String(bilH.nul), String(bilA.nul), false, false);
                        y = vcRanksRow(ctx, y, 'Défaites (dont en prol)', bilH.df + ' D (' + bilH.dp + ' en prol)', bilA.df + ' D (' + bilA.dp + ' en prol)', false, false);
                        y = vcRanksRow(ctx, y, 'Buts pour / contre', bilH.bp + ' / ' + bilH.bc + ' (' + (bilH.bp - bilH.bc >= 0 ? '+' : '') + (bilH.bp - bilH.bc) + ')', bilA.bp + ' / ' + bilA.bc + ' (' + (bilA.bp - bilA.bc >= 0 ? '+' : '') + (bilA.bp - bilA.bc) + ')', true, true);
                        y = vcRanksRow(ctx, y, 'Domicile (V-N-D)', bilH.hv + '-' + bilH.hn + '-' + bilH.hd, bilA.hv + '-' + bilA.hn + '-' + bilA.hd, false, false);
                        const stH = streakOf(hN), stA = streakOf(aN);
                        const stTxt = (st) => st ? (st.k + ' ' + (st.r > 0 ? 'victoire' + (st.k > 1 ? 's' : '') : (st.r < 0 ? 'défaite' + (st.k > 1 ? 's' : '') : 'nul')) + ' de suite') : '—';
                        y = vcRanksRow(ctx, y, 'Série en cours', stTxt(stH), stTxt(stA), stH && stH.r > 0, stA && stA.r > 0);
                        y = vcRanksRow(ctx, y, 'Extérieur (V-N-D)', bilH.av + '-' + bilH.an + '-' + bilH.ad, bilA.av + '-' + bilA.an + '-' + bilA.ad, false, false);
                        y += 16;
                    }
                    // ---- BUTS & FAUTES, MATCH PAR MATCH (v2.35) ----
                    if (seqH2.length || seqA2.length) {
                        y = vcSection(ctx, y, '📉', 'BUTS & FAUTES — MATCH PAR MATCH (saison en cours)');
                        vcPanel(ctx, y - 10, 216);
                        const mxG2 = Math.max(1, ...seqH2.concat(seqA2).map(x => Math.max(x.gf, x.ga)));
                        const mxP2 = Math.max(1, ...seqH2.concat(seqA2).map(x => x.pen || 0));
                        const drawSeq = (seq, x0, col, lab) => {
                            vcTxt(ctx, lab, x0, y + 18, 14, '#D1D5DB', 900, 'left', 480);
                            const n2 = seq.length, step = Math.min(32, 480 / Math.max(n2, 1));
                            seq.forEach((x, i) => {
                                const bx = x0 + 4 + i * step, bw = Math.max(6, step - 5);
                                const gh = x.gf ? Math.max(5, x.gf / mxG2 * 54) : 2;
                                const ga2 = x.ga ? Math.max(5, x.ga / mxG2 * 54) : 2;
                                ctx.beginPath(); rr(ctx, bx, y + 76 - gh, bw, gh, 2); ctx.fillStyle = x.gf ? col : 'rgba(255,255,255,0.12)'; ctx.fill();
                                ctx.beginPath(); rr(ctx, bx, y + 80, bw, ga2, 2); ctx.fillStyle = x.ga ? 'rgba(255,255,255,0.30)' : 'rgba(255,255,255,0.10)'; ctx.fill();
                                const ph = (x.pen != null && x.pen) ? Math.max(3, x.pen / mxP2 * 20) : 2;
                                ctx.beginPath(); rr(ctx, bx, y + 108, bw, ph, 2); ctx.fillStyle = x.pen ? 'rgba(251,191,36,0.85)' : 'rgba(255,255,255,0.08)'; ctx.fill();
                                if (i % 3 === 0) vcTxt(ctx, x.d.slice(0, 5), bx + bw / 2, y + 144, 9, '#6B7280', 700, 'center', step);
                            });
                            const moy2 = seq.length ? seq.reduce((s2, x) => s2 + x.gf, 0) / seq.length : 0;
                            const withPen = seq.filter(x => x.pen != null);
                            vcTxt(ctx, (seq.length ? moy2.toFixed(1).replace('.', ',') + ' buts/m' : '—') + (withPen.length ? '   ·   ' + Math.round(seq.reduce((s2, x) => s2 + (x.pen || 0), 0) / withPen.length * 10) / 10 + ' min de pénalités/match' : '   ·   pénalités : pas de déroulé archivé'), x0, y + 166, 12, '#9CA3AF', 700, 'left', 480);
                        };
                        drawSeq(seqH2, 70, '#60A5FA', hN);
                        drawSeq(seqA2, 630, '#F87171', aN);
                        vcTxt(ctx, '■ haut : buts marqués    ■ bas : buts encaissés    ■ ambre : minutes de pénalité', VC_W / 2, y + 194, 11, '#6B7280', 700, 'center', VC_W - 160);
                        y += 228;
                    }
                    // ---- CHIFFRES ----
                    y = vcSection(ctx, y, '💪', 'LES CHIFFRES QUI PARLENT (saison en cours)');
                    const rowDefs = [
                        ['Attaque', (t) => { const v = avgOf(t, (a, b) => a || 0); return v == null ? '—' : fmt1(v) + ' buts/m'; }],
                        ['Défense', (t) => { const v = avgOf(t, (a, b) => b || 0); return v == null ? '—' : fmt1(v) + ' buts/m'; }],
                        ['Tirs cadrés', (t) => { const s = stOf(t); return s && s.shotsN ? fmt1(s.shotsF / s.shotsN) + ' / match' : '—'; }],
                        ['Supériorité', (t) => { const s = stOf(t); return s && s.ppOcc ? fmtPct(s.supG / s.ppOcc * 100) : '—'; }],
                        ['Infériorité', (t) => { const s = stOf(t); return s && s.penN ? fmtPct((1 - s.infGa / s.penN) * 100) : '—'; }],
                        ['Discipline', (t) => { const s = stOf(t); return s && s.mj ? fmt1(s.penMin / s.mj) + ' min/m' : '—'; }]
                    ];
                    vcPanel(ctx, y - 10, rowDefs.length * 32 + 30);
                    y += 8;
                    rowDefs.forEach((d) => { y = vcRanksRow(ctx, y, d[0], d[1](hN), d[1](aN), true, true); });
                    y += 16;
                    // ---- FACE-À-FACE ----
                    y = vcSection(ctx, y, '⚔️', 'FACE-À-FACE (en base)');
                    const bal = { h: 0, n: 0, a: 0 };
                    h2h.forEach(x => { const s1 = Number(x.scoreHome) || 0, s2 = Number(x.scoreAway) || 0; if (s1 === s2) bal.n++; else if ((s1 > s2) === (normalize(hN) === normalize(x.homeTeam))) bal.h++; else bal.a++; });
                    if (h2h.length) {
                        vcPanel(ctx, y - 10, 44 + Math.min(h2h.length, 3) * 28 + 12);
                        vcTxt(ctx, hN + ' ' + bal.h + ' victoire' + (bal.h > 1 ? 's' : '') + ' · ' + bal.n + ' nul' + (bal.n > 1 ? 's' : '') + ' · ' + bal.a + ' victoire' + (bal.a > 1 ? 's' : '') + ' ' + aN, VC_W / 2, y + 16, 15, '#F9FAFB', 800, 'center', VC_W - 140);
                        let yy = y + 48;
                        [...h2h].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 3).forEach(x => {
                            vcTxt(ctx, String(x.date || '').slice(5, 10), 110, yy, 13, '#6B7280', 700);
                            vcTxt(ctx, x.homeTeam + '  ' + (x.scoreHome ?? '?') + ' – ' + (x.scoreAway ?? '?') + '  ' + x.awayTeam + (x.isProl ? ' (ap)' : ''), 180, yy, 14, '#D1D5DB', 600, 'left', 700);
                            yy += 28;
                        });
                        y = yy + 12;
                    } else { vcTxt(ctx, 'Aucune confrontation en base : c\u2019est une première.', VC_W / 2, y + 12, 14, '#9CA3AF', 600, 'center'); y += 50; }
                    // ---- ADVERSAIRES COMMUNS (v2.34) ----
                    y = vcSection(ctx, y, '🧭', 'ADVERSAIRES COMMUNS DÉJÀ AFFRONTÉS (QUI EN A TIRÉ LE MIEUX ?)');
                    if (commonOpps.length) {
                        const rowsC = commonOpps.slice(0, 6);
                        vcPanel(ctx, y - 10, rowsC.length * 30 + (commonOpps.length > 6 ? 100 : 80));
                        vcTxt(ctx, 'BILAN CONTRE CHACUN — V-N-D (différence de buts)', VC_W / 2, y + 12, 11, '#6B7280', 700, 'center');
                        let cy2 = y + 40;
                        let avH = 0, avA = 0, avN = 0;
                        rowsC.forEach(o => {
                            const rH = recVs(hN, o), rA = recVs(aN, o);
                            const d2 = rH.pts - rA.pts;
                            if (d2 > 0) avH++; else if (d2 < 0) avA++; else avN++;
                            const recTxt = (r) => r.w + '-' + r.n + '-' + r.l + ' (' + (r.gf - r.ga >= 0 ? '+' : '') + (r.gf - r.ga) + ')';
                            vcTxt(ctx, dispOf(o), VC_W / 2, cy2, 13, '#9CA3AF', 800, 'center', 230);
                            vcTxt(ctx, recTxt(rH), 555, cy2, 14, d2 > 0 ? '#93C5FD' : '#64748B', d2 > 0 ? 900 : 600, 'right', 290);
                            vcTxt(ctx, recTxt(rA), 645, cy2, 14, d2 < 0 ? '#FCA5A5' : '#64748B', d2 < 0 ? 900 : 600, 'left', 290);
                            cy2 += 30;
                        });
                        vcTxt(ctx, 'Avantage sur ces adversaires : ' + hN + ' ' + avH + ' · ' + aN + ' ' + avA + (avN ? ' · équilibré ' + avN : ''), VC_W / 2, cy2 + 14, 14, '#F9FAFB', 800, 'center', VC_W - 160);
                        if (commonOpps.length > 6) vcTxt(ctx, '+ ' + (commonOpps.length - 6) + ' autre(s) adversaire(s) commun(s)…', VC_W / 2, cy2 + 34, 11, '#6B7280', 600, 'center');
                        const cumH9 = commonOpps.reduce((s9, o) => { const r9 = recVs(hN, o); return { g: s9.g + r9.gf, c: s9.c + r9.ga }; }, { g: 0, c: 0 });
                        const cumA9 = commonOpps.reduce((s9, o) => { const r9 = recVs(aN, o); return { g: s9.g + r9.gf, c: s9.c + r9.ga }; }, { g: 0, c: 0 });
                        const dH9 = cumH9.g - cumH9.c, dA9 = cumA9.g - cumA9.c;
                        vcTxt(ctx, 'Cumul sur tous ces matchs communs : ' + hN + ' ' + cumH9.g + ' pour / ' + cumH9.c + ' contre (' + (dH9 >= 0 ? '+' : '') + dH9 + ') · ' + aN + ' ' + cumA9.g + ' pour / ' + cumA9.c + ' contre (' + (dA9 >= 0 ? '+' : '') + dA9 + ') — ' + (dH9 > dA9 ? 'avantage ' + hN : (dA9 > dH9 ? 'avantage ' + aN : 'égalité parfaite')), VC_W / 2, cy2 + (commonOpps.length > 6 ? 54 : 34), 12, '#FBBF24', 700, 'center', VC_W - 140);
                        y = cy2 + (commonOpps.length > 6 ? 80 : 58);
                    } else { vcTxt(ctx, 'Aucun adversaire déjà affronté par les deux équipes pour le moment.', VC_W / 2, y + 12, 14, '#9CA3AF', 600, 'center'); y += 44; }
                    // ---- GARDIENS ----
                    const gkH = gkOf(hN), gkA = gkOf(aN);
                    if (gkH || gkA) {
                        y = vcSection(ctx, y, '🥅', 'LE DUEL DES GARDIENS (saison en cours)');
                        const gkTxt = (g) => g ? (String(g.name || '?') + ' — MJ ' + (g.mj || 0) + ' · V ' + (g.v || 0) + (Number(g.blan) ? ' · Blans ' + g.blan : '') + (num(g.moy) != null ? ' · ' + fmt1(g.moy) + ' but/m' : '') + (num(g.pct) != null ? ' · ' + num(g.pct).toFixed(1).replace('.', ',') + ' % arrêts' : '')) : 'Stats gardiens non importées';
                        // v2.36 : verdict du duel (seuil de sévérité : 0,3 pt d’arrêts, 0,1 but/match)
                        let gkAdv = null;
                        if (gkH && gkA && num(gkH.pct) != null && num(gkA.pct) != null && Math.abs(num(gkH.pct) - num(gkA.pct)) > 0.3) gkAdv = num(gkH.pct) > num(gkA.pct) ? hN : aN;
                        else if (gkH && gkA && num(gkH.moy) != null && num(gkA.moy) != null && Math.abs(num(gkH.moy) - num(gkA.moy)) > 0.1) gkAdv = num(gkH.moy) < num(gkA.moy) ? hN : aN;
                        vcPanel(ctx, y - 10, 118);
                        vcTxt(ctx, gkTxt(gkH), 90, y + 20, 14, '#93C5FD', 700, 'left', VC_W / 2 - 120);
                        vcTxt(ctx, gkTxt(gkA), VC_W - 90, y + 20, 14, '#FCA5A5', 700, 'right', VC_W / 2 - 120);
                        vcTxt(ctx, gkAdv ? '🏆 Avantage du duel : ' + gkAdv : 'Duel équilibré entre les poteaux (ou stats incomplètes).', VC_W / 2, y + 52, 14, gkAdv ? '#FBBF24' : '#9CA3AF', 800, 'center', VC_W - 160);
                        vcTxt(ctx, 'Stats officielles importées (Admin → Import FFHG → Top gardiens ligue)', VC_W / 2, y + 76, 11, '#4B5563', 600, 'center');
                        y += 128;
                    }
                    // ---- BUTEURS & POINTEURS ----
                    y = vcSection(ctx, y, '🥇', 'BUTEURS & POINTEURS (saison en cours — déroulés archivés)');
                    const but3 = (t) => {
                        const pkg = plPkg(t);
                        if (pkg && pkg.players.length) return pkg.players.filter(q => q.g > 0).sort((a, b) => b.g - a.g).slice(0, 3).map(q => ({ name: q.name, goals: q.g, pts: q.pts, form5: q.form5 }));
                        return plyOf(t).filter(q => Number(q.goals) > 0).sort((a, b) => (Number(b.goals) || 0) - (Number(a.goals) || 0)).slice(0, 3);
                    };
                    const bh = but3(hN), ba = but3(aN);
                    const hasTopL = topL && (normalize(topL.team) === normalize(hN) || normalize(topL.team) === normalize(aN));
                    // v2.34 : joueurs des deux équipes présents dans le top 10 pointeurs de la ligue
                    const top10 = (leaguePlayers || []).filter(q => q && String(q.season) === String(activeSeason)).sort((a, b) => (Number(b.pts) || 0) - (Number(a.pts) || 0)).slice(0, 10);
                    const in10 = (t) => top10.map((q, i) => ({ q, p: i + 1 })).filter(x => normalize(x.q.team) === normalize(t));
                    const t10H = in10(hN), t10A = in10(aN);
                    // v2.39 : ligne « forme + duo » sous le top 3 (déroulés archivés seulement)
                    const hotTxt = (t) => {
                        const pkg = plPkg(t);
                        if (!pkg || !pkg.players.length) return '';
                        const live = pkg.players.filter(q => q.form5 != null);
                        const hot = live.length ? live.slice().sort((a, b) => (b.form5 - a.form5) || (b.pts - a.pts))[0] : null;
                        const duo = (pkg.duos && pkg.duos[0]) || null;
                        return (hot && hot.form5 >= 4 ? '🔥 ' + hot.name + ' (' + hot.form5 + ' pts/5 dern.)' : '') + (duo ? (hot && hot.form5 >= 4 ? ' · 🤝 ' : '🤝 ') + duo.label + ' (' + duo.n + 'x)' : '');
                    };
                    const liveInfo = !!((plPkg(hN) && plPkg(hN).players.length) || (plPkg(aN) && plPkg(aN).players.length));
                    vcPanel(ctx, y - 10, Math.max(bh.length, ba.length, 1) * 28 + (hasTopL ? 72 : 40) + ((t10H.length || t10A.length) ? 46 : 0) + ((liveInfo && (hotTxt(hN) || hotTxt(aN))) ? 28 : 0) + 18);
                    let by = y + 16;
                    if (!bh.length && !ba.length) vcTxt(ctx, 'Aucun but dans les déroulés archivés de ces équipes (collecte les manquants dans Admin), et import officiel absent.', VC_W / 2, by, 13, '#9CA3AF', 600, 'center', VC_W - 160);
                    // v2.40 : en-tête d'équipe au-dessus de chaque colonne — plus de doute sur qui est qui
                    const col3 = (arr, col, right, lab) => {
                        vcTxt(ctx, String(lab || '').toUpperCase(), right ? VC_W - 90 : 90, by + 2, 12, col, 900, right ? 'right' : 'left', 310);
                        arr.forEach((q, i) => {
                            const yy = by + 20 + i * 28;
                            const ptsTxt = (Number(q.goals) || 0) + ' buts · ' + (q.pts || 0) + ' pts' + (q.form5 != null ? ' · dern. ' + q.form5 : '');
                            if (right) { vcTxt(ctx, ptsTxt, VC_W - 240, yy, 13, '#9CA3AF', 600, 'right'); vcTxt(ctx, String(q.name || '?'), VC_W - 90, yy, 15, i === 0 ? col : '#E5E7EB', i === 0 ? 900 : 600, 'right', 310); }
                            else { vcTxt(ctx, (i + 1) + '. ' + String(q.name || '?'), 90, yy, 15, i === 0 ? col : '#E5E7EB', i === 0 ? 900 : 600, 'left', 310); vcTxt(ctx, ptsTxt, 420, yy, 13, '#9CA3AF', 600, 'left'); }
                        });
                    };
                    col3(bh, '#60A5FA', false, hN); col3(ba, '#F87171', true, aN);
                    by += Math.max(bh.length, ba.length, 1) * 28 + 26;
                    if (liveInfo && (hotTxt(hN) || hotTxt(aN))) {
                        vcTxt(ctx, hotTxt(hN), 90, by + 2, 12, '#FDBA74', 700, 'left', 470);
                        vcTxt(ctx, hotTxt(aN), VC_W - 90, by + 2, 12, '#FDBA74', 700, 'right', 470);
                        by += 26;
                    }
                    if (hasTopL) { vcTxt(ctx, '★ Meilleur pointeur de la ligue : ' + topL.name + ' (' + (topL.pts || 0) + ' pts) — ' + topL.team, VC_W / 2, by + 14, 14, '#FBBF24', 800, 'center', VC_W - 140); by += 40; }
                    if (t10H.length || t10A.length) {
                        vcTxt(ctx, 'TOP 10 POINTEURS DE LA LIGUE', VC_W / 2, by + 10, 10, '#6B7280', 800, 'center');
                        const t10Txt = (arr) => arr.length ? arr.map(x => x.p + '. ' + String(x.q.name || '?') + ' (' + (x.q.pts || 0) + ' pts)').join(' · ') : '—';
                        vcTxt(ctx, t10Txt(t10H), 90, by + 30, 13, '#93C5FD', 700, 'left', 490);
                        vcTxt(ctx, t10Txt(t10A), VC_W - 90, by + 30, 13, '#FCA5A5', 700, 'right', 490);
                        by += 46;
                    }
                    y = by + 16;
                    // ---- DÉPENDANCE AU TOP 3 (v2.36) ----
                    if (depH2 != null || depA2 != null) {
                        y = vcSection(ctx, y, '⛓️', 'DÉPENDANCE AU TOP 3 — PART DES BUTS SIGNÉE PAR LES 3 MEILLEURS POINTEURS');
                        vcPanel(ctx, y - 10, 118);
                        const barDep = (x0, w, val, col, lab) => {
                            vcTxt(ctx, lab, x0, y + 22, 14, '#D1D5DB', 900, 'left', w - 70);
                            vcTxt(ctx, val != null ? val + ' %' : '—', x0 + w, y + 22, 15, col, 900, 'right');
                            ctx.beginPath(); rr(ctx, x0, y + 34, w, 14, 7); ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fill();
                            if (val != null) { ctx.beginPath(); rr(ctx, x0, y + 34, Math.max(12, w * Math.min(val, 100) / 100), 14, 7); ctx.fillStyle = col; ctx.fill(); }
                        };
                        barDep(90, 470, depH2, '#60A5FA', hN);
                        barDep(640, 470, depA2, '#F87171', aN);
                        vcTxt(ctx, 'Plus c’est haut, plus l’équipe compte sur son top 3 pour marquer : un top 3 muet = une équipe qui ne marque plus.', VC_W / 2, y + 74, 11, '#9CA3AF', 600, 'center', VC_W - 160);
                        vcTxt(ctx, 'Le pronostic du site intègre déjà forme, dom/ext, fatigue et absents déclarés — la dépendance au top 3 reste un indicateur de lecture.', VC_W / 2, y + 94, 11, '#6B7280', 600, 'center', VC_W - 160);
                        y += 130;
                    }
                    // ---- CLASSEMENT PROJETÉ ----
                    y = vcSection(ctx, y, '📊', 'CLASSEMENT PROJETÉ À L’ISSUE DU MATCH (victoire +3 · nul +1)');
                    if (rank.length) {
                        const scA = vcScen(rank, normalize(hN), normalize(aN));
                        const scB = vcScen(rank, normalize(aN), normalize(hN));
                        vcPanel(ctx, y - 8, 118); y += 8;
                        const cell = (x0, w, lab, val, hot) => { ctx.beginPath(); rr(ctx, x0, y, w, 40, 10); ctx.fillStyle = hot ? 'rgba(217,4,41,0.4)' : 'rgba(255,255,255,0.06)'; ctx.fill(); vcTxt(ctx, lab, x0 + w / 2, y + 16, 11, '#9CA3AF', 700, 'center', w - 10); vcTxt(ctx, String(val), x0 + w / 2, y + 33, 14, hot ? '#F9FAFB' : '#E5E7EB', 800, 'center'); };
                        const rowS = (t, base, o, hot) => { vcTxt(ctx, t, 90, y + 25, 14, '#D1D5DB', 700, 'left', 190); vcTxt(ctx, base, 285, y + 25, 13, '#9CA3AF', 600, 'left', 120); cell(410, 190, 'Si victoire', o.v + 'ᵉ', hot === 'v'); cell(610, 190, 'Si nul', o.n + 'ᵉ', hot === 'n'); cell(810, 190, 'Si défaite', o.d + 'ᵉ', hot === 'd'); y += 50; };
                        rowS(hN, posOf(hN), scA, 'v');
                        rowS(aN, posOf(aN), scB, 'd');
                        // v2.34 : enjeux — écart au leader et zone playoffs pour chaque issue
                        const scenInfo = (tN, oppN, dv, do_) => {
                            const i0 = rank.findIndex(r => normalize(r.team) === tN);
                            if (i0 < 0) return null;
                            const rows = rank.map(r => ({ p: (r.pts || 0) + (normalize(r.team) === tN ? dv : 0) + (normalize(r.team) === oppN ? do_ : 0) }));
                            const my = rows[i0].p;
                            let pos = 1; rows.forEach((r, i) => { if (i !== i0 && (r.p > my || (r.p === my && i < i0))) pos++; });
                            const leadP = Math.max(...rows.map(r => r.p));
                            return { pos, gapL: leadP - my, inP: pos <= spots };
                        };
                        const segTxt = (s2) => s2 ? (s2.pos + 'ᵉ · ' + (s2.gapL === 0 ? 'PREND LA TÊTE' : 'à ' + s2.gapL + ' pt' + (s2.gapL > 1 ? 's' : '') + ' du 1er') + ' · ' + (s2.inP ? 'zone playoffs' : 'HORS zone')) : '—';
                        vcPanel(ctx, y, 108);
                        vcTxt(ctx, hN, 90, y + 24, 13, '#93C5FD', 900, 'left', 200);
                        vcTxt(ctx, 'si victoire', 300, y + 24, 11, '#6B7280', 800, 'left', 120);
                        vcTxt(ctx, segTxt(scenInfo(nrm(hN), nrm(aN), 3, 0)), 420, y + 24, 13, '#93C5FD', 700, 'left', 460);
                        vcTxt(ctx, 'si défaite', 300, y + 46, 11, '#6B7280', 800, 'left', 120);
                        vcTxt(ctx, segTxt(scenInfo(nrm(hN), nrm(aN), 0, 3)), 420, y + 46, 13, '#93C5FD', 700, 'left', 460);
                        vcTxt(ctx, aN, VC_W - 90, y + 70, 13, '#FCA5A5', 900, 'right', 200);
                        vcTxt(ctx, 'si victoire', 780, y + 70, 11, '#6B7280', 800, 'right', 120);
                        vcTxt(ctx, segTxt(scenInfo(nrm(aN), nrm(hN), 3, 0)), 660, y + 70, 13, '#FCA5A5', 700, 'right', 460);
                        vcTxt(ctx, 'si défaite', 780, y + 92, 11, '#6B7280', 800, 'right', 120);
                        vcTxt(ctx, segTxt(scenInfo(nrm(aN), nrm(hN), 0, 3)), 660, y + 92, 13, '#FCA5A5', 700, 'right', 460);
                        y += 120;
                    }
                    // ---- TEMPES (v2.49) : où le but risque de tomber, comparé à la ligue ----
                    if ((thP.h && thP.h.n >= 2) || (thP.a && thP.a.n >= 2)) {
                        y = vcSection(ctx, y, '⏱️', 'LES TEMPES — OÙ LE BUT RISQUE DE TOMBER (déroulés archivés)');
                        vcPanel(ctx, y - 10, 256);
                        const colX = [470, 610, 750, 890];
                        let ry = y + 20;
                        vcTxt(ctx, 'Part des buts par tiers', 90, ry, 11, '#6B7280', 800, 'left', 320);
                        ['T1 (0-20 min)', 'T2 (20-40)', 'T3 (40-60)', 'Prol.'].forEach((t9, i) => vcTxt(ctx, t9, colX[i], ry, 11, '#6B7280', 800, 'center'));
                        ry += 24;
                        const lgP = thLgPct(thP.lg);
                        const thRow = (lab, arr, col) => {
                            vcTxt(ctx, lab, 90, ry, 13, col, 800, 'left', 360);
                            arr.forEach((v, i) => {
                                const hot = lgP && i < 3 && v >= lgP[i] + 6;
                                vcTxt(ctx, v + ' %', colX[i], ry, 13, hot ? '#FBBF24' : '#E5E7EB', hot ? 900 : 700, 'center');
                            });
                            ry += 26;
                        };
                        if (thP.h && thP.h.n >= 2) { thRow(hN + ' marque', thPctOf(thP.h, 'gf') || [0, 0, 0, 0], '#93C5FD'); thRow(hN + ' encaisse', thPctOf(thP.h, 'ga') || [0, 0, 0, 0], '#FCA5A5'); }
                        if (thP.a && thP.a.n >= 2) { thRow(aN + ' marque', thPctOf(thP.a, 'gf') || [0, 0, 0, 0], '#93C5FD'); thRow(aN + ' encaisse', thPctOf(thP.a, 'ga') || [0, 0, 0, 0], '#FCA5A5'); }
                        if (lgP) thRow('Ligue entière', lgP, '#9CA3AF');
                        const rlT = thReadLine(thP.h, thP.a, hN, aN, thP.lg);
                        if (rlT) {
                            const bitsT = rlT.replace('D’après les déroulés archivés : ', '').replace(/\.\s*$/, '').split(' · ');
                            vcTxt(ctx, 'Lecture : ' + bitsT.slice(0, 2).join(' · ') + (bitsT.length > 2 ? ' ·' : '.'), VC_W / 2, ry + 8, 13, '#FBBF24', 800, 'center', VC_W - 160);
                            if (bitsT.length > 2) vcTxt(ctx, bitsT.slice(2).join(' · ') + '.', VC_W / 2, ry + 28, 12, '#FBBF24', 700, 'center', VC_W - 160);
                            vcTxt(ctx, 'Plus un % dépasse la ligne ligue, plus le tiers est chaud.', VC_W / 2, ry + (bitsT.length > 2 ? 48 : 28), 11, '#9CA3AF', 600, 'center', VC_W - 160);
                        } else vcTxt(ctx, 'Répartitions proches de la moyenne de la ligue : pas de tiers à risque identifié.', VC_W / 2, ry + 8, 12, '#9CA3AF', 600, 'center', VC_W - 160);
                        y += 266;
                    }
                    // ---- SCÉNARIO DU MATCH (v2.50) : prévision de lecture « qui marque quand » — PAS le modèle ----
                    {
                        const wtH = (thP.h && thP.h.n >= 2 && typeof thWeatherTxt === 'function') ? thWeatherTxt(thP.h, thP.lg) : null;
                        const wtA = (thP.a && thP.a.n >= 2 && typeof thWeatherTxt === 'function') ? thWeatherTxt(thP.a, thP.lg) : null;
                        const clash = (typeof thClash === 'function') ? thClash(thP.h, thP.a, hN, aN, thP.lg) : null;
                        const lamH9 = p ? (p.lamH || 0) : 0, lamA9 = p ? (p.lamA || 0) : 0;
                        const hasChart = !!(clash && clash.shareA && lamH9 + lamA9 > 0.1);
                        if (wtH || wtA || clash) {
                            y = vcSection(ctx, y, '🎬', 'NOTRE SCÉNARIO DU MATCH (indicateur de lecture, pas le modèle)');
                            const panelH = (wtH ? 28 : 0) + (wtA ? 28 : 0) + (clash ? clash.lines.length * 28 : 0) + (hasChart ? 150 : 0) + 30;
                            vcPanel(ctx, y - 10, panelH + 28);
                            let cy = y + 18;
                            if (wtH) { vcTxt(ctx, hN + ' : ' + wtH.emoji + ' ' + wtH.label, 90, cy, 13, wtH.col, 800, 'left', VC_W - 180); cy += 28; }
                            if (wtA) { vcTxt(ctx, aN + ' : ' + wtA.emoji + ' ' + wtA.label, 90, cy, 13, wtA.col, 800, 'left', VC_W - 180); cy += 28; }
                            if (clash) clash.lines.forEach(s9 => { vcTxt(ctx, '• ' + s9, 90, cy, 14, '#E5E7EB', 600, 'left', VC_W - 180); cy += 28; });
                            if (hasChart) {
                                vcTxt(ctx, 'Chrono prévu des buts (estimation indicative)', 90, cy, 11, '#6B7280', 800, 'left', 500);
                                cy += 10;
                                const gw = (VC_W - 560) / 4, bx = 290, base = cy + 88, maxH = 74;
                                const egH9 = [0, 1, 2, 3].map(i => lamH9 * clash.shareA[i]);
                                const egA9 = [0, 1, 2, 3].map(i => lamA9 * clash.shareB[i]);
                                const mx9 = Math.max(0.4, ...egH9, ...egA9);
                                ['T1', 'T2', 'T3', 'Prol.'].forEach((t9, i) => {
                                    const gx = bx + i * gw;
                                    const h1 = egH9[i] / mx9 * maxH, h2 = egA9[i] / mx9 * maxH;
                                    ctx.fillStyle = 'rgba(96,165,250,0.85)'; ctx.fillRect(gx + 12, base - h1, 44, Math.max(2, h1));
                                    ctx.fillStyle = 'rgba(248,113,113,0.85)'; ctx.fillRect(gx + 62, base - h2, 44, Math.max(2, h2));
                                    vcTxt(ctx, egH9[i] >= 0.05 ? fmt1(egH9[i]) : '·', gx + 34, base + 16, 11, '#93C5FD', 800, 'center');
                                    vcTxt(ctx, egA9[i] >= 0.05 ? fmt1(egA9[i]) : '·', gx + 84, base + 16, 11, '#FCA5A5', 800, 'center');
                                    vcTxt(ctx, t9, gx + 59, base + 34, 11, '#6B7280', 800, 'center');
                                });
                                vcTxt(ctx, 'Buts attendus par tiers · ' + hN + ' (bleu) vs ' + aN + ' (rouge)', 90, base + 16, 11, '#9CA3AF', 700, 'left', 190);
                                cy = base + 54;
                            }
                            vcTxt(ctx, 'Basé sur les déroulés archivés : ça se précise au fil des matchs, et ça ne change pas le calcul du modèle.', 90, cy + 2, 10, '#6B7280', 600, 'left', VC_W - 180);
                            y = cy + 40;
                        }
                    }
                    // ---- LA RENCONTRE TYPE (v2.53) : hypothétique et COHÉRENTE avec la prédiction affichée ----
                    try {
                        const clash9 = (typeof thClash === 'function') ? thClash(thP.h, thP.a, hN, aN, thP.lg) : null;
                        const hasP9 = !!(expS && expS[0] != null);
                        const regH9 = hasP9 ? Number(expS[0]) : (p ? Math.round(p.lamH || 0) : 0);
                        const regA9 = hasP9 ? Number(expS[1]) : (p ? Math.round(p.lamA || 0) : 0);
                        const isDr9 = hasP9 && !!expDr;
                        const wnH9 = isDr9 && expWn !== 'A';
                        if ((hasP9 || p) && (regH9 + regA9) > 0 && (typH || typA || clash9)) {
                            const dist9 = (tot, sh) => {
                                if (!sh || !sh.length) { const b9 = Math.floor(tot / 3), r9 = tot - 3 * b9; return [b9 + (r9 > 0 ? 1 : 0), b9 + (r9 > 1 ? 1 : 0), b9, 0]; }
                                const raw9 = [0, 1, 2, 3].map(i => tot * (Number(sh[i]) || 0));
                                const fl9 = raw9.map(Math.floor);
                                const rest9 = tot - fl9.reduce((a, b) => a + b, 0);
                                [0, 1, 2, 3].sort((a, b) => (raw9[b] - fl9[b]) - (raw9[a] - fl9[a])).slice(0, Math.max(0, Math.min(4, rest9))).forEach(i => fl9[i]++);
                                return fl9;
                            };
                            const gH9 = dist9(regH9, clash9 ? clash9.shareA : null);
                            const gA9 = dist9(regA9, clash9 ? clash9.shareB : null);
                            if (isDr9) { if (wnH9) gH9[3]++; else gA9[3]++; } // nul prédit : le but de la victoire a.p. tombe en prolongation
                            const rot9 = (list, k) => (list && list.length) ? (String((list[k % list.length] || {}).name || '').split(' ')[0] || 'Équipe') : 'Équipe';
                            const t3H9 = (typeof top3Of2 === 'function') ? top3Of2(hN) : null;
                            const t3A9 = (typeof top3Of2 === 'function') ? top3Of2(aN) : null;
                            const evs9 = [];
                            let cH9 = 0, cA9 = 0;
                            for (let p9 = 0; p9 < 4; p9++) {
                                for (let i9 = 0; i9 < gH9[p9]; i9++) { const tE9 = p9 * 1200 + Math.round((i9 + 1) * 1200 / (gH9[p9] + 1)); evs9.push({ t: Math.min(p9 === 3 ? 3850 : p9 * 1200 + 1195, tE9), home: true, who: rot9(t3H9, cH9++) }); }
                                for (let i9 = 0; i9 < gA9[p9]; i9++) { const tE9 = p9 * 1200 + Math.round((i9 + 1) * 1200 / (gA9[p9] + 1)) + 40; evs9.push({ t: Math.min(p9 === 3 ? 3870 : p9 * 1200 + 1197, tE9), home: false, who: rot9(t3A9, cA9++) }); }
                            }
                            evs9.sort((a, b) => a.t - b.t);
                            for (let i9 = 1; i9 < evs9.length; i9++) if (evs9[i9].t - evs9[i9 - 1].t < 40) evs9[i9].t = Math.min(3880, evs9[i9 - 1].t + 40); // deux buts jamais à la même minute
                            const penAvg9 = (ag) => { const o9 = [0, 0, 0, 0]; if (ag && ag.matches && ag.n) { ag.matches.forEach(r9 => { (r9.pm || []).forEach((v9, i9) => { o9[i9] += Number(v9) || 0; }); }); for (let i9 = 0; i9 < 4; i9++) o9[i9] /= ag.n; } return o9; };
                            const paH9 = penAvg9(thP.h), paA9 = penAvg9(thP.a);
                            const pens9 = [];
                            for (let p9 = 0; p9 < 4; p9++) {
                                for (let i9 = 0; i9 < Math.min(3, Math.round(paH9[p9])); i9++) pens9.push({ p: p9, home: true, i: i9 });
                                for (let i9 = 0; i9 < Math.min(3, Math.round(paA9[p9])); i9++) pens9.push({ p: p9, home: false, i: i9 });
                            }
                            const nPenTot9 = Math.round(paH9.reduce((a, b) => a + b, 0) + paA9.reduce((a, b) => a + b, 0));
                            y = vcSection(ctx, y, '🎭', 'LA RENCONTRE TYPE — HYPOTHÉTIQUE (cohérente avec la prédiction)');
                            vcPanel(ctx, y - 10, 232);
                            vcTxt(ctx, 'Score prévu : ' + regH9 + ' – ' + regA9 + (isDr9 ? ' ap' : ''), 90, y + 22, 22, '#F9FAFB', 900, 'left', 560);
                            vcTxt(ctx, 'Identique à la prédiction du modèle affichée plus haut.', 700, y + 10, 11, '#FBBF24', 700, 'left', 410);
                            vcTxt(ctx, 'Répartition des buts par tiers d’après les déroulés archivés de chaque équipe.', 700, y + 26, 11, '#9CA3AF', 600, 'left', 410);
                            vcTxt(ctx, '≈ ' + (typH ? typH.shots : '—') + ' tirs cadrés (' + hN + ') · ' + (typA ? typA.shots : '—') + ' (' + aN + ')' + (nPenTot9 ? ' · ≈ ' + nPenTot9 + ' min de pénalités au total' : ''), 90, y + 46, 11, '#6B7280', 600, 'left', 1020);
                            const ty9 = y + 100, x09 = 300, span9 = VC_W - 390;
                            const xxOf9 = (t9) => x09 + span9 * (t9 <= 3600 ? 0.8 * (t9 / 3600) : 0.8 + 0.2 * Math.min(1, (t9 - 3600) / 300));
                            ctx.strokeStyle = 'rgba(96,165,250,0.30)'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
                            ctx.beginPath(); ctx.moveTo(x09, ty9 - 24); ctx.lineTo(x09 + span9, ty9 - 24); ctx.stroke();
                            ctx.beginPath(); ctx.moveTo(x09, ty9 + 24); ctx.lineTo(x09 + span9, ty9 + 24); ctx.stroke();
                            ctx.setLineDash([]);
                            ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2;
                            ctx.beginPath(); ctx.moveTo(x09, ty9); ctx.lineTo(x09 + span9, ty9); ctx.stroke();
                            ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.10)';
                            [0, 1200, 2400, 3600].forEach(t9 => { const xx = xxOf9(t9); ctx.beginPath(); ctx.moveTo(xx, ty9 - 32); ctx.lineTo(xx, ty9 + 32); ctx.stroke(); });
                            ['0’', '20’', '40’', '60’', 'ap'].forEach((t9, i) => vcTxt(ctx, t9, xxOf9(i === 4 ? 3750 : i * 1200), ty9 + 46, 11, '#6B7280', 700, 'center'));
                            vcTxt(ctx, hN, 90, ty9 - 24, 12, '#60A5FA', 800, 'left', 200);
                            vcTxt(ctx, aN, 90, ty9 + 24, 12, '#F87171', 800, 'left', 200);
                            vcTxt(ctx, 'pénalités', 90, ty9 + 3, 10, 'rgba(245,158,11,0.95)', 700, 'left', 200);
                            evs9.forEach(e9 => {
                                const xx = xxOf9(e9.t), yy = e9.home ? ty9 - 24 : ty9 + 24;
                                ctx.beginPath(); ctx.arc(xx, yy, 6, 0, Math.PI * 2); ctx.fillStyle = e9.home ? '#60A5FA' : '#F87171'; ctx.fill();
                                vcTxt(ctx, Math.floor(e9.t / 60) + '’ ' + e9.who, xx, e9.home ? yy - 13 : yy + 19, 10, e9.home ? '#93C5FD' : '#FCA5A5', 700, 'center', 150);
                            });
                            pens9.forEach(q9 => {
                                const xx = xxOf9(q9.p === 3 ? 3660 + q9.i * 60 : q9.p * 1200 + 600 + q9.i * 120), yy = ty9 + (q9.home ? -9 : 9);
                                ctx.save(); ctx.translate(xx, yy); ctx.rotate(Math.PI / 4); ctx.fillStyle = 'rgba(245,158,11,0.9)'; ctx.fillRect(-4.5, -4.5, 9, 9); ctx.restore();
                            });
                            const leg9 = [];
                            if (typH && typH.scorer) leg9.push(hN + ' : ' + typH.scorer);
                            if (typA && typA.scorer) leg9.push(aN + ' : ' + typA.scorer);
                            vcTxt(ctx, '● but (bleu ' + hN + ', rouge ' + aN + ') · ◆ pénalité (moyennes par tiers)', 90, y + 198, 11, '#6B7280', 600, 'left', 640);
                            if (leg9.length) vcTxt(ctx, 'Buteurs les plus probables : ' + leg9.join(' · '), 90, y + 216, 11, '#E5E7EB', 700, 'left', VC_W - 180);
                            y += 236;
                        }
                    } catch (eRt9) {} // v2.55 : jamais la mort de toute l'image pour une section
                    // ---- BUTEURS PRESSENTIS & PASSÉS (v2.54) : déroulés archivés + MVP ----
                    try {
                        const scP = (typeof thScorersPack === 'function') ? await thScorersPack(hN, aN) : null;
                        if (scP && (scP.A.press.length || scP.B.press.length)) {
                            y = vcSection(ctx, y, '🎯', 'BUTEURS PRESSENTIS — ET DÉJÀ VUS EN FACE-À-FACE');
                            vcPanel(ctx, y - 10, 128);
                            const col9 = (x9, tNm, d9, colr) => {
                                vcTxt(ctx, tNm, x9, y + 16, 13, colr, 900, 'left', 480);
                                let yy9 = y + 38;
                                d9.press.forEach(p9 => { vcTxt(ctx, '• ' + p9.name + ' — ' + p9.goals + ' but' + (p9.goals > 1 ? 's' : '') + (p9.mvp ? '  ⭐ ' + p9.mvp + ' joueur du match' : ''), x9 + 14, yy9, 12, '#E5E7EB', 700, 'left', 460); yy9 += 22; });
                                if (d9.past.length) vcTxt(ctx, 'Déjà buteurs en face-à-face : ' + d9.past.map(p9 => p9.name + ' (' + p9.goals + ')').join(', '), x9 + 14, yy9 + 2, 10, '#9CA3AF', 600, 'left', 460);
                                if (d9.mvps.length && !d9.press.some(p9 => p9.mvp)) vcTxt(ctx, '⭐ Joueurs du match : ' + d9.mvps.map(p9 => p9.name + ' (' + p9.n + ')').join(', '), x9 + 14, yy9 + (d9.past.length ? 18 : 2), 10, '#FBBF24', 600, 'left', 460);
                            };
                            col9(90, hN, scP.A, '#60A5FA');
                            col9(VC_W / 2 + 20, aN, scP.B, '#F87171');
                            vcTxt(ctx, 'Buts crédités depuis les déroulés archivés de la saison (csc exclus) · ⭐ = élu joueur du match · indicatif.', 90, y + 122, 10, '#6B7280', 600, 'left', VC_W - 180);
                            y += 150;
                        }
                    } catch (eBp9) {} // v2.55 : idem, section facultative
                    vcTxt(ctx, 'Généré par Lynx Data Hub · modèle Poisson du site · classement et stats de la base · ' + new Date().toLocaleDateString('fr-FR'), VC_W / 2, y + 34, 13, '#6B7280', 600, 'center');
                    return y + 50;
                });
                vcSave(cv, 'lynx-recap-avant-match.png', 'vs-preview-preview');
            } catch (e) { appAlert('Génération impossible : ' + (e && e.message ? e.message : e)); }
            if (btn) { btn.disabled = false; btn.innerHTML = '📸 Récap avant-match (image)'; }
        }
        async function makeRecapCard() {
            const btn = document.getElementById('btn-vs-recap');
            if (btn) { btn.disabled = true; btn.innerHTML = '⏳ Génération…'; }
            try {
                const S = await seasonLiveStats();
                const cal = (allMatches || []).filter(x => x && x.season === activeSeason && (!x.type || x.type === 'Saison'));
                const played = cal.filter(x => isMatchFinished(x));
                const m = played.filter(x => /valence/i.test((x.homeTeam || '') + (x.awayTeam || ''))).sort((a, b) => new Date(b.date) - new Date(a.date))[0];
                if (!m) { appAlert('Aucun match joué pour les Lynx dans le calendrier de la saison.'); return; }
                const hN = m.homeTeam || '', aN = m.awayTeam || '';
                const lynxHome = /valence/i.test(hN), lynxWin = Number(lynxHome ? m.scoreHome : m.scoreAway) > Number(lynxHome ? m.scoreAway : m.scoreHome), lynxDraw = Number(m.scoreHome) === Number(m.scoreAway);
                let rep = null;
                try {
                    rep = (await dbFetchCol('live-reports')).map(d => d.data || {})
                        .filter(r => r && Array.isArray(r.events))
                        .filter(r => (normalize(r.homeTeam || '') === normalize(hN) && normalize(r.awayTeam || '') === normalize(aN)) || (normalize(r.homeTeam || '') === normalize(aN) && normalize(r.awayTeam || '') === normalize(hN)))
                        .sort((a, b) => String(b.dateRencontre || b.date || '').localeCompare(String(a.dateRencontre || a.date || '')))[0] || null;
                } catch (e) { rep = null; }
                const evs = rep ? (rep.events || []).filter(e => e && (e.ty === 'BUT' || /TIR|SHOT/i.test(String(e.ty || '')) || /PEN|PUN|SANCTION/i.test(String(e.ty || '')))).sort((x, y) => (Number(x.t) || 0) - (Number(y.t) || 0)) : [];
                const goals = evs.filter(e => e.ty === 'BUT');
                const shots = evs.filter(e => /TIR|SHOT/i.test(String(e.ty || '')));
                const pens = evs.filter(e => /PEN|PUN|SANCTION/i.test(String(e.ty || '')));
                const sideIsHome = (e) => e.side === 'H';
                const cnt = (arr, home) => arr.filter(e => sideIsHome(e) === home).length;
                let pred = null;
                try {
                    const prior = played.filter(x => new Date(x.date) < new Date(m.date));
                    if (prior.length >= 3) pred = predictMatch(buildPoolModel(prior), hN, aN, new Date(m.date).getTime());
                } catch (e) { pred = null; }
                const actual = Number(m.scoreHome) > Number(m.scoreAway) ? 'H' : (Number(m.scoreAway) > Number(m.scoreHome) ? 'A' : null);
                const good = pred && actual ? ((pred.pHomeWin >= pred.pAwayWin ? 'H' : 'A') === actual) : null;
                const rank = vcStandings(activeSeason);
                const spots = (getFormat(activeSeason).playoffSpots) || 8;
                const lynxPos = rank.findIndex(r => /valence/i.test(r.team));
                // v2.31 : magic number dans la carte (mêmes formules que le bloc Magic Number) + code couleur :
                // vert = les Lynx y arrivent seuls, orange = possible avec les résultats, rouge = compromis.
                let magicTxt = null, magicCol = '#F9FAFB';
                try {
                    const totalTeams = rank.length;
                    if (lynxPos >= 0 && totalTeams > spots) {
                        const srt = [...rank].sort((a, b) => (b.pts || 0) - (a.pts || 0));
                        const expG = (totalTeams - 1) * 2;
                        const cut = srt[spots];
                        if (cut) {
                            const mn = (cut.pts || 0) + Math.max(0, (expG - (cut.mj || 0)) * 3) - (rank[lynxPos].pts || 0) + 1;
                            const capL = 3 * (allMatches || []).filter(x => x && x.season === activeSeason && (!x.type || x.type === 'Saison') && !isMatchFinished(x) && /valence/i.test((x.homeTeam || '') + (x.awayTeam || ''))).length;
                            if (mn <= 0) { magicTxt = 'Playoffs assurées mathématiquement !'; magicCol = '#34D399'; }
                            else {
                                const w = Math.floor(mn / 3), r = mn % 3, p = [];
                                if (w) p.push(w + (w > 1 ? ' victoires' : ' victoire'));
                                if (r === 2) p.push('1 victoire en prolong');
                                if (r === 1) p.push('1 défaite en prolong');
                                magicTxt = 'Magic number : ' + mn + ' pts à prendre pour assurer les playoffs — ' + (p.join(' + ') || mn + ' pts') + (mn <= capL ? ' (à portée des Lynx seuls)' : '');
                                magicCol = mn <= capL ? '#34D399' : '#FBBF24';
                            }
                        }
                    }
                } catch (e) { magicTxt = null; }
                const inForm = [...(S.teams || [])].filter(t => t.streak > 0).sort((a, b) => b.streak - a.streak).slice(0, 2);
                const offForm = [...(S.teams || [])].filter(t => t.streak < 0).sort((a, b) => a.streak - b.streak).slice(0, 2);
                const prog = [...(S.teams || [])].filter(t => t.xN >= 2).map(t => ({ t, d: (t.realPts || 0) - Math.round(t.xPts || 0) })).sort((a, b) => b.d - a.d);
                const bestProg = prog[0] || null, worstProg = prog[prog.length - 1] || null;
                const mvp = rep && rep.mvps && rep.mvps.length ? rep.mvps[0] : (goals.length ? (() => { const c = {}; goals.forEach(g => { const n = String(g.who || '').replace(/\s*\(.*\)\s*/, '').trim(); if (n && !/csc/i.test(n)) c[n] = (c[n] || 0) + 1; }); const e = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return e ? e[0] : null; })() : null);
                const journeeN = m.journee != null ? Number(String(m.journee).replace(/^J/i, '')) : null;
                const otherRes = played.filter(x => x !== m && (journeeN != null && x.journee != null ? Number(String(x.journee).replace(/^J/i, '')) === journeeN : Math.abs(new Date(x.date) - new Date(m.date)) < 3 * 864e5));
                const topL = (leaguePlayers || []).filter(q => q && String(q.season) === String(activeSeason)).sort((a, b) => (Number(b.pts) || 0) - (Number(a.pts) || 0))[0] || null;
                const cv = await vcRender(async (ctx) => {
                    let y = 0;
                    await vcEmblem(ctx, 'Valence', 82, 62, 20);
                    vcTxt(ctx, 'LYNX DATA HUB — DOSSIER APRÈS-MATCH', 116, 70, 24, '#F9FAFB', 900, 'left', 660);
                    vcTxt(ctx, 'Journée ' + (m.journee != null ? String(m.journee).replace(/^J/i, '') : '?') + ' · ' + String(m.date || '').slice(5, 10) + ' · saison ' + activeSeason, VC_W - 60, 68, 15, '#9CA3AF', 700, 'right', 380);
                    // ---- HÉRO SCORE ----
                    y = 122;
                    await vcEmblem(ctx, hN, 150, y + 62, 58);
                    await vcEmblem(ctx, aN, VC_W - 150, y + 62, 58);
                    vcTxt(ctx, hN, 240, y + 42, 25, '#F9FAFB', 800, 'left', 300);
                    vcTxt(ctx, aN, VC_W - 240, y + 42, 25, '#F9FAFB', 800, 'right', 300);
                    ctx.save(); ctx.shadowColor = lynxWin ? 'rgba(52,211,153,0.7)' : 'rgba(217,4,41,0.7)'; ctx.shadowBlur = 26;
                    vcTxt(ctx, (m.scoreHome ?? '?') + ' – ' + (m.scoreAway ?? '?'), VC_W / 2, y + 78, 54, lynxWin ? '#34D399' : (lynxDraw ? '#E5E7EB' : '#F87171'), 900, 'center');
                    ctx.restore();
                    vcTxt(ctx, (lynxWin ? 'Victoire des Lynx' : (lynxDraw ? 'Match nul' : 'Défaite des Lynx')) + ' · ' + (m.isProl ? 'après prolongation / tirs au but' : 'temps réglementaire'), VC_W / 2, y + 112, 15, '#9CA3AF', 700, 'center');
                    y += 150;
                    // ---- LA COURBE DU MATCH ----
                    if (goals.length) {
                        y = vcSection(ctx, y, '📉', 'LA COURBE DU MATCH — SCORE CUMULÉ');
                        vcPanel(ctx, y - 6, 186);
                        const x0 = 130, x1 = VC_W - 100, yTop = y + 18, yBot = y + 148;
                        const maxT = Math.max(3600, ...goals.map(g => Number(g.t) || 0));
                        const maxG = Math.max(2, Number(m.scoreHome) || 0, Number(m.scoreAway) || 0);
                        const X = (t) => x0 + (x1 - x0) * ((Number(t) || 0) / maxT);
                        const Y = (v) => yBot - (yBot - yTop) * (v / maxG);
                        ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1;
                        for (let i = 0; i <= 3; i++) { const xx = x0 + (x1 - x0) * (i / 3); ctx.beginPath(); ctx.moveTo(xx, yTop - 8); ctx.lineTo(xx, yBot + 4); ctx.stroke(); vcTxt(ctx, ['0\u2019', '20\u2019', '40\u2019', '60\u2019'][i], xx, yBot + 22, 11, '#6B7280', 700, 'center'); }
                        for (let v = 0; v <= maxG; v++) { ctx.beginPath(); ctx.moveTo(x0, Y(v)); ctx.lineTo(x1, Y(v)); ctx.stroke(); vcTxt(ctx, String(v), x0 - 14, Y(v) + 4, 11, '#6B7280', 700, 'right'); }
                        const cum = { H: [{ t: 0, v: 0 }], A: [{ t: 0, v: 0 }] };
                        goals.forEach(g => { const s = sideIsHome(g) ? 'H' : 'A'; cum[s].push({ t: Number(g.t) || 0, v: cum[s][cum[s].length - 1].v + 1 }); });
                        ['H', 'A'].forEach(s => {
                            const c = s === 'H' ? '#60A5FA' : '#F87171';
                            ctx.beginPath(); cum[s].forEach((p2, i) => { const px = X(p2.t), py = Y(p2.v); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.lineTo(X(maxT), Y(cum[s][cum[s].length - 1].v));
                            ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.stroke();
                            cum[s].slice(1).forEach(p2 => { ctx.beginPath(); ctx.arc(X(p2.t), Y(p2.v), 5, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill(); });
                        });
                        y = yBot + 44;
                    }
                    // ---- LES BUTS ----
                    if (goals.length) {
                        y = vcSection(ctx, y, '🚨', 'LES BUTS');
                        const lH = /valence/i.test(hN), lA = /valence/i.test(aN);
                        goals.forEach((g, i) => {
                            const x0 = 90 + (i % 2) * (VC_W / 2 - 30), yy = y + Math.floor(i / 2) * 30;
                            const isHome = sideIsHome(g);
                            const col = (isHome && lH) || (!isHome && lA) ? '#D90429' : 'rgba(255,255,255,0.16)';
                            ctx.beginPath(); rr(ctx, x0 - 6, yy - 15, 12, 22, 4); ctx.fillStyle = col; ctx.fill();
                            vcTxt(ctx, (g.time || Math.floor((g.t || 0) / 60) + ':' + String((g.t || 0) % 60).padStart(2, '0')), x0 + 16, yy, 13, '#9CA3AF', 700);
                            vcTxt(ctx, String(g.who || 'But').replace(/\s*\(.*\)\s*/, '').trim() + (g.sit === 'SUP' ? ' (SN)' : ''), x0 + 86, yy, 14, '#F9FAFB', 700, 'left', 360);
                        });
                        y += Math.ceil(goals.length / 2) * 30 + 10;
                    }
                    // ---- LE MATCH EN CHIFFRES ----
                    y = vcSection(ctx, y, '🎯', 'LE MATCH EN CHIFFRES' + (rep ? '' : ' (déroulé non archivé : stats de base seulement)'));
                    const barRow = (lab, vH, vA, mx, col2) => { vcBar(ctx, 90, y, 480, 22, mx ? vH / mx : 0, col2 || '#3B82F6', lab + ' — ' + hN, String(vH)); vcBar(ctx, 630, y, 480, 22, mx ? vA / mx : 0, '#EF4444', lab + ' — ' + aN, String(vA)); y += 34; };
                    barRow('Tirs cadrés', cnt(shots, true), cnt(shots, false), Math.max(cnt(shots, true), cnt(shots, false), 1));
                    barRow('Pénalités', cnt(pens, true), cnt(pens, false), Math.max(cnt(pens, true), cnt(pens, false), 1), '#F59E0B');
                    const tiers3 = [0, 1, 2].map(i => [shots.filter(e => sideIsHome(e) && ((Number(e.t) || 0) >= i * 1200 && (Number(e.t) || 0) < (i + 1) * 1200)).length, shots.filter(e => !sideIsHome(e) && ((Number(e.t) || 0) >= i * 1200 && (Number(e.t) || 0) < (i + 1) * 1200)).length]);
                    const tMax = Math.max(1, ...tiers3.flat());
                    tiers3.forEach((tv, i) => { vcTxt(ctx, ['1er tiers', '2e tiers', '3e tiers'][i] + ' :', 90, y + 14, 13, '#9CA3AF', 700); vcBar(ctx, 250, y, 320, 18, tv[0] / tMax, '#60A5FA', '', String(tv[0])); vcBar(ctx, 640, y, 320, 18, tv[1] / tMax, '#F87171', '', String(tv[1])); y += 28; });
                    if (rep && (rep.gksH || rep.gksA)) { vcTxt(ctx, '🥅 Gardiens : ' + ((rep.gksH || []).join(', ') || '?') + ' — ' + ((rep.gksA || []).join(', ') || '?'), VC_W / 2, y + 14, 14, '#E5E7EB', 700, 'center', VC_W - 200); y += 36; }
                    y += 8;
                    // ---- LE MODÈLE AVAIT-IL VU JUSTE ----
                    y = vcSection(ctx, y, '🔮', 'LE MODÈLE AVAIT-IL VU JUSTE ?');
                    vcPanel(ctx, y - 8, 66);
                    if (pred && actual) {
                        const pH = Math.round((pred.pHomeWin || 0) * 100), pAw = Math.round((pred.pAwayWin || 0) * 100);
                        vcTxt(ctx, (good ? '✅ OUI' : '❌ NON') + ' — il donnait ' + (pH >= pAw ? hN : aN) + ' à ' + Math.max(pH, pAw) + ' % (score attendu ' + Math.round(pred.lamH || 0) + '–' + Math.round(pred.lamA || 0) + ')', VC_W / 2, y + 24, 17, good ? '#34D399' : '#F87171', 800, 'center', VC_W - 140);
                    } else vcTxt(ctx, 'Pas assez de matchs antérieurs pour rejouer le modèle sur ce match.', VC_W / 2, y + 24, 14, '#9CA3AF', 600, 'center');
                    y += 78;
                    // ---- CLASSEMENT ----
                    y = vcSection(ctx, y, '📊', 'CLASSEMENT DE LA LIGUE (recalculé depuis tous les matchs)');
                    y = await vcTable(ctx, rank, y, activeSeason, spots);
                    // ---- AUTOUR DE LA LIGUE ----
                    y = vcSection(ctx, y, '🌍', 'AUTOUR DE LA LIGUE');
                    const nbRes = otherRes.length ? Math.ceil(otherRes.length / 2) : 0;
                    vcPanel(ctx, y - 6, (nbRes ? nbRes * 26 + 12 : 34) + 5 * 24 + 22);
                    let oy = y + 14;
                    if (otherRes.length) {
                        otherRes.forEach((x, i) => {
                            const x0 = 90 + (i % 2) * (VC_W / 2 - 30), yy = oy + Math.floor(i / 2) * 26;
                            vcTxt(ctx, x.homeTeam + ' ' + (x.scoreHome ?? '?') + '–' + (x.scoreAway ?? '?') + ' ' + x.awayTeam, x0, yy, 13, '#D1D5DB', 600, 'left', VC_W / 2 - 90);
                        });
                        oy += nbRes * 26 + 6;
                    } else { vcTxt(ctx, 'Pas d’autre match terminé sur cette journée.', 90, oy + 6, 13, '#9CA3AF', 600); oy += 34; }
                    y = oy + 6;
                    let yb = y;
                    const line = (ic, txt, col) => { vcTxt(ctx, ic + ' ' + txt, 90, yb, 13, col, 700, 'left', VC_W - 190); yb += 24; };
                    line('🔥', 'En forme : ' + (inForm.length ? inForm.map(t => t.name + ' (' + t.streak + 'V)').join(' · ') : '—'), '#34D399');
                    line('🧊', 'En baisse : ' + (offForm.length ? offForm.map(t => t.name + ' (' + (-t.streak) + 'D)').join(' · ') : '—'), '#93C5FD');
                    line('📈', 'Meilleure progression (points réels vs mérités) : ' + (bestProg ? bestProg.t.name + ' (+' + bestProg.d + ')' : '—'), '#A78BFA');
                    line('📉', 'Baisse de régime : ' + (worstProg ? worstProg.t.name + ' (' + worstProg.d + ')' : '—'), '#FBBF24');
                    line('⭐', 'Joueur du match : ' + (mvp || '—') + (lynxPos >= 0 ? '   ·   Lynx ' + (lynxPos + 1) + 'ᵉ avec ' + (rank[lynxPos].pts || 0) + ' pts' : ''), '#F9FAFB');
                    if (magicTxt) line('🎯', magicTxt, magicCol); // v2.31
                    y = yb + 14;
                    // ---- LE MATCH PAR TIERS (v2.49) ----
                    if (goals.length || shots.length) {
                        y = vcSection(ctx, y, '⏱️', 'LE MATCH PAR TIERS — QUAND IL A FAIT MAL');
                        vcPanel(ctx, y - 10, 156);
                        const tierOf9 = (t) => { const s = Number(t) || 0; if (s <= 0) return -1; if (s >= 3600) return 3; if (s >= 2400) return 2; if (s >= 1200) return 1; return 0; };
                        const csc9 = (e) => /\bcsc\b/i.test(String(e.who || ''));
                        const gBy = [0, 0, 0, 0], gAg = [0, 0, 0, 0];
                        goals.forEach(e => { const p9 = tierOf9(e.t); if (p9 < 0) return; if (sideIsHome(e) !== csc9(e)) gBy[p9]++; else gAg[p9]++; });
                        const mxT9 = Math.max(1, ...gBy, ...gAg);
                        ['T1 (0-20’)', 'T2 (20-40’)', 'T3 (40-60’)', 'Prol.'].forEach((t9, i) => vcTxt(ctx, t9, 380 + i * 220, y + 16, 11, '#6B7280', 800, 'center'));
                        y += 26;
                        vcTxt(ctx, hN, 90, y + 15, 13, '#60A5FA', 800, 'left', 180);
                        gBy.forEach((v, i) => vcBar(ctx, 280 + i * 220, y, 200, 20, v / mxT9, '#60A5FA', '', String(v)));
                        y += 30;
                        vcTxt(ctx, aN, 90, y + 15, 13, '#F87171', 800, 'left', 180);
                        gAg.forEach((v, i) => vcBar(ctx, 280 + i * 220, y, 200, 20, v / mxT9, '#F87171', '', String(v)));
                        y += 32;
                        const totB9 = gBy.reduce((a, b) => a + b, 0) + gAg.reduce((a, b) => a + b, 0);
                        if (totB9) {
                            const bestT9 = [0, 1, 2, 3].reduce((b, i) => (gBy[i] + gAg[i] > gBy[b] + gAg[b] ? i : b), 0);
                            const labT9 = bestT9 === 3 ? 'en prolongation' : ['au 1ᵉʳ', 'au 2ᵉ', 'au 3ᵉ'][bestT9] + ' tiers';
                            vcTxt(ctx, 'Moment fort du match : le plus de buts est tombé ' + labT9 + ' (' + (gBy[bestT9] + gAg[bestT9]) + ').', 90, y, 13, '#FBBF24', 800, 'left', VC_W - 180);
                            y += 26;
                        }
                    }
                    vcTxt(ctx, 'Généré par Lynx Data Hub · classement, déroulé et stats de la base · modèle Poisson du site · ' + new Date().toLocaleDateString('fr-FR'), VC_W / 2, y + 30, 13, '#6B7280', 600, 'center');
                    return y + 46;
                });
                vcSave(cv, 'lynx-recap-apres-match.png', 'vs-recap-preview');
            } catch (e) { appAlert('Génération impossible : ' + (e && e.message ? e.message : e)); }
            if (btn) { btn.disabled = false; btn.innerHTML = '📸 Récap après-match (image)'; }
        }
        // ---- Boutons injectés tout seuls (aucune modification de index.html nécessaire) ----
        // ⚠️ classes fixées à la main : ne JAMAIS recopier la classe du bouton ancre (elle peut porter « hidden »).
        try {
            const vsInject = (afterId, id, label, fn) => {
                if (document.getElementById(id)) return;
                const anchor = document.getElementById(afterId);
                const host = anchor ? anchor.parentNode : null;
                if (!host) return;
                const b = document.createElement('button');
                b.id = id;
                b.className = 'mt-2 w-full py-2 bg-gradient-to-r from-purple-700 to-purple-900 text-white rounded-xl text-sm font-bold shadow-md hover:shadow-lg transition';
                b.innerHTML = label; b.onclick = fn;
                host.insertBefore(b, anchor ? anchor.nextSibling : null);
            };
            vsInject('btn-ask-bot-h2h', 'btn-vs-preview', '📸 Récap avant-match (image)', makePreviewCard);
            vsInject('btn-stats-card', 'btn-vs-recap', '📸 Récap après-match (image)', makeRecapCard);
        } catch (e) {}
