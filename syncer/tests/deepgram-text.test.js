import test from 'node:test';
import assert from 'node:assert/strict';
import { readThinkModels, publishThinkRoutes } from '../processing/deepgram-text.js';

test('Voice Agent adds exact Standard routes after ElevenLabs and removes stale aliases', async t => {
    t.mock.method(globalThis, 'fetch', async (url, opts) => {
        assert.equal(opts.headers, undefined);
        return Response.json({ models: [
            { provider: 'open_ai', id: 'gpt-5.4-mini' },
            { provider: 'open_ai', id: 'gpt-5.4-nano', pricing_tier: 'Advanced' },
            { provider: 'open_ai', id: 'gpt-5.4' },
            { provider: 'groq', id: 'gpt-4o-mini' },
            { provider: 'google', id: 'gemini-3.1-flash-lite' },
        ] });
    });
    const models = await readThinkModels('test');
    const id = 'openai/gpt-5.4-mini';
    assert.deepEqual([...models.keys()], [id, 'google/gemini-3.1-flash-lite']);
    const card = { id };
    const rec = { id, category: 'chat', executionModes: { supportsInteractive: { value: true } },
        absentStreak: 0, routes: [{ source: 'elevenlabs' }] };
    const publish = (available, denied = []) => publishThinkRoutes([rec], [{ OpenAI: { GPT: { card } } }],
        available, new Set(denied));
    publish(models);
    publish(models);
    assert.deepEqual(card.routes.map(r => r.source), ['elevenlabs', 'deepgram']);
    publish(new Map());
    assert.equal(card.routes.length, 1);
    publish(models, [id]);
    assert.equal(rec.routes.length, 1);
    rec.absentStreak = 1;
    publish(models);
    assert.equal(rec.routes.length, 1);
});
