// Run with: npm test (node's built-in test runner, no extra dependencies)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAutosaver } from './autosaver.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function harness({ failTimes = 0, saveMs = 5 } = {}) {
  const saved = [];
  const statuses = [];
  let failuresLeft = failTimes;
  const saver = createAutosaver({
    delay: 20,
    retryDelay: 30,
    onStatus: (s) => statuses.push(s),
    save: async (v) => {
      await wait(saveMs);
      if (failuresLeft > 0) {
        failuresLeft -= 1;
        throw new Error('network down');
      }
      saved.push(v);
    },
  });
  return { saver, saved, statuses, last: () => statuses[statuses.length - 1] };
}

test('debounces: only the latest value is saved, once, after the delay', async () => {
  const h = harness();
  h.saver.schedule('a');
  h.saver.schedule('ab');
  h.saver.schedule('abc');
  assert.deepEqual(h.saved, []);
  await wait(60);
  assert.deepEqual(h.saved, ['abc']);
  assert.equal(h.last(), 'saved');
});

test('saves run one at a time, in order', async () => {
  const h = harness({ saveMs: 25 });
  h.saver.schedule('first');
  h.saver.flush();
  h.saver.schedule('second');
  h.saver.flush();
  await wait(80);
  assert.deepEqual(h.saved, ['first', 'second']);
});

test('a failed save keeps the edit and retries it without another keystroke', async () => {
  const h = harness({ failTimes: 1 });
  h.saver.schedule('important text');
  await wait(40);
  assert.equal(h.last(), 'error');
  assert.equal(h.saver.hasPending(), true, 'the failed value must stay queued');
  await wait(60);
  assert.deepEqual(h.saved, ['important text']);
  assert.equal(h.last(), 'saved');
});

test('a newer edit made while a save is failing wins over the failed value', async () => {
  const h = harness({ failTimes: 1, saveMs: 15 });
  h.saver.schedule('old');
  h.saver.flush();
  h.saver.schedule('new'); // typed while "old" is still in flight
  await wait(120);
  assert.deepEqual(h.saved, ['new']);
});

test('flush saves immediately and resolves when done', async () => {
  const h = harness();
  h.saver.schedule('now');
  await h.saver.flush();
  assert.deepEqual(h.saved, ['now']);
});

test('dispose cancels timers so nothing runs after unmount', async () => {
  const h = harness({ failTimes: 5 });
  h.saver.schedule('x');
  await h.saver.flush();
  h.saver.dispose();
  const count = h.statuses.length;
  await wait(80);
  assert.equal(h.statuses.length, count, 'no retry after dispose');
});
