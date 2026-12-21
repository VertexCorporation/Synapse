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

test('template boundaries override names and incidental tags for any derivative', () => {
  for (const [expected, markers] of [
    ['gemma4', '<|turn>user <turn|> <|turn>model'],
    ['gemma', '<start_of_turn>user <end_of_turn>'],
    ['llama3', '<|start_header_id|>user<|end_header_id|><|eot_id|>'],
    ['chatml', '<|im_start|>user<|im_end|>'],
    ['llama2', '[INST] user [/INST]'],
    ['phi-3_glm', '<|user|> <|end|> <|assistant|>'],
  ]) {
    for (const id of ['publisher/renamed', 'google/gemma-4-e2b-it', 'llama-3']) {
      assert.equal(inferChatFormat(id, ['gemma'], {gguf:{chat_template:markers}}).template, expected);
    }
  }
});

test('mixed, incomplete or unsupported templates do not replace family defaults', () => {
  for (const value of [null, {}, '<|turn>', '<|turn> <turn|> [INST] [/INST]']) {
    assert.equal(inferChatFormat('gemma-3-4b-it', [], {chat_template:value}).template, 'gemma');
  }
  assert.equal(inferChatFormat('renamed', [], {config:{tokenizer_config:{
    chat_template:[{name:'default', template:'<|turn>user <turn|>'}]
  }}}).template, 'gemma4');
});
