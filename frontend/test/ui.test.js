import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { buildSync } from 'esbuild'
import { createElement as h } from 'react'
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
import { RATING_RECALC_NOTICE, recalcSession, rerollState } from '../src/components/session.js'

// Components are JSX; esbuild (Vite's own transformer) bundles each one into
// node_modules/.cache so react resolves, then react-dom/server renders it.
const cache = new URL('../node_modules/.cache/ui-test/', import.meta.url)
mkdirSync(cache, { recursive: true })
async function load(name) {
  const out = buildSync({
    entryPoints: [fileURLToPath(new URL(`../src/components/${name}.jsx`, import.meta.url))],
    bundle: true,
    format: 'esm',
    platform: 'node',
    write: false,
    jsx: 'automatic',
    external: ['react', 'react-dom', 'lucide-react'],
    define: { 'import.meta.env.BASE_URL': '"/"' },
    logLevel: 'silent',
  })
  const file = new URL(`${name}.mjs`, cache)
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
  assert.match(html, /role="alert">브라우저 저장소에 접근할 수 없어 끄기 설정을 저장하지 못했어요. 새로고침하면 이전 설정이 남을 수 있어요./)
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
  assert.match(off, /꺼짐/)
  assert.match(off, /청소년관람불가로 개봉한 25편/)
  assert.match(off, /아이와 함께 볼 영화라고 적으면 켜 두어도 전체관람가만/)
  assert.match(render(RatingSetting, { on: true, onChange() {}, adultCount: 25 }), /aria-checked="true"/)
})

test('ticket shows its rating, a reviewed synopsis and a details button', async () => {
  const { default: Ticket } = await load('Ticket')
  const index = createBrowseIndex(catalogData, adult)
  const film = index.cards.find((c) => c.rating === '15')
  const item = { id: film.id, title: film.title, rating: film.rating, synopsis: film.synopsis, reason: '위로 · 따뜻해요' }
  const html = render(Ticket, { item, meta: film, order: 1, onOpen() {} })
  assert.match(html, /15세이상관람가/)
  assert.match(html, new RegExp(`${film.year}`))
  assert.ok(html.includes(film.synopsis))
  assert.match(html, /aria-haspopup="dialog"[^>]*>.*자세히 보기 · 시청처 찾기/)
  assert.doesNotMatch(html, /JustWatch|검수/)
  // Without its own rating the ticket falls back to the catalog card.
  assert.match(render(Ticket, { item: { ...item, rating: undefined }, meta: film, order: 1 }), /15세이상관람가/)
})

test('movie sheet lists verified meta and two external search links only', async () => {
  const { default: MovieDialog } = await load('MovieDialog')
  const film = createBrowseIndex(catalogData, basic).get('movie-001')
  const html = render(MovieDialog, { movie: film, onClose() {} })
  assert.match(html, /전체관람가/)
  assert.match(html, /1988 · 미야자키 하야오 감독/)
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
  assert.doesNotMatch(html, /검수 전이라|시청처 정보는 확인 중|JustWatch/)
  const noDirector = { ...film, director: undefined, year: undefined }
  assert.doesNotMatch(render(MovieDialog, { movie: noDirector, onClose() {} }), /감독/)
})

test('footer carries no TMDB or JustWatch credit and opens a privacy sheet', async () => {
  const { default: SiteFooter } = await load('SiteFooter')
  const html = render(SiteFooter, {})
  assert.doesNotMatch(html, /TMDB|tmdb|JustWatch|시제품|시험 카탈로그/)
  assert.match(html, /영화진흥위원회\(KOFIC\)/)
  assert.match(html, /FONT-LICENSES\.txt/)
  assert.match(html, /이 기기 안에만 저장되며 외부 전송과 광고가 없어요/)
  assert.match(html, /<dialog[^>]*aria-labelledby="info-title"/)
  assert.match(html, /개인정보 · 이용 안내/)
  assert.match(html, /그 사이트의\s*개인정보 처리방침/)
  assert.match(html, /접속 기록/)
  assert.doesNotMatch(html, /<img\b|\b(?:src|href)="https?:\/\//)
})

test('browse counts 155 or 180 films and offers the adult filter only when on', async () => {
  const { default: BrowseView } = await load('BrowseView')
  const off = render(BrowseView, {
    index: createBrowseIndex(catalogData, basic), includeAdultRated: false, adultCount: 25, setting: null,
  })
  assert.match(off, /155편<\/strong>/)
  assert.match(off, /전체 155편/)
  assert.doesNotMatch(off, /aria-label="청소년관람불가"/)
  const on = render(BrowseView, {
    index: createBrowseIndex(catalogData, adult), includeAdultRated: true, adultCount: 25, setting: null,
  })
  assert.match(on, /180편<\/strong>/)
  assert.match(on, /aria-label="청소년관람불가"[^>]*>청불</)
  assert.doesNotMatch(on, /시험 카탈로그/)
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
  assert.match(html, /어른 영화<span class="mark mark--adult">.*청소년관람불가/)
  assert.match(html, /예전 기록<\/span>/)
  assert.equal(html.match(/mark--adult/g).length, 1)
})
