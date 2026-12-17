export function buildOttSearchLinks({ title, year } = {}) {
  const name = typeof title === 'string' ? title.trim() : ''
  if (!name) return []
  const query = year ? '영화 ' + name + ' ' + year : '영화 ' + name
  return [
    { label: '키노라이츠', href: 'https://kinolights.com/search?keyword=' + encodeURIComponent(name) },
    { label: '네이버', href: 'https://search.naver.com/search.naver?query=' + encodeURIComponent(query) },
  ]
}
