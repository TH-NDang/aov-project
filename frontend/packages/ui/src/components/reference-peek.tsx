import * as React from "react"
import { ChevronRight, X } from "lucide-react"
import { Slot } from "radix-ui"
import { cn } from "@aov/ui/lib/utils"
import { usePageLayout } from "../hooks/use-page-layout"
import { useReferencePeek } from "../hooks/use-reference-peek"
import { DrawerDescription, DrawerTitle } from "./drawer"
import { Popover, PopoverAnchor, PopoverArrow, PopoverContent } from "./popover"
import { PublicDrawer, PublicDrawerContent } from "./public-overlay"
import "./reference-peek.css"

/** How an app wants the cards of names to behave and look. Admin keeps the defaults. */
export type ReferencePeekSettings = {
  /** Opens an address of the app without loading the page anew; without it a link loads the page. */
  follow?: (href: string) => void
  /** Where a name tapped on a phone shows its card: beside the name, or in a sheet from the bottom. */
  phone?: "beside" | "sheet"
  /** A class of the app's own stylesheet on the card, which may set the `--aov-peek-*` properties. */
  look?: string
}

const Settings = React.createContext<ReferencePeekSettings>({})

export function ReferencePeekProvider({
  children,
  ...settings
}: ReferencePeekSettings & { children: React.ReactNode }) {
  const { follow, phone, look } = settings
  const value = React.useMemo(() => ({ follow, phone, look }), [follow, phone, look])
  return <Settings.Provider value={value}>{children}</Settings.Provider>
}

export const useReferencePeekSettings = () => React.useContext(Settings)

/** What the card of a name says. */
export type PeekCardContent = {
  art: React.ReactNode
  /** The small line above the name: what kind of thing it is, or the hero a skill belongs to. */
  over: string
  name: string
  /** A line under the name, such as the slot of a skill. */
  detail?: string
  /** Short notes above the description, such as the language it falls back to. */
  notes?: React.ReactNode
  /** The description, or nothing when there is none to show. */
  description?: React.ReactNode
  /** The page of the name. */
  href?: string
  english: boolean
}

type PeekProps = {
  card: PeekCardContent
  /**
   * What a click on the name does: open its page (a name inside a text that leads somewhere) or its card. A finger
   * always opens the card first; the next tap on the name, or the card's own link, opens the page.
   */
  press?: "page" | "card"
  /** The element that opens the card: it must take a ref and DOM handlers. */
  children: React.ReactElement
}

/**
 * The card of a name in a text or of an icon. A pointer that rests on the name opens it beside the name, the keyboard's
 * focus opens it at once, a click or a tap opens it to stay. On a phone an app may show it in a sheet from the bottom
 * instead, which a tap above it or a drag down closes.
 */
export function ReferencePeek({ card, press = "card", children }: PeekProps) {
  const peek = useReferencePeek()
  const settings = useReferencePeekSettings()
  const compact = usePageLayout() === "compact"
  const sheet = settings.phone === "sheet" && compact && peek.by === "touch"
  const follow = (href: string) => {
    peek.hide()
    settings.follow?.(href)
  }

  const onClick = (event: React.MouseEvent<HTMLElement>) => {
    const { pointer, wasOpen } = peek.lastPress()
    const selection = event.currentTarget.ownerDocument.getSelection()
    if (selection && !selection.isCollapsed && event.currentTarget.contains(selection.anchorNode)) {
      // The reader was selecting words, not asking for anything.
      event.preventDefault()
      return
    }
    const keyboard = event.detail === 0
    const touch = !keyboard && pointer === "touch"
    if (press === "page" && card.href) {
      // A new tab, a new window or a download stays the browser's.
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
      if (!touch || wasOpen) {
        if (settings.follow) {
          event.preventDefault()
          follow(card.href)
        } else peek.hide()
        return
      }
    }
    event.preventDefault()
    peek.show(touch ? "touch" : keyboard ? "focus" : "press")
  }

  const trigger = (
    <Slot.Root ref={peek.trigger} data-peek-open={peek.open || undefined} {...peek.triggerProps} onClick={onClick}>
      {children}
    </Slot.Root>
  )

  const body = (layout: "float" | "sheet") => (
    <PeekCard
      card={card}
      layout={layout}
      pinned={peek.by !== "hover"}
      onClose={peek.hide}
      onFollow={settings.follow && card.href ? follow : undefined}
    />
  )

  return (
    <>
      <Popover open={peek.open && !sheet} onOpenChange={(open) => !open && peek.hide()}>
        <PopoverAnchor asChild>{trigger}</PopoverAnchor>
        {peek.open && !sheet && (
          <PopoverContent
            ref={peek.content}
            side="top"
            align="center"
            sideOffset={6}
            collisionPadding={12}
            className={cn("aov-peek", settings.look)}
            aria-label={card.name}
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => event.preventDefault()}
            // The name itself is outside the card: a press on it decides for itself.
            onInteractOutside={(event) => {
              if (peek.trigger.current?.contains(event.target as Node)) event.preventDefault()
            }}
            onEscapeKeyDown={() => {
              if (peek.content.current?.contains(document.activeElement)) peek.trigger.current?.focus()
            }}
            {...peek.contentProps}
          >
            {body("float")}
            <PopoverArrow asChild width={18} height={9}>
              <svg className="aov-peek-arrow" viewBox="0 0 18 9" aria-hidden="true">
                <path d="M0 0 9 9 18 0" />
              </svg>
            </PopoverArrow>
          </PopoverContent>
        )}
      </Popover>
      {sheet && (
        <PublicDrawer open={peek.open} onOpenChange={(open) => !open && peek.hide()}>
          <PublicDrawerContent className={cn("aov-peek-sheet", settings.look)}>{body("sheet")}</PublicDrawerContent>
        </PublicDrawer>
      )}
    </>
  )
}

function PeekCard({
  card,
  layout,
  pinned,
  onClose,
  onFollow,
}: {
  card: PeekCardContent
  layout: "float" | "sheet"
  pinned: boolean
  onClose: () => void
  onFollow?: (href: string) => void
}) {
  const { english, name } = card
  const Title = layout === "sheet" ? DrawerTitle : "div"
  const Description = layout === "sheet" ? DrawerDescription : "p"
  return (
    <div className="aov-peek-card" data-layout={layout}>
      <div className="aov-peek-panel">
        <div className="aov-peek-head">
          <span className="aov-peek-art">{card.art}</span>
          <div className="aov-peek-titles">
            <div className="aov-peek-over">{card.over}</div>
            <Title className="aov-peek-name">{name}</Title>
            {card.detail && <div className="aov-peek-detail">{card.detail}</div>}
          </div>
          {/* A card the pointer opened closes when the pointer goes; one that was pressed open has a way to close. */}
          {layout === "float" && pinned && (
            <button
              type="button"
              className="aov-peek-close"
              aria-label={english ? `Close ${name}` : `Đóng thông tin ${name}`}
              onClick={onClose}
            >
              <X aria-hidden="true" />
            </button>
          )}
        </div>
        {(card.notes || card.description) && (
          <div
            role="region"
            aria-label={english ? `About ${name}` : `Mô tả ${name}`}
            tabIndex={0}
            className="aov-peek-body"
          >
            {card.notes}
            {card.description && <Description className="aov-peek-text">{card.description}</Description>}
          </div>
        )}
        {card.href && (
          <a
            href={card.href}
            className="aov-peek-go"
            onClick={(event) => {
              if (!onFollow || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
                return
              event.preventDefault()
              onFollow(card.href!)
            }}
          >
            <span>
              {english ? "Open page" : "Mở trang"}
              <span className="sr-only"> {name}</span>
            </span>
            <ChevronRight aria-hidden="true" />
          </a>
        )}
      </div>
    </div>
  )
}
