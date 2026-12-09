import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildRequestMessages, CHAT_LIMITS, parseChatRequest, type Message } from './chat.ts';

const msg = (role: Message['role'], content: string, isError = false): Message => ({
  id: `${role}-${content.length}`,
  role,
  content,
  createdAt: 0,
  isError,
});

test('parseChatRequest accepts a valid conversation', () => {
  const result = parseChatRequest({
    messages: [
      { role: 'user', content: ' hi ' },
      { role: 'assistant', content: 'hello' },
      { role: 'user', content: 'more' },
    ],
  });
  assert.equal(result?.length, 3);
  assert.equal(result?.[0].content, 'hi');
});

test('parseChatRequest rejects bad shapes and role order', () => {
  assert.equal(parseChatRequest(null), null);
  assert.equal(parseChatRequest({ messages: [] }), null);
  assert.equal(parseChatRequest({ messages: [{ role: 'system', content: 'x' }] }), null);
  assert.equal(parseChatRequest({ messages: [{ role: 'assistant', content: 'x' }] }), null);
  assert.equal(
    parseChatRequest({
      messages: [
        { role: 'user', content: 'x' },
        { role: 'assistant', content: 'y' },
      ],
    }),
    null,
  );
});

test('parseChatRequest enforces per-role size limits', () => {
  const longUser = 'a'.repeat(CHAT_LIMITS.maxMessageLength + 1);
  assert.equal(parseChatRequest({ messages: [{ role: 'user', content: longUser }] }), null);

  const longAssistant = 'a'.repeat(CHAT_LIMITS.maxMessageLength + 1);
  const ok = parseChatRequest({
    messages: [
      { role: 'user', content: 'q' },
      { role: 'assistant', content: longAssistant },
      { role: 'user', content: 'continue' },
    ],
  });
  assert.equal(ok?.[1].content.length, longAssistant.length);
});

test('buildRequestMessages keeps long assistant replies whole and drops errors', () => {
  const long = 'a'.repeat(CHAT_LIMITS.maxMessageLength + 500);
  const result = buildRequestMessages([
    msg('user', 'q'),
    msg('assistant', long),
    msg('user', 'q2'),
    msg('assistant', 'boom', true),
    msg('user', 'q3'),
  ]);
  assert.equal(result[1].content.length, long.length);
  assert.equal(result.length, 4);
  assert.equal(result[result.length - 1].role, 'user');
});

test('buildRequestMessages trims old history and starts with a user message', () => {
  const messages: Message[] = [];
  for (let i = 0; i < 30; i++) {
    messages.push(msg('user', `question ${i}`), msg('assistant', `answer ${i}`));
  }
  messages.push(msg('user', 'last'));
  const result = buildRequestMessages(messages);
  assert.ok(result.length <= CHAT_LIMITS.maxMessages);
  assert.equal(result[0].role, 'user');
  assert.equal(result[result.length - 1].content, 'last');
  assert.notEqual(parseChatRequest({ messages: result }), null);
});
