import { useLayoutEffect, useState, type RefObject } from "react"

/** How round the bends of a Swiss sheet's lines are, in pixels. */
const BEND = 6

export type SwissTie = { ends: "won" | "lost" | "from"; path: string }
export type SwissTies = { size: [number, number]; paths: SwissTie[] }

const recordKey = (won: number, lost: number) => `${won}-${lost}`

/**
 * A line from the right edge of a group at `y1` to the left edge of a record at `y2`: across to its lane, up or down
 * it, and across again, both bends rounded. Heights a few pixels apart make one straight line.
 */
export function swissLane(x1: number, y1: number, turn: number, y2: number, x2: number) {
  const fall = y2 - y1
  if (Math.abs(fall) <= 4) return `M${x1} ${y1}H${x2}`
  const bend = Math.min(BEND, Math.abs(fall) / 2, turn - x1, x2 - turn)
  const down = Math.sign(fall)
  return (
    `M${x1} ${y1}H${turn - bend}Q${turn} ${y1} ${turn} ${y1 + down * bend}` +
    `V${y2 - down * bend}Q${turn} ${y2} ${turn + bend} ${y2}H${x2}`
  )
}

/**
 * The lines of a Swiss sheet, one for every way a team can go: from each group a line to the record its winners reach
 * and one to the record its losers fall to, so a 1-0 leads to 2-0 and 1-1 and never to 0-2. The sheet marks each round
 * with `data-column`, and in it each group and each record that ends a stage with `data-record="won-lost"`, the latter
 * also with `data-ends`. Lines meet each frame level with its first `header`, the group's tag, so a tall group of many
 * matches does not pull them down into its matches. Winners' lines turn in a lane of their own, nearer the round they
 * leave, losers' in another, so two lines never run on one upright and read as one. They are measured from the frames
 * as they stand, and again whenever the sheet or a frame changes size; `version` names what redraws them.
 */
export function useSwissTies(sheet: RefObject<HTMLElement | null>, version: unknown): SwissTies {
  const [ties, setTies] = useState<SwissTies>({ size: [0, 0], paths: [] })
  useLayoutEffect(() => {
    const box = sheet.current
    if (!box) return
    const measure = () => {
      const origin = box.getBoundingClientRect()
      const x = (at: number) => Math.round(at - origin.left + box.scrollLeft)
      const y = (at: number) => Math.round(at - origin.top + box.scrollTop)
      const frame = (element: Element) => {
        const rect = element.getBoundingClientRect()
        const tag = (element.querySelector(":scope > header") ?? element).getBoundingClientRect()
        return {
          record: element.getAttribute("data-record") ?? "",
          left: x(rect.left),
          right: x(rect.right),
          level: y(tag.top + tag.height / 2),
        }
      }
      const columns = [...box.querySelectorAll("[data-column]")].map((column) => ({
        // Every record of the round, the ones that end a stage too.
        heads: [...column.querySelectorAll("[data-record]")].map(frame),
        // The groups of the round; the records that end a stage lead nowhere.
        groups: [...column.querySelectorAll("[data-record]:not([data-ends])")].map(frame),
      }))
      const paths: SwissTie[] = []
      columns.forEach(({ groups }, index) => {
        const heads = columns[index + 1]?.heads ?? []
        if (!groups.length || !heads.length) return
        const start = Math.max(...groups.map(({ right }) => right))
        const end = Math.min(...heads.map(({ left }) => left))
        if (end - start < 12) return
        const turn = { won: Math.round(start + (end - start) / 3), lost: Math.round(start + ((end - start) * 2) / 3) }
        for (const group of groups) {
          const [won, lost] = group.record.split("-").map(Number) as [number, number]
          const goes = { won: recordKey(won + 1, lost), lost: recordKey(won, lost + 1) }
          for (const ends of ["won", "lost"] as const) {
            const head = heads.find((next) => next.record === goes[ends])
            if (head) paths.push({ ends, path: swissLane(group.right, group.level, turn[ends], head.level, head.left) })
          }
          // The stretch both lines share leaves the frame plain, and they part in their colours.
          paths.push({ ends: "from", path: `M${group.right} ${group.level}H${turn.won - BEND}` })
        }
      })
      // Winners' lines over losers' where they share a stretch, the plain stretch over both.
      const order = { lost: 0, won: 1, from: 2 }
      paths.sort((a, b) => order[a.ends] - order[b.ends])
      setTies({ size: [box.scrollWidth, box.scrollHeight], paths })
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(box)
    for (const card of box.querySelectorAll("[data-record]")) watch.observe(card)
    return () => watch.disconnect()
  }, [sheet, version])
  return ties
}
