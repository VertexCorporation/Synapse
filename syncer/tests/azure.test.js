import {test} from 'node:test';
import assert from 'node:assert/strict';
import {attachCatalogRoutes, syncBedrockRoutes} from '../processing/dedup.js';
import {syncAzureRoutes} from '../processing/azure.js';

test('Azure preserves the winning model, Bedrock and other routes across sync and rollback', () => {
    const records = attachCatalogRoutes([
        {id:'@cf/openai/gpt-oss-120b', source:'cloudflare', canonicalKey:'120b'},
        {id:'openai/gpt-oss-120b:free', source:'openrouter', canonicalKey:'120b'},
        {id:'openai/gpt-5.4-nano', source:'openrouter', canonicalKey:'nano'},
        {id:'openai/gpt-5.4-nano', source:'manual', canonicalKey:'manual'},
        {id:'other/gpt-5.4-nano', source:'openrouter', canonicalKey:'other'},
        {id:'openai/gpt-4.1-mini', source:'openrouter', canonicalKey:'mini'},
    ]);
    syncBedrockRoutes(records,true);
    const before = structuredClone(records);
    for (let i=0; i<2; i++) syncAzureRoutes(records,
        'openai/gpt-oss-120b, openai/gpt-5.4-nano,openai/gpt-5.4-nano,other/gpt-5.4-nano');
    assert.equal(records.length, before.length);
    for (const [i, record] of records.entries()) {
        const aliases = record.routes.filter(route => route.source === 'azure');
        assert.equal(aliases.length, i < 3 ? 1 : 0);
        if (aliases.length) assert.equal(aliases[0].preferred, false);
        assert.deepEqual(record.routes.filter(r=>r.source !== 'azure'), before[i].routes);
    }
    assert.deepEqual(syncAzureRoutes(records), before);
});
