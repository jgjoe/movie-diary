import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  CONTACT_NOTE,
  TRANSFER_BASIS,
  TRANSFER_TABLE,
  adultPrefFailure,
  externalLinkCopy,
  footerNotice,
  journalNote,
  policyLinks,
  privacyNote,
  privacySections,
  saveFailedMessage,
} from '../src/components/appCopy.js'
import { FALLBACK_NOTICE } from '../src/components/screeningCopy.js'
import { adultPrefFailureMessage } from '../src/components/ratingCopy.js'
import { RATING_RECALC_NOTICE } from '../src/components/session.js'

// Words that belong to a browser tab, never to the Android app.
const WEB_ONLY = /브라우저|이 탭을|사이트 데이터|새 창|새로고침/

function allCopy(app) {
  const out = [
    saveFailedMessage(app),
    FALLBACK_NOTICE,
    RATING_RECALC_NOTICE,
    ...Object.values(journalNote(app)),
    adultPrefFailure(true, app),
    adultPrefFailure(false, app),
    ...Object.values(externalLinkCopy(app)),
  ]
  for (const online of [true, false]) {
    out.push(footerNotice({ online }), privacyNote({ online, app }))
    for (const s of privacySections({ online, adultCount: 25, app })) {
      out.push(s.title, s.body ?? '', s.note ?? '')
      for (const row of s.table ?? []) out.push(...row)
    }
  }
  return out
}

test('app copy never speaks of a browser, a tab, site data or a new window', () => {
  for (const line of allCopy(true)) assert.doesNotMatch(line, WEB_ONLY, line)
  const sheet = privacySections({ online: true, adultCount: 25, app: true })
  const text = sheet.map((s) => s.body ?? '').join('\n')
  assert.match(text, /쓰던 일기는 앱을 닫을 때까지만 임시로 남겨 둬요/)
  assert.match(text, /Android 자동 백업\(Google Drive\)과 기기 간 전송에서도 앱 데이터를 빼 두었어요/)
  assert.match(text, /기기 설정에서 앱 데이터를 지우거나 앱을 삭제하면/)
  assert.match(text, /접속 IP와 기기·앱 정보가 TMDB에/)
  assert.match(text, /접속 시각, 기기·앱 정보\)/)
  assert.match(text, /앱 밖에서 열어요/)
  assert.match(text, /쓰던 일기도 함께 지워서 다시 보내지 않아요/)
  assert.match(text, /‘새 일기 쓰기’를 누르거나 앱을 닫으면 지워져요/)
  // The full policy opens the published page outside the app; the web keeps it on site.
  assert.deepEqual(policyLinks({ app: true, base: '/' }), {
    policy: 'https://diaryfilm.pages.dev/privacy.html', contact: 'https://github.com/jgjoe/movie-diary/issues',
    email: 'jigwan.joe@gmail.com', mark: '앱 밖에서 열림', note: CONTACT_NOTE,
  })
  assert.equal(policyLinks({ base: '/movie-diary/' }).policy, '/movie-diary/privacy.html')
  assert.equal(policyLinks().mark, '새 창')
  assert.doesNotMatch(CONTACT_NOTE, WEB_ONLY)
  // The overseas transfer table is the same in both builds.
  const webTable = privacySections({ online: true, adultCount: 25 }).find((s) => s.table)
  assert.deepEqual(sheet.find((s) => s.table), webTable)
})

test('web copy is pinned word for word', () => {
  assert.equal(saveFailedMessage(), '일기장에 담지 못했어요. 브라우저 저장 공간이 가득 찼거나 막혀 있어요. 오래된 일기를 지운 뒤 다시 해 주세요.')
  assert.equal(FALLBACK_NOTICE, 'AI 추천 대신 이 기기 안 목록을 살펴봤어요.')
  assert.equal(RATING_RECALC_NOTICE, '등급 설정에 맞춰 다시 확인했어요. 일기장은 그대로예요.')
  assert.equal(privacyNote({ online: true }), '일기는 추천할 때 AI가 읽고 따로 저장하지 않아요. 이름·연락처 같은 개인정보는 적지 말아 주세요.')
  assert.equal(privacyNote({ online: false }), '일기를 밖으로 보내지 않아요. 추천도 이 브라우저 안에서 골라요.')
  assert.equal(privacyNote({ online: false, app: true }), '일기를 밖으로 보내지 않아요. 추천도 이 기기 안에서 골라요.')
  assert.deepEqual(journalNote(), {
    where: '이 브라우저에만 저장돼요.',
    blocked: '지금은 이 브라우저에 저장할 수 없어 일기를 담거나 지울 수 없어요.',
  })
  assert.equal(adultPrefFailureMessage(true), '설정을 저장하지 못해 새로고침 전까지만 적용돼요.')
  assert.equal(adultPrefFailureMessage(false), '꺼 둔 설정을 저장하지 못했어요. 새로고침하면 다시 켜질 수 있어요.')
  assert.equal(externalLinkCopy().mark, '새 창')
  assert.equal(footerNotice({ online: true }), '일기는 추천할 때 AI가 읽고 따로 저장하지 않아요.')
  assert.equal(footerNotice({ online: false }), '일기를 밖으로 보내지 않아요.')

  const local = privacySections({ online: false, adultCount: 25 })
  assert.deepEqual(local.map((s) => [s.title, s.body]), [
    ['회원가입 없이, 이 브라우저에만 저장해요', '일기, 일기장, 청소년관람불가 설정은 이 브라우저에만 남아요. 쓰던 일기는 이 탭을 닫을 때까지만 임시로 남겨 둬요. 추천도 이 브라우저 안에서 골라서, 일기를 밖으로 보내지 않아요.'],
    ['청소년관람불가 설정', '기본은 꺼져 있어요. 켜면 청소년관람불가 영화 25편도 추천에 넣어요. 아이와 함께 볼 영화라고 적으면 켜 두어도 전체관람가만 골라요.'],
    ['이용 나이', '만 14세 이상이 이용하는 서비스예요.'],
    ['지우는 방법', '일기장의 ‘지우기’와 ‘전체 지우기’로 일기를 지울 수 있어요. 이때 그 일기로 열어 둔 추천 결과와 같은 내용의 쓰던 일기도 함께 지워요. 일기장에 담지 않은 추천 결과와 쓰던 일기는 ‘새 일기 쓰기’를 누르거나 이 탭을 닫으면 지워져요. 브라우저에서 이 사이트 데이터를 지우면 설정까지 모두 사라지고, 되돌릴 수 없어요.'],
    ['다른 사이트로 가는 링크', '작품 상세의 ‘키노라이츠에서 찾기’는 영화 제목을, ‘네이버에서 찾기’는 영화 제목과 개봉 연도를 담아 새 창으로 열어요. 일기는 넘기지 않아요. 옮겨 간 뒤에는 그 사이트의 개인정보 처리방침과 이용약관이 적용돼요.'],
    ['접속 기록과 광고', '이 사이트를 올려 둔 호스팅 서비스가 접속 기록(IP 주소, 접속 시각, 브라우저 정보)을 남길 수 있어요. 오늘극장은 분석 도구와 광고를 쓰지 않아요.'],
  ])
  const online = privacySections({ online: true, adultCount: 25 })
  assert.deepEqual(online.map((s) => s.title), [
    '회원가입 없이, 이 브라우저에만 저장해요', '추천할 때 일기를 보내는 곳 (국외 처리위탁)', '민감한 내용은 적지 말아 주세요',
    '추천 신고', '포스터 이미지', '청소년관람불가 설정', '이용 나이', '지우는 방법', '다른 사이트로 가는 링크', '접속 기록과 광고',
  ])
  assert.equal(online[0].body, '일기, 일기장, 청소년관람불가 설정은 이 브라우저에만 남아요. 쓰던 일기는 이 탭을 닫을 때까지만 임시로 남겨 둬요.')
  assert.equal(online[4].body, '영화 포스터는 TMDB(image.tmdb.org)에서 불러와요. 이때 접속 IP와 브라우저 정보가 TMDB에 전달될 수 있어요. 청소년관람불가 영화는 포스터를 불러오지 않아요.')
  assert.equal(online[8].body, '작품 상세의 ‘키노라이츠에서 찾기’는 영화 제목을, ‘네이버에서 찾기’는 영화 제목과 개봉 연도를 담아 새 창으로 열어요. 추천 결과와 작품 상세의 ‘가격·화질 더 보기’는 TMDB 작품 번호와 지역 정보를 담아 TMDB의 시청처 페이지를 새 창으로 열어요. 일기는 넘기지 않아요. 옮겨 간 뒤에는 그 사이트의 개인정보 처리방침과 이용약관이 적용돼요.')
  assert.equal(online[9].body, 'Cloudflare Pages가 접속 기록(IP 주소, 접속 시각, 브라우저 정보)을 남길 수 있어요. 오늘극장은 분석 도구와 광고를 쓰지 않아요.')
  assert.equal(online[7].body, '일기장의 ‘지우기’와 ‘전체 지우기’로 일기를 지울 수 있어요. 이때 그 일기로 열어 둔 추천 결과와 같은 내용의 쓰던 일기도 함께 지워서 다시 보내지 않아요. 일기장에 담지 않은 추천 결과와 쓰던 일기는 ‘새 일기 쓰기’를 누르거나 이 탭을 닫으면 지워져요. 브라우저에서 이 사이트 데이터를 지우면 설정까지 모두 사라지고, 되돌릴 수 없어요.')
  assert.equal(online[1].table[3][1], '‘오늘의 상영작 고르기’나 ‘고친 일기로 다시 고르기’, ‘빼고 다시 고르기’, ‘다른 영화 보기’, ‘처음 추천으로 돌아가기’를 누를 때마다 일기 원문을 HTTPS로 한 번 보내요. 추천을 기다리거나 결과가 열린 상태에서 오늘 화면의 청소년관람불가 설정을 바꾸면 그 추천에 썼던 일기 원문을 같은 방식으로 한 번 더 보내요. 입력란을 고치거나 비웠더라도 ‘새 일기 쓰기’로 결과를 닫기 전까지는 그 원문을 보내요.')
  assert.equal(online[1].note, '근거: 개인정보 보호법 제15조 제1항 제4호(계약 이행), 제28조의8 제1항 제3호 가목')
})

test('privacy.html carries the same transfer table and makes no outside request', () => {
  const html = readFileSync(new URL('../public/privacy.html', import.meta.url), 'utf8')
  const contact = html.match(/<section aria-labelledby="s-contact">([\s\S]*?)<\/section>/)[1]
  assert.ok(contact.includes('<a href="mailto:jigwan.joe@gmail.com">jigwan.joe@gmail.com</a>'))
  assert.ok(contact.includes(`href="${policyLinks().contact}"`))
  assert.ok(contact.replace(/\(<a .*?<\/a>\)/g, '').includes(CONTACT_NOTE))
  for (const [k, v] of TRANSFER_TABLE)
    assert.ok(html.includes(`<tr><th scope="row">${k}</th><td>${v}</td></tr>`), k)
  const report = privacySections({ online: true, app: true }).find(s => s.title === '추천 신고')
  const section = html.match(/<section aria-labelledby="s-report">([\s\S]*?)<\/section>/)[1]
  assert.ok(section.includes(report.body))
  for (const [k, v] of report.table)
    assert.ok(section.includes(`<tr><th scope="row">${k}</th><td>${v}</td></tr>`), k)
  assert.equal(html.match(/<tr>/g).length, TRANSFER_TABLE.length + report.table.length)
  for (const phrase of ['일기 원문은 보내지 않아요', '일기와 관련된 표현', '불쾌하거나 부적절한 표현',
    'Cloudflare KV', '최대 90일', '자동으로 삭제', '신고하지 않아도 추천', '분당 요청 횟수'])
    assert.ok(section.includes(phrase), phrase)
  assert.ok(html.includes('선택한 사유가 운영자에게 전달돼요'))
  assert.ok(html.includes(TRANSFER_BASIS))
  for (const needle of [
    '<time datetime="2026-12-24">2026-12-24</time>', 'https://diaryfilm.pages.dev', 'com.jgjoe.diaryfilm', '회원가입이 없어요', '광고와 분석 도구를 쓰지 않아요',
    'android:allowBackup="false"', 'dataExtractionRules', 'Google Drive', '기기 간 전송', '제23조', 'image.tmdb.org',
    '청소년관람불가 영화는 포스터를 불러오지 않아요', 'This product uses the TMDB API but is not endorsed or certified by TMDB.',
    'JustWatch', 'KOFIC', '만 14세 이상', '‘키노라이츠에서 찾기’는 영화 제목을, ‘네이버에서 찾기’는 영화 제목과 개봉 연도를 담아 열어요. 추천 결과와 작품 상세의 ‘가격·화질 더 보기’는 TMDB 작품 번호와 지역 정보를 담아 TMDB의 시청처 페이지를 열어요. 일기는 넘기지 않아요.', 'Cloudflare Pages가 접속 기록',
    '추천 버튼을 누를 때, 그리고 추천을 기다리거나 결과가 열린 상태에서 오늘 화면의 청소년관람불가 설정을 바꿀 때 일기 원문을 아래와 같이 보내요. 설정을 바꿀 때는 입력란을 고치거나 비웠더라도 ‘새 일기 쓰기’로 결과를 닫기 전까지 그 추천에 썼던 일기 원문을 보내요.',
    '그 뒤에 청소년관람불가 설정을 바꿔도 다시 보내지 않아요', '‘새 일기 쓰기’를 누르거나, 웹은 탭을, Android 앱은 앱을 닫으면 지워져요',
    'href="https://github.com/jgjoe/movie-diary/issues"',
    '<strong>웹:</strong>', '<strong>Android 앱:</strong>', 'github.com/jgjoe/movie-diary', 'href="./">← 오늘극장으로 돌아가기',
  ]) assert.ok(html.includes(needle), needle)
  assert.doesNotMatch(html, /누를 때만|추천할 때만/)
  // Only same-site files load; outside addresses appear as links alone.
  assert.doesNotMatch(html, /<script|<iframe|<img|@import|url\(/i)
  assert.doesNotMatch(html, /\bsrc=/i)
  for (const [tag] of html.matchAll(/<link\b[^>]*>/g)) assert.doesNotMatch(tag, /href="(?:https?:)?\/\//, tag)
  // Only the processor and the published support address may appear.
  const emails = [...html.matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g)].map((m) => m[0])
  assert.deepEqual([...new Set(emails)], ['privacyquestions@cloudflare.com', 'jigwan.joe@gmail.com'])
})
