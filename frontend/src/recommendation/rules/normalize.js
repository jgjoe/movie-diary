const aliases =
  /[ \t]+|ㄴ\s*ㄴ|패스(?!\s*받)|빼\s*(?:줘|줬으면|주(?:고|세요|셨으면|셔|실|면|시|라))|뺐다|피하려고|피해서|빼\s*두자/g

export function normalize(original) {
  if (typeof original !== 'string' || !original.trim())
    throw new TypeError('empty diary')
  let source = ''
  const offsets = []
  for (const { segment, index } of new Intl.Segmenter('ko').segment(original)) {
    const s = segment.normalize('NFC').replace(/\r\n?/g, '\n')
    source += s
    for (let i = 0; i < s.length; i++)
      offsets.push([index, index + segment.length])
  }
  let text = ''
  const map = []
  let cursor = 0
  for (const m of source.matchAll(aliases)) {
    text += source.slice(cursor, m.index)
    map.push(...offsets.slice(cursor, m.index))
    cursor = m.index + m[0].length
    const value = m[0].trim() ? '제외' : ' '
    text += value
    for (const _ of value)
      map.push([offsets[m.index][0], offsets[cursor - 1][1]])
  }
  return {
    original,
    text: text + source.slice(cursor),
    map: map.concat(offsets.slice(cursor)),
  }
}
