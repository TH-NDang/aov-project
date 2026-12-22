import * as React from "react"
import { createEntityIndex, type EntityReference } from "../lib/entity-rich-text"
import { Slot } from "radix-ui"
import { EntityReferenceCard, referenceKey, type ReferenceCardEntry } from "./entity-reference-card"
import type { EntityIconResolver } from "./entity-reference-icon"
import { Popover, PopoverContent, PopoverTrigger } from "./popover"
import type { RichTextReference } from "./rich-text-nodes"

export type EntityReferencePopoverProps = {
  entity: EntityReference
  locale: string
  /** Locale the label was matched in; defaults to the best translation for `locale`. */
  actualLocale?: string
  fallbackLocale?: string
  context: "admin" | "wiki"
  /** Used to render references inside the description; an empty index is used when omitted. */
  index?: ReturnType<typeof createEntityIndex>
  resolveIcon?: EntityIconResolver
  /** Name shown when the entity has no translation. */
  label?: string
  /** The element that opens the card on hover, focus or click; must accept a ref and DOM handlers. */
  children: React.ReactElement
}

const emptyIndex = createEntityIndex([], "vi-VN", "vi-VN")

/**
 * The wiki reference card (artwork, kind, name, description and a link to the entry) around any trigger, so other
 * screens show heroes, items or terms exactly like rich-text mentions do.
 */
export function EntityReferencePopover({
  entity,
  locale,
  actualLocale,
  fallbackLocale = "vi-VN",
  context,
  index = emptyIndex,
  resolveIcon,
  label,
  children,
}: EntityReferencePopoverProps) {
  const [open, setOpen] = React.useState(false)
  /** The entries opened one from another inside this card, after its own. */
  const [trail, setTrail] = React.useState<ReferenceCardEntry[]>([])
  const own: ReferenceCardEntry = { entity, label, actualLocale }
  const shown = trail.at(-1)
  const trigger = React.useRef<HTMLElement>(null)
  const content = React.useRef<HTMLDivElement>(null)
  const region = React.useRef<HTMLDivElement>(null)
  const focusNext = React.useRef<string | undefined>(undefined)
  const closeTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const titleId = React.useId()
  const descriptionId = React.useId()
  const suppressFocus = React.useRef(false)
  // Pressing may be the start of selecting text, so only a finished click opens the card.
  const pressed = React.useRef(false)
  React.useEffect(() => () => clearTimeout(closeTimer.current), [])
  const cancelClose = () => clearTimeout(closeTimer.current)
  const show = () => {
    cancelClose()
    // Opened again, the card starts from its own entry.
    if (!open) setTrail([])
    setOpen(true)
  }
  const scheduleClose = () => {
    cancelClose()
    closeTimer.current = setTimeout(() => {
      const active = trigger.current?.ownerDocument.activeElement
      if (active !== trigger.current && !content.current?.contains(active ?? null)) setOpen(false)
    }, 180)
  }
  const visit = (node: RichTextReference) => {
    focusNext.current = "description"
    setTrail((current) => {
      const key = referenceKey(node.entity)
      if (key === referenceKey(entity)) return []
      const known = current.findIndex((entry) => referenceKey(entry.entity) === key)
      return known < 0 ? [...current, node] : current.slice(0, known + 1)
    })
  }
  const goBack = () => {
    focusNext.current = shown && referenceKey(shown.entity)
    setTrail((current) => current.slice(0, -1))
  }
  // What had the focus is gone once the card shows another entry; without a new place the card would close by itself.
  React.useLayoutEffect(() => {
    const next = focusNext.current
    focusNext.current = undefined
    if (!next) return
    const mention = content.current?.querySelector<HTMLElement>(`[data-reference="${next}"]`)
    ;(mention ?? region.current)?.focus({ preventScroll: true })
  }, [trail])
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Slot.Root
          ref={trigger}
          onPointerEnter={(event: React.PointerEvent) => {
            if (event.pointerType !== "touch" && event.buttons === 0) show()
          }}
          onPointerDown={() => {
            pressed.current = true
            cancelClose()
            setOpen(false)
          }}
          onPointerLeave={scheduleClose}
          onFocus={() => {
            if (!suppressFocus.current && !pressed.current) show()
          }}
          onBlur={scheduleClose}
          onClick={(event: React.MouseEvent<HTMLElement>) => {
            event.preventDefault()
            pressed.current = false
            const selection = event.currentTarget.ownerDocument.getSelection()
            if (selection?.isCollapsed !== false) show()
          }}
          onKeyDown={(event: React.KeyboardEvent) => {
            if (event.key === "Escape") {
              cancelClose()
              setOpen(false)
              event.preventDefault()
            }
          }}
        >
          {children}
        </Slot.Root>
      </PopoverTrigger>
      {/* Above other floating cards too, such as an arcana page's, whose stones open this card. */}
      <PopoverContent
        ref={content}
        align="start"
        collisionPadding={12}
        sideOffset={8}
        className="z-[110] flex max-h-(--radix-popover-content-available-height) w-80 max-w-[calc(100vw-1.5rem)] flex-col overflow-y-auto overscroll-contain rounded-xl p-0 break-words shadow-xl"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onPointerEnter={cancelClose}
        onPointerLeave={scheduleClose}
        onFocusCapture={cancelClose}
        onBlurCapture={scheduleClose}
        onEscapeKeyDown={() => {
          suppressFocus.current = true
          trigger.current?.focus()
          queueMicrotask(() => {
            suppressFocus.current = false
          })
        }}
      >
        <EntityReferenceCard
          key={referenceKey((shown ?? own).entity)}
          entry={shown ?? own}
          previous={shown && (trail.at(-2) ?? own)}
          locale={locale}
          fallbackLocale={fallbackLocale}
          context={context}
          index={index}
          resolveIcon={resolveIcon}
          titleId={titleId}
          descriptionId={descriptionId}
          regionRef={region}
          onVisit={visit}
          onBack={goBack}
          onClose={() => setOpen(false)}
        />
      </PopoverContent>
    </Popover>
  )
}
