import { analyzeDiary } from './rules/analyzeDiary.js'
import { recommend } from './ranking/recommend.js'

self.onmessage = ({ data: { id, diary, catalog } }) => {
  try {
    const analysis = analyzeDiary(diary)
    self.postMessage({
      id,
      analysis,
      recommendation: recommend(analysis, catalog),
    })
  } catch {
    self.postMessage({ id, error: 'invalid_input' })
  }
}
