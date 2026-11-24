import { TOPICS, type TopicId } from './types.ts'

export function wordInTopics(tags: readonly string[], topics: readonly TopicId[]): boolean {
  if (topics.length === 0) return true
  const allowed = new Set<string>()
  for (const topic of TOPICS) {
    if (!topics.includes(topic.id)) continue
    for (const tag of topic.tags) allowed.add(tag)
  }
  return tags.some((tag) => allowed.has(tag))
}
