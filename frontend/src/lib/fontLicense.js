// Reads the font licence once per page load. Opens that overlap share the
// request in flight; a success is kept, a failure is forgotten so the next
// open tries again.
export function createLicenseLoader(fetchText) {
  let text = null
  let pending = null
  return {
    cached: () => text,
    load() {
      if (text !== null) return Promise.resolve(text)
      if (!pending) {
        pending = Promise.resolve()
          .then(fetchText)
          .then(
            (value) => {
              text = value
              pending = null
              return value
            },
            (error) => {
              pending = null
              throw error
            },
          )
      }
      return pending
    },
  }
}
