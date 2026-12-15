// Azure deployments are private to Fulcrum. Publish only verified canonical aliases.
const supported = new Set([
    'openai/gpt-5.4-nano', 'openai/gpt-5.4-mini',
    'openai/gpt-4.1-nano', 'openai/gpt-4.1-mini', 'openai/gpt-oss-120b',
]);

export function syncAzureRoutes(records, configured = '') {
    const enabled = new Set(String(configured).split(',').map(id => id.trim()).filter(id => supported.has(id)));
    for (const record of records) {
        if (!Array.isArray(record?.routes)) continue;
        // Reconcile after stale-provider merges. Do not mutate shared route arrays.
        const routes = record.routes.filter(r => r.source !== 'azure');
        if (['openrouter', 'groq', 'cloudflare'].includes(record.source)) {
            const id = String(record.id).replace(/^@cf\//, '').replace(/:free$/, '');
            if (enabled.has(id)) routes.push({source:'azure', id, preferred:false, tier:null});
        }
        record.routes = routes;
    }
    return records;
}
