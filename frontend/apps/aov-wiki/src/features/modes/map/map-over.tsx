import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type RefObject } from "react"
import { inside, SIDE_NAMES, type MapContent, type MapPoint, type Side } from "@aov/ui/lib/battle-map"
import type { SettledGround } from "@aov/ui/lib/map-grounds"
import type { Soldier } from "@aov/ui/lib/map-march"
import type { Seer, Statue } from "@aov/ui/lib/map-sight"
import type { LaneTower } from "@aov/ui/lib/map-waves"
import { useWikiText } from "../../../context/wiki-context"
import { PRESSES, TOWER_RANGE } from "./map-layer-model"
import { statueName, type HeroesByCode } from "./map-statues"
import { groundAt, type ScreenPoint, type Shown } from "./relief/relief-view"
import { bushAt } from "./use-bushes"
import "./map-over.css"

/** How long the pointer rests on the map before the first name comes, in milliseconds. */
const WAIT = 200
/** How often who walks under a resting pointer is looked for, in milliseconds. */
const WALKS = 250
/** How far the name keeps from the pointer above and below it, and from the edge of the board, in pixels. */
const ABOVE = 14
const BELOW = 24
const EDGE = 8

interface Note {
  title: string
  line?: string | null
  /** What a press does. */
  hint?: string
}

/** Stands the note over the pointer, or under it where the board ends above, and inside the board either way. */
function stand(note: HTMLElement | null, { x, y }: ScreenPoint) {
  const board = note?.offsetParent
  if (!note || !board) return
  const half = note.offsetWidth / 2
  const across = Math.min(Math.max(x, half + EDGE), board.clientWidth - half - EDGE) - half
  const over = y - ABOVE - note.offsetHeight
  note.style.transform = `translate3d(${Math.round(across)}px, ${Math.round(over < EDGE ? y + BELOW : over)}px, 0)`
}

/**
 * Names what is under a mouse: a soldier, with what a press does to it, and the ground: the tower that shoots there while the ranges are drawn, a bush, a lane or an area, and
 * in the fog who sees the place. What has a marker is named by that. The note walks with the pointer and hears of it by
 * itself, so the board is not drawn again with every step.
 */
export function MapOver({
  stage,
  shown,
  content,
  guns,
  bushes,
  grounds,
  heroes,
  statues,
  seenFrom,
  soldierAt,
}: {
  stage: RefObject<HTMLElement | null>
  /** The view the board was last drawn in. */
  shown: RefObject<Shown | null>
  content: MapContent
  /** What is drawn on the ground: the towers whose range is, the bushes, and the lanes and areas. */
  guns: readonly LaneTower[]
  bushes: readonly (readonly MapPoint[])[]
  grounds: readonly SettledGround[]
  heroes: HeroesByCode
  statues: readonly Statue[]
  /** Who sees a place, or null in the dark and without fog. */
  seenFrom: (at: MapPoint) => { side: Side; seer: Seer } | null
  /** The soldier under a point of the board, where a press means it. */
  soldierAt: (at: ScreenPoint) => Pick<Soldier, "code" | "side"> | null
}) {
  const text = useWikiText()
  const [note, setNote] = useState<Note | null>(null)
  const card = useRef<HTMLDivElement>(null)
  const pointer = useRef<ScreenPoint>({ x: 0, y: 0 })

  const ofSide = (name: string, side: Side) => `${name}, ${text(...SIDE_NAMES[side]).toLowerCase()}`
  const nameOf = (code: string) => content.objects.find((object) => object.code === code)?.name ?? ""
  const noteAt = (at: ScreenPoint): Note | null => {
    if (!shown.current) return null
    const soldier = soldierAt(at)
    if (soldier) return { title: ofSide(nameOf(soldier.code), soldier.side), hint: text(...PRESSES.soldier) }
    const { matrix, width, height } = shown.current
    const place = groundAt(matrix, { x: at.x / width, y: at.y / height })
    if (!place) return null
    const away = ({ x, y }: MapPoint) => Math.hypot(place.x - x, place.y - y)
    const [gun] = guns.filter((tower) => away(tower) <= tower.reach).sort((one, other) => away(one) - away(other))
    if (gun) return { title: text(...TOWER_RANGE), line: ofSide(gun.object.name, gun.side) }
    const seen = seenFrom(place)
    const { who } = seen?.seer ?? {}
    const seer =
      seen && who && ofSide(typeof who === "string" ? nameOf(who) : statueName(who, statues, heroes), seen.side)
    const ground = bushAt(bushes, shown.current, at)
      ? content.objects.find(({ glyph }) => glyph === "BUSH")
      : // As they are drawn: a ring within another one is a hole in it.
        grounds.find(({ rings }) => rings.filter((ring) => inside(place, ring)).length % 2)
    if (ground) return { title: ground.name, line: seer && text(`Nhìn thấy từ: ${seer}`, `Seen from: ${seer}`) }
    return seer ? { title: seer, line: text("Nhìn thấy chỗ này", "Sees this place") } : null
  }
  const look = useEffectEvent(() => {
    const next = noteAt(pointer.current)
    setNote((now) => (now?.title === next?.title && now?.line === next?.line ? now : next))
    return !!next
  })

  useEffect(() => {
    const board = stage.current
    if (!board) return
    let rest = 0
    let open = false
    const hide = () => {
      window.clearTimeout(rest)
      open = false
      setNote(null)
    }
    const move = ({ target, pointerType, buttons, clientX, clientY }: PointerEvent) => {
      if (pointerType !== "mouse" || buttons || !(target as Element).hasAttribute("data-map-ground")) return hide()
      const box = board.getBoundingClientRect()
      pointer.current = { x: clientX - box.left, y: clientY - box.top }
      if (open) {
        open = look()
        return stand(card.current, pointer.current)
      }
      window.clearTimeout(rest)
      rest = window.setTimeout(() => (open = look()), WAIT)
    }
    const leave = new AbortController()
    const { signal } = leave
    board.addEventListener("pointermove", move, { signal })
    for (const event of ["pointerleave", "pointerdown", "wheel"] as const)
      board.addEventListener(event, hide, { signal, passive: true })
    return () => {
      leave.abort()
      window.clearTimeout(rest)
    }
  }, [stage])
  useLayoutEffect(() => stand(card.current, pointer.current), [note])
  // Soldiers walk out from under a pointer that rests.
  const walks = !!note?.hint
  useEffect(() => {
    if (!walks) return
    const timer = window.setInterval(() => look(), WALKS)
    return () => window.clearInterval(timer)
  }, [walks])

  return (
    note && (
      <div className="wiki-map-over" ref={card} aria-hidden="true">
        <strong>{note.title}</strong>
        {note.line && <span>{note.line}</span>}
        {note.hint && <em>{note.hint}</em>}
      </div>
    )
  )
}
