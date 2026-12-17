export class MovieCatalog {
  discover() {
    throw new Error('discover required')
  }
  search(query) {
    return this.discover().filter((m) => m.title.includes(query))
  }
  getDetails(id) {
    return this.discover().find((m) => m.id === id) ?? null
  }
  getKeywords(id) {
    return this.getDetails(id)?.topics ?? []
  }
  getAvailability(id) {
    return this.getDetails(id)?.ott ?? null
  }
}
