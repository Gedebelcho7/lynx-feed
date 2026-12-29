// ===== MOTEUR IA : modèles Gemini/Mistral (repli auto), appels, composition =====
        // xmlEsc (util d échappement XML/HTML, déclaré ici à l origine) est utilisé par de nombreux rendus : garde ce module chargé tôt.
        // ==================== ARTICLES AUTO (résultats & pronostics) + FLUX RSS + NOTIFICATIONS ====================
        const xmlEsc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        const resolveGeminiKey = () => (typeof getLynxAiKey === 'function' ? getLynxAiKey() : (typeof apiKey !== 'undefined' ? apiKey : ''));
        const resolveMistralKey = () => (typeof getLynxMistralKey === 'function' ? getLynxMistralKey() : (typeof mistralApiKey !== 'undefined' ? mistralApiKey : ''));

        // ===== APPEL GEMINI AVEC REPLI AUTOMATIQUE DE MODÈLE =====
        // Google retire régulièrement ses modèles "preview" : on essaie plusieurs modèles stables,
        // puis l'alias "latest", pour que l'IA continue de marcher sans mise à jour du code.
        let aiWorkingModel = null;
        let aiModelCandidates = null;
        let aiNoSearchModel = null;
        const AI_MODELS = ['gemini-3.6-flash', 'gemini-flash-latest', 'gemini-3.8-flash', 'gemini-2.5-flash'];
        // ===== SECOURS MISTRAL (100% gratuit, sans carte bancaire) =====
        // Si Gemini échoue (quota, modèle retiré...), on bascule automatiquement ici.
        // Clé gratuite : compte sur console.mistral.ai → clés API. Pas de recherche web,
        // mais parfait pour rédiger les articles et l'analyse du bot.
        let mistralWorkingModel = null;
        let mistralCandidates = null;
        const AI_MISTRAL_MODELS = ['mistral-small-latest', 'ministral-3b-latest', 'open-mistral-nemo', 'mistral-tiny-latest'];
        async function callMistral(body) {
            const activeMistralKey = resolveMistralKey();
            if (!activeMistralKey) return { ok: false, error: 'Aucune clé Mistral renseignée.' };
            const sys = (body.systemInstruction && body.systemInstruction.parts && body.systemInstruction.parts[0] && body.systemInstruction.parts[0].text) || '';
            const usr = (body.contents || []).map(c => (c.parts || []).map(p => p.text || '').join('')).join('\n\n');
            // Découverte dynamique des modèles que CE compte peut utiliser (comme pour Gemini)
            if (!mistralCandidates) {
                try {
                    const r = await fetch('https://api.mistral.ai/v1/models', { headers: { 'Authorization': 'Bearer ' + activeMistralKey } });
                    if (r.ok) {
                        const d = await r.json();
                        const list = (d.data || []).map(m => m.id).filter(id => !/embed|ocr|moderation|pixtral|codestral|voice|transcribe|batch/i.test(id));
                        if (list.length) mistralCandidates = list.slice(0, 8);
                    }
                } catch (e) { /* on utilisera la liste statique */ }
            }
            const models = mistralWorkingModel ? [mistralWorkingModel] : [...new Set([...AI_MISTRAL_MODELS, ...(mistralCandidates || [])])].slice(0, 10);
            const errs = [];
            for (const mdl of models) {
                try {
                    const resp = await fetch('https://api.mistral.ai/v1/chat/completions', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + activeMistralKey },
                        body: JSON.stringify({
                            model: mdl,
                            messages: [...(sys ? [{ role: 'system', content: sys }] : []), { role: 'user', content: usr || '' }],
                            temperature: 0.7
                        })
                    });
                    if (resp.ok) {
                        const data = await resp.json();
                        const txt = data && data.choices && data.choices[0] && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
                        if (txt) {
                            mistralWorkingModel = mdl;
                            // On renvoie une réponse au format Gemini pour que tout le reste du code marche pareil
                            return { ok: true, data: { candidates: [{ content: { parts: [{ text: txt }] } }] }, model: 'mistral:' + mdl, noSearch: true };
                        }
                        errs.push(mdl + ' : réponse vide');
                    } else {
                        const errData = await resp.json().catch(() => ({}));
                        errs.push(mdl + ' : HTTP ' + resp.status + ' — ' + String((errData.message) || (errData.error && errData.error.message) || 'erreur inconnue').slice(0, 150));
                        if (resp.status === 429) {
                            break;
                        }
                    }
                } catch (e) { errs.push(mdl + ' : ' + String(e).slice(0, 120)); }
            }
            mistralCandidates = null;
            return { ok: false, error: errs.slice(0, 3).join(' | ').slice(0, 400) };
        }
        async function callGemini(body) {
            const activeKey = resolveGeminiKey();
            const activeMistralKey = resolveMistralKey();
            if (!activeKey && !activeMistralKey) return { ok: false, error: 'Aucune clé IA renseignée (session Admin ou Mistral).' };
            if (!activeKey) return callMistral(body);
            // Découverte dynamique : on demande à Google la liste des modèles que CETTE clé peut utiliser
            if (!aiModelCandidates) {
                const discovered = await pickGeminiModels(activeKey);
                aiModelCandidates = (discovered && discovered.length) ? discovered.slice(0, 6) : [...AI_MODELS];
            }
            const models = aiWorkingModel ? [aiWorkingModel, ...aiModelCandidates.filter(m => m !== aiWorkingModel)] : [...aiModelCandidates];
            const errs = [];
            let hitRateLimit = false;
            for (const mdl of models) {
                try {
                    const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${mdl}:generateContent?key=${activeKey}`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(body)
                    });
                    if (resp.ok) {
                        const data = await resp.json();
                        if (data.candidates && data.candidates[0] && data.candidates[0].content) { aiWorkingModel = mdl; return { ok: true, data, model: mdl }; }
                        errs.push(`${mdl} : réponse vide`);
                    } else {
                        const errData = await resp.json().catch(() => ({}));
                        const msg = `HTTP ${resp.status} — ${((errData.error && errData.error.message) || 'erreur inconnue').slice(0, 180)}`;
                        // Si la recherche web pose problème sur ce modèle, on réessaie sans
                        if (resp.status !== 429 && body.tools && /tool|search|grounding/i.test(msg)) {
                            const plain = { ...body, tools: undefined };
                            const resp2 = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${mdl}:generateContent?key=${activeKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(plain) });
                            if (resp2.ok) {
                                const data2 = await resp2.json();
                                if (data2.candidates && data2.candidates[0] && data2.candidates[0].content) { aiWorkingModel = mdl; aiNoSearchModel = mdl; return { ok: true, data: data2, model: mdl, noSearch: true }; }
                            }
                        }
                        errs.push(`${mdl} : ${msg}`);
                        if (resp.status === 429) {
                            hitRateLimit = true;
                            aiWorkingModel = null;
                            break;
                        }
                    }
                } catch (e) { errs.push(`${mdl} : ${String(e).slice(0, 120)}`); }
            }
            if (!hitRateLimit) aiModelCandidates = null; // on redécouvrira au prochain essai hors quota 429
            console.warn('callGemini a échoué sur Gemini :', errs.join(' | '));
            // Bascule automatique sur Mistral si Gemini est à sec (quota 429, etc.)
            if (activeMistralKey) {
                const fb = await callMistral(body);
                if (fb.ok) { console.warn('Bascule IA sur Mistral (secours) :', fb.model); return fb; }
                return { ok: false, error: 'Gemini : ' + errs.slice(0, 2).join(' | ').slice(0, 250) + ' — Mistral : ' + String(fb.error).slice(0, 150) };
            }
            return { ok: false, error: errs.slice(0, 3).join(' | ').slice(0, 400) };
        }

        // Demande à l'API la liste des modèles disponibles POUR CETTE CLÉ (gère le plan gratuit et ses restrictions)
        async function pickGeminiModels(keyOverride) {
            const activeKey = keyOverride || resolveGeminiKey();
            if (!activeKey) return null;
            try {
                const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${activeKey}`);
                if (!r.ok) return null;
                const j = await r.json();
                const names = (j.models || [])
                    .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
                    .map(m => String(m.name || '').replace('models/', ''))
                    .filter(n => n && !/tts|live|image|embedding|imagen|veo|nano|banana|transcribe|lyria|robot|omni|aqa|computer|thing/i.test(n));
                const ver = (n) => { const mch = n.match(/(\d+(?:\.\d+)?)/); return mch ? parseFloat(mch[1]) : 0; };
                const score = (n) => (/flash/.test(n) ? 100 : 0) + (/latest/.test(n) ? 50 : 0) + (/lite/.test(n) ? -20 : 0) + ver(n);
                names.sort((a, b) => score(b) - score(a));
                return names;
            } catch (e) { return null; }
        }

        async function aiCompose(prompt, systemInstruction) {
            const activeKey = resolveGeminiKey();
            const activeMistralKey = resolveMistralKey();
            if (!activeKey && !activeMistralKey) return null; // Gemini ou Mistral : une des deux clés suffit (callGemini bascule sur Mistral si besoin)
            const res = await callGemini({
                contents: [{ parts: [{ text: prompt }] }],
                systemInstruction: { parts: [{ text: systemInstruction }] },
                ...(aiNoSearchModel ? {} : { tools: [{ google_search: {} }] })
            });
            if (!res.ok) { console.warn('aiCompose:', res.error); return null; }
            const parts = res.data.candidates[0].content.parts || [];
            const txt = parts.map(p => p.text || '').join('');
            return txt.trim() || null;
        }
