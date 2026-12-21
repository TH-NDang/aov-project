import { useMemo, useState } from "react"
import type { ArcanaAllocation, Catalog, Loadout, Reference } from "@aov/community-contracts"
import { ChevronRight, Minus, Plus, X } from "lucide-react"
import { ArcanaMark } from "@aov/ui/components/arcana-mark"
import { Button } from "@aov/ui/components/button"
import { ARCANA_PAGE_SLOTS, ARCANA_PAGE_TIER } from "@aov/ui/lib/arcana-page"
import { arcanaSymbolGroups, arcanaSymbolLabel, arcanaSymbolRank } from "@aov/ui/lib/arcana-symbols"
import { cn } from "@aov/ui/lib/utils"
import { confirmAction } from "@/components/confirm-dialog"
import {
  ARCANA_COLORS,
  TIER_NUMERALS,
  arcanaLabel,
  arcanaStatus,
  isArcanaColor,
  offeredStones,
  pickArcana,
  stepArcana,
  stonesOf,
  type ArcanaColor,
} from "../../model/loadout"
import {
  arcanaPage,
  firstCombo,
  sameEntries,
  suggested,
  takenTimes,
  type PartSuggestions,
} from "../../model/suggestions"
import {
  CatalogSource,
  HiddenToggle,
  LoadoutStatus,
  NoteField,
  ReferenceIcon,
  RemovedMark,
  chosenTile,
  indexOfEntry,
  without,
  type Change,
} from "./loadout-fields"
import { ArcanaSum } from "./loadout-summary"
import { SlotPicker } from "./slot-picker"
import { SuggestionStrip, SuggestionTile } from "./suggestion-strip"

type Value = Loadout<ArcanaAllocation>

const withEntries = (loadout: Value, entries: ArcanaAllocation[]): Value =>
  entries === loadout.entries ? loadout : { ...loadout, entries, status: arcanaStatus(entries, loadout.status) }

const sameColor = (a: ArcanaAllocation, b: ArcanaAllocation) => a.color === b.color
const picked = "bg-[color-mix(in_oklch,var(--arcana)_16%,transparent)]"

/** Count, one stone more or less, and removal, beside the stone they act on. */
function StoneSteps({
  name,
  entry,
  full,
  onStep,
  onRemove,
}: {
  name: string
  entry: ArcanaAllocation
  full: boolean
  onStep: (delta: number) => void
  onRemove: () => void
}) {
  const control =
    "grid size-7 shrink-0 place-items-center rounded-md hover:bg-background/70 focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40"
  return (
    <>
      <button type="button" className={control} aria-label={`Bớt một viên ${name}`} onClick={() => onStep(-1)}>
        <Minus size={12} />
      </button>
      <span className="esp-num w-5 shrink-0 text-center text-xs font-semibold" aria-label={`${entry.count} viên`}>
        {entry.count}
      </span>
      <button
        type="button"
        className={control}
        aria-label={`Thêm một viên ${name}`}
        disabled={full}
        onClick={() => onStep(1)}
      >
        <Plus size={12} />
      </button>
      <button
        type="button"
        className={cn(control, "text-muted-foreground hover:text-foreground")}
        aria-label={`Bỏ ${name}`}
        onClick={onRemove}
      >
        <X size={12} />
      </button>
    </>
  )
}

/**
 * One colour of the page: how many of its ten stones are recorded and which, each with its count. The colour itself
 * opens the stones of tier III it may hold, so their pictures are only laid out once asked for. A full colour offers
 * nothing new (`offeredStones`): it opens nothing, and its stones are stepped down or taken off where they are listed.
 */
function ColorRow({
  color,
  label,
  value,
  options,
  byId,
  inline,
  open,
  onOpen,
  onClose,
  onChange,
}: {
  color: ArcanaColor
  label: string
  value: Value
  options: Reference[]
  byId: Map<string, Reference>
  inline: boolean
  open: boolean
  onOpen: () => void
  onClose: () => void
  onChange: Change<Value>
}) {
  const total = stonesOf(value.entries, color)
  const chosen = value.entries.filter((entry) => entry.color === color)
  const full = total >= ARCANA_PAGE_SLOTS
  // Stones of a lower tier recorded before tier III became the only choice, or typed by hand, are not among the
  // choices; they stay listed apart so they can still be seen and removed.
  // Stones that look alike sit together, as in the picker.
  const look = (entry: ArcanaAllocation) => arcanaSymbolRank(color, byId.get(entry.selection.id ?? "")?.statKeys)
  const offered = chosen
    .filter((entry) => options.some((stone) => stone.id === entry.selection.id))
    .sort((a, b) => look(a) - look(b))
  const elsewhere = chosen.filter((entry) => !offered.includes(entry))
  const line = (entry: ArcanaAllocation, index: number, lower: boolean) => {
    const reference = byId.get(entry.selection.id ?? "")
    const name = arcanaLabel(entry.selection.name ?? reference?.name)
    return (
      <li
        key={entry.selection.id ?? `${entry.selection.name}-${index}`}
        className={cn("flex h-10 items-center gap-0.5 rounded-md pr-0.5 pl-1.5", picked)}
      >
        <ReferenceIcon reference={reference} name={name} size={24} />
        <span className="min-w-0 flex-1 truncate pl-1.5 text-xs font-semibold" title={entry.selection.name ?? name}>
          {name}
          {lower && reference?.tier ? (
            <span className="font-normal text-muted-foreground"> (cấp {TIER_NUMERALS[reference.tier - 1]})</span>
          ) : null}
        </span>
        <StoneSteps
          name={name}
          entry={entry}
          full={full}
          onStep={(delta) =>
            onChange((loadout) =>
              withEntries(loadout, stepArcana(loadout.entries, indexOfEntry(loadout.entries, entry, sameColor), delta)),
            )
          }
          onRemove={() =>
            onChange((loadout) =>
              withEntries(loadout, without(loadout.entries, indexOfEntry(loadout.entries, entry, sameColor))),
            )
          }
        />
      </li>
    )
  }

  const meter = (
    <>
      <ArcanaMark color={color} className="size-5 shrink-0" />
      <span className="type-label">{label}</span>
      <span
        className="h-1 min-w-0 flex-1 rounded-full bg-muted"
        style={{
          backgroundImage: `linear-gradient(90deg, var(--arcana) ${(total / ARCANA_PAGE_SLOTS) * 100}%, transparent 0)`,
        }}
        aria-hidden="true"
      />
      <span className={cn("esp-num", full ? "font-semibold" : "text-muted-foreground")}>
        {total}/{ARCANA_PAGE_SLOTS}
      </span>
    </>
  )
  const anchor = (
    <button
      type="button"
      data-color={color}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label={`${label}: ${total} trên ${ARCANA_PAGE_SLOTS} viên`}
      onClick={onOpen}
      className={cn(
        "flex h-9 w-full items-center gap-2 rounded-md px-1.5 text-left text-xs focus-visible:outline-2 focus-visible:outline-ring",
        open ? chosenTile : "hover:bg-muted",
      )}
    >
      {meter}
      <ChevronRight size={14} className="shrink-0 text-muted-foreground" aria-hidden />
    </button>
  )

  const groups = arcanaSymbolGroups(color, offeredStones(value.entries, color, options), (stone) => stone.statKeys)
  const tile = (stone: Reference) => {
    const entry = chosen.find((candidate) => candidate.selection.id === stone.id)
    const name = arcanaLabel(stone.name)
    return (
      <button
        key={stone.id}
        type="button"
        data-stone={stone.code}
        aria-pressed={!!entry}
        title={entry ? stone.name : `${stone.name}: lấy hết số viên còn trống của màu này`}
        onClick={() => {
          onChange((loadout) => withEntries(loadout, pickArcana(loadout.entries, stone)))
          onClose()
        }}
        className={cn(
          "flex min-h-11 min-w-0 items-center gap-2 rounded-md px-1.5 text-left text-xs leading-4 focus-visible:outline-2 focus-visible:outline-ring",
          entry ? chosenTile : "hover:bg-muted",
        )}
      >
        <ReferenceIcon reference={stone} name={name} size={28} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="line-clamp-2 min-w-0">{name}</span>
          <RemovedMark reference={stone} />
        </span>
        {entry && <span className="esp-num shrink-0 font-semibold">×{entry.count}</span>}
      </button>
    )
  }

  return (
    <li data-arcana={color} data-full={full || undefined} className="min-w-0 rounded-lg border p-1">
      {full ? (
        <p
          className="flex h-9 w-full items-center gap-2 px-1.5 text-xs"
          aria-label={`${label}: đủ ${ARCANA_PAGE_SLOTS} viên`}
        >
          {meter}
        </p>
      ) : (
        <SlotPicker
          label={`Ngọc ${label}`}
          hint={`${total}/${ARCANA_PAGE_SLOTS} viên, ngọc cấp III`}
          inline={inline}
          open={open}
          onClose={onClose}
          anchor={anchor}
        >
          {/* Stones that look alike sit together, under the stats they share, once the catalogue says what each gives. */}
          <div className="grid gap-1.5" role="group" aria-label={`Chọn ngọc ${label}`}>
            {groups.map((group) => (
              <div key={group.symbol ?? "other"} className="grid gap-1">
                {groups.length > 1 && (
                  <p className="flex items-center gap-1.5 px-1.5 pt-0.5 text-xs leading-4 font-medium text-muted-foreground">
                    {group.symbol && <ArcanaMark color={color} symbol={group.symbol} className="size-4 shrink-0" />}
                    {group.symbol ? arcanaSymbolLabel(color, group.symbol, "vi") : "Chưa rõ chỉ số"}
                  </p>
                )}
                <div className="grid grid-cols-2 gap-1">{group.entries.map(tile)}</div>
              </div>
            ))}
          </div>
          {!options.length && (
            <p className="px-1.5 py-2 text-xs text-muted-foreground">Danh mục chưa có ngọc cấp III màu này.</p>
          )}
        </SlotPicker>
      )}
      {offered.length > 0 && <ul className="space-y-0.5">{offered.map((entry, at) => line(entry, at, false))}</ul>}
      {elsewhere.length > 0 && (
        <ul className="space-y-0.5" aria-label={`Ngọc ${label} đã ghi ngoài cấp III`}>
          {elsewhere.map((entry, at) => line(entry, at, true))}
        </ul>
      )}
    </li>
  )
}

/** Stones suggested of one colour, at most. */
const SUGGESTED_PER_COLOR = 2

/**
 * The stones of tier III the hero is likely to take, two of each colour at most, and the whole page most taken where the
 * catalogue holds all of it. A press of a stone fills its colour as a press below would; the page replaces what is
 * recorded, once asked.
 */
function ArcanaSuggestions({
  value,
  catalog,
  suggestions,
  onChange,
}: {
  value: Value
  catalog: Catalog
  suggestions: PartSuggestions
  onChange: Change<Value>
}) {
  const stones = useMemo(() => catalog.arcana.filter((stone) => stone.tier === ARCANA_PAGE_TIER), [catalog.arcana])
  const found = suggested(suggestions.part, stones, stones.length)
  // A full colour offers nothing new, here as in its picker.
  const picks = ARCANA_COLORS.flatMap((color) => {
    const offered = new Set(offeredStones(value.entries, color.code, stones).map((stone) => stone.id))
    return found
      .filter(({ reference }) => reference.color === color.code && offered.has(reference.id))
      .slice(0, SUGGESTED_PER_COLOR)
  })
  const page = firstCombo(suggestions.part, (combo) => arcanaPage(combo, stones))
  if (!picks.length && !page) return null
  const stone = (entry: ArcanaAllocation) => `${entry.selection.id}:${entry.count}`
  const taken = !!page && sameEntries(value.entries, page.entries, stone)
  const takePage = async (entries: ArcanaAllocation[]) => {
    if (
      value.entries.length &&
      !(await confirmAction({
        title: "Thay bảng ngọc đã ghi bằng bảng gợi ý?",
        description: `${value.entries.length} loại ngọc đã ghi sẽ được thay bằng bảng gợi ý.`,
        confirmLabel: "Thay cả bảng",
      }))
    )
      return
    onChange((loadout) => withEntries(loadout, entries))
  }
  return (
    <SuggestionStrip
      label="bảng ngọc"
      source={suggestions.source}
      action={
        page && (
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={taken}
            title={`Cả bảng: ${page.entries.map((entry) => `${arcanaLabel(entry.selection.name)} ×${entry.count}`).join(", ")}`}
            onClick={() => void takePage(page.entries)}
          >
            {taken ? "Đã ghi cả bảng" : `Cả bảng (${takenTimes(page.combo.games)})`}
          </Button>
        )
      }
    >
      {picks.map(({ pick, reference }) => (
        <SuggestionTile
          key={reference.id}
          reference={reference}
          name={arcanaLabel(reference.name)}
          note={takenTimes(pick.games)}
          pressed={value.entries.some((entry) => entry.selection.id === reference.id)}
          onClick={() => onChange((loadout) => withEntries(loadout, pickArcana(loadout.entries, reference)))}
        />
      ))}
    </SuggestionStrip>
  )
}

/**
 * The arcana page, colour by colour, with what each holds. A colour opens its stones, each carrying its picture and the
 * stat a broadcast prints; one press fills the colour, so the common page (one kind per colour) takes six presses, or
 * one where a whole page is suggested.
 */
export function ArcanaEditor({
  value,
  catalog,
  suggestions,
  inline = false,
  onChange,
}: {
  value: Value
  catalog: Catalog
  /** What the hero is likely to take, offered above the colours. */
  suggestions?: PartSuggestions
  /** The stones of a colour open as a sheet over the lower screen instead of beside it. */
  inline?: boolean
  onChange: Change<Value>
}) {
  const [open, setOpen] = useState<ArcanaColor | null>(null)
  const byId = useMemo(() => new Map(catalog.arcana.map((stone) => [stone.id, stone])), [catalog.arcana])
  const status = arcanaStatus(value.entries, value.status)
  const hidden = status === "NOT_SHOWN"
  const total = value.entries.reduce((sum, entry) => sum + entry.count, 0)
  const uncoloured = value.entries.filter((entry) => !isArcanaColor(entry.color))
  const toggleHidden = async () => {
    if (hidden) return onChange((loadout) => ({ ...loadout, status: "UNKNOWN" }))
    if (
      value.entries.length &&
      !(await confirmAction({
        title: "Đánh dấu nguồn không hiển thị bảng ngọc?",
        description: `${value.entries.length} loại ngọc đã ghi của tuyển thủ này sẽ bị bỏ.`,
        confirmLabel: "Bỏ và đánh dấu",
      }))
    )
      return
    onChange((loadout) => ({ ...loadout, status: "NOT_SHOWN", entries: [] }))
  }

  return (
    <section data-part="arcana" className="space-y-2" aria-label="Bảng ngọc">
      <header className="flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1">
        <LoadoutStatus status={status} progress={`${total}/${ARCANA_PAGE_SLOTS * ARCANA_COLORS.length}`} />
        <span className="ml-auto">
          <HiddenToggle hidden={hidden} label="bảng ngọc" onToggle={() => void toggleHidden()} />
        </span>
      </header>
      {!hidden && <CatalogSource catalog={catalog} kind="arcana" what="ngọc" />}
      {!hidden && suggestions && (
        <ArcanaSuggestions value={value} catalog={catalog} suggestions={suggestions} onChange={onChange} />
      )}
      {hidden ? (
        <p className="text-sm text-muted-foreground">
          Video không hiện bảng ngọc của tuyển thủ này; không xem đây là bảng trống.
        </p>
      ) : (
        <>
          <ul className="space-y-1.5" aria-label="Màu ngọc">
            {ARCANA_COLORS.map((color) => (
              <ColorRow
                key={color.code}
                color={color.code}
                label={color.label}
                value={value}
                byId={byId}
                options={catalog.arcana.filter(
                  (stone) => stone.color === color.code && stone.tier === ARCANA_PAGE_TIER,
                )}
                inline={inline}
                open={open === color.code}
                onOpen={() => setOpen(color.code)}
                onClose={() => setOpen(null)}
                onChange={onChange}
              />
            ))}
          </ul>
          <ArcanaSum
            stones={value.entries.map((entry) => {
              const stone = entry.selection.id ? byId.get(entry.selection.id) : undefined
              return {
                id: entry.selection.id,
                count: entry.count,
                tier: stone?.tier,
                stats: stone?.stats?.map(({ key, value, unit }) => ({ key, value, unit: unit ?? null })),
              }
            })}
            className="border-t pt-2"
          />
          {uncoloured.length > 0 && (
            <ul className="space-y-1 border-t pt-2" aria-label="Ngọc chưa rõ màu">
              {uncoloured.map((entry, index) => (
                <li key={index} className="flex items-center gap-2 text-xs">
                  <span className="min-w-0 flex-1 truncate">
                    {entry.selection.name || "Loại ngọc chưa rõ"} ×{entry.count}, chưa rõ màu
                  </span>
                  <button
                    type="button"
                    className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                    aria-label={`Bỏ ${entry.selection.name || "loại ngọc chưa rõ"}`}
                    onClick={() =>
                      onChange((loadout) =>
                        withEntries(loadout, without(loadout.entries, indexOfEntry(loadout.entries, entry, sameColor))),
                      )
                    }
                  >
                    <X size={12} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <NoteField
        label="Ghi chú bảng ngọc"
        value={value.note ?? ""}
        onCommit={(note) => onChange((loadout) => ({ ...loadout, note }))}
      />
    </section>
  )
}
