import { fetchWithTimeout } from '../utils/api.js';

// Exact catalog ids only. Do not infer billing eligibility from name similarity.
const verified = new Map([
    ['openai/gpt-5.4-mini', 'gpt-5.4-mini'],
    ['openai/gpt-5.4-nano', 'gpt-5.4-nano'],
    ['google/gemini-3.1-flash-lite', 'gemini-3.1-flash-lite'],
]);

export async function readTextModels(env, opId) {
    const key = env.ELEVENLABS_KEY || env.ELEVENLABS_API_KEY;
    if (!key) throw new Error('ElevenLabs unavailable');
    const response = await fetchWithTimeout('https://api.elevenlabs.io/v1/convai/llm/list', {
        headers: { 'xi-api-key': key }, redirect: 'error',
    }, 8000, opId);
    if (!response.ok) throw new Error('ElevenLabs catalog unavailable');
    const { llms } = await response.json();
    if (!Array.isArray(llms)) throw new Error('Invalid ElevenLabs catalog');
    return new Set(llms.filter(m => m?.is_checkpoint === false && m.deprecation_info === null &&
        m.regional_processing_surcharge === null &&
        (m.is_approved_for_workspace === true || m.is_approved_for_workspace === null))
        .map(m => m.llm));
}

// Keep one model card and its original provider. Only publish an alternate
// transport. Fulcrum independently checks the subscription before each session.
export function publishTextRoutes(catalog, trees, available, blocked) {
    const byId = new Map();
    for (const model of catalog) {
        const llm = verified.get(model.id);
        if (!llm || model.category !== 'chat') continue;
        const routes = (model.routes || []).filter(r => r.transport !== 'elevenagents');
        const enabled = available.has(llm) && !blocked.has(llm) && !blocked.has(model.id) &&
            model.absentStreak === 0 && model.executionModes?.supportsInteractive?.value === true &&
            (!model.lifecycle?.status || model.lifecycle.status === 'active');
        if (enabled) routes.push({ source: 'elevenlabs', id: model.id, llm,
            transport: 'elevenagents', preferred: false, tier: null, textOnly: true });
        model.routes = routes;
        model.elevenLabsText = enabled;
        byId.set(model.id, routes);
    }
    for (const tree of trees) {
        for (const producer of Object.values(tree || {})) {
            for (const series of Object.values(producer || {})) {
                if (!series || typeof series !== 'object') continue;
                for (const card of Object.values(series)) {
                    if (!verified.has(card?.id)) continue;
                    if (byId.has(card.id)) card.routes = byId.get(card.id);
                    else if (Array.isArray(card.routes)) card.routes = card.routes.filter(r => r.transport !== 'elevenagents');
                }
            }
        }
    }
}
