import { useEffect, useId, useRef, useState, type PointerEvent, type RefObject } from "react"
import type { CompetitionView } from "@aov/community-contracts"
import { PopoverAnchor } from "@aov/ui/components/popover"
import { Popover, PopoverContent } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useStreamLocale } from "../../../components/stream-locale"
import type { GameFeed } from "../../../lib/game-feed"
import { meetingsBetween, type Meetings } from "../../../lib/meetings-model"
import { pairName } from "../../../lib/meetings-words"
import { namesOf } from "../../../lib/question-words"
import { MeetingsCard, type Pair } from "./meetings-card"
import { MeetingsCrest } from "./meetings-crest"
import "./meetings-panel.css"

function Panel({
  view,
  meetings,
  feed,
  pair,
  open,
  anchor,
  onOpenChange,
  pointed,
}: {
  view: CompetitionView
  meetings: Meetings
  feed: GameFeed | null
  pair: Pair
  open: boolean
  anchor: RefObject<HTMLElement | null>
  onOpenChange: (open: boolean) => void
  /** Opened by pointing at its cell: it takes no focus, and stays while the pointer is on it. */
  pointed: { held: boolean; stay: () => void; leave: () => void }
}) {
  const { text } = useStreamLocale()
  const wide = usePageLayout() === "wide"
  const id = useId()
  const elsewhere = useRef(false)
  const title = pairName(pair.team, pair.opponent, namesOf(view, text), text)
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      {wide && <PopoverAnchor virtualRef={anchor as RefObject<HTMLElement>} />}
      <PopoverContent
        drawerTitle={title}
        aria-labelledby={id}
        sideOffset={6}
        collisionPadding={16}
        className="hub-popover tn-meet-panel"
        // Without a trigger of its own the panel has to tell a press on its cell, which closes it, from one elsewhere,
        // which keeps the focus it took.
        onInteractOutside={(event) => {
          if (anchor.current?.contains(event.target as Node)) event.preventDefault()
          else elsewhere.current = wide
        }}
        // The first thing to focus may be the time of a match, which would open what it was converted from. A card that
        // only answers a pointer leaves the focus where it is.
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          if (!pointed.held) (event.currentTarget as HTMLElement).focus()
        }}
        onPointerEnter={(event) => event.pointerType === "mouse" && pointed.stay()}
        onPointerLeave={(event) => event.pointerType === "mouse" && pointed.leave()}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          if (!elsewhere.current) anchor.current?.focus({ preventScroll: true })
          elsewhere.current = false
        }}
      >
        {wide && (
          <h4 className="tn-meet-title" id={id}>
            <MeetingsCrest view={view} teamId={pair.team} />
            {title}
            <MeetingsCrest view={view} teamId={pair.opponent} />
          </h4>
        )}
        <MeetingsCard list={meetingsBetween(meetings, pair.team, pair.opponent)} pair={pair} feed={feed} />
      </PopoverContent>
    </Popover>
  )
}

/** How long the pointer rests on a cell before its card opens, and on nothing before an open card closes. */
const REST = 260
const AWAY = 160

/**
 * The card of one pair at a time: beside the cell that opened it, or as a sheet on a phone. One card serves all cells of
 * a table, so a table of eighty cells does not hold eighty overlays. On a wide screen pointing at a cell opens it too,
 * as a glance that closes once the pointer leaves both; a press keeps it.
 */
export function useMeetingsPanel(view: CompetitionView, meetings: Meetings, feed: GameFeed | null) {
  const wide = usePageLayout() === "wide"
  const [pair, setPair] = useState<Pair | null>(null)
  const [open, setOpen] = useState(false)
  const [held, setHeld] = useState(false)
  const anchor = useRef<HTMLElement | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const wait = (then: () => void, ms: number) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(then, ms)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const isOpen = ({ team, opponent }: Pair) => open && pair?.team === team && pair.opponent === opponent
  const show = (next: Pair, cell: HTMLElement, pointed: boolean) => {
    anchor.current = cell
    setHeld(pointed)
    setPair(next)
    setOpen(true)
  }
  const leave = () => wait(() => held && setOpen(false), AWAY)
  return {
    isOpen,
    toggle: (next: Pair, cell: HTMLElement) => {
      window.clearTimeout(timer.current)
      // A press on the cell a pointer opened keeps its card.
      if (isOpen(next) && !held) setOpen(false)
      else show(next, cell, false)
    },
    /** For a cell: its card opens once the pointer rests on it, and closes once the pointer has left. */
    point: (next: Pair) =>
      wide
        ? {
            onPointerEnter: (event: PointerEvent<HTMLElement>) => {
              const cell = event.currentTarget
              if (event.pointerType !== "mouse" || (open && !held)) return
              wait(() => show(next, cell, true), open ? AWAY : REST)
            },
            onPointerLeave: (event: PointerEvent<HTMLElement>) => event.pointerType === "mouse" && leave(),
          }
        : {},
    panel: pair && (
      <Panel
        view={view}
        meetings={meetings}
        feed={feed}
        pair={pair}
        open={open}
        anchor={anchor}
        onOpenChange={setOpen}
        pointed={{ held, stay: () => window.clearTimeout(timer.current), leave }}
      />
    ),
  }
}
