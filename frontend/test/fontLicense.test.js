import test from 'node:test'
import assert from 'node:assert/strict'
import { createLicenseLoader } from '../src/lib/fontLicense.js'

function deferred() {
  let resolve, reject
  const promise = new Promise((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

// The read starts on the next tick.
const tick = () => new Promise((r) => setTimeout(r, 0))

test('overlapping opens share one request and keep the text', async () => {
  const calls = []
  const loader = createLicenseLoader(() => {
    const d = deferred()
    calls.push(d)
    return d.promise
  })
  const first = loader.load()
  const second = loader.load()
  await tick()
  assert.equal(calls.length, 1)
  assert.equal(first, second)
  calls[0].resolve('OFL')
  assert.equal(await first, 'OFL')
  assert.equal(await second, 'OFL')
  assert.equal(loader.cached(), 'OFL')
  assert.equal(await loader.load(), 'OFL')
  assert.equal(calls.length, 1)
})

test('a failed read is forgotten and never replaces a later success', async () => {
  const calls = []
  const loader = createLicenseLoader(() => {
    const d = deferred()
    calls.push(d)
    return d.promise
  })
  const failed = loader.load()
  const sharedFailure = loader.load()
  await tick()
  assert.equal(calls.length, 1)
  calls[0].reject(new Error('offline'))
  await assert.rejects(failed)
  await assert.rejects(sharedFailure)
  assert.equal(loader.cached(), null)
  const retry = loader.load()
  await tick()
  assert.equal(calls.length, 2)
  calls[1].resolve('OFL')
  assert.equal(await retry, 'OFL')
  assert.equal(loader.cached(), 'OFL')
})
