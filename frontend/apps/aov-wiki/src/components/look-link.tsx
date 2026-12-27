import { useRef, useState, type ComponentProps, type MouseEvent, type ReactNode } from "react"
import { Link } from "react-router"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { WikiIcon } from "./wiki-icon"
import "./look-link.css"

/** A short look at what a link leads to: its name, what is worth knowing of it, and the ways on. */
export interface Look {
  name: string
  /** What stands at the end of the name's line, such as a tier. */
  mark?: ReactNode
  /** Drawn only once the look is open, so it may read what it needs then. */
  body: ReactNode
  /** The ways on, `LookWay` each. */
  ways?: ReactNode
  /** The look is about to open: the time to read what its body needs. */
  onNear?: () => void
}

const OPEN_DELAY = 350
const CLOSE_DELAY = 120

/** A press meant for the browser: a new tab, a new window or a download. */
const forBrowser = (event: MouseEvent) => event.metaKey || event.ctrlKey || event.shiftKey || event.altKey

/**
 * A link that shows what it leads to before the reader goes there. With a mouse, resting on it opens a card beside it
 * and a press follows it. A finger cannot rest on it, so there a press opens the look, a drawer on a phone, and its
 * button is the way on; with `follows` a press goes on at once, for a link to another place of the same page.
 */
export function LookLink({
  look,
  follows = false,
  children,
  ...link
}: { look: Look; follows?: boolean } & ComponentProps<typeof Link>) {
  const compact = usePageLayout() === "compact"
  const [open, setOpen] = useState(false)
  const touched = useRef(false)
  // The press alone decides then: the focus it brings would open the look again over the place the link has gone to.
  const pressed = useRef(false)
  const press = (event: MouseEvent<HTMLAnchorElement>) => {
    link.onClick?.(event)
    if (event.defaultPrevented || forBrowser(event)) return
    const looks = !follows && (compact || touched.current)
    if (looks) event.preventDefault()
    setOpen(looks)
  }
  const trigger = (
    <Link
      {...link}
      onClick={press}
      onPointerEnter={() => {
        pressed.current = false
        look.onNear?.()
      }}
      onPointerDown={(event) => {
        touched.current = event.pointerType !== "mouse"
        pressed.current = true
      }}
      onFocus={look.onNear}
      aria-haspopup={compact && !follows ? "dialog" : undefined}
    >
      {children}
    </Link>
  )
  if (compact)
    return follows ? (
      trigger
    ) : (
      <>
        {trigger}
        <LookDrawer look={look} open={open} onOpenChange={setOpen} />
      </>
    )
  return (
    <HoverCard
      open={open}
      onOpenChange={(next) => {
        if (!next || !pressed.current) setOpen(next)
      }}
      openDelay={OPEN_DELAY}
      closeDelay={CLOSE_DELAY}
    >
      <HoverCardTrigger asChild>{trigger}</HoverCardTrigger>
      <HoverCardContent side="right" align="start" sideOffset={10} collisionPadding={12} className="wiki-look">
        <p className="wiki-look-name">
          <strong>{look.name}</strong>
          {look.mark}
        </p>
        <div className="wiki-look-body">{look.body}</div>
        {look.ways && <div className="wiki-look-ways">{look.ways}</div>}
      </HoverCardContent>
    </HoverCard>
  )
}

/** A look on a phone: its name and its ways on stay in place, the rest scrolls between them. */
export function LookDrawer({
  look,
  open,
  onOpenChange,
  sheetRef,
}: {
  look: Look
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The part that scrolls, to open it further down. */
  sheetRef?: (sheet: HTMLDivElement | null) => void
}) {
  return (
    <PublicDrawer open={open} onOpenChange={onOpenChange}>
      <PublicDrawerContent className="wiki-look-drawer" title={look.name} aria-describedby={undefined}>
        <div ref={sheetRef} className="wiki-look-sheet">
          {look.body}
        </div>
        {look.ways && <div className="wiki-look-ways">{look.ways}</div>}
      </PublicDrawerContent>
    </PublicDrawer>
  )
}

/** A way on from a look; the one that leaves for the page of its own closes the row. */
export function LookWay({ children, ...link }: ComponentProps<typeof Link>) {
  return (
    <Link {...link} className="wiki-look-way">
      {children}
      <WikiIcon name="arrow" size={14} />
    </Link>
  )
}
