export function segment({ text, map }) {
  const parts = []
  // Keep lists together until their shared predicate.
  const boundary =
    /“[^”]*”|‘[^’]*’|"[^"]*"|'[^']*'|[.!?;\n]+|지만|(?<=괜찮|좋|싶|싫)은데|(?<=우울|피곤|심심|답답|속상|허전|불안|지루|무기력|울적|쓸쓸)한데|는데|말고(?!사)|대신|그래도|,/g
  let start = 0
  function add(end, link) {
    const value = text.slice(start, end).trim()
    if (!value) return
    const i = text.indexOf(value, start)
    parts.push({
      text: value,
      link,
      span: [map[i][0], map[i + value.length - 1][1]],
    })
  }
  for (const m of text.matchAll(boundary)) {
    const token = m[0]
    const quoted = /^["'“‘]/.test(token)
    const end = m.index + token.length
    add(token === '말고' ? end : m.index, token)
    if (quoted) parts.push({ quoted: true, text: '' })
    start = end
  }
  add(text.length, '')
  return parts
}
