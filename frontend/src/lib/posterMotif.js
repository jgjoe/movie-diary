// Picks the quiet line motif drawn on a typographic poster from its reviewed
// topics. Whole-word matches only, so 반려동물 never reads as water.
const motifTopics = [
  ['stage', ['공연', '음악', '노래', '콘서트', '오케스트라', '클래식', '피아노', '연주', '춤', '무용', '케이팝', '독주', '야외무대']],
  ['waves', ['바다', '강']],
  ['hills', ['자연', '시골', '숲', '계절', '사계절', '텃밭', '귀향', '야외', '여름']],
  ['stars', ['우주', '마법', '상상', '꿈', '소원', '로봇', '기계', '크리스마스', '축제', '게임']],
  ['window', ['가족', '집', '새집', '돌봄', '할머니', '노부부', '부자', '자매', '형제', '모성']],
]

export const MOTIFS = [...motifTopics.map(([kind]) => kind), 'beam']

export function motifFor(topics) {
  const list = Array.isArray(topics) ? topics : []
  return motifTopics.find(([, words]) => list.some((t) => words.includes(t)))?.[0] ?? 'beam'
}
