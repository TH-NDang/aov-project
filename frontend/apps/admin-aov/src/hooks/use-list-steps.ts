import { useRef, type KeyboardEvent } from "react"

const STEPS: Record<string, [across: number, down: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

/** The link a step away: the one beside, or in rows of several the nearest one of the row above or below. */
function besides(links: HTMLElement[], at: number, [across, down]: [number, number]) {
  if (at < 0) return links[0]
  if (across) return links[at + across]
  const { top, left } = links[at].getBoundingClientRect()
  const rest = down > 0 ? links.slice(at + 1) : links.slice(0, at).reverse()
  const row = rest.find((link) => link.getBoundingClientRect().top !== top)?.getBoundingClientRect().top
  if (row === undefined) return rest[0]
  const away = (link: HTMLElement) => Math.abs(link.getBoundingClientRect().left - left)
  return rest
    .filter((link) => link.getBoundingClientRect().top === row)
    .reduce((nearest, link) => (away(link) < away(nearest) ? link : nearest))
}

/**
 * The arrow keys inside a list of links marked `data-entry`: they move to the link beside, and open it when `opens` says
 * the entry stands next to the list. Elsewhere on the page the same keys keep scrolling.
 */
export function useListSteps<E extends HTMLElement>(opens: boolean) {
  const list = useRef<E>(null)
  const links = () => [...(list.current?.querySelectorAll<HTMLElement>("[data-entry]") ?? [])]
  const step = (event: KeyboardEvent) => {
    const by = STEPS[event.key]
    if (!by || event.ctrlKey || event.metaKey || event.altKey) return
    const all = links()
    const next = besides(all, all.indexOf((event.target as HTMLElement).closest<HTMLElement>("[data-entry]")!), by)
    event.preventDefault()
    next?.focus()
    if (opens) next?.click()
  }
  return { list, step, linkOf: (id?: string) => links().find((link) => link.dataset.entry === id) }
}
