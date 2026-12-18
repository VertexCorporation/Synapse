import test from 'node:test';
import assert from 'node:assert/strict';
import { inferChatFormat } from '../processing/huggingface-chat.js';

test('Gemma 4 IT receives its own system, user, model and stop tokens', () => {
  for (const id of ['google/gemma-4-E2B-it', 'Gemma4_E4B', 'gemma-4-26B-A4B-it', 'gemma-4-31B-it']) {
    const {template, tokens} = inferChatFormat(id, ['gemma']);
    assert.equal(template, 'gemma4');
    assert.equal(tokens.system_start, '<|turn>system\n');
    assert.equal(tokens.user_start, '<|turn>user\n');
    assert.equal(tokens.assistant_start, '<|turn>model\n');
    for (const role of ['system', 'user', 'assistant'])
      assert.equal(tokens[role + '_end'], '<turn|>\n');
    assert.deepEqual(tokens.stop_generation, ['<turn|>', '<eos>']);
  }
});

test('older models, parameter sizes and incidental tags do not select Gemma 4', () => {
  for (const id of ['gemma-4b-it', 'google/gemma-3-4b-it', 'gemma-2-9b', 'functiongemma-270m-it'])
    assert.equal(inferChatFormat(id, ['gemma-4']).template, 'gemma');
});
