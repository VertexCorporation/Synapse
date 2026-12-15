import {test} from 'node:test';
import assert from 'node:assert/strict';
import {attachCatalogRoutes, syncBedrockRoutes} from '../processing/dedup.js';

test('Bedrock shares the existing model, preserves priority and rolls back cleanly', () => {
    const records = attachCatalogRoutes([
        {id:'@cf/openai/gpt-oss-20b', source:'cloudflare', canonicalKey:'20b'},
        {id:'openai/gpt-oss-20b:free', source:'openrouter', canonicalKey:'20b'},
        {id:'openai/gpt-oss-120b', source:'groq', canonicalKey:'120b'},
        {id:'openai/gpt-oss-20b', source:'manual', canonicalKey:'manual'},
        {id:'other/gpt-oss-20b', source:'openrouter', canonicalKey:'other'},
    ]);
    const before = structuredClone(records);
    syncBedrockRoutes(records, true);
    syncBedrockRoutes(records, true);
    assert.equal(records.length, before.length);
    for (const [index, record] of records.entries()) {
        const added = record.routes.filter(r => r.source === 'bedrock');
        assert.equal(added.length, index < 3 ? 1 : 0);
        if (added.length) {
            assert.equal(added[0].preferred, false);
            assert.equal(added[0].id, index === 2 ? 'openai/gpt-oss-120b' : 'openai/gpt-oss-20b');
        }
        assert.deepEqual(record.routes[0], before[index].routes[0]);
    }
    assert.deepEqual(syncBedrockRoutes(records, false), before);
});
