import test from 'node:test'
import assert from 'node:assert/strict'
import { TRAIL_LIMIT, bindAndroidBack, decideBack, openDialogs, pushTrail } from '../src/lib/androidBack.js'

const sheet = (name) => ({ name })

test('back closes the top open sheet before anything else', () => {
  const detail = sheet('detail')
  const license = sheet('license')
  assert.deepEqual(decideBack({ openDialogs: [detail], trail: ['today'], tab: 'journal' }), {
    type: 'close-dialog', dialog: detail,
  })
  assert.equal(decideBack({ openDialogs: [detail, license], trail: [], tab: 'today' }).dialog, license)
})

test('back walks the tab trail, then falls back to today, then exits', () => {
  assert.deepEqual(decideBack({ trail: ['today', 'browse'], tab: 'journal' }), {
    type: 'tab', tab: 'browse', trail: ['today'],
  })
  assert.deepEqual(decideBack({ trail: [], tab: 'browse' }), { type: 'tab', tab: 'today', trail: [] })
  assert.deepEqual(decideBack({ trail: [], tab: 'today' }), { type: 'exit' })
  assert.deepEqual(decideBack(), { type: 'exit' })
  // A trail that ends on today still goes there before leaving.
  assert.deepEqual(decideBack({ trail: ['today'], tab: 'journal' }), { type: 'tab', tab: 'today', trail: [] })
})

test('the trail records real moves only and keeps the latest steps', () => {
  assert.deepEqual(pushTrail([], 'today', 'today'), [])
  assert.deepEqual(pushTrail(['today'], 'journal', 'browse'), ['today', 'journal'])
  let trail = []
  for (let i = 0; i < TRAIL_LIMIT + 5; i += 1) trail = pushTrail(trail, i % 2 ? 'journal' : 'today', 'x')
  assert.equal(trail.length, TRAIL_LIMIT)
  assert.equal(trail.at(-1), (TRAIL_LIMIT + 4) % 2 ? 'journal' : 'today')
})

test('open sheets are read from the document in order', () => {
  const found = [sheet('a'), sheet('b')]
  const doc = { querySelectorAll: (q) => (q === 'dialog[open]' ? found : []) }
  assert.deepEqual(openDialogs(doc), found)
  assert.deepEqual(openDialogs(null), [])
})

function fakePlugin() {
  const plugin = { listeners: [], exited: 0, removed: 0 }
  plugin.App = {
    addListener(event, fn) {
      plugin.listeners.push({ event, fn })
      return Promise.resolve({ remove: () => { plugin.removed += 1 } })
    },
    exitApp() { plugin.exited += 1 },
  }
  return plugin
}

const settle = () => new Promise((r) => setTimeout(r, 0))

test('the back listener is bound lazily and removed on cleanup', async () => {
  const plugin = fakePlugin()
  const seen = []
  const stop = bindAndroidBack((app) => seen.push(app), async () => plugin)
  await settle()
  assert.equal(plugin.listeners.length, 1)
  assert.equal(plugin.listeners[0].event, 'backButton')
  plugin.listeners[0].fn()
  assert.deepEqual(seen, [plugin.App])
  stop()
  assert.equal(plugin.removed, 1)
  stop()
  assert.equal(plugin.removed, 1)
})

test('cleanup before the plugin loads never registers, and a load failure is quiet', async () => {
  const plugin = fakePlugin()
  let release
  const gate = new Promise((r) => { release = r })
  const seen = []
  const stop = bindAndroidBack(() => seen.push('back'), () => gate.then(() => plugin))
  stop()
  release()
  await settle()
  assert.equal(plugin.listeners.length, 0)
  assert.equal(plugin.removed, 0)
  const quiet = bindAndroidBack(() => {}, async () => { throw new Error('not native') })
  await settle()
  quiet()
})

test('cleanup while the listener registers removes it and runs nothing', async () => {
  const plugin = fakePlugin()
  let resolveHandle
  plugin.App.addListener = (event, fn) => {
    plugin.listeners.push({ event, fn })
    return new Promise((r) => { resolveHandle = r })
  }
  const seen = []
  const stop = bindAndroidBack(() => seen.push('back'), async () => plugin)
  await settle()
  assert.equal(plugin.listeners.length, 1)
  stop()
  plugin.listeners[0].fn()
  resolveHandle({ remove: () => { plugin.removed += 1 } })
  await settle()
  assert.equal(plugin.removed, 1)
  assert.deepEqual(seen, [])
})

test('a back press delivered after cleanup is ignored', async () => {
  const plugin = fakePlugin()
  const seen = []
  const stop = bindAndroidBack(() => seen.push('back'), async () => plugin)
  await settle()
  stop()
  // The native side may still hold the callback for a moment.
  plugin.listeners[0].fn()
  assert.deepEqual(seen, [])
  assert.equal(plugin.removed, 1)
})
