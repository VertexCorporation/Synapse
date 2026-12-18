import { fetchWithTimeout } from '../utils/api.js';

// The discovery API lists Advanced and Early Access models as well. Only
// known Standard managed models are eligible. No fuzzy names or BYO hosts.
const standard = new Map([
    ['open_ai', ['gpt-5.4-mini', 'gpt-5.4-nano', 'gpt-4.1-mini', 'gpt-4o-mini']],
    ['google', ['gemini-3.1-flash-lite', 'gemini-3.5-flash', 'gemini-3-flash-preview']],
]);

export async function readThinkModels(opId) {
    const response = await fetchWithTimeout('https://agent.deepgram.com/v1/agent/settings/think/models',
        { redirect: 'error' }, 8000, opId);
    if (!response.ok) throw new Error('Deepgram Think catalog unavailable');
    const { models } = await response.json();
    if (!Array.isArray(models)) throw new Error('Invalid Deepgram Think catalog');
    const available = new Map();
    for (const m of models) {
        if (!standard.get(m?.provider)?.includes(m.id) || m.deprecated || m.disabled ||
            (m.pricing_tier && String(m.pricing_tier).toLowerCase() !== 'standard')) continue;
        const id = (m.provider === 'open_ai' ? 'openai/' : 'google/') + m.id;
        available.set(id, { source: 'deepgram', transport: 'voice-agent', id,
            llm: m.id, thinkProvider: m.provider, preferred: false, tier: null, textOnly: true });
    }
    return available;
}

export function publishThinkRoutes(catalog, trees, available, blocked) {
    const byId = new Map();
    for (const m of catalog) {
        if (m.category !== 'chat') continue;
        const route = available.get(m.id);
        if (!route && !m.routes?.some(r => r.transport === 'voice-agent')) continue;
        const routes = (m.routes || []).filter(r => r.transport !== 'voice-agent');
        if (route && !blocked.has(m.id) && !blocked.has(route.llm) &&
            m.absentStreak === 0 && m.executionModes?.supportsInteractive?.value === true &&
            (!m.lifecycle?.status || m.lifecycle.status === 'active')) routes.push(route);
        m.routes = routes;
        byId.set(m.id, routes);
    }
    for (const tree of trees) {
        for (const producer of Object.values(tree || {})) {
            for (const series of Object.values(producer || {})) {
                if (!series || typeof series !== 'object') continue;
                for (const card of Object.values(series)) {
                    if (byId.has(card?.id)) card.routes = byId.get(card.id);
                    else if (Array.isArray(card?.routes)) card.routes = card.routes.filter(r => r.transport !== 'voice-agent');
                }
            }
        }
    }
}
