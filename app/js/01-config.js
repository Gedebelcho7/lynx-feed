const apiKey = "";
// Clé Mistral de SECOURS (optionnelle) : laissée vide pour ne jamais l'exposer sur GitHub.
const mistralApiKey = "";
// Publication du flux RSS : laissé vide dans le dépôt public.
const ghRssRepo = "";
const ghRssToken = "";

// Clé IA temporaire (uniquement sur cet onglet/session Admin, jamais dans GitHub)
const LYNX_AI_SESSION_KEY = "lynx_ai_session_key";
const getLynxAiKey = () => {
    try {
        return (sessionStorage.getItem(LYNX_AI_SESSION_KEY) || "").trim() || apiKey;
    } catch (_) {
        return apiKey;
    }
};
const setLynxAiKey = (val) => {
    try {
        const clean = (val || "").trim();
        if (clean) sessionStorage.setItem(LYNX_AI_SESSION_KEY, clean);
        else sessionStorage.removeItem(LYNX_AI_SESSION_KEY);
    } catch (_) {}
};

// Config Firebase dédiée Lynx Data Hub (données synchronisées depuis n'importe où)
const firebaseConfig = {
    apiKey: "AIzaSyAESkXTPEvXGWK5LTd55_XTHWwexTHvtG4",
    authDomain: "lnx-data.firebaseapp.com",
    projectId: "lnx-data",
    storageBucket: "lnx-data.firebasestorage.app",
    messagingSenderId: "268495651240",
    appId: "1:268495651240:web:6f5bad67a7c7a38ef79d9d"
};
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
const basePath = `/artifacts/${appId}/public/data`;
const APP_VERSION = "2.22"; // version du site — incrémenter à chaque déploiement

// ===== WEB PUSH (notifications même site fermé, nécessite hébergement HTTPS + sw.js) =====
const VAPID_PUBLIC_KEY = "BFxrHv11rQ5N21z-SP-QDKnXCSFrXsEy4ovLUmE9TO-fzanQFdOsUl4iGPkylKZ55YvlnQevC2RJe5o82ZScnFg";
const urlB64ToU8 = (b64) => {
    const p = '='.repeat((4 - b64.length % 4) % 4);
    const s = (b64 + p).replace(/-/g, '+').replace(/_/g, '/');
    const raw = atob(s);
    const arr = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
    return arr;
};
