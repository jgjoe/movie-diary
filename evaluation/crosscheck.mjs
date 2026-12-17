import { strict as assert } from 'node:assert'
import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { Worker } from 'node:worker_threads'
import { build } from '../frontend/node_modules/vite/dist/node/index.js'
import { parseOptions, run } from './run-recommendations.mjs'

const { values, options } = parseOptions({ suite: { type: 'string', default: 'development' } })
assert.equal(values.suite, 'development')
const root = resolve(import.meta.dirname, '../frontend')
const outDir = mkdtempSync(join(tmpdir(), 'movie-worker-'))
const catalog = JSON.parse(
  readFileSync(join(import.meta.dirname, 'fixtures/catalog-boundaries.json')),
)
const rows = ['diagnostic120', 'regression56'].flatMap((suite) =>
  JSON.parse(
    execFileSync('python', [
      '-B',
      join(import.meta.dirname, 'evaluate.py'),
      '--suite',
      suite,
      '--inputs',
    ]),
  ),
)
let worker
try {
  const result = await build({
    root,
    configFile: false,
    worker: { format: 'es' },
    plugins: [
      {
        name: 'worker-entry',
        resolveId(id) {
          if (id === 'entry') return '\\0entry'
        },
        load(id) {
          if (id === '\\0entry')
            return "import url from '/src/recommendation/recommendation.worker.js?worker&url'; console.log(url)"
        },
      },
    ],
    build: { outDir, emptyOutDir: false, rollupOptions: { input: 'entry' } },
  })
  const bundle = result.output.find(
    (f) => f.type === 'asset' && /worker-.*\.js$/.test(f.fileName),
  )
  assert.ok(bundle)
  // Run the actual emitted asset in an isolated thread with the Web Worker message API.
  const url = pathToFileURL(join(outDir, bundle.fileName)).href
  worker = new Worker(
    `
 const {parentPort}=require('node:worker_threads')
 globalThis.self={postMessage:data=>parentPort.postMessage(data)}
 import(${JSON.stringify(url)}).then(()=>parentPort.on('message',data=>self.onmessage({data})))
 `,
    { eval: true },
  )
  for (const { id, diary } of rows) {
    const input = { id, diary, catalog, options }
    const response = once(worker, 'message', {
      signal: AbortSignal.timeout(5000),
    })
    worker.postMessage(input)
    assert.deepEqual((await response)[0], run(input))
  }
  console.log(bundle.fileName, rows.length, 'identical')
} finally {
  await worker?.terminate()
  rmSync(outDir, { recursive: true, force: true })
}
