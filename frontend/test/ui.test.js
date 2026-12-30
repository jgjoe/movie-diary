import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { act, createElement as h, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { STORAGE_KEY, loadHistory, removeEntry, saveHistory } from '../src/lib/diaryStore.js'
import { renderToStaticMarkup } from 'react-dom/server'
import { catalogData, createBrowseIndex } from '../src/lib/catalog.js'
import { runRecommendation } from '../src/lib/prototypeRecommender.js'
import {
  ADULT_PREF_KEY,
  adultPrefFailureMessage,
  loadAdultPref,
  ratingInfo,
  saveAdultPref,
} from '../src/components/ratingCopy.js'
import {
  REROLL_LIMIT,
  nextRerollState,
  recalcSession,
  recalcWith,
  rerollRequest,
  rerollState,
} from '../src/components/session.js'
import { tabFromSearch, tabHref } from '../src/lib/tabs.js'
import { DRAFT_KEY, loadDraft, saveDraft } from '../src/lib/draftStore.js'
import { mergeMovie, ottOffer, posterSrc, watchLink } from '../src/lib/movieMedia.js'
import { axisPhrase, josa } from '../src/lib/axisLabels.js'
import { EXAMPLES } from '../src/lib/examples.js'
import { REPORT_CATEGORIES, reportItemKey } from '../src/lib/reportSchema.js'
import { reportErrorMessage, reportPrivacyNote } from '../src/components/reportCopy.js'

// Components are JSX; esbuild (Vite's own transformer) bundles each one into
// node_modules/.cache so react resolves, then react-dom/server renders it.
const cache = new URL('../node_modules/.cache/ui-test/', import.meta.url)
mkdirSync(cache, { recursive: true })
async function load(name, api) {
  const mockApp = name === 'App'
  const out = await build({
    entryPoints: [fileURLToPath(new URL(`../src/${mockApp ? '' : 'components/'}${name}.jsx`, import.meta.url))],
    bundle: true,
    format: 'esm',
    platform: 'node',
    write: false,
    jsx: 'automatic',
    external: ['react', 'react-dom', 'lucide-react'],
    define: {
      'import.meta.env.BASE_URL': '"/"',
      ...(api && { 'import.meta.env.VITE_RECOMMEND_API': JSON.stringify(api) }),
    },
    ...(mockApp && {
      plugins: [{
        name: 'controlled-recommendation',
        setup(builder) {
          builder.onLoad({ filter: /hybridRecommender\.js$/ }, () => ({
            contents: 'export const recommendHybrid = (...args) => window.recommend(...args)',
          }))
        },
      }],
    }),
    logLevel: 'silent',
  })
  const file = new URL(`${name}${api ? '-online' : ''}.mjs`, cache)
  writeFileSync(file, out.outputFiles[0].text)
  return import(pathToFileURL(fileURLToPath(file)).href)
}
const render = (C, props) => renderToStaticMarkup(h(C, props))
const basic = { mode: 'option1', includeAdultRated: false }
const adult = { mode: 'option1', includeAdultRated: true }
const tired =
  '야근하고 늦게 들어왔다. 하루 종일 말 한마디 제대로 못 하고 지쳤다. 오늘은 마음을 좀 다독여 주는 영화가 보고 싶다.'

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed))
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    map,
  }
}

// Keep React state across events without mounting children. The probe returns
// null, so the root only needs a container for its event listeners.
function mount(t, Component) {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  globalThis.window = {
    localStorage: memoryStorage({ [ADULT_PREF_KEY]: '1' }),
    sessionStorage: memoryStorage({ [DRAFT_KEY]: tired }),
    HTMLIFrameElement: class {}, location: { search: '', href: 'https://example.com/' },
    history: { pushState() {} }, scrollTo() {},
    // Kept so a test can play another tab's storage event.
    listeners: {},
    addEventListener(type, fn) { (this.listeners[type] ??= new Set()).add(fn) },
    removeEventListener(type, fn) { this.listeners[type]?.delete(fn) },
  }
  const doc = { nodeType: 9, addEventListener() {} }
  const root = createRoot({ nodeType: 1, tagName: 'DIV', ownerDocument: doc, addEventListener() {} })
  let tree
  function Probe() {
    tree = Component()
    return null
  }
  t.after(async () => {
    await act(async () => root.unmount())
    delete globalThis.window
    delete globalThis.IS_REACT_ACT_ENVIRONMENT
  })
  let run = 0
  const draw = () => act(() => root.render(h(Probe, { key: run })))
  draw()
  const get = (key) => {
    function find(node) {
      if (Array.isArray(node)) return node.map(find).find(Boolean)
      if (!node?.props) return
      if (key in node.props || node.props.children === key || node.type === key) return node.props
      return find(node.props.children)
    }
    return find(tree)
  }
  // Same state with new props, or a fresh start as after closing a sheet.
  get.rerender = draw
  get.remount = () => { run += 1; draw() }
  return get
}

async function startSession(t, otherItems = [], diary = tired) {
  const { default: App } = await load('App')
  const get = mount(t, App)
  const browser = globalThis.window
  const first = { ...runRecommendation(diary, catalogData, basic), source: 'ai-tmdb' }
  first.items = [{ id: 'adult', title: '청불 작품', rating: '18' }, ...otherItems]
  browser.recommend = () => first
  const composer = get('onSubmit')
  await act(() => composer.onSubmit())
  assert.equal(get('onReroll').result.items[0].rating, '18')
  return { get, browser, first }
}

test('correction, reroll and rating change retain the initial AI safety conditions until a new diary', async t => {
  const { default: App } = await load('App')
  const get = mount(t, App)
  const calls = []
  const safe = runRecommendation(tired, catalogData, { mode: 'all_safe' })
  globalThis.window.recommend = (_, options) => {
    calls.push(options)
    return { ...safe, source: 'ai-catalog', companion_child: calls.length === 1,
      appliedAxes: calls.length === 1 ? ['폭력'] : ['로맨스'], extraAxes: options.extraAxes ?? [],
      status: calls.length === 1 ? 'unconfirmed' : 'honored' }
  }
  await act(() => get('onSubmit').onSubmit())
  await act(() => get('onCorrect').onCorrect(['로맨스']))
  await act(() => get('onReroll').onReroll())
  await act(() => get('adultCount').onChange(false))
  assert.equal(calls.length, 4)
  for (const request of calls.slice(1)) {
    assert.equal(request.forceChildSafe, true)
    assert.equal(request.preserveUncertain, true)
    assert.ok(request.baseAvoidAxes.includes('폭력'))
    assert.deepEqual(request.extraAxes, ['로맨스'])
  }
  await act(() => get('onSubmit').onSubmit())
  assert.ok(!calls.at(-1).forceChildSafe && !calls.at(-1).baseAvoidAxes)
})

test('an unmapped animal hold persists through correction and rating change until a new submission', async t => {
  const { default: App } = await load('App')
  const get = mount(t, App)
  const calls = []
  const text = '동물 나오는 영화는 당분간 패스.'
  const held = runRecommendation(text, catalogData, basic)
  assert.ok(held.uncertainCount > 0)
  globalThis.window.recommend = (_, options) => {
    calls.push(options)
    return calls.length === 1 ? held : { ...held, status: 'honored', uncertainCount: 0,
      items: [{ id: 'okja', title: '옥자', rating: '12' }], extraAxes: options.extraAxes ?? [] }
  }
  await act(() => get('onSubmit').onSubmit(text))
  await act(() => get('onCorrect').onCorrect(['로맨스']))
  assert.deepEqual(calls[1].extraAxes, ['로맨스'])
  assert.equal(calls[1].preserveHold, true)
  assert.deepEqual(get('onReroll').result.items, [])
  assert.equal(get('onReroll').result.status, 'unconfirmed')
  await act(() => get('adultCount').onChange(false))
  assert.equal(calls[2].preserveHold, true)
  assert.deepEqual(get('onReroll').result.items, [])
  assert.equal(get('onReroll').result.status, 'unconfirmed')
  await act(() => get('onSubmit').onSubmit(tired))
  assert.ok(!calls[3].preserveHold)
  assert.equal(get('onReroll').result.items.length, 1)
})

test('empty reroll removes unsafe cards and restart requests the accumulated safeguards', async t => {
  const { get, browser, first } = await startSession(t)
  const all = catalogData.movies.filter(m => m.child_suitability === 'safe' && m.kr_rating.value === 'ALL')
  const good = all.find(m => m.avoid_review.폭력 === 'safe')
  const bad = all.find(m => m.avoid_review.폭력 !== 'safe')
  const card = m => ({ id: m.id, title: m.title, rating: 'ALL' })
  const calls = []
  browser.recommend = (_, options) => {
    calls.push(options)
    if (calls.length === 1) return { ...first, items: [...first.items, card(good), card(bad)], status: 'honored' }
    return { ...first, source: 'ai-catalog', companion_child: calls.length === 2,
      appliedAxes: calls.length === 2 ? ['폭력'] : ['로맨스'], status: calls.length === 2 ? 'unconfirmed' : 'honored',
      items: calls.length === 2 ? [] : first.items }
  }
  const reroll = () => act(() => get('onReroll').onReroll())
  await reroll()
  await reroll()
  const shown = get('onReroll')
  assert.deepEqual(shown.result.items, [card(good)])
  assert.equal(shown.result.status, 'unconfirmed')
  assert.equal(shown.reroll.hasMore, false)
  await reroll()
  assert.equal(calls[2].forceChildSafe, true)
  assert.equal(calls[2].preserveUncertain, true)
  assert.deepEqual(calls[2].baseAvoidAxes, ['폭력'])
  assert.equal(calls[2].excludeIds, undefined)
  assert.deepEqual(get('onReroll').result.items, [])
  assert.equal(get('onReroll').result.status, 'unconfirmed')
  await act(() => get('adultCount').onChange(false))
  assert.deepEqual(calls[3].baseAvoidAxes, ['폭력', '로맨스'])
  assert.equal(calls[3].forceChildSafe, true)
  assert.equal(calls[3].preserveUncertain, true)
})

test('rating off discards adult tickets even if another submit interrupts and fails', async (t) => {
  const safe = { id: 'safe', title: '전체관람가 작품', rating: 'ALL' }
  const { get, browser, first } = await startSession(t, [safe])
  const rating = Promise.withResolvers()
  const submit = Promise.withResolvers()
  browser.recommend = () => rating.promise
  let changing, sending
  act(() => { changing = get('adultCount').onChange(false) })
  assert.deepEqual(get('onReroll').result.items, [safe])
  browser.recommend = () => submit.promise
  act(() => { sending = get('onSubmit').onSubmit() })
  assert.deepEqual(get('onReroll').result.items, [safe])
  await act(async () => {
    submit.reject(new Error('failed'))
    rating.resolve(first)
    await Promise.all([changing, sending])
  })
  assert.match(get('일기를 읽지 못했어요. 문장을 조금 바꿔 다시 해 주세요.').role, /alert/)
  assert.deepEqual(get('onReroll').result.items, [safe])
})

test('an interrupted rating change cannot claim honored after filtering the last film', async (t) => {
  const { get, browser } = await startSession(t, [], EXAMPLES[1].text)
  assert.equal(get('onReroll').result.status, 'honored')
  const pending = Promise.withResolvers()
  browser.recommend = () => pending.promise
  let changing, sending
  act(() => { changing = get('adultCount').onChange(false) })
  act(() => { sending = get('onSubmit').onSubmit() })
  const { busy, result } = get('onReroll')
  assert.equal(busy, 'submit')
  assert.deepEqual(result.items, [])
  assert.equal(result.status, 'unconfirmed')
  await act(async () => {
    pending.resolve(runRecommendation(tired, catalogData, basic))
    await Promise.all([changing, sending])
  })
})

test('switching back on during recalculation reuses even an adult-only session', async (t) => {
  const { get, browser, first } = await startSession(t)
  const off = Promise.withResolvers()
  const requests = []
  browser.recommend = (diary, { includeAdultRated }) => {
    requests.push([diary, includeAdultRated])
    return includeAdultRated ? first : off.promise
  }
  let changing
  act(() => { changing = get('adultCount').onChange(false) })
  assert.deepEqual(get('onReroll').result.items, [])
  await act(() => get('adultCount').onChange(true))
  await act(async () => {
    off.resolve({ ...first, items: [] })
    await changing
  })
  assert.deepEqual(requests, [[tired, false], [tired, true]])
  assert.deepEqual(get('onReroll').result.items, first.items)
})

test('a failed rating recalculation still closes the session when off', async (t) => {
  const { get, browser } = await startSession(t)
  browser.recommend = () => Promise.reject(new Error('failed'))
  await act(() => get('adultCount').onChange(false))
  assert.equal(get('onReroll'), undefined)
})

for (const action of ['onCorrect', 'onReroll']) {
  test(`deleting the diary cancels a pending ${action} and drops its result and draft`, async (t) => {
    const { get, browser, first } = await startSession(t)
    act(() => get('onSave').onSave())
    assert.equal(get('onSave').saved, true)
    const response = Promise.withResolvers()
    let signal
    browser.recommend = (_, options) => {
      signal = options.signal
      return response.promise
    }
    let pending
    act(() => { pending = get(action)[action](['공포']) })
    act(() => get('onOpenJournal').onOpenJournal())
    const journal = get('onDelete')
    act(() => {
      if (action === 'onCorrect') journal.onDelete(journal.entries[0].id)
      else journal.onDeleteAll()
    })
    assert.equal(signal.aborted, true)
    await act(async () => {
      response.resolve(first)
      await pending
    })
    assert.deepEqual(loadHistory(browser.localStorage), [])
    assert.deepEqual(get('onDelete').entries, [])
    act(() => get('onWrite').onWrite())
    assert.equal(get('onSave'), undefined)
    assert.equal(get('onSubmit').value, '')
    assert.equal(browser.sessionStorage.getItem(DRAFT_KEY), null)
  })
}

test('successive example clicks and submission keep the original draft until undo or edit', async (t) => {
  const { default: DiaryComposer } = await load('DiaryComposer')
  const get = mount(t, function Composer() {
    const [value, onChange] = useState(tired)
    return DiaryComposer({ value, onChange, onSubmit() {}, textareaRef: { current: null } })
  })
  for (const example of EXAMPLES) {
    act(() => get(example.label).onClick())
    assert.equal(get('textarea').value, example.text)
  }
  act(() => get('form').onSubmit({ preventDefault() {} }))
  act(() => get('쓰던 일기 되돌리기').onClick())
  assert.equal(get('textarea').value, tired)
  assert.equal(get('쓰던 일기 되돌리기'), undefined)
  act(() => get(EXAMPLES[0].label).onClick())
  act(() => get('textarea').onChange({ target: { value: '새 글' } }))
  assert.equal(get('쓰던 일기 되돌리기'), undefined)
})

test('adult setting is off unless the device stored 1, and survives broken storage', () => {
  assert.equal(loadAdultPref(null), false)
  assert.equal(loadAdultPref(memoryStorage()), false)
  assert.equal(loadAdultPref(memoryStorage({ [ADULT_PREF_KEY]: 'true' })), false)
  assert.equal(loadAdultPref({ getItem: () => { throw new Error('blocked') } }), false)
  const s = memoryStorage()
  assert.equal(saveAdultPref(s, true), true)
  assert.equal(s.map.get('today-cinema:include-adult-rated'), '1')
  assert.equal(loadAdultPref(s), true)
  assert.equal(saveAdultPref(s, false), true)
  assert.equal(loadAdultPref(s), false)
  assert.equal(saveAdultPref({ setItem: () => { throw new Error('quota') } }, true), false)
  assert.equal(saveAdultPref(null, true), false)
  assert.equal(saveAdultPref(null, false), false)
})

test('turning off removes the opt-in even when writes exceed quota', () => {
  const storage = memoryStorage()
  assert.equal(saveAdultPref(storage, true), true)
  storage.setItem = () => { throw new DOMException('full', 'QuotaExceededError') }
  assert.equal(saveAdultPref(storage, false), true)
  assert.equal(storage.getItem(ADULT_PREF_KEY), null)
  assert.equal(loadAdultPref(storage), false)
})

test('blocked removal leaves the switch off and warns about the stored opt-in', async () => {
  const storage = memoryStorage({ [ADULT_PREF_KEY]: '1' })
  storage.removeItem = () => { throw new Error('blocked') }
  assert.equal(saveAdultPref(storage, false), false)
  assert.equal(loadAdultPref(storage), true)
  const { default: RatingSetting } = await load('RatingSetting')
  const html = render(RatingSetting, {
    on: false, onChange() {}, adultCount: 25, warning: adultPrefFailureMessage(false),
  })
  assert.match(html, /aria-checked="false"/)
  assert.match(html, /role="alert">꺼 둔 설정을 저장하지 못했어요. 새로고침하면 다시 켜질 수 있어요./)
})

test('rating labels follow the Korean theatrical names', () => {
  assert.deepEqual(
    ['ALL', '12', '15', '18'].map((r) => [ratingInfo(r).mark, ratingInfo(r).label]),
    [
      ['전체', '전체관람가'],
      ['12', '12세이상관람가'],
      ['15', '15세이상관람가'],
      ['청불', '청소년관람불가'],
    ],
  )
  for (const r of [null, undefined, 'unknown', 'toString']) assert.equal(ratingInfo(r), null)
})

test('switching the setting re-runs the whole pipeline and never keeps a saved claim', () => {
  const result = runRecommendation(tired, catalogData, basic)
  const session = {
    id: 'x', runId: 1, diary: tired, result, corrected: false, saved: true,
    ratingChanged: false, announce: '',
    reroll: { seenIds: ['a', 'b', 'c', 'd'], rerolls: 3, hasMore: true },
  }
  const next = recalcSession(session, adult)
  assert.deepEqual(next.result, runRecommendation(tired, catalogData, adult))
  assert.equal(next.saved, false)
  assert.equal(next.ratingChanged, true)
  assert.deepEqual(next.reroll, rerollState(tired, next.result, adult))
  assert.equal(next.reroll.rerolls, 0)
  assert.deepEqual(next.reroll.seenIds, next.result.items.map((m) => m.id))

  // An unsaved session is re-picked quietly; a second switch before saving
  // keeps the notice because the journal still holds the old films.
  const quiet = recalcSession({ ...session, saved: false }, adult)
  assert.equal(quiet.ratingChanged, false)
  assert.match(quiet.announce, /관람등급 설정에 맞춰/)
  assert.equal(recalcSession(next, basic).ratingChanged, true)

  // The single correction and its axes survive the switch.
  const corrected = { ...session, corrected: true, result: { ...result, extraAxes: ['갈등'] } }
  const again = recalcSession(corrected, adult)
  assert.equal(again.corrected, true)
  assert.deepEqual(again.result.extraAxes, ['갈등'])
  assert.ok(again.result.appliedAxes.includes('갈등'))
})

test('a child-companion diary stays all-ages with adult titles switched on', () => {
  const family = runRecommendation('아이랑 주말에 볼 영화', catalogData, adult)
  assert.ok(family.items.length > 0)
  assert.ok(family.items.every((m) => m.rating === 'ALL'))
  const recalced = recalcSession(
    { diary: '아이랑 주말에 볼 영화', result: family, corrected: false, saved: false },
    adult,
  )
  assert.ok(recalced.result.items.every((m) => m.rating === 'ALL'))
})

test('rating mark and setting switch render their state for assistive technology', async () => {
  const { RatingMark } = await load('PosterPlaceholder')
  const { default: RatingSetting } = await load('RatingSetting')
  assert.match(render(RatingMark, { rating: '18' }), /role="img" aria-label="청소년관람불가"[^>]*>청불</)
  assert.match(render(RatingMark, { rating: '12' }), /rating-mark--r12[^>]*aria-label="12세이상관람가"/)
  assert.equal(render(RatingMark, { rating: null }), '')
  assert.match(render(RatingMark, { rating: '15', decorative: true }), /aria-hidden="true"/)
  const off = render(RatingSetting, { on: false, onChange() {}, adultCount: 25 })
  assert.match(off, /role="switch" aria-checked="false"/)
  assert.match(off, /청소년관람불가 영화도 보기/)
  // One visible line; the longer explanation is only read out, and lives in
  // the footer's info sheet for everyone else.
  assert.match(off, /class="sr-only">켜면 청소년관람불가 25편도/)
  assert.match(off, /아이와 함께 볼 영화라고 적으면\s*켜 두어도 전체관람가만/)
  assert.doesNotMatch(off, /이 기기에만 저장|꺼짐/)
  assert.match(render(RatingSetting, { on: true, onChange() {}, adultCount: 25 }), /aria-checked="true"/)
})

test('ticket shows its rating, a reviewed synopsis and a details button', async () => {
  const { default: Ticket } = await load('Ticket')
  const index = createBrowseIndex(catalogData, adult)
  const film = index.cards.find((c) => c.rating === '15')
  const item = { id: film.id, title: film.title, rating: film.rating, synopsis: film.synopsis, reason: '위로 · 가족 · 일 · 따뜻해요' }
  const html = render(Ticket, { item, meta: film, order: 1, onOpen() {} })
  assert.match(html, /15세이상관람가/)
  assert.match(html, new RegExp(`${film.year}`))
  assert.ok(html.includes(film.synopsis))
  assert.match(html, /첫 번째 상영작/)
  assert.match(html, /aria-haspopup="dialog"[^>]*>.*자세히 보기<\/button>/)
  // Engine intent and one-letter topics are not shown as tags.
  assert.match(html, /<li class="tag">가족<\/li>/)
  assert.doesNotMatch(html, /<li class="tag">(?:위로|일)<\/li>/)
  // Separators are drawn by CSS, never as a lone text node.
  assert.doesNotMatch(html, /<span aria-hidden="true">·<\/span>/)
  assert.doesNotMatch(html, /JustWatch|<img/)
  // Without its own rating the ticket falls back to the catalog card.
  assert.match(render(Ticket, { item: { ...item, rating: undefined }, meta: film, order: 1 }), /15세이상관람가/)
})

test('a TMDB pick shows its poster and Korean streaming offer; an adult one never shows a poster', async () => {
  const { default: Ticket } = await load('Ticket')
  const poster = 'https://image.tmdb.org/t/p/w500/abc-1.jpg'
  const item = {
    id: 'tmdb-77', title: '자유 추천', year: 2019, rating: '12', poster, reason: '오늘 기분과 닮은 영화예요.',
    ott: { flatrate: ['넷플릭스', '티빙', '왓챠', '웨이브'], rent: ['구글 플레이'] },
    justWatchLink: 'https://www.themoviedb.org/movie/77/watch?locale=KR',
  }
  const html = render(Ticket, { item, meta: null, order: 2, onOpen() {} })
  assert.match(html, /두 번째 상영작/)
  assert.equal(html.match(new RegExp(`<img[^>]*src="${poster}"`, 'g')).length, 2)
  assert.match(html, /loading="lazy"/)
  assert.match(html, /구독으로 볼 수 있어요/)
  assert.match(html, /넷플릭스.*티빙.*왓챠/)
  assert.match(html, /외 1곳/)
  assert.doesNotMatch(html, /구글 플레이/)
  assert.match(html, /정보 제공 JustWatch/)
  assert.match(html, /href="https:\/\/www\.themoviedb\.org\/movie\/77\/watch\?locale=KR" target="_blank" rel="noopener noreferrer"/)
  const rentOnly = render(Ticket, { item: { ...item, ott: { flatrate: [], rent: ['구글 플레이'] } }, meta: null, order: 3 })
  assert.match(rentOnly, /대여로 볼 수 있어요/)
  for (const rating of ['18', null]) {
    const hidden = render(Ticket, { item: { ...item, rating }, meta: null, order: 1 })
    assert.doesNotMatch(hidden, /<img/)
    assert.match(hidden, /class="poster poster--/)
  }
  assert.doesNotMatch(render(Ticket, { item: { ...item, poster: 'https://evil.example/a.jpg' }, meta: null, order: 1 }), /<img/)
})

const API = 'https://example.org/api/recommend'
const pick = { id: 'tmdb-7', title: '자유 추천', rating: '12', reason: '위로 · 가족 · 마음에 남을 영화예요.' }

test('only an AI result in an online build offers to report a pick', async () => {
  const output = async (source, api) => {
    const { default: ScreeningResult } = await load('ScreeningResult', api)
    const result = { ...runRecommendation(tired, catalogData, basic), source, items: [pick] }
    return render(ScreeningResult, { result, metaFor: () => null })
  }
  for (const source of ['ai-tmdb', 'ai-catalog'])
    assert.match(await output(source, API), /aria-haspopup="dialog" aria-label="자유 추천 추천 신고"/)
  for (const source of ['local-only', 'local-fallback'])
    assert.doesNotMatch(await output(source, API), /추천 신고/)
  assert.doesNotMatch(await output('ai-tmdb'), /추천 신고/)
})

test('a reported pick says so instead of offering it again, and hides only an inappropriate sentence', async () => {
  const { default: Ticket } = await load('Ticket')
  const { default: MovieDialog } = await load('MovieDialog')
  const views = (reportedCategory) => [
    render(Ticket, { item: pick, meta: null, order: 1, onOpen() {}, onReport() {}, reportedCategory }),
    render(MovieDialog, { movie: pick, onClose() {}, onReport() {}, reportedCategory }),
  ]
  for (const html of views(null)) {
    assert.match(html, /추천 신고<\/button>/)
    assert.doesNotMatch(html, /신고됨/)
  }
  for (const html of views('wrong_info')) {
    assert.match(html, /신고됨/)
    assert.match(html, /마음에 남을 영화예요/)
    assert.doesNotMatch(html, /추천 신고|숨겼어요/)
  }
  for (const html of views('inappropriate')) {
    assert.match(html, /신고됨/)
    assert.match(html, /신고한 추천 문구를 숨겼어요\./)
    assert.doesNotMatch(html, /마음에 남을|가족|추천 신고/)
  }
})

test('report sheet offers the four fixed reasons and waits for a choice', async () => {
  const { default: ReportDialog } = await load('ReportDialog')
  const html = render(ReportDialog, { target: { item: pick, source: 'ai-tmdb', diary: tired }, onReported() {}, onClose() {} })
  assert.match(html, /<dialog class="sheet sheet--report" aria-labelledby="report-title"/)
  assert.match(html, /자유 추천/)
  assert.equal(html.match(/<input type="radio" name="report-category"/g).length, 4)
  for (const { label } of REPORT_CATEGORIES) assert.ok(html.includes(label), label)
  assert.doesNotMatch(html, /checked/)
  assert.ok(html.includes(reportPrivacyNote(null)))
  assert.match(html, /<button type="submit"[^>]*disabled=""/)
  assert.doesNotMatch(render(ReportDialog, { target: null }), /radio/)
})

test('report copy says what each choice sends and how each failure can go on', () => {
  assert.match(reportPrivacyNote('inappropriate'), /함께 보내는 추천 문구에는 일기와 관련된 표현이 있을 수 있어요/)
  for (const { id } of REPORT_CATEGORIES.slice(1)) assert.equal(reportPrivacyNote(id), reportPrivacyNote(null))
  assert.match(reportPrivacyNote(null), /추천 문구는 보내지 않아요/)
  // Everything the payload always carries is named, as in the privacy policy.
  for (const { id } of REPORT_CATEGORIES)
    assert.match(reportPrivacyNote(id), /선택한 사유, 영화 정보, 추천 출처, 앱 환경/)
  assert.equal(reportErrorMessage('rate_limit'), '잠시 뒤 다시 시도해 주세요.')
  for (const code of ['unavailable', 'failed']) assert.match(reportErrorMessage(code), /jigwan\.joe@gmail\.com/)
})

async function aiSession(t) {
  const { default: App } = await load('App')
  const get = mount(t, App)
  const browser = globalThis.window
  const other = { id: 'tmdb-8', title: '다른 추천', rating: '12', reason: '남겨 둘 문장이에요.' }
  const result = { ...runRecommendation(tired, catalogData, basic), source: 'ai-tmdb', status: 'none',
    appliedAxes: [], extraAxes: [], uncertainCount: 0, companion_child: false, items: [pick, other] }
  browser.recommend = () => result
  await act(() => get('onSubmit').onSubmit())
  const reasons = () => loadHistory(browser.localStorage).map((e) => e.movies.map((m) => m.reason))
  return {
    get, reasons,
    save: () => act(() => get('onReroll').onSave()),
    report: (category = 'inappropriate') => act(() => get('onReroll').onReported(pick, category)),
  }
}
const KEPT = '남겨 둘 문장이에요.'

test('reporting a saved pick as inappropriate removes its sentence from the journal at once', async (t) => {
  const { reasons, save, report } = await aiSession(t)
  await save()
  await report()
  assert.deepEqual(reasons(), [[null, KEPT]])
})

test('the first report stands: a later one neither unhides nor rewrites it', async (t) => {
  const { get, reasons, save, report } = await aiSession(t)
  await report()
  await report('off_topic')
  assert.deepEqual([...get('onReroll').reportedMap.values()], ['inappropriate'])
  await save()
  assert.deepEqual(reasons(), [[null, KEPT]])
})

test('other report reasons leave the journal sentence alone', async (t) => {
  const { reasons, save, report } = await aiSession(t)
  await save()
  await report('off_topic')
  assert.deepEqual(reasons(), [[pick.reason, KEPT]])
})

test('closing and reopening the sheet while sending follows one request, then stays done', async (t) => {
  const { ReportForm } = await load('ReportDialog', API)
  const replies = []
  const post = t.mock.method(globalThis, 'fetch', () => new Promise((resolve) => replies.push(resolve)))
  const reported = []
  const props = { target: { item: pick, source: 'ai-tmdb', diary: tired }, onClose() {},
    onReported: (item, category) => reported.push([item.id, category]) }
  const get = mount(t, () => ReportForm(props))
  const submit = () => act(async () => { get('onSubmit').onSubmit({ preventDefault() {} }) })
  const choose = (id) => act(() => get('fieldset').children[1].find((l) => l.key === id).props.children[0].props.onChange())
  const answer = (status) => act(async () => {
    replies.shift()(Response.json({ ok: true, id: 'x' }, { status }))
    await new Promise((resolve) => setTimeout(resolve))
  })
  const joined = async () => {
    get.remount()
    assert.equal(get('fieldset').disabled, true)
    assert.equal(get('fieldset').children[1].find((l) => l.key === 'inappropriate').props.children[0].props.checked, true)
    assert.equal(get('aria-disabled')['aria-disabled'], true)
    await submit()
  }
  choose('inappropriate')
  await submit()
  await joined()
  assert.equal(post.mock.callCount(), 1)
  // A failure reaches the reopened sheet, which can then try again.
  await answer(503)
  assert.equal(get('fieldset').disabled, false)
  assert.ok(get(reportErrorMessage('unavailable')))
  assert.deepEqual(reported, [])
  await submit()
  await joined()
  assert.equal(post.mock.callCount(), 2)
  await answer(201)
  assert.deepEqual(reported, [['tmdb-7', 'inappropriate']])
  assert.equal(get('onSubmit'), undefined)
  // Opened again once the app knows about the report: done, no form to resend.
  props.reportedCategory = 'inappropriate'
  get.remount()
  assert.equal(get('onSubmit'), undefined)
  assert.ok(get('신고를 접수했어요. 추천 필터 개선에 참고할게요.'))
  assert.equal(post.mock.callCount(), 2)
})

test('local tickets keep only inappropriate reports for the same film and sentence', async () => {
  const { default: ScreeningResult } = await load('ScreeningResult', API)
  const result = runRecommendation(tired, catalogData, basic)
  const reportedMap = new Map()
  const output = (source, item = pick) => render(ScreeningResult, {
    result: { ...result, source, items: [item] }, reportedMap, metaFor: () => null,
  })
  for (const { id } of REPORT_CATEGORIES) {
    reportedMap.set(reportItemKey(pick.id, pick.reason), id)
    assert.match(output('ai-catalog'), /신고됨/)
    for (const source of ['local-fallback', 'local-only']) {
      const html = output(source)
      assert.doesNotMatch(html, /추천 신고/)
      if (id === 'inappropriate') {
        assert.match(html, /신고한 추천 문구를 숨겼어요/)
        assert.doesNotMatch(html, /마음에 남을 영화예요/)
        assert.doesNotMatch(output(source, { ...pick, reason: '다른 문장입니다.' }), /숨겼어요/)
        assert.doesNotMatch(output(source, { ...pick, id: 'm002' }), /숨겼어요/)
      } else {
        assert.doesNotMatch(html, /신고됨|숨겼어요/)
        assert.match(html, /마음에 남을 영화예요/)
      }
    }
  }
})

test('fallback details hide a reported sentence without enabling reporting', async t => {
  const { default: ScreeningResult } = await load('ScreeningResult', API)
  const { default: MovieDialog } = await load('MovieDialog')
  const result = { ...runRecommendation(tired, catalogData, basic), source: 'local-fallback', items: [pick] }
  const reportedMap = new Map([[reportItemKey(pick.id, pick.reason), 'inappropriate']])
  const get = mount(t, () => ScreeningResult.render({ result, reportedMap, metaFor: () => null }, null))
  act(() => get('onOpen').onOpen(pick.id))
  const sheet = get('movie')
  assert.equal(sheet.onReport, undefined)
  const html = render(MovieDialog, sheet)
  assert.match(html, /신고한 추천 문구를 숨겼어요/)
  assert.doesNotMatch(html, /마음에 남을 영화예요|추천 신고/)
})

test('an open journal film loses its sentence as soon as the entry does', async (t) => {
  const { default: JournalView } = await load('JournalView')
  const entry = (reason) => ({ id: 'e1', diary: tired, date: null, status: 'none', appliedAxes: [], movies: [{ ...pick, reason }] })
  const props = { entries: [entry(pick.reason)], storageOk: true, onDelete() {}, onDeleteAll() {}, onWrite() {} }
  const get = mount(t, () => JournalView(props))
  act(() => get('onOpenMovie').onOpenMovie(pick))
  assert.equal(get('movie').movie.reason, pick.reason)
  props.entries = [entry('')]
  get.rerender()
  assert.equal(get('movie').movie.title, pick.title)
  assert.equal(get('movie').movie.reason, undefined)
  props.entries = []
  get.rerender()
  assert.ok(!get('movie')?.movie)
})

test('a pick reported first is saved without its sentence', async (t) => {
  const { get, save, report } = await aiSession(t)
  await report()
  await save()
  const [entry] = JSON.parse(globalThis.window.localStorage.getItem(STORAGE_KEY))
  assert.deepEqual(entry.movies.map((m) => m.reason), ['', KEPT])
  assert.equal(get('onReroll').saved, true)
})

test('a correction or reroll that saves itself never brings a reported sentence back', async (t) => {
  const { get, save, report } = await aiSession(t)
  const browser = globalThis.window
  const before = browser.recommend()
  const film = (id) => ({ id, title: id, rating: '12', reason: `${id} 새 문장이에요.` })
  const stored = () => JSON.parse(browser.localStorage.getItem(STORAGE_KEY))
    .map((e) => e.movies.map((m) => [m.id, m.reason]))
  const next = (id) => { browser.recommend = () => ({ ...before, items: [pick, film(id)] }) }
  await save()
  await report()
  // The new film proves the entry was rewritten, not just left alone.
  next('tmdb-21')
  await act(() => get('onCorrect').onCorrect(['공포']))
  assert.equal(get('onReroll').corrected, true)
  assert.deepEqual(stored(), [[[pick.id, ''], ['tmdb-21', 'tmdb-21 새 문장이에요.']]])
  next('tmdb-22')
  await act(() => get('onReroll').onReroll())
  assert.equal(get('onReroll').reroll.rerolls, 1)
  assert.deepEqual(stored(), [[[pick.id, ''], ['tmdb-22', 'tmdb-22 새 문장이에요.']]])
})

test('a rating change that unsaves the session still lets a report clean the journal', async (t) => {
  const { get, reasons, save, report } = await aiSession(t)
  await save()
  await act(() => get('adultCount').onChange(false))
  assert.equal(get('onReroll').saved, false)
  assert.deepEqual(reasons(), [[pick.reason, KEPT]])
  await report()
  assert.deepEqual(reasons(), [[null, KEPT]])
})

test('reports outlive a trip to the journal tab', async (t) => {
  const { get, report } = await aiSession(t)
  await report('off_topic')
  act(() => get('onChange').onChange('journal'))
  assert.ok(get('onDeleteAll'))
  act(() => get('onDeleteAll').onWrite())
  assert.deepEqual([...get('onReroll').reportedMap.values()], ['off_topic'])
})

test('movie sheet lists verified meta and two external search links only', async () => {
  const { default: MovieDialog } = await load('MovieDialog')
  const film = createBrowseIndex(catalogData, basic).get('movie-001')
  const html = render(MovieDialog, { movie: film, onClose() {} })
  assert.match(html, /전체관람가/)
  assert.match(html, /1988<\/span><span class="movie-meta__item">미야자키 하야오 감독/)
  assert.ok(html.includes(film.synopsis))
  const links = [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>/g)]
  assert.equal(links.length, 2)
  for (const [tag] of links) {
    assert.match(tag, /target="_blank"/)
    assert.match(tag, /rel="noopener noreferrer"/)
  }
  assert.match(links[0][1], /^https:\/\/kinolights\.com\/search\?keyword=/)
  assert.match(links[1][1], /^https:\/\/search\.naver\.com\/search\.naver\?query=/)
  assert.match(html, /키노라이츠에서 찾기/)
  assert.match(html, /네이버에서 찾기/)
  assert.doesNotMatch(html, /오늘극장 한마디|시청처|JustWatch|<img/)
  const noDirector = { ...film, director: undefined, year: undefined }
  assert.doesNotMatch(render(MovieDialog, { movie: noDirector, onClose() {} }), /감독/)
  // A free TMDB pick has no topics or directions and still opens.
  const free = render(MovieDialog, {
    movie: { id: 'tmdb-9', title: '자유 추천', rating: '18', poster: 'https://image.tmdb.org/t/p/w500/x.jpg', reason: '오늘 어울려 골라 봤어요.' },
    onClose() {},
  })
  assert.match(free, /자유 추천/)
  assert.match(free, /고른 이유/)
  assert.doesNotMatch(free, /<img/)
})

test('footer credits TMDB and JustWatch and lists the overseas transfer only in online builds', async () => {
  const { default: SiteFooter } = await load('SiteFooter')
  const local = render(SiteFooter, { online: false, adultCount: 25 })
  assert.doesNotMatch(local, /TMDB|tmdb|JustWatch|Cloudflare, Inc|제28조의8/)
  assert.match(local, /관람등급 · 영화진흥위원회\(KOFIC\) 기준으로 확인/)
  assert.match(local, /FONT-LICENSES\.txt/)
  assert.match(local, /<p>일기를 밖으로 보내지 않아요\.<\/p>/)
  assert.match(local, /<dialog[^>]*aria-labelledby="info-title"/)
  assert.match(local, /청소년관람불가 영화 25편/)
  assert.match(local, /아이와 함께 볼 영화라고 적으면 켜 두어도 전체관람가만/)
  assert.match(local, /만 14세 이상/)
  assert.doesNotMatch(local, /<img\b|\bsrc="https?:\/\//)
  // The only outside address is the contact link; the web policy stays on site.
  const outside = (html) => [...html.matchAll(/\bhref="(https?:\/\/[^"]+)"/g)].map((m) => m[1])
  assert.deepEqual(outside(local), ['https://github.com/jgjoe/movie-diary/issues'])
  assert.match(local, /<a class="btn btn--ghost btn--sm" href="\/privacy\.html" target="_blank" rel="noopener noreferrer">/)

  const online = render(SiteFooter, { online: true, adultCount: 25 })
  assert.match(online, /<img src="\/tmdb\.svg" alt="TMDB"/)
  assert.match(online, /This product uses the TMDB API but is not endorsed or certified by TMDB\./)
  assert.match(online, /JustWatch/)
  assert.match(online, /<p>일기는 추천할 때 AI가 읽고 따로 저장하지 않아요\.<\/p>/)
  assert.match(online, /관람등급 · 영화진흥위원회\(KOFIC\)·TMDB 기준/)
  assert.match(online, /보내는 항목.*입력한 일기 원문, 청불 영화 포함 여부, 빼고 싶은 장면 선택, 이미 보여 드린 영화 식별자·제목\(다시 고르기·다른 영화 보기 시\), 아동 동반 조건 유지 여부/)
  assert.doesNotMatch(local, /보내는 항목|이미 보여 드린 영화 식별자/)
  assert.match(online, /오늘의 상영작 고르기.*빼고 다시 고르기.*다른 영화 보기.*‘처음 추천으로 돌아가기’.*일기 원문을 HTTPS로 한 번.*결과가 열린 상태에서 오늘 화면의 청소년관람불가 설정을 바꾸면 그 추천에 썼던 일기 원문을 같은 방식으로 한 번 더 보내요\. 입력란을 고치거나 비웠더라도/)
  for (const needle of [
    '제15조 제1항 제4호', '제28조의8 제1항 제3호 가목', '제23조', 'Cloudflare, Inc.',
    'privacyquestions@cloudflare.com', '미국', 'HTTPS', '저장하지 않고 AI 학습에도 쓰지 않아요',
    'image.tmdb.org', 'Cloudflare Pages', '만 14세 이상', '광고',
  ]) assert.ok(online.includes(needle), needle)
  assert.doesNotMatch(online, /\bsrc="https?:\/\//)
  assert.deepEqual(outside(online), ['https://github.com/jgjoe/movie-diary/issues'])
})

test('header and tab bar offer exactly today and journal', async () => {
  const { default: SiteHeader, TabBar } = await load('SiteHeader')
  for (const Nav of [SiteHeader, TabBar]) {
    const html = render(Nav, { active: 'journal', onChange() {}, journalCount: 2 })
    assert.equal(html.match(/<li>/g).length, 2)
    assert.match(html, /오늘.*내 일기장/)
    assert.equal(html.match(/aria-current="page"/g).length, 1)
    assert.match(html, /aria-label="2개"/)
  }
})

test('journal keeps an adult-rated title and marks it quietly', async () => {
  const { default: JournalView } = await load('JournalView')
  const entry = {
    id: 'e1', date: '2026년 12월 17일 목요일', diary: '오늘', status: 'none', corrected: false,
    legacy: false, appliedAxes: [],
    movies: [
      { id: 'a', title: '어른 영화', reason: null, rating: '18' },
      { id: 'b', title: '예전 기록', reason: null },
    ],
  }
  const html = render(JournalView, { entries: [entry], storageOk: true, onDelete() {}, onDeleteAll() {}, onWrite() {} })
  assert.match(html, /aria-haspopup="dialog">어른 영화<\/button><span class="mark mark--adult">.*청소년관람불가/)
  assert.match(html, /예전 기록<\/button>/)
  assert.equal(html.match(/mark--adult/g).length, 1)
  assert.match(html, /일기 1개/)
  assert.doesNotMatch(html, /제외 조건|1회 교정|이전 버전 기록|서버로 보내지/)
  const marked = render(JournalView, {
    entries: [{ ...entry, status: 'honored', appliedAxes: ['공포', '로맨스'] }],
    storageOk: true, onDelete() {}, onDeleteAll() {}, onWrite() {},
  })
  assert.match(marked, /mark--honored">뺀 장면 · 무서운 장면·연애</)
  for (const appliedAxes of [[], ['공포']]) {
    const uncertain = render(JournalView, {
      entries: [{ ...entry, status: 'unconfirmed', appliedAxes }], storageOk: true,
    })
    assert.match(uncertain, /mark--unconfirmed">제외 일부 미확인</)
    assert.doesNotMatch(uncertain, /뺀 장면|mark--honored/)
  }
})

test('tab lives in ?tab= and keeps the rest of the address', () => {
  assert.equal(tabFromSearch(''), 'today')
  assert.equal(tabFromSearch('?tab=journal'), 'journal')
  // Old links to the retired browse tab open today.
  assert.equal(tabFromSearch('?tab=browse&x=1'), 'today')
  assert.equal(tabFromSearch('?tab=admin'), 'today')
  assert.equal(tabHref('https://a.example/movie-diary/?x=1#top', 'journal'), '/movie-diary/?x=1&tab=journal#top')
  assert.equal(tabHref('https://a.example/?tab=browse', 'today'), '/?tab=today')
})

test('draft is kept per tab and survives a blocked sessionStorage', () => {
  const s = memoryStorage()
  saveDraft('비가 왔다', s)
  assert.equal(s.map.get(DRAFT_KEY), '비가 왔다')
  assert.equal(loadDraft(s), '비가 왔다')
  saveDraft('', s)
  assert.equal(s.map.has(DRAFT_KEY), false)
  assert.equal(loadDraft({ getItem() { throw new Error('blocked') } }), '')
  assert.doesNotThrow(() => saveDraft('x', { setItem() { throw new Error('quota') } }))
  assert.equal(loadDraft(null), '')
})

test('poster, streaming and merge helpers stay strict', () => {
  const poster = 'https://image.tmdb.org/t/p/w500/abc.jpg'
  assert.equal(posterSrc({ rating: '12', poster }), poster)
  assert.equal(posterSrc({ rating: '18', poster }), null)
  assert.equal(posterSrc({ rating: null, poster }), null)
  assert.equal(posterSrc({ rating: 'ALL', poster: 'placeholder' }), null)
  assert.equal(posterSrc({ rating: 'ALL', poster: 'http://image.tmdb.org/t/p/w500/abc.jpg' }), null)
  assert.equal(posterSrc({ rating: 'ALL', poster: 'https://image.tmdb.org.evil/t/p/w500/abc.jpg' }), null)
  assert.deepEqual(ottOffer({ flatrate: ['넷플릭스', '넷플릭스'], rent: ['왓챠'] }), { kind: 'flatrate', label: '구독', names: ['넷플릭스'] })
  assert.deepEqual(ottOffer({ flatrate: [], rent: ['왓챠'] }), { kind: 'rent', label: '대여', names: ['왓챠'] })
  assert.equal(ottOffer(null), null)
  assert.equal(watchLink({ justWatchLink: 'https://www.themoviedb.org/movie/1/watch?locale=KR' }), 'https://www.themoviedb.org/movie/1/watch?locale=KR')
  assert.equal(watchLink({ justWatchLink: 'https://evil.example/watch' }), null)
  assert.deepEqual(
    mergeMovie({ id: 'm', synopsis: '검수된 소개', poster: 'placeholder' }, { synopsis: null, poster }, { poster: 'placeholder' }),
    { id: 'm', synopsis: '검수된 소개', poster },
  )
})

test('axis words read like people talk', () => {
  assert.equal(axisPhrase(['공포', '상실', '비극', '로맨스', '갈등', '폭력']), '무서운 장면·누군가 떠나는 이야기·슬픈 결말·연애·다투는 장면·폭력')
  assert.equal(josa('연애', '은/는'), '연애는')
  assert.equal(josa('무서운 장면', '을/를'), '무서운 장면을')
  assert.equal(josa('슬픈 결말', '으로/로'), '슬픈 결말로')
  const kept = runRecommendation(EXAMPLES[1].text, catalogData, basic)
  assert.equal(kept.status, 'honored')
})

test('rerolls keep the latest occurrence of each id and title independently', () => {
  const reroll = { seenIds: ['a', 'b', 'c'], seenTitles: ['하나', '둘', '셋'], rerolls: 1 }
  const items = [{ id: 'a', title: '둘' }, { id: 'd', title: '넷' }]
  const next = nextRerollState({ diary: tired, reroll }, { source: 'ai-tmdb', items }, basic)
  assert.deepEqual(next.seenIds, ['b', 'c', 'a', 'd'])
  assert.deepEqual(next.seenTitles, ['하나', '셋', '둘', '넷'])
})

test('free TMDB picks reroll by id and title with a cap; catalog picks keep counting locally', () => {
  const items = [1, 2, 3].map((n) => ({ id: `tmdb-${n}`, title: `영화 ${n}` }))
  const free = { items, source: 'ai-tmdb', extraAxes: [], appliedAxes: [] }
  const state = rerollState(tired, free, basic)
  assert.equal(state.hasMore, true)
  const session = { diary: tired, result: free, reroll: state }
  assert.deepEqual(rerollRequest(session), {
    extraAxes: [], excludeIds: ['tmdb-1', 'tmdb-2', 'tmdb-3'], excludeTitles: ['영화 1', '영화 2', '영화 3'],
  })
  const many = Array.from({ length: 40 }, (_, i) => `tmdb-${i}`)
  const long = { ...session, reroll: { ...state, seenIds: many, seenTitles: many } }
  assert.equal(rerollRequest(long).excludeIds.length, REROLL_LIMIT)
  assert.equal(rerollRequest(long).excludeTitles.length, REROLL_LIMIT)
  assert.equal(rerollState(tired, free, basic, 9, many).hasMore, false)
  const fresh = { ...free, items: [{ id: 'tmdb-4', title: '영화 4' }] }
  const after = nextRerollState(session, fresh, basic)
  assert.equal(after.rerolls, 1)
  assert.deepEqual(after.seenTitles, ['영화 1', '영화 2', '영화 3', '영화 4'])

  const local = { ...runRecommendation(tired, catalogData, basic), source: 'local-only' }
  assert.deepEqual(rerollState(tired, local, basic).hasMore, rerollState(tired, runRecommendation(tired, catalogData, basic), basic).hasMore)
  assert.equal(rerollState(tired, { ...local, items: [] }, basic).hasMore, false)
})

test('a re-run under a new rating keeps the correction and resets what was seen', () => {
  const result = runRecommendation(tired, catalogData, basic)
  const session = { diary: tired, result, corrected: false, saved: true, reroll: { seenIds: ['x'], seenTitles: ['x'], rerolls: 4, hasMore: true } }
  const next = recalcWith(session, result, basic)
  assert.equal(next.first, result)
  assert.equal(next.reroll.rerolls, 0)
  assert.equal(next.saved, false)
  assert.equal(next.ratingChanged, true)
})

test('a held result keeps the six scene chips open and offers no journal button', async () => {
  const { default: ScreeningResult } = await load('ScreeningResult')
  const held = runRecommendation('마음 아픈 건 빼고 따뜻한 영화', catalogData, basic)
  assert.equal(held.items.length, 0)
  const html = render(ScreeningResult, {
    runId: 1, result: held, corrected: false, reroll: rerollState('마음 아픈 건 빼고 따뜻한 영화', held, basic),
    announce: '', saved: false, metaFor: () => null,
    onCorrect() {}, onReroll() {}, onSave() {}, onOpenJournal() {}, onEdit() {}, onNew() {},
  })
  for (const label of ['폭력', '무서운 장면', '누군가 떠나는 이야기', '슬픈 결말', '연애', '다투는 장면'])
    assert.ok(html.includes(`${label}</button>`) || html.includes(`${label}<span`), label)
  assert.match(html, /빼고 다시 고르기/)
  assert.match(html, /못 알아들었어요/)
  assert.doesNotMatch(html, /일기장에 담기|다른 영화 보기|reading__line/)
  assert.doesNotMatch(html, /1회 교정|반영|요소|적격|보류|기기 규칙|오늘극장 목록/)
  // No notice over an empty result may claim a pick or a failed connection.
  const noticed = render(ScreeningResult, {
    runId: 1, result: { ...held, source: 'local-fallback' }, corrected: false, ratingChanged: true, metaFor: () => null,
  })
  assert.match(noticed, /AI 추천 대신 이 기기 안 목록을 살펴봤어요\./)
  assert.match(noticed, /등급 설정에 맞춰 다시 확인했어요\. 일기장은 그대로예요\./)
  assert.doesNotMatch(noticed, /골랐어요|연결이/)
})

test('only local results show the rule engine’s sentence fragments', async () => {
  const { default: ScreeningResult } = await load('ScreeningResult')
  const result = { ...runRecommendation(tired, catalogData, basic), topic: ['나는 가만히 있었'] }
  const output = source => render(ScreeningResult, { result: { ...result, source }, metaFor: () => null })
  for (const source of ['ai-tmdb', 'ai-catalog'])
    assert.doesNotMatch(output(source), /reading__more|나는 가만히 있었/, source)
  for (const source of ['local-only', 'local-fallback']) {
    const html = output(source)
    assert.match(html, /reading__more/, source)
    assert.match(html, /나는 가만히 있었/, source)
  }
})

test('a picked result names the films, hides the dot orphans and flags a local fallback', async () => {
  const { default: ScreeningResult } = await load('ScreeningResult')
  const result = { ...runRecommendation(tired, catalogData, basic), source: 'local-fallback' }
  const index = createBrowseIndex(catalogData, basic)
  const props = {
    runId: 1, result, corrected: false, reroll: rerollState(tired, result, basic),
    announce: '', saved: false, metaFor: index.get,
    onCorrect() {}, onReroll() {}, onSave() {}, onOpenJournal() {}, onEdit() {}, onNew() {},
  }
  const html = render(ScreeningResult, props)
  assert.match(html, /AI 추천 대신 이 기기 안 목록을 살펴봤어요\./)
  assert.match(html, /일기장에 담기/)
  assert.match(html, /class="reading__line">마음을 다독여 줄 영화를 골랐어요\./)
  assert.doesNotMatch(html, /stamp|1회 교정|걸러 낸|적격/)
  assert.doesNotMatch(render(ScreeningResult, { ...props, result: { ...result, source: 'ai-catalog' } }), /AI 추천 대신/)
  // While the rating is re-applied the old films are hidden.
  const busy = render(ScreeningResult, { ...props, busy: 'rating' })
  assert.doesNotMatch(busy, /class="ticket"/)
  assert.match(busy, /관람등급 설정에 맞춰 다시 고르고 있어요/)
  const corrected = render(ScreeningResult, { ...props, corrected: true, result: { ...result, status: 'honored', extraAxes: ['공포'] } })
  const uncertain = { ...result, status: 'unconfirmed', appliedAxes: ['공포'], extraAxes: ['공포'] }
  for (const done of [false, true]) {
    const output = render(ScreeningResult, { ...props, corrected: done, result: uncertain })
    assert.match(output, done ? /모두 빠졌는지는 확인하지 못했어요/ : /제외 미확인/)
    assert.doesNotMatch(output, /뺐어요|빼고 다시 골랐어요|notice--kept/)
  }
  assert.match(corrected, /무서운 장면을 빼고 다시 골랐어요/)
})

test('diary page is labelled for screen readers and protects what was being written', async () => {
  const { default: DiaryComposer } = await load('DiaryComposer')
  const props = { value: '', onChange() {}, onSubmit() {}, textareaRef: { current: null } }
  const html = render(DiaryComposer, props)
  // The date and a hidden privacy note describe the field, in every build.
  const described = (extra) => {
    const out = render(DiaryComposer, { ...props, ...extra })
    const ids = out.match(/<textarea[^>]*aria-label="오늘 일기"[^>]*aria-describedby="([^"]+)"/)[1].split(' ')
    assert.equal(ids.length, 2)
    assert.ok(out.includes(`<p id="${ids[0]}" class="page__date">`))
    return out.split(`<p id="${ids[1]}" class="sr-only">`)[1].split('</p>')[0]
  }
  assert.equal(described({ online: true }), '일기는 추천할 때 AI가 읽고 따로 저장하지 않아요. 이름·연락처 같은 개인정보는 적지 말아 주세요.')
  assert.equal(described({ online: false }), '일기를 밖으로 보내지 않아요. 추천도 이 브라우저 안에서 골라요.')
  assert.equal(described({ online: false, app: true }), '일기를 밖으로 보내지 않아요. 추천도 이 기기 안에서 골라요.')
  assert.doesNotMatch(html, /<label/)
  // On screen the paper holds the diary alone.
  assert.doesNotMatch(html.replace(/<p id="[^"]+" class="sr-only">[^<]*<\/p>/, ''), /저장|개인정보|밖으로/)
  assert.match(html, /예시 일기/)
  const busy = render(DiaryComposer, { ...props, value: '오늘', busy: true })
  assert.match(busy, /<button type="submit" class="btn btn--lamp" disabled="">/)
  assert.match(busy, /role="status">일기를 읽고 어울리는 영화를 찾고 있어요…/)
})

test('Android app screens never mention a browser, a tab, site data or a new window', async () => {
  const webOnly = /브라우저|이 탭을|사이트 데이터|새 창/
  const { default: SiteFooter } = await load('SiteFooter')
  const { default: JournalView } = await load('JournalView')
  const { default: DiaryComposer } = await load('DiaryComposer')
  const { default: MovieDialog } = await load('MovieDialog')
  const film = {
    ...createBrowseIndex(catalogData, basic).get('movie-001'),
    ott: { flatrate: ['넷플릭스'], rent: [] },
    justWatchLink: 'https://www.themoviedb.org/movie/77/watch?locale=KR',
  }
  const composer = { value: '', onChange() {}, onSubmit() {}, textareaRef: { current: null } }
  const journal = { entries: [], storageOk: false, onDelete() {}, onDeleteAll() {}, onWrite() {} }
  const screens = (app) => [
    render(SiteFooter, { online: true, adultCount: 25, app }),
    render(SiteFooter, { online: false, adultCount: 25, app }),
    render(JournalView, { ...journal, app }),
    render(JournalView, { ...journal, storageOk: true, app }),
    render(DiaryComposer, { ...composer, online: false, app }),
    render(MovieDialog, { movie: film, onClose() {}, app }),
  ]
  const app = screens(true)
  for (const html of app) assert.doesNotMatch(html, webOnly)
  assert.match(app[0], /앱을 닫을 때까지만/)
  assert.match(app[0], /Google Drive/)
  assert.match(app[0], /기기 설정에서 앱 데이터를 지우거나 앱을 삭제하면/)
  // Where the journal lives is one quiet line; only a blocked storage warns.
  assert.match(app[2], /role="alert">지금은 이 기기에 저장할 수 없어/)
  assert.doesNotMatch(app[2], /이 기기에만 저장돼요/)
  assert.match(app[3], /class="view__note">이 기기에만 저장돼요\.<\/p>/)
  assert.doesNotMatch(app[3], /role="alert"/)
  assert.match(app[5], /aria-label="키노라이츠에서 찾기 \(앱 밖에서 열림\)"/)
  assert.match(app[5], /<span class="sr-only"> \(앱 밖에서 열림\)<\/span>/)
  // The web build keeps its words, and every screen still says them.
  const web = screens(false)
  assert.match(web[0], /이 탭을 닫을 때까지만/)
  assert.match(web[2], /지금은 이 브라우저에 저장할 수 없어/)
  assert.match(web[3], /class="view__note">이 브라우저에만 저장돼요\.<\/p>/)
  assert.match(web[5], /aria-label="키노라이츠에서 찾기 \(새 창\)"/)
  assert.match(web[5], /<span class="sr-only"> \(새 창\)<\/span>/)
})

test('the font licence opens in a labelled sheet, not over the page', async () => {
  const { default: SiteFooter } = await load('SiteFooter')
  const html = render(SiteFooter, { online: false, adultCount: 25 })
  assert.match(html, /<a href="\/FONT-LICENSES\.txt" class="site-footer__link" aria-haspopup="dialog">SIL Open Font License 1\.1<\/a>/)
  assert.match(html, /<dialog class="sheet sheet--license" aria-labelledby="license-title">/)
  assert.match(html, /<h2 id="license-title" class="sheet__title">글꼴 라이선스<\/h2>/)
  assert.match(html, /aria-label="닫기"/)
})

for (const how of ['onDelete', 'onDeleteAll']) {
  test(`a diary removed with ${how} is never sent again by a later rating switch`, async (t) => {
    const { get, browser } = await startSession(t)
    act(() => get('onSave').onSave())
    act(() => get('onOpenJournal').onOpenJournal())
    const journal = get('onDelete')
    act(() => {
      if (how === 'onDelete') journal.onDelete(journal.entries[0].id)
      else journal.onDeleteAll()
    })
    let sent = 0
    browser.recommend = () => {
      sent += 1
      return Promise.reject(new Error('must not be called'))
    }
    // Back on today, flip the setting both ways.
    act(() => get('journalCount').onChange('today'))
    await act(() => get('adultCount').onChange(false))
    await act(() => get('adultCount').onChange(true))
    assert.equal(sent, 0)
    assert.equal(get('onSave'), undefined)
    assert.equal(get('onSubmit').value, '')
  })
}

test('the privacy sheet links the full policy and both contact routes in both builds', async () => {
  const { default: SiteFooter } = await load('SiteFooter')
  const webOnly = /브라우저|이 탭을|사이트 데이터|새 창|새로고침/
  const app = render(SiteFooter, { online: true, adultCount: 25, app: true })
  assert.doesNotMatch(app, webOnly)
  assert.match(app, /<a class="btn btn--ghost btn--sm" href="https:\/\/diaryfilm\.pages\.dev\/privacy\.html" target="_blank" rel="noopener noreferrer">개인정보처리방침 전문/)
  assert.match(app, /href="https:\/\/github\.com\/jgjoe\/movie-diary\/issues" target="_blank" rel="noopener noreferrer">문의하기 \(GitHub Issues\)/)
  assert.match(app, /<span class="sr-only"> \(앱 밖에서 열림\)<\/span>/)
  assert.match(app, /‘새 일기 쓰기’를 누르거나 앱을 닫으면 지워져요/)
  const web = render(SiteFooter, { online: true, adultCount: 25, app: false })
  for (const html of [app, web]) {
    assert.match(html, /href="mailto:jigwan\.joe@gmail\.com">jigwan\.joe@gmail\.com<\/a>/)
    assert.match(html, /이슈는 누구나 볼 수 있으니 일기 내용이나 연락처 같은 개인정보는 적지 말아 주세요/)
  }
  assert.doesNotMatch(app, /탭/)
  assert.match(web, /href="\/privacy\.html" target="_blank" rel="noopener noreferrer">개인정보처리방침 전문/)
  assert.match(web, /<span class="sr-only"> \(새 창\)<\/span>/)
  assert.match(web, /‘새 일기 쓰기’를 누르거나 이 탭을 닫으면 지워져요/)
})

for (const how of ['delete one', 'clear all']) {
  test(`another tab's ${how} drops the open result and draft here and nothing is resent`, async (t) => {
    const { get, browser } = await startSession(t)
    act(() => get('onSave').onSave())
    assert.equal(loadHistory(browser.localStorage).length, 1)
    // The other tab writes the shared storage; this tab only hears the event.
    const area = browser.localStorage
    let key = STORAGE_KEY
    if (how === 'delete one') {
      const [entry] = loadHistory(area)
      saveHistory(area, removeEntry(loadHistory(area), entry.id))
    } else {
      area.map.clear()
      key = null
    }
    act(() => {
      for (const fn of browser.listeners.storage ?? []) fn({ key, storageArea: area })
    })
    assert.equal(get('onSave'), undefined)
    assert.equal(get('onSubmit').value, '')
    assert.equal(browser.sessionStorage.getItem(DRAFT_KEY), null)
    assert.equal(get('journalCount').journalCount, 0)
    let sent = 0
    browser.recommend = () => {
      sent += 1
      return Promise.reject(new Error('must not be called'))
    }
    await act(() => get('adultCount').onChange(false))
    await act(() => get('adultCount').onChange(true))
    assert.equal(sent, 0)
  })
}

test('a storage event for another key or another storage area changes nothing', async (t) => {
  const { get, browser } = await startSession(t)
  act(() => get('onSave').onSave())
  act(() => {
    for (const fn of browser.listeners.storage ?? []) {
      fn({ key: DRAFT_KEY, storageArea: browser.localStorage })
      fn({ key: null, storageArea: browser.sessionStorage })
    }
  })
  assert.equal(get('onSave').saved, true)
  assert.notEqual(get('onSubmit').value, '')
})

// Runs the composer on App's live props, so its buttons drive App's state.
async function openComposer(get) {
  const { default: DiaryComposer } = await load('DiaryComposer')
  const buttons = () => {
    const found = []
    const walk = (node) => {
      if (Array.isArray(node)) return node.forEach(walk)
      if (!node?.props) return
      if (node.type === 'button') found.push(node.props)
      walk(node.props.children)
    }
    render(() => {
      walk(DiaryComposer(get('onSubmit')))
      return null
    })
    return found
  }
  const byLabel = (label) => buttons().find((b) => b.children === label)
  return {
    example: () => act(() => byLabel(EXAMPLES[1].label).onClick()),
    undo: () => byLabel('쓰던 일기 되돌리기'),
  }
}

const mine = '오늘 회사에서 있었던 일을 나만 보려고 적었다. 편안한 영화가 보고 싶다.'

// A saved diary of my own words, then an example over it: undo holds the words.
async function replaceWithExample(t) {
  const { get, browser } = await startSession(t)
  act(() => get('onSubmit').onChange(mine))
  await act(() => get('onSubmit').onSubmit())
  act(() => get('onSave').onSave())
  const composer = await openComposer(get)
  composer.example()
  assert.equal(get('onSubmit').value, EXAMPLES[1].text)
  assert.ok(composer.undo())
  return { get, browser, composer }
}

function assertGone(get, browser, composer) {
  assert.equal(composer.undo(), undefined)
  assert.equal(get('onSubmit').undo, null)
  assert.notEqual(get('onSubmit').value, mine)
  assert.notEqual(browser.sessionStorage.getItem(DRAFT_KEY), mine)
}

test('undo after an example restores the diary, and a new diary drops it for good', async (t) => {
  const { get, browser, composer } = await replaceWithExample(t)
  act(() => composer.undo().onClick())
  assert.equal(get('onSubmit').value, mine)
  assert.equal(composer.undo(), undefined)
  composer.example()
  assert.ok(composer.undo())
  globalThis.requestAnimationFrame = () => {}
  t.after(() => delete globalThis.requestAnimationFrame)
  act(() => get('onNew').onNew())
  assertGone(get, browser, composer)
  assert.equal(get('onSubmit').value, '')
})

for (const how of ['delete here', 'delete in another tab', 'clear all in another tab']) {
  test(`${how} drops the diary kept for undo`, async (t) => {
    const { get, browser, composer } = await replaceWithExample(t)
    const area = browser.localStorage
    const [entry] = loadHistory(area)
    if (how === 'delete here') {
      act(() => get('onOpenJournal').onOpenJournal())
      act(() => get('onDelete').onDelete(entry.id))
      act(() => get('journalCount').onChange('today'))
    } else {
      const all = how.startsWith('clear')
      if (all) area.map.clear()
      else saveHistory(area, removeEntry(loadHistory(area), entry.id))
      act(() => {
        for (const fn of browser.listeners.storage ?? [])
          fn({ key: all ? null : STORAGE_KEY, storageArea: area })
      })
    }
    assertGone(get, browser, composer)
  })
}

test('deleting another diary keeps the undo of what was being written', async (t) => {
  const { get, composer } = await replaceWithExample(t)
  act(() => get('onSubmit').onChange('아직 담지 않은 다른 글'))
  act(() => get('onSubmit').onUndoChange(null))
  composer.example()
  act(() => get('onOpenJournal').onOpenJournal())
  act(() => get('onDelete').onDeleteAll())
  act(() => get('journalCount').onChange('today'))
  assert.equal(get('onSubmit').undo, '아직 담지 않은 다른 글')
})
