import { useMemo, useState } from "react"
import type { Catalog, EnchantmentAllocation, Loadout, Reference } from "@aov/community-contracts"
import { ChevronRight, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { cn } from "@aov/ui/lib/utils"
import { confirmAction } from "@/components/confirm-dialog"
import {
  MAIN_EMBLEM_TIER,
  TIER_NUMERALS,
  branchLabel,
  dropEnchantment,
  enchantmentBranches,
  enchantmentStatus,
  isSignalEmblem,
  lostEnchantments,
  mainBranch,
  pickEnchantment,
  pickSecondary,
  secondaryPlaces,
  type SecondaryPlace,
  signalPlace,
} from "../../model/loadout"
import {
  emblemSet,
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
  chosenTile,
  indexOfEntry,
  type Change,
} from "./loadout-fields"
import { SlotPicker } from "./slot-picker"
import { SuggestionStrip, SuggestionTile } from "./suggestion-strip"

type Value = Loadout<EnchantmentAllocation>

const withEntries = (loadout: Value, entries: EnchantmentAllocation[]): Value =>
  entries === loadout.entries ? loadout : { ...loadout, entries, status: enchantmentStatus(entries, loadout.status) }

/** An emblem as a choice: its picture beside its name in a list that is read, under it in a grid of many. */
function EmblemTile({
  emblem,
  pressed,
  stacked,
  onClick,
}: {
  emblem: Reference
  pressed: boolean
  stacked?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      data-enchantment={emblem.code}
      aria-pressed={pressed}
      title={emblem.name}
      onClick={onClick}
      className={cn(
        "flex min-w-0 items-center rounded-md text-xs leading-4 focus-visible:outline-2 focus-visible:outline-ring",
        stacked ? "flex-col gap-1 px-0.5 py-1.5 text-center" : "min-h-11 gap-2 px-1.5 text-left",
        pressed ? chosenTile : "hover:bg-muted",
      )}
    >
      <ReferenceIcon reference={emblem} name={emblem.name} size={stacked ? 32 : 28} round />
      <span className="line-clamp-2 min-w-0">{emblem.name}</span>
    </button>
  )
}

/**
 * The emblems of a player, in the five places the game shows them: the main branch with a pick on each of its three
 * tiers, and two secondary picks from the other branches. A place opens only the emblems that fit it, so no list of
 * pictures stands open; the main emblem of tier III, which a broadcast mostly shows alone, is the first place. Picks
 * that cannot stand together replace each other, so the set stays one the service accepts while it is being built.
 */
export function EnchantmentEditor({
  value,
  catalog,
  suggestions,
  inline = false,
  onChange,
}: {
  value: Value
  catalog: Catalog
  /** What the hero is likely to take, offered above the places. */
  suggestions?: PartSuggestions
  /** The choices of a place open as a sheet over the lower screen instead of beside it. */
  inline?: boolean
  onChange: Change<Value>
}) {
  const status = enchantmentStatus(value.entries, value.status)
  const hidden = status === "NOT_SHOWN"
  const pick = (emblem: Reference, main: boolean) =>
    onChange((loadout) => withEntries(loadout, pickEnchantment(loadout.entries, emblem, main)))
  /** Answers whether the emblem was recorded, which a refused change of the main branch does not. */
  const pickMain = async (emblem: Reference) => {
    // Another branch throws away what was recorded of the one before; one main emblem for another is a plain correction.
    const lost = lostEnchantments(value.entries, emblem)
    if (lost.length) {
      const to = branchLabel(emblem.branchCode)
      const accepted = await confirmAction({
        title: `Đổi nhánh chính sang ${to}?`,
        description: `${lost.length} phù hiệu đã ghi sẽ bị bỏ: ${lost.map(({ selection }) => selection.name || "chưa rõ tên").join(", ")}.`,
        confirmLabel: "Đổi nhánh chính",
      })
      if (!accepted) return false
    }
    pick(emblem, true)
    return true
  }
  const names = (entries: EnchantmentAllocation[]) =>
    entries.map(({ selection }) => selection.name || "chưa rõ tên").join(", ")
  /**
   * A secondary pick in the place named, or where its tier and branch put it, or one taken off. Picks that no longer
   * go with it, and the tier II of a tier I taken off, are thrown away, so that asks first; answers whether the change
   * was made.
   */
  const pickSide = async (emblem: Reference, place?: SecondaryPlace) => {
    const lost = lostEnchantments(value.entries, emblem, false, place)
    if (lost.length) {
      const { first, second } = secondaryPlaces(value.entries)
      const off = (
        place === undefined ? value.entries.filter((entry) => !entry.primary) : [place === 0 ? first : second]
      ).some((entry) => entry?.selection.id === emblem.id)
      const accepted = await confirmAction(
        off
          ? {
              title: `Bỏ ${emblem.name}?`,
              description: `Phụ II cùng nhánh cũng bị bỏ: ${names(lost)}.`,
              confirmLabel: "Bỏ cả hai",
            }
          : {
              title: `Ghi ${emblem.name} vào ô phụ?`,
              description: `Không đi cùng được nên sẽ bị bỏ: ${names(lost)}.`,
              confirmLabel: "Ghi và bỏ",
            },
      )
      if (!accepted) return false
    }
    onChange((loadout) =>
      withEntries(
        loadout,
        place === undefined
          ? pickEnchantment(loadout.entries, emblem, false)
          : pickSecondary(loadout.entries, emblem, place),
      ),
    )
    return true
  }
  /** Takes a recorded emblem off; a secondary tier I asks first when its tier II goes with it. */
  const remove = async (entry: EnchantmentAllocation) => {
    const kept = dropEnchantment(value.entries, entry)
    const lost = value.entries.filter((other) => other !== entry && !kept.includes(other))
    if (
      lost.length &&
      !(await confirmAction({
        title: `Bỏ ${entry.selection.name || "phù hiệu này"}?`,
        description: `Phụ II cùng nhánh cũng bị bỏ: ${names(lost)}.`,
        confirmLabel: "Bỏ cả hai",
      }))
    )
      return
    const same = (a: EnchantmentAllocation, b: EnchantmentAllocation) => a.primary === b.primary && a.tier === b.tier
    onChange((loadout) => {
      const found = loadout.entries[indexOfEntry(loadout.entries, entry, same)]
      return found ? withEntries(loadout, dropEnchantment(loadout.entries, found)) : loadout
    })
  }
  const toggleHidden = async () => {
    if (hidden) return onChange((loadout) => ({ ...loadout, status: "UNKNOWN" }))
    if (
      value.entries.length &&
      !(await confirmAction({
        title: "Đánh dấu nguồn không hiển thị phù hiệu?",
        description: `${value.entries.length} phù hiệu đã ghi của tuyển thủ này sẽ bị bỏ.`,
        confirmLabel: "Bỏ và đánh dấu",
      }))
    )
      return
    onChange((loadout) => ({ ...loadout, status: "NOT_SHOWN", entries: [] }))
  }
  const takeSet = async (entries: EnchantmentAllocation[]) => {
    if (
      value.entries.length &&
      !(await confirmAction({
        title: "Thay phù hiệu đã ghi bằng bộ gợi ý?",
        description: `${value.entries.length} phù hiệu đã ghi sẽ được thay bằng ${entries.length} ô của bộ gợi ý.`,
        confirmLabel: "Thay cả bộ",
      }))
    )
      return
    onChange((loadout) => withEntries(loadout, entries))
  }
  const parts = { value, catalog, onMain: (emblem: Reference) => void pickMain(emblem) }

  return (
    <section data-part="enchantments" className="space-y-2" aria-label="Phù hiệu">
      <header className="flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1">
        <LoadoutStatus status={status} progress={`${value.entries.length}/5`} />
        <span className="ml-auto">
          <HiddenToggle hidden={hidden} label="phù hiệu" onToggle={() => void toggleHidden()} />
        </span>
      </header>
      {!hidden && <CatalogSource catalog={catalog} kind="enchantments" what="phù hiệu" />}
      {!hidden && suggestions && (
        <EmblemSuggestions {...parts} suggestions={suggestions} onSet={(entries) => void takeSet(entries)} />
      )}
      {hidden ? (
        <p className="text-sm text-muted-foreground">
          Video không hiện phù hiệu của tuyển thủ này; không xem đây là chưa dùng phù hiệu.
        </p>
      ) : (
        <>
          <Places
            value={value}
            catalog={catalog}
            inline={inline}
            onMain={pickMain}
            onSecondary={pickSide}
            onRemove={(entry) => void remove(entry)}
          />
          <SignalEmblems {...parts} onPick={(emblem, main) => (main ? pick(emblem, true) : void pickSide(emblem))} />
        </>
      )}
      <NoteField
        label="Ghi chú phù hiệu"
        value={value.note ?? ""}
        onCommit={(note) => onChange((loadout) => ({ ...loadout, note }))}
      />
    </section>
  )
}

const chosen = (value: Value, emblem: Reference, main: boolean) =>
  value.entries.some((entry) => entry.selection.id === emblem.id && entry.primary === main)
const emblemsOf = (catalog: Catalog, branch: string, tier: number) =>
  catalog.enchantments.filter((entry) => entry.branchCode === branch && entry.tier === tier)

type PartsProps = { value: Value; catalog: Catalog; onMain: (emblem: Reference) => void }

/** The main emblem of tier III, branch by branch. */
function MainEmblems({ value, catalog, onMain }: PartsProps) {
  const branches = useMemo(() => enchantmentBranches(catalog.enchantments), [catalog.enchantments])
  return (
    <div className="@container space-y-1" role="group" aria-label="Phù hiệu chính cấp III">
      {branches.map((branch) => (
        <div key={branch} className="grid gap-x-2 @md:grid-cols-[112px_minmax(0,1fr)] @md:items-center">
          <span className="type-meta">{branchLabel(branch)}</span>
          <div className="grid grid-cols-3 gap-1">
            {emblemsOf(catalog, branch, MAIN_EMBLEM_TIER).map((emblem) => (
              <EmblemTile
                key={emblem.id}
                emblem={emblem}
                pressed={chosen(value, emblem, true)}
                onClick={() => onMain(emblem)}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/**
 * The main emblems the hero is likely to take, and the whole set most taken where the catalogue holds all of it. A
 * press of a main emblem records it as a press below would; the set replaces what is recorded, once asked.
 */
function EmblemSuggestions({
  value,
  catalog,
  suggestions,
  onMain,
  onSet,
}: PartsProps & { suggestions: PartSuggestions; onSet: (entries: EnchantmentAllocation[]) => void }) {
  const mains = suggested(
    suggestions.part,
    catalog.enchantments,
    3,
    (pick, emblem) => !!pick.primary && (pick.tier ?? emblem.tier) === MAIN_EMBLEM_TIER,
  )
  const set = firstCombo(suggestions.part, (combo) => emblemSet(combo, catalog.enchantments))
  if (!mains.length && !set) return null
  const slot = (entry: EnchantmentAllocation) => `${entry.selection.id}:${entry.primary}`
  const taken = !!set && sameEntries(value.entries, set.entries, slot)
  return (
    <SuggestionStrip
      label="phù hiệu"
      source={suggestions.source}
      action={
        set && (
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={taken}
            title={`Cả bộ: ${set.entries.map((entry) => entry.selection.name).join(", ")}`}
            onClick={() => onSet(set.entries)}
          >
            {taken ? "Đã ghi cả bộ" : `Cả bộ · ${takenTimes(set.combo.games)}`}
          </Button>
        )
      }
    >
      {mains.map(({ pick, reference }) => {
        const pressed = chosen(value, reference, true)
        return (
          <SuggestionTile
            key={reference.id}
            reference={reference}
            note={takenTimes(pick.games)}
            pressed={pressed}
            round
            onClick={() => {
              if (!pressed) onMain(reference)
            }}
          />
        )
      })}
    </SuggestionStrip>
  )
}

const SIGNAL_HINTS: Record<string, string> = {
  ACTIVE: "Nút kích hoạt trên màn hình",
  TALENT_UPGRADE: "Đổi hình phụ trợ",
}

const slotName = (primary: boolean, tier: number) => `${primary ? "Chính" : "Phụ"} ${TIER_NUMERALS[tier - 1] ?? tier}`

/**
 * Emblems a broadcast gives away without an emblem page: a button on screen or a changed spell. A press records the
 * emblem in the slot its branch decides, next to the main emblem; while no main emblem is recorded, the editor asks
 * whether it is a main or a secondary pick. A secondary tier II waits for the tier I of its branch.
 */
function SignalEmblems({
  value,
  catalog,
  onMain,
  onPick,
}: PartsProps & { onPick: (emblem: Reference, main: boolean) => void }) {
  const signals = useMemo(() => catalog.enchantments.filter(isSignalEmblem), [catalog.enchantments])
  if (!signals.length) return null
  return (
    <div className="space-y-1" role="group" aria-label="Lộ qua biểu tượng">
      <p className="type-label">Lộ qua biểu tượng</p>
      {signals.map((emblem) => {
        const entry = value.entries.find((current) => current.selection.id === emblem.id)
        const place = signalPlace(value.entries, emblem)
        const tier = emblem.tier ?? 1
        const record = (main: boolean) => (main && tier >= MAIN_EMBLEM_TIER ? onMain(emblem) : onPick(emblem, main))
        const sideRefused = !entry && pickEnchantment(value.entries, emblem, false) === value.entries
        const waits = place === "secondary" && sideRefused
        const tag = entry
          ? slotName(entry.primary, entry.tier)
          : waits
            ? "Cần Phụ I"
            : place && `→ ${slotName(place === "primary", tier)}`
        const face = (
          <>
            <ReferenceIcon reference={emblem} name={emblem.name} size={30} round />
            <span className="min-w-0 flex-1 leading-4">
              <span className="block truncate font-semibold">{emblem.name}</span>
              <span className="block truncate text-muted-foreground">{SIGNAL_HINTS[emblem.activation ?? ""]}</span>
            </span>
          </>
        )
        return (
          <div
            key={emblem.id}
            data-signal={emblem.code}
            className={cn(
              "flex min-h-11 items-center gap-2 rounded-md border px-1.5 text-xs",
              entry ? cn(chosenTile, "border-transparent") : "border-border",
            )}
          >
            {waits ? (
              <>
                {face}
                <span className="shrink-0 rounded-full border border-dashed px-2 py-0.5 text-xs text-muted-foreground">
                  {tag}
                </span>
              </>
            ) : tag ? (
              <button
                type="button"
                aria-pressed={!!entry}
                title={entry ? `Bỏ ${emblem.name}` : `Ghi ${emblem.name} vào ô ${tag.replace("→ ", "")}`}
                onClick={() => (entry ? onPick(emblem, entry.primary) : record(place === "primary"))}
                className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left focus-visible:outline-2 focus-visible:outline-ring"
              >
                {face}
                <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold">{tag}</span>
              </button>
            ) : (
              <>
                {face}
                <span className="flex shrink-0 gap-1" role="group" aria-label={`${emblem.name} ở ô nào`}>
                  {[true, false].map((main) => (
                    <Button
                      key={String(main)}
                      type="button"
                      size="xs"
                      variant="secondary"
                      disabled={!main && sideRefused}
                      title={
                        main
                          ? `Nhánh chính là ${branchLabel(emblem.branchCode)}`
                          : `Nhánh chính không phải ${branchLabel(emblem.branchCode)}`
                      }
                      onClick={() => record(main)}
                    >
                      {slotName(main, tier)}
                    </Button>
                  ))}
                </span>
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}

/** One of the five places: a main tier, or one of the two secondary places in their order. */
type Place = {
  key: string
  label: string
  primary: boolean
  tier: number | null
  entry?: EnchantmentAllocation
  /** What an empty place says when it cannot be opened yet. */
  waiting?: string
}

/**
 * What is recorded, place by place, as the game lays it out: the main branch from tier III down, then the two
 * secondary places. The first takes a tier I; the second opens once it is filled and takes the tier II of its branch or
 * a tier I of another. An entry recorded outside the five, as older data may hold, is listed after them to be taken
 * off.
 */
function Places({
  value,
  catalog,
  inline,
  onMain,
  onSecondary,
  onRemove,
}: {
  value: Value
  catalog: Catalog
  inline: boolean
  onMain: (emblem: Reference) => Promise<boolean>
  onSecondary: (emblem: Reference, place: SecondaryPlace) => Promise<boolean>
  onRemove: (entry: EnchantmentAllocation) => void
}) {
  const [open, setOpen] = useState<string | null>(null)
  const byId = useMemo(() => new Map(catalog.enchantments.map((entry) => [entry.id, entry])), [catalog.enchantments])
  const branches = useMemo(() => enchantmentBranches(catalog.enchantments), [catalog.enchantments])
  const main = mainBranch(value.entries)
  const primary = value.entries.filter((entry) => entry.primary)
  const { first, second } = secondaryPlaces(value.entries)
  const mains: Place[] = [3, 2, 1].map((tier) => ({
    key: `main-${tier}`,
    label: slotName(true, tier),
    primary: true,
    tier,
    entry: primary.find((entry) => entry.tier === tier),
  }))
  const sides: Place[] = [
    { key: "side-0", label: slotName(false, 1), primary: false, tier: 1, entry: first },
    { key: "side-1", label: slotName(false, 2), primary: false, tier: 2, entry: second, waiting: "Chọn Phụ I trước" },
  ]
  const placed = new Set([...mains, ...sides].map((place) => place.entry))
  const extra: Place[] = value.entries
    .filter((entry) => !placed.has(entry))
    .map((entry, at) => ({
      key: `extra-${at}`,
      label: `${slotName(entry.primary, entry.tier)} · sai luật`,
      primary: entry.primary,
      tier: entry.tier,
      entry,
    }))
  const close = () => setOpen(null)
  const others = branches.filter((code) => code !== main)

  /** What a place offers: tier III of every branch, a lower tier of the main branch, or the secondary picks. */
  const choices = (place: Place) => {
    if (place.tier === MAIN_EMBLEM_TIER)
      return (
        <MainEmblems
          value={value}
          catalog={catalog}
          onMain={(emblem) => void onMain(emblem).then((done) => done && close())}
        />
      )
    if (place.primary && place.tier)
      return (
        <TierEmblems
          value={value}
          catalog={catalog}
          branches={main ? [main] : branches}
          tier={place.tier}
          onPick={(emblem) => void onMain(emblem).then((done) => done && close())}
        />
      )
    // The first place takes a tier I of any branch but the main one; the second, what goes with the first: the tier II
    // of its branch or a tier I of another.
    const at: SecondaryPlace = place.tier === 2 ? 1 : 0
    const groups =
      at === 0
        ? others.map((branch) => ({ branch, tier: 1 }))
        : first
          ? [
              ...(first.branchCode ? [{ branch: first.branchCode, tier: 2 }] : []),
              ...others.filter((branch) => branch !== first.branchCode).map((branch) => ({ branch, tier: 1 })),
            ]
          : []
    return (
      <SecondaryEmblems
        catalog={catalog}
        groups={groups}
        chosenId={place.entry?.selection.id}
        onPick={(emblem) => void onSecondary(emblem, at).then((done) => done && close())}
      />
    )
  }
  const hint = (place: Place) =>
    place.tier === MAIN_EMBLEM_TIER
      ? "nhánh nào cũng được"
      : place.primary
        ? main
          ? branchLabel(main)
          : "nhánh chính theo phù hiệu chọn"
        : place.tier === 2
          ? "cấp II cùng nhánh, hoặc cấp I nhánh khác"
          : "cấp I, khác nhánh chính"

  const row = (place: Place, offered: boolean) => {
    const reference = byId.get(place.entry?.selection.id ?? "")
    const name = place.entry ? place.entry.selection.name || reference?.name || "Chưa rõ tên" : null
    const face = (
      <>
        {name ? (
          <ReferenceIcon reference={reference} name={name} size={28} round />
        ) : (
          <span
            className="grid size-7 shrink-0 place-items-center rounded-full border border-dashed text-muted-foreground"
            aria-hidden
          >
            ?
          </span>
        )}
        <span className="min-w-0 flex-1 leading-4">
          <span className="block text-muted-foreground">{place.label}</span>
          <span className={cn("block truncate", name && "font-semibold")} title={name ?? undefined}>
            {name ?? (offered ? "Chưa ghi" : (place.waiting ?? "Chưa ghi"))}
          </span>
        </span>
      </>
    )
    // A place that waits for another stands with the others, closed, and says what it waits for.
    const waiting = !offered && place.waiting
    const anchor = (
      <button
        type="button"
        data-place={place.key}
        disabled={!offered}
        aria-haspopup={offered ? "dialog" : undefined}
        aria-expanded={offered ? open === place.key : undefined}
        aria-label={`${place.label}: ${name ?? (waiting ? waiting.charAt(0).toLocaleLowerCase("vi") + waiting.slice(1) : "chưa ghi")}`}
        onClick={() => setOpen(place.key)}
        className={cn(
          "flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-md px-1 text-left text-xs focus-visible:outline-2 focus-visible:outline-ring",
          open === place.key ? chosenTile : offered ? "hover:bg-muted" : "cursor-not-allowed opacity-60",
        )}
      >
        {face}
        {offered && <ChevronRight size={14} className="shrink-0 text-muted-foreground" aria-hidden />}
      </button>
    )
    return (
      <li key={place.key} data-filled={!!place.entry || undefined} className="flex min-w-0 items-center gap-0.5">
        {offered ? (
          <SlotPicker
            label={`Ô ${place.label}`}
            hint={hint(place)}
            inline={inline}
            open={open === place.key}
            onClose={close}
            anchor={anchor}
          >
            {choices(place)}
          </SlotPicker>
        ) : place.waiting ? (
          anchor
        ) : (
          <span className="flex min-h-11 min-w-0 flex-1 items-center gap-2 px-1 text-xs">{face}</span>
        )}
        {place.entry && name && (
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            aria-label={`Bỏ ${name}`}
            onClick={() => onRemove(place.entry!)}
          >
            <X aria-hidden />
          </Button>
        )}
      </li>
    )
  }

  return (
    <div className="@container grid gap-2 @sm:grid-cols-2" role="group" aria-label="Phù hiệu đã ghi">
      <div className="min-w-0 rounded-lg border p-1.5">
        <p className="type-meta truncate px-1 pb-0.5">Nhánh chính{main ? ` · ${branchLabel(main)}` : ""}</p>
        <ul>{mains.map((place) => row(place, true))}</ul>
      </div>
      <div className="min-w-0 rounded-lg border p-1.5">
        <p className="type-meta px-1 pb-0.5">Nhánh phụ</p>
        <ul>
          {sides.map((place) => row(place, place.tier === 1 || !!first))}
          {extra.map((place) => row(place, false))}
        </ul>
      </div>
    </div>
  )
}

/** The emblems of one tier, branch by branch. */
function TierEmblems({
  value,
  catalog,
  branches,
  tier,
  onPick,
}: {
  value: Value
  catalog: Catalog
  branches: string[]
  tier: number
  onPick: (emblem: Reference) => void
}) {
  return (
    <div className="space-y-1">
      {branches.map((branch) => (
        <div key={branch}>
          {branches.length > 1 && <p className="type-meta px-1">{branchLabel(branch)}</p>}
          <div className="grid grid-cols-3 gap-1">
            {emblemsOf(catalog, branch, tier).map((emblem) => (
              <EmblemTile
                key={emblem.id}
                emblem={emblem}
                stacked
                pressed={chosen(value, emblem, true)}
                onClick={() => onPick(emblem)}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/**
 * The emblems a secondary place may hold, branch by branch: tier I of the branches other than the main one, and for
 * the second place the tier II of the first one's branch.
 */
function SecondaryEmblems({
  catalog,
  groups,
  chosenId,
  onPick,
}: {
  catalog: Catalog
  groups: { branch: string; tier: number }[]
  /** The emblem the place holds now; clicking it again takes it off. */
  chosenId?: string | null
  onPick: (emblem: Reference) => void
}) {
  return (
    <div className="space-y-2">
      {groups.map(({ branch, tier }) => (
        <div key={`${branch}-${tier}`} data-secondary-branch={branch} data-tier={tier}>
          <p className="type-meta px-1">
            {branchLabel(branch)} · Cấp {TIER_NUMERALS[tier - 1]}
          </p>
          <div className="grid grid-cols-3 gap-1">
            {emblemsOf(catalog, branch, tier).map((emblem) => (
              <EmblemTile
                key={emblem.id}
                emblem={emblem}
                stacked
                pressed={emblem.id === chosenId}
                onClick={() => onPick(emblem)}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
