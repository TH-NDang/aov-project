/** Hears how much of something is over, from 0 to 1. */
export type Tell = (share: number) => void

/** Adds up a wait of several parts by what each weighs: one to tell about each part, and `tell` hears of the whole. */
export function tally(weights: readonly number[], tell: Tell): Tell[] {
  const over = weights.map(() => 0)
  const all = weights.reduce((sum, weight) => sum + weight, 0)
  return weights.map((_, part) => (share) => {
    over[part] = Math.max(over[part]!, Math.min(1, share))
    tell(over.reduce((sum, each, index) => sum + each * weights[index]!, 0) / all)
  })
}

/** The same response, telling how much of it has come; one that does not say how long it is tells of its end alone. */
export function counted(response: Response, tell: Tell): Response {
  const length = Number(response.headers.get("content-length"))
  let come = 0
  const watched = response.body?.pipeThrough(
    new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
      transform(piece, on) {
        come += piece.byteLength
        if (length) tell(come / length)
        on.enqueue(piece)
      },
      flush: () => tell(1),
    }),
  )
  return new Response(watched, { headers: response.headers })
}
