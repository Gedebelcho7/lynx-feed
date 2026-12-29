// ===== MOTEUR IA : modèles Gemini/Mistral (repli auto), appels, composition =====
        // xmlEsc (util d échappement XML/HTML, déclaré ici à l origine) est utilisé par de nombreux rendus : garde ce module chargé tôt.
        // ==================== ARTICLES AUTO (résultats & pronostics) + FLUX RSS + NOTIFICATIONS ====================
        const xmlEsc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        const resolveGeminiKey = () => (typeof getLynxAiKey === 'function' ? getLynxAiKey() : (typeof apiKey !== 'undefined' ? apiKey : ''));
        const resolveMistralKey = () => (typeof getLynxMistralKey === 'function' ? getLynxMistralKey() : (typeof mistralApiKey !== 'undefined' ? mistralApiKey : ''));

        // ===== APPEL GEMINI AVEC REPLI AUTOMATIQUE DE MODÈLE =====
        const FORCED_GEMINI_MODEL = 'gemini-3.5-flash-lite';
        let aiWorkingModel = FORCED_GEMINI_MODEL;
        let aiModelCandidates = null;
        let aiNoSearchModel = null;
        const AI_MODELS = [FORCED_GEMINI_MODEL, 'gemini-3.6-flash', 'gemini-3.8-flash', 'gemini-2.5-flash'];
        // ===== SECOURS MISTRAL (100% gratuit, sans carte bancaire) =====
        let mistralWorkingModel = null;
        let mistralCandidates = null;
        const AI_MISTRAL_MODELS = ['mistral-small-latest', 'ministral-3b-latest', 'open-mistral-nemo', 'mistral-tiny-latest'];

        async function callMistral(body) {
            const activeMistralKey = resolveMistralKey();
            if (!activeMistralKey) return { ok: false, error: 'Aucune clé Mistral renseignée.' };
            const sys = (body.systemInstruction && body.systemInstruction.parts && body.systemInstruction.parts[0] && body.systemInstruction.parts[0].text) || '';
            const usr = (body.contents || []).map(c => (c.parts || []).map(p => p.text || '').join('')).join('\n\n');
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
                        const txt = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
                        if (txt) {
                            mistralWorkingModel = mdl;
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

            // On garde gemini-3.5-flash-lite en tête sans laisser pickGeminiModels() imposer -latest
            if (!aiModelCandidates) {
                aiModelCandidates = [...AI_MODELS];
            }
            const models = [FORCED_GEMINI_MODEL, ...aiModelCandidates.filter(m => m !== FORCED_GEMINI_MODEL)];

            // Par défaut, on retire google_search pour éviter les blocages sur l'offre gratuite
            const cleanBody = { ...body };
            if (cleanBody.tools && typeof aiEnableSearch === 'undefined') {
                delete cleanBody.tools;
            }

            const errs = [];
            let hitRateLimit = false;
            for (const mdl of models) {
                try {
                    const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${mdl}:generateContent?key=${activeKey}`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(cleanBody)
                    });
                    if (resp.ok) {
                        const data = await resp.json();
                        if (data.candidates && data.candidates[0] && data.candidates[0].content) {
                            aiWorkingModel = mdl;
                            return { ok: true, data, model: mdl, noSearch: !cleanBody.tools };
                        }
                        errs.push(`${mdl} : réponse vide`);
                    } else {
                        const errData = await resp.json().catch(() => ({}));
                        const msg = `HTTP ${resp.status} — ${((errData.error && errData.error.message) || 'erreur inconnue').slice(0, 180)}`;
                        if (resp.status !== 429 && cleanBody.tools && /tool|search|grounding/i.test(msg)) {
                            const plain = { ...cleanBody, tools: undefined };
                            const resp2 = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${mdl}:generateContent?key=${activeKey}`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify(plain)
                            });
                            if (resp2.ok) {
                                const data2 = await resp2.json();
                                if (data2.candidates && data2.candidates[0] && data2.candidates[0].content) {
                                    aiWorkingModel = mdl;
                                    aiNoSearchModel = mdl;
                                    return { ok: true, data: data2, model: mdl, noSearch: true };
                                }
                            }
                        }
                        errs.push(`${mdl} : ${msg}`);
                        if (resp.status === 429) {
                            hitRateLimit = true;
                            aiWorkingModel = FORCED_GEMINI_MODEL;
                            break;
                        }
                    }
                } catch (e) { errs.push(`${mdl} : ${String(e).slice(0, 120)}`); }
            }
            if (!hitRateLimit) aiModelCandidates = null;
            console.warn('callGemini a échoué sur Gemini :', errs.join(' | '));
            if (activeMistralKey) {
                const fb = await callMistral(cleanBody);
                if (fb.ok) { console.warn('Bascule IA sur Mistral (secours) :', fb.model); return fb; }
                return { ok: false, error: 'Gemini : ' + errs.slice(0, 2).join(' | ').slice(0, 250) + ' — Mistral : ' + String(fb.error).slice(0, 150) };
            }
            return { ok: false, error: errs.slice(0, 3).join(' | ').slice(0, 400) };
        }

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
                const score = (n) => (n === FORCED_GEMINI_MODEL ? 1000 : 0) + (/flash/.test(n) ? 100 : 0) + (/latest/.test(n) ? -50 : 0) + (/lite/.test(n) ? 20 : 0) + ver(n);
                names.sort((a, b) => score(b) - score(a));
                return names;
            } catch (e) { return null; }
        }

        async function aiCompose(prompt, systemInstruction) {
            const activeKey = resolveGeminiKey();
            const activeMistralKey = resolveMistralKey();
            if (!activeKey && !activeMistralKey) return null;
            const useSearch = (typeof aiEnableSearch !== 'undefined' && aiEnableSearch === true && !aiNoSearchModel);
            const res = await callGemini({
                contents: [{ parts: [{ text: prompt }] }],
                systemInstruction: { parts: [{ text: systemInstruction }] },
                ...(useSearch ? { tools: [{ google_search: {} }] } : {})
            });
            if (!res.ok) { console.warn('aiCompose:', res.error); return null; }
            const parts = res.data.candidates[0].content.parts || [];
            const txt = parts.map(p => p.text || '').join('');
            return txt.trim() || null;
        }
