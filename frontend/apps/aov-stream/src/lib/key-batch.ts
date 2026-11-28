type Caller<T> = { resolve: (value: T | null) => void; reject: (error: unknown) => void }

/**
 * Gathers the keys asked for within one turn into requests of at most `limit` keys each, so a list that draws many
 * profile cards asks the service once. `fetchMany` answers what it found by key; a key it leaves out resolves to null,
 * and a failed request rejects every key it carried. A key asked twice in one turn is sent once.
 */
export function keyBatcher<T>(
  fetchMany: (keys: string[]) => Promise<Map<string, T>>,
  limit: number,
  schedule: (run: () => void) => void = (run) => void setTimeout(run, 0),
) {
  let waiting = new Map<string, Caller<T>[]>()
  let scheduled = false
  const flush = () => {
    scheduled = false
    const batch = [...waiting.entries()]
    waiting = new Map()
    for (let start = 0; start < batch.length; start += limit) {
      const chunk = batch.slice(start, start + limit)
      fetchMany(chunk.map(([key]) => key)).then(
        (found) =>
          chunk.forEach(([key, callers]) => callers.forEach((caller) => caller.resolve(found.get(key) ?? null))),
        (error: unknown) => chunk.forEach(([, callers]) => callers.forEach((caller) => caller.reject(error))),
      )
    }
  }
  return (key: string) =>
    new Promise<T | null>((resolve, reject) => {
      const callers = waiting.get(key) ?? []
      callers.push({ resolve, reject })
      waiting.set(key, callers)
      if (!scheduled) {
        scheduled = true
        schedule(flush)
      }
    })
}
