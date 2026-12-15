import test from 'node:test'
import assert from 'node:assert/strict'
import { bootstrapChat, nui } from './api.ts'

function harness(t, responses) {
  const calls = []
  globalThis.window = { GetParentResourceName: () => 'feather-chat',
    setTimeout: fn => globalThis.setImmediate(fn),
    clearTimeout: id => globalThis.clearImmediate(id) }
  const fetch = globalThis.fetch
  t.after(() => { globalThis.fetch = fetch; delete globalThis.window })
  globalThis.fetch = async url => {
    calls.push(url)
    return new globalThis.Response(responses.shift() ?? '')
  }
  return calls
}

test('empty startup response retries until acknowledged', async t => {
  const calls = harness(t, ['', '{"ok":false}', '{"ok":true}'])
  assert.equal(await bootstrapChat(new globalThis.AbortController().signal), true)
  assert.deepEqual(calls, Array(3).fill('https://feather-chat/chat:ready'))
})
test('unmounted chat never starts and failed sends are never replayed', async t => {
  const calls = harness(t, [])
  const session = new globalThis.AbortController()
  session.abort()
  assert.equal(await bootstrapChat(session.signal), false)
  await assert.rejects(nui('chat:submit'))
  assert.equal(calls.length, 1)
})
test('bootstrap failure is bounded', async t => {
  const calls = harness(t, [])
  t.mock.method(globalThis.console, 'error', () => {})
  assert.equal(await bootstrapChat(new globalThis.AbortController().signal), false)
  assert.equal(calls.length, 7)
})
