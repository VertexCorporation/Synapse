import test from 'node:test';
import assert from 'node:assert/strict';
import { publishTextRoutes, readTextModels } from '../processing/eleven-text.js';

test('private catalog lookup filters checkpoints, surcharge and workspace restrictions', async t => {
    const good = { llm: 'gpt-5.4-mini', is_checkpoint: false, deprecation_info: null,
        regional_processing_surcharge: null, is_approved_for_workspace: true };
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        assert.equal(options.redirect, 'error');
        assert.equal(options.headers['xi-api-key'], 'mock');
        return Response.json({ llms: [good, { ...good, llm: 'off', is_approved_for_workspace: false },
            { ...good, llm: 'old', deprecation_info: {} }, { ...good, llm: 'snapshot', is_checkpoint: true },
            { ...good, llm: 'extra', regional_processing_surcharge: 1 }] });
    });
    assert.deepEqual([...await readTextModels({ ELEVENLABS_KEY: 'mock' }, 'test')], [good.llm]);
    await assert.rejects(readTextModels({}, 'test'));
});

test('one card, matching provider routes, no duplicates or stale grant routes', () => {
    const id = 'openai/gpt-5.4-mini';
    const record = { id, category: 'chat', absentStreak: 0, routes: [{ source: 'openrouter', id }],
        executionModes: { supportsInteractive: { value: true } } };
    const card = { id };
    const other = { ...record, id: 'fake/gpt-5.4-mini' };
    const publish = (models, denied = []) => publishTextRoutes([record, other],
        [{ OpenAI: { GPT: { Mini: card } } }], new Set(models), new Set(denied));
    const ids = ['gpt-5.4-mini'];
    publish(ids);
    publish(ids);
    assert.deepEqual(card.routes.map(r => r.source), ['openrouter', 'elevenlabs']);
    assert.equal(other.routes.length, 1);
    assert.equal(record.routes[1].llm, ids[0]);
    publish([]);
    assert.equal(card.routes.length, 1);
    publish(ids, [id]);
    assert.equal(record.elevenLabsText, false);
    record.absentStreak = 1;
    publish(ids);
    assert.equal(record.routes.length, 1);
});
