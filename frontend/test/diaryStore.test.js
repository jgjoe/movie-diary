import test from 'node:test'
import assert from 'node:assert/strict'
import {
  STORAGE_KEY,
  createEntry,
  loadHistory,
  newEntryId,
  normalizeEntry,
  removeEntry,
  saveHistory,
  upsertEntry,
} from '../src/lib/diaryStore.js'

function memoryStorage(initial) {
  const map = new Map(initial === undefined ? [] : [[STORAGE_KEY, initial]])
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    raw: () => map.get(STORAGE_KEY),
  }
}

test('legacy entries render without remote posters', () => {
  const legacy = [
    {
      id: 1700000000000,
      date: '2025. 1. 3.',
      emotion: '슬픔',
      diaryPreview: '오늘은 비가 왔다...',
      movies: [
        { id: 12, title: '니모를 찾아서', poster_path: '/abc.jpg' },
        { id: 13, title: '', poster_path: '/x.jpg' },
        null,
      ],
    },
  ]
  const [entry] = loadHistory(memoryStorage(JSON.stringify(legacy)))
  assert.equal(entry.id, '1700000000000')
  assert.equal(entry.legacy, true)
  assert.equal(entry.diary, '오늘은 비가 왔다...')
  assert.deepEqual(entry.movies, [{ id: '12', title: '니모를 찾아서', reason: null }])
  assert.ok(!JSON.stringify(entry).includes('poster'))
  assert.ok(!('emotion' in entry))
})

test('broken storage yields an empty journal', () => {
  for (const raw of [undefined, '{', 'null', '{"a":1}', '[1, "x", null, {}]'])
    assert.deepEqual(loadHistory(memoryStorage(raw)), [])
  assert.deepEqual(loadHistory(null), [])
  const throwing = { getItem: () => { throw new Error('denied') } }
  assert.deepEqual(loadHistory(throwing), [])
  assert.equal(saveHistory({ setItem: () => { throw new Error('quota') } }, []), false)
  const dup = JSON.stringify([{ id: 'a', diary: 'x' }, { id: 'a', diary: 'y' }])
  assert.equal(loadHistory(memoryStorage(dup)).length, 1)
})

test('save, update after correction, delete one and delete all', () => {
  const storage = memoryStorage()
  const result = {
    items: [{ id: 'movie-001', title: '이웃집 토토로', reason: '위로 · 포근해요.', score: 1, poster: 'placeholder', synopsis: null, ott: null }],
    appliedAxes: [],
    status: 'none',
  }
  const now = new Date('2026-12-13T12:00:00Z')
  let entries = upsertEntry([], createEntry({ id: 'e1', diary: ' 지친 날 ', result, now }))
  entries = upsertEntry(entries, createEntry({ id: 'e2', diary: '다른 날', result, now }))
  const corrected = { ...result, appliedAxes: ['갈등'], status: 'honored' }
  entries = upsertEntry(entries, createEntry({ id: 'e1', diary: '지친 날', result: corrected, corrected: true, now }))
  assert.deepEqual(entries.map((e) => e.id), ['e1', 'e2'])
  assert.equal(entries[0].corrected, true)
  assert.equal(entries[0].diary, '지친 날')
  assert.deepEqual(entries[0].movies[0], { id: 'movie-001', title: '이웃집 토토로', reason: '위로 · 포근해요.' })
  assert.ok(saveHistory(storage, entries))
  const loaded = loadHistory(storage)
  assert.deepEqual(loaded.map((e) => e.id), ['e1', 'e2'])
  assert.equal(loaded[0].status, 'honored')
  assert.equal(loaded[0].legacy, false)
  saveHistory(storage, removeEntry(loaded, 'e1'))
  assert.deepEqual(loadHistory(storage).map((e) => e.id), ['e2'])
  saveHistory(storage, [])
  assert.equal(storage.raw(), '[]')
  assert.equal(normalizeEntry({ id: 'z', status: 'kept', diary: 'a' }).status, null)
})

test('object ids never reach String() and get a fresh id', () => {
  const raw = JSON.stringify([
    { id: { toString: null }, diary: '손상된 기록 하나', movies: [{ id: { toString: null }, title: '라따뚜이' }] },
    { id: { valueOf: null, toString: null }, diary: '손상된 기록 둘' },
    { id: ['x'], diary: '배열 id' },
    { id: '  ', diary: '빈 id' },
    { id: 42, diary: '숫자 id', status: { toString: null } },
  ])
  let entries
  assert.doesNotThrow(() => (entries = loadHistory(memoryStorage(raw))))
  assert.equal(entries.length, 5)
  assert.equal(new Set(entries.map((e) => e.id)).size, 5)
  for (const e of entries) {
    assert.equal(typeof e.id, 'string')
    assert.ok(e.id && !e.id.includes('[object'))
  }
  assert.equal(entries[4].id, '42')
  assert.equal(entries[4].status, null)
  assert.equal(entries[0].movies[0].id, '라따뚜이')

  const bare = Object.create(null)
  Object.assign(bare, { id: Object.create(null), diary: Object.create(null), diaryPreview: '널 프로토타입', movies: [Object.assign(Object.create(null), { id: Object.create(null), title: '모아나' })] })
  let entry
  assert.doesNotThrow(() => (entry = normalizeEntry(bare)))
  assert.equal(typeof entry.id, 'string')
  assert.equal(entry.diary, '')
  assert.deepEqual(entry.movies, [{ id: '모아나', title: '모아나', reason: null }])
  assert.equal(normalizeEntry({ id: Infinity, diary: 'x' }).id === 'Infinity', false)
  assert.notEqual(newEntryId(), newEntryId())
})

test('save reports false when storage is missing, blocked or full', () => {
  assert.equal(saveHistory(null, []), false)
  assert.equal(saveHistory(undefined, []), false)
  assert.equal(saveHistory({}, []), false)
  const quota = {
    setItem: () => {
      throw Object.assign(new Error('full'), { name: 'QuotaExceededError' })
    },
  }
  assert.equal(saveHistory(quota, [{ id: 'a', diary: 'x' }]), false)
})

test('no silent truncation: every entry is written or the save fails', () => {
  const entries = Array.from({ length: 250 }, (_, i) => ({ id: `e${i}`, diary: `일기 ${i}`, movies: [] }))
  const storage = memoryStorage()
  assert.equal(saveHistory(storage, entries), true)
  assert.equal(loadHistory(storage).length, 250)

  // A storage that refuses writes past a size keeps its previous content.
  const limited = memoryStorage(JSON.stringify(entries.slice(0, 2)))
  const write = limited.setItem
  limited.setItem = (k, v) => {
    if (v.length > 200) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' })
    write(k, v)
  }
  assert.equal(saveHistory(limited, entries), false)
  assert.equal(loadHistory(limited).length, 2)
})
