import { rememberPreferences } from './preferences.js'
import { normalize } from './normalize.js'
import { segment } from './segment.js'
import { requestScope } from './requestScope.js'
import { extractAvoid } from './extractAvoid.js'
import { extractIntent } from './extractIntent.js'
import { extractEmotion } from './extractEmotion.js'

export function analyzeDiary(original) {
  const doc = normalize(original)
  const clauses = requestScope(segment(doc))
  const topic = clauses
    .filter((c) => !c.quoted && (!c.request || c.event))
    .slice(0, 2)
    .map((c) => original.slice(...c.span))
  const analysis = {
    topic: topic.length ? topic : [original.trim()],
    emotion: extractEmotion(clauses),
    intent: extractIntent(clauses),
    ...extractAvoid(clauses),
  }
  analysis.companion_child = rememberPreferences(analysis, clauses)
  return analysis
}
export function toBenchFields({ topic, emotion, intent, avoid }) {
  return { topic, emotion, intent, avoid }
}
