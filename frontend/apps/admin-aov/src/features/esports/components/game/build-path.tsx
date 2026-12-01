import { useContext, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react"
import type { BuildRole, BuildStep, Selection } from "@aov/community-contracts"
import { Plus, TriangleAlert } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Popover, PopoverAnchor, PopoverBoundary, PopoverContent, PopoverTrigger } from "@aov/ui/components/popover"
import { cn } from "@aov/ui/lib/utils"
import { formatClock } from "@/lib/clock"
import {
  BUILD_REFUSALS,
  MAX_HELD,
  MAX_STEPS,
  fates,
  itemKey,
  itemName,
  sellable,
  type BuildRefusal,
  type ItemIndex,
  type SeenItem,
} from "../../model/build"
import { ItemButton, ItemIcon, ItemMarks, stepLabel } from "./build-item"
import { FATE_WORDS, RolePill, StepNotes } from "./build-step-line"
import { ItemPicker, type ItemMark } from "./item-picker"
import type { ShopTab } from "../../model/item-shop"
import { takenTimes, type Suggested } from "../../model/suggestions"
import { SuggestionStrip, SuggestionTile } from "./suggestion-strip"

/** What can be open in the path: the catalogue, or the menu of an item. */
export type OpenPart = "catalogue" | `item:${string}`

/** A sheet pulled down this far is let go of. */
const LET_GO = 64

/**
 * The catalogue of a small screen: a sheet over what is left under the video, which stays in sight. A press of its
 * handle, a pull down or Escape closes it.
 */
function CatalogueSheet({
  label,
  heading,
  onClose,
  children,
}: {
  label: string
  /** At the end of the sheet's title line. */
  heading?: ReactNode
  onClose: () => void
  children: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const room = useContext(PopoverBoundary)
  const [top, setTop] = useState(0)
  // Where a pull of the handle started, and whether it moved the sheet, which its click then does not close.
  const pull = useRef<{ y: number; by: number } | null>(null)
  const pulled = useRef(false)
  useLayoutEffect(() => {
    const place = () => {
      // Under the video, but never so low that the sheet holds less than half of the screen.
      const under = room?.getBoundingClientRect().top ?? 0
      setTop(Math.round(Math.min(Math.max(under, 48), window.innerHeight * 0.5)))
    }
    place()
    window.addEventListener("resize", place)
    return () => window.removeEventListener("resize", place)
  }, [room])
  const move = (by: number) => {
    if (box.current) box.current.style.transform = by ? `translateY(${by}px)` : ""
  }
  const hold = (event: PointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture?.(event.pointerId)
    pull.current = { y: event.clientY, by: 0 }
  }
  const drag = (event: PointerEvent<HTMLButtonElement>) => {
    if (!pull.current) return
    pull.current.by = Math.max(0, event.clientY - pull.current.y)
    move(pull.current.by)
  }
  const release = () => {
    const by = pull.current?.by ?? 0
    pull.current = null
    pulled.current = by > 4
    if (by > LET_GO) return onClose()
    move(0)
  }
  return (
    <div
      ref={box}
      role="group"
      aria-label={label}
      data-sheet
      style={{ top }}
      className="fixed inset-x-0 bottom-0 z-40 flex flex-col overflow-hidden rounded-t-2xl border-t bg-popover shadow-[0_-12px_32px_rgb(0_0_0/0.35)]"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented) return
        event.stopPropagation()
        onClose()
      }}
    >
      <button
        type="button"
        aria-label="Đóng danh mục"
        className="flex h-6 w-full shrink-0 touch-none items-center justify-center"
        onPointerDown={hold}
        onPointerMove={drag}
        onPointerUp={release}
        onPointerCancel={release}
        onClick={() => {
          if (pulled.current) pulled.current = false
          else onClose()
        }}
      >
        <span className="h-1 w-10 rounded-full bg-muted-foreground/40" aria-hidden="true" />
      </button>
      <div className="flex min-h-7 shrink-0 items-center gap-2 px-3 pb-1">
        <span className="text-sm font-semibold">{label}</span>
        {heading}
      </div>
      {children}
    </div>
  )
}

/** Focus moves into an opened menu without choosing a control, so Tab starts at its first one. */
const focusInside = (event: Event) => {
  event.preventDefault()
  ;(event.currentTarget as HTMLElement | null)?.focus()
}

/**
 * The items in the order they were bought, each with what became of it, the second it was had and what it was bought
 * for; the last line adds one. With six held already, an item asks which one was sold for it.
 */
export function BuildPath({
  steps,
  index,
  problems,
  seen,
  now,
  heading,
  inline = false,
  shop,
  suggestions,
  open,
  onOpen,
  onClose,
  onPick,
  onRole,
  menu,
}: {
  steps: BuildStep[]
  index: ItemIndex
  problems: Set<BuildStep>
  seen: SeenItem[]
  /** The game second a new item is given, when one is. */
  now: number | null
  /** At the end of the heading's line. */
  heading?: ReactNode
  /** The catalogue opens as a sheet under the video: a small screen has no room beside the path but over the picture. */
  inline?: boolean
  /** The groups of the shop the catalogue is browsed by, and the one it opens on for this player. */
  shop?: { tabs: ShopTab[]; start: string | null }
  /** Finished items the hero is likely to take that the path does not hold yet, and where they come from. */
  suggestions?: { source: string; items: Suggested[] }
  open: OpenPart | null
  onOpen: (part: OpenPart) => void
  /** Closes the part if it is the open one; another may have been opened over it meanwhile. */
  onClose: (part: OpenPart) => void
  /** Answers why the item was not taken, if it was not. */
  onPick: (item: Selection, seenAt: number | null, replaces?: Selection[]) => BuildRefusal | null
  onRole: (step: BuildStep, role: BuildRole) => void
  menu: (step: BuildStep) => ReactNode
}) {
  const [refusal, setRefusal] = useState<BuildRefusal | null>(null)
  // An item that found six slots held, waiting for the one sold for it.
  const [pending, setPending] = useState<{ item: Selection; seenAt: number | null } | null>(null)
  // The group last browsed for this player; from one opening of the catalogue to the next.
  const [tab, setTab] = useState<string | null>(null)
  const shown = shop?.tabs.some((entry) => entry.code === tab) ? tab : (shop?.start ?? null)
  const root = useRef<HTMLElement>(null)
  const pressedElsewhere = useRef(false)
  const fate = useMemo(() => fates(steps, index), [steps, index])
  const held = fate.filter((entry) => entry === "HELD").length
  const full = steps.length >= MAX_STEPS
  const marks = useMemo(
    () =>
      new Map<string, ItemMark>(
        steps.map((step, at) => [itemKey(step.item, index), { label: FATE_WORDS[fate[at]!], here: true }]),
      ),
    [steps, index, fate],
  )

  const toggle = (part: OpenPart) => (next: boolean) => (next ? onOpen(part) : onClose(part))
  const browse = () => {
    setRefusal(null)
    setPending(null)
    onOpen("catalogue")
  }
  const pick = (item: Selection, seenAt: number | null, replaces?: Selection[]) => {
    const reason = onPick(item, seenAt, replaces)
    if (reason === "HELD" && !replaces) {
      setRefusal(null)
      setPending({ item, seenAt })
      return
    }
    setRefusal(reason)
    if (!reason) setPending(null)
  }
  // A suggestion is added at once; one that is refused opens the catalogue, which says why or asks what it replaces.
  const takeSuggested = (item: Selection) => {
    const reason = onPick(item, null)
    if (!reason) return
    setRefusal(reason === "HELD" ? null : reason)
    setPending(reason === "HELD" ? { item, seenAt: null } : null)
    onOpen("catalogue")
  }
  const focusAdd = () => root.current?.querySelector<HTMLElement>("[data-add]")?.focus()
  const shut = () => {
    setPending(null)
    onClose("catalogue")
    focusAdd()
  }

  const row = (step: BuildStep, at: number) => {
    const key = itemKey(step.item, index)
    const name = itemName(step.item, index)
    // A list written elsewhere may name an item twice; each still has a menu of its own.
    const repeated = steps.findIndex((entry) => itemKey(entry.item, index) === key) < at
    const part: OpenPart = `item:${repeated ? `${key}-${at}` : key}`
    const gone = fate[at] !== "HELD"
    return (
      <li key={part} className="flex min-w-0 items-center gap-1.5">
        <span className="esp-num type-meta w-5 shrink-0 text-right">{at + 1}</span>
        <Popover open={open === part} onOpenChange={toggle(part)}>
          <PopoverTrigger asChild>
            <button
              type="button"
              data-item={key}
              title={stepLabel(step, index)}
              aria-label={`Món ${at + 1}: ${stepLabel(step, index)}${problems.has(step) ? ", cần sửa" : ""}`}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1.5 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring data-[state=open]:bg-muted"
            >
              <span className="relative inline-flex">
                <ItemIcon item={step.item} index={index} size={40} className={cn(gone && "opacity-60")} />
                <ItemMarks item={step.item} index={index} protective={step.role === "PROTECTIVE"} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1 text-sm font-semibold">
                  <span className="truncate">{name}</span>
                  {problems.has(step) && (
                    <TriangleAlert size={14} className="shrink-0 text-(--aov-warning)" aria-hidden="true" />
                  )}
                </span>
                <StepNotes steps={steps} at={at} fate={fate[at]!} index={index} />
              </span>
              {step.atSeconds != null && (
                <span className="esp-num shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-xs">
                  {formatClock(step.atSeconds)}
                </span>
              )}
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            collisionPadding={12}
            aria-label={name}
            className="max-h-(--radix-popover-content-available-height) w-[min(22rem,var(--radix-popover-content-available-width))] overflow-y-auto p-0"
            onOpenAutoFocus={focusInside}
            // Keys pressed in the menu are the menu's; the page would play the video or seek with them.
            onKeyDown={(event) => event.stopPropagation()}
          >
            {menu(step)}
          </PopoverContent>
        </Popover>
        {/* An item that went into another is part of that one; what it was bought for is that one's. */}
        {fate[at] === "UPGRADED" ? (
          <span className="w-20 shrink-0" />
        ) : (
          <RolePill role={step.role} name={name} onChange={(role) => onRole(step, role)} />
        )}
      </li>
    )
  }

  const add = (
    <button
      type="button"
      aria-haspopup="dialog"
      data-add
      disabled={full}
      title={full ? BUILD_REFUSALS.STEPS : "Thêm món theo thứ tự lên"}
      onClick={browse}
      className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-dashed text-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40"
    >
      <Plus size={16} aria-hidden="true" /> Thêm món
      {now != null && <span className="esp-num">· {formatClock(now)}</span>}
    </button>
  )
  const chooser = pending && (
    <div className="space-y-2 overflow-y-auto p-3" role="group" aria-label="Món bán để lấy">
      <p className="text-sm font-semibold">
        Đủ {MAX_HELD} ô. {itemName(pending.item, index)} thay món nào?
      </p>
      <div className="grid grid-cols-4 gap-1">
        {sellable(steps, pending.seenAt ?? now, index).map((step) => (
          <ItemButton
            key={itemKey(step.item, index)}
            item={step.item}
            index={index}
            onClick={() => pick(pending.item, pending.seenAt, [step.item])}
          />
        ))}
      </div>
      {refusal && (
        <p role="alert" className="text-xs text-destructive">
          {BUILD_REFUSALS[refusal]}
        </p>
      )}
      <div className="flex justify-end gap-1">
        <Button type="button" size="xs" variant="ghost" onClick={() => setPending(null)}>
          Chọn món khác
        </Button>
      </div>
    </div>
  )
  const picker = chooser || (
    <ItemPicker
      label="Thêm món"
      index={index}
      status={`Cuối ván ${held}/${MAX_HELD}`}
      marks={marks}
      seen={seen}
      suggested={suggestions?.items}
      shop={shop && shown != null ? { tabs: shop.tabs, tab: shown, onTab: setTab } : null}
      message={refusal && BUILD_REFUSALS[refusal]}
      onPick={(item, seenAt) => pick(item, seenAt)}
    />
  )

  return (
    <section ref={root} className="min-w-0 space-y-2" aria-label="Lộ trình lên đồ" data-path>
      <header className="flex min-h-6 flex-wrap items-center gap-x-2 gap-y-1">
        <h4 className="text-sm font-semibold">Lộ trình lên đồ</h4>
        {steps.length > 0 && <span className="esp-num type-meta">{steps.length}</span>}
        {/* The sheet of the catalogue lies over this line and takes what ends it along. */}
        {!(inline && open === "catalogue") && heading}
      </header>
      <ol className="space-y-0.5">{steps.map(row)}</ol>
      {suggestions && suggestions.items.length > 0 && !full && (
        <SuggestionStrip label="trang bị" source={suggestions.source}>
          {suggestions.items.map(({ pick, reference }) => (
            <SuggestionTile
              key={reference.id}
              reference={reference}
              note={takenTimes(pick.games)}
              pressed={false}
              onClick={() => takeSuggested({ id: reference.id, name: reference.name })}
            />
          ))}
        </SuggestionStrip>
      )}
      {inline ? (
        <>
          {add}
          {open === "catalogue" && (
            <CatalogueSheet label="Thêm món" heading={heading} onClose={shut}>
              {picker}
            </CatalogueSheet>
          )}
        </>
      ) : (
        <Popover open={open === "catalogue"} onOpenChange={toggle("catalogue")}>
          <PopoverAnchor asChild>{add}</PopoverAnchor>
          <PopoverContent
            align="start"
            collisionPadding={12}
            aria-label="Thêm món"
            className="max-h-[min(28rem,var(--radix-popover-content-available-height))] w-(--radix-popover-content-available-width) overflow-hidden p-0"
            onOpenAutoFocus={(event) => event.preventDefault()}
            onEscapeKeyDown={(event) => {
              // Escape in the search of a shop goes back to its groups; the catalogue stays open.
              if (event.target instanceof Element && event.target.closest("[data-leaves-search]"))
                event.preventDefault()
            }}
            onInteractOutside={(event) => {
              // What asks for the time of the video belongs to adding, so pressing it keeps the catalogue open.
              if (event.target instanceof Element && event.target.closest("[data-keep-catalogue]")) {
                event.preventDefault()
                return
              }
              pressedElsewhere.current = true
            }}
            onCloseAutoFocus={(event) => {
              // Back to the line that adds, unless something else was pressed.
              event.preventDefault()
              if (!pressedElsewhere.current) focusAdd()
              pressedElsewhere.current = false
              setPending(null)
            }}
          >
            {picker}
          </PopoverContent>
        </Popover>
      )}
    </section>
  )
}
