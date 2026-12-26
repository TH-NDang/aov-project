import { changeKindLabel } from "@aov/ui/lib/change-kinds"
import { useState, type CSSProperties, type ReactNode } from "react"
import { Link } from "react-router"
import { ChangeKind } from "../../components/change-list"
import { ChangeKindMark } from "../../components/change-tag"
import { WikiImage } from "../../components/wiki-image"
import { NewMark } from "../../components/wiki-marks"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { itemChangeLines, type ItemChangeLine } from "../../lib/item-change-lines"
import { armoryGroups, armoryShelves, keepsArmoryEntry, type ArmoryFilter } from "../../lib/patch-armory"
import { inRuns } from "../../lib/patch-order"
import type { PatchEntryPart, PatchPlace } from "../../lib/patch-address"
import type { ShopPlace } from "../../lib/patch-shop"
import { shopRole } from "../../lib/shop-roles"
import type { PatchChangeRow } from "../../lib/updates-api"
import { ArmoryGroupMark } from "./armory-group-mark"
import { TileRail } from "./group-rail"
import { PlaceShareLink } from "./patch-place-link"
import { PatchPanel } from "./patch-panel"
import { PatchShopMap, type ShopMapGroup } from "./patch-shop-map"
import { usePatchPlaces, useShownWhenNamed } from "./use-patch-place"
import type { ArmoryGroup } from "./use-armory-groups"
import { useGridColumns } from "./use-grid-columns"
import { useTierName } from "./use-tier-name"
import "./patch-armory.css"

/** An armory entry a patch changed, with its picture, its page, its group and its place on the page. */
export interface ArmoryEntry {
  id: string
  spot: PatchPlace
  name: string
  kind?: string | null
  image?: string
  page?: string | null
  /** The code of its group: an item's shop group, an enchantment's branch or an arcana's colour. */
  category?: string | null
  tier?: number | null
  /** Its place among those of its group and tier. */
  seat?: number | null
  /** What it does in the game as the patch leaves it, for one that is new or whose note gives no figures. */
  effect?: string
  /** Where the patch's shop sells a new item, when that is recorded. */
  place?: ShopPlace | null
  row: PatchChangeRow
}

/** How many entries a section holds before its filter chips are worth showing. */
const FILTER_FROM = 8
/** This many entries or fewer are shown large, each with what it does, instead of on shelves. */
const FEW = 4

const MINUS = "−"

/** What the new entries of each part are called. */
const NEW_ENTRIES: Record<PatchEntryPart, readonly [string, string]> = {
  hero: ["Tướng mới", "New"],
  item: ["Món mới", "New"],
  enchantment: ["Phù hiệu mới", "New"],
  arcana: ["Ngọc mới", "New"],
  spell: ["Phụ trợ mới", "New"],
}

type ChipLine = Extract<ItemChangeLine, { kind: "stat" | "gain" | "loss" }>
type WordLine = Exclude<ItemChangeLine, ChipLine>
const CHIPS = new Set<ItemChangeLine["kind"]>(["stat", "gain", "loss"])

function Art({ entry, large = false }: { entry: ArmoryEntry; large?: boolean }) {
  const art = entry.image ? <WikiImage frameWidth={large ? 128 : 64} src={entry.image} alt="" /> : <span>?</span>
  return entry.page ? (
    // The name is the link readers and screen readers use; the picture is a second way to press it.
    <Link
      to={entry.page}
      className="wiki-armory-art"
      tabIndex={-1}
      aria-hidden="true"
      data-blank={!entry.image || undefined}
    >
      {art}
    </Link>
  ) : (
    <span className="wiki-armory-art" aria-hidden="true" data-blank={!entry.image || undefined}>
      {art}
    </span>
  )
}

function Name({ entry }: { entry: ArmoryEntry }) {
  return entry.page ? <Link to={entry.page}>{entry.name}</Link> : <>{entry.name}</>
}

/** The role that finds a new item, when only one does, and its column and row counted from one as a reader counts. */
function PlaceWords({ place }: { place?: ShopPlace | null }) {
  const text = useWikiText()
  if (!place || place.column === null || place.row === null) return null
  const [column, row] = [place.column + 1, place.row + 1]
  const role = shopRole(place.variant)
  return (
    <>
      {role && <span>{text(`Tướng ${role.label.toLowerCase()}`, `${role.english} heroes`)}</span>}
      <span>{text(`Cột ${column}, hàng ${row}`, `Column ${column}, row ${row}`)}</span>
    </>
  )
}

/** A stat drawn as its old and new value, or a stat gained or lost as a signed amount, coloured by what it does. */
function Chip({ line }: { line: ChipLine }) {
  return (
    <span className="wiki-armory-chip" data-effect={line.effect} title={line.text}>
      <span>{line.label}</span>
      {line.kind === "stat" ? (
        <>
          <s>{line.before}</s>
          <span aria-hidden="true">→</span>
          <b>{line.after}</b>
        </>
      ) : (
        <b>
          {line.kind === "gain" ? "+" : MINUS}
          {line.amount.replace(/^[+−-]/, "")}
        </b>
      )}
    </span>
  )
}

/** The lines that are no chip: passives by name, the recipe by its parts, and sentences as written. */
function Line({ line }: { line: WordLine }) {
  const text = useWikiText()
  if (line.kind === "recipe")
    return (
      <p className="wiki-armory-recipe">
        <span>{text("Công thức", "Recipe")}</span>
        {line.parts.join(" + ")}
      </p>
    )
  if (line.kind === "passive" && line.change !== "changed")
    return (
      <p className="wiki-armory-passive" data-change={line.change}>
        <span>
          {line.change === "added" ? text("Thêm nội tại", "New passive") : text("Bỏ nội tại", "Removed passive")}
        </span>
        {line.name && <b>{line.name}</b>}
        {line.detail && (
          <>
            {line.name ? ": " : ""}
            {line.detail}
          </>
        )}
      </p>
    )
  if (line.kind === "passive")
    return (
      <p className="wiki-armory-passive" data-change="changed">
        <span>{text("Nội tại", "Passive")}</span>
        {line.detail}
      </p>
    )
  return <p>{line.text}</p>
}

/** A changed entry: its picture, name and kind, its stats as chips, then its passives, notes and recipe. */
function ArmoryCard({ entry }: { entry: ArmoryEntry }) {
  const { locale } = useWikiContext()
  const { named } = usePatchPlaces()
  const lines = itemChangeLines(entry.row.summary)
  const chips = lines.filter((line): line is ChipLine => CHIPS.has(line.kind))
  const words = lines.filter((line): line is WordLine => !CHIPS.has(line.kind))
  // The recipe closes the card, after the passives and the notes.
  const ordered = [...words.filter((line) => line.kind !== "recipe"), ...words.filter((line) => line.kind === "recipe")]
  return (
    <article
      className="wiki-armory-card"
      id={entry.id}
      tabIndex={-1}
      data-place-host=""
      data-named={named?.id === entry.id || undefined}
    >
      <Art entry={entry} />
      <div className="wiki-armory-card-body" lang={entry.row.actualLocale ?? undefined}>
        <div className="wiki-armory-card-name">
          <h4>
            <Name entry={entry} />
          </h4>
          <PlaceShareLink place={entry.spot} name={entry.name} />
        </div>
        {entry.kind && (
          <span className="wiki-armory-kind" title={changeKindLabel(entry.kind, locale)}>
            <ChangeKindMark kind={entry.kind} size={18} />
            <span className="sr-only">{changeKindLabel(entry.kind, locale)}</span>
          </span>
        )}
        {chips.length > 0 && (
          <div className="wiki-armory-chips">
            {chips.map((line, index) => (
              <Chip key={index} line={line} />
            ))}
          </div>
        )}
        {ordered.map((line, index) => (
          <Line key={index} line={line} />
        ))}
      </div>
    </article>
  )
}

/** A stat of an item's description, a line of its own such as "+50 Attack". */
const STAT = /^([+−-]\s?[\d.,]+%?)\s+(.+)$/
/** What opens a line of a description: the name of an effect before its colon. */
const EFFECT_NAME = /^([^:.]{2,48}):\s+(.+)$/s

/** What an entry does: the stats it gives as chips, then its effects, each led by its name. */
function Effect({ words }: { words: string }) {
  const lines = words
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
  const stats = lines.filter((line) => STAT.test(line))
  return (
    <>
      {stats.length > 0 && (
        <div className="wiki-armory-chips">
          {stats.map((line) => {
            const [, amount, label] = STAT.exec(line)!
            return (
              <span key={line} className="wiki-armory-chip">
                <b>{amount}</b>
                <span>{label}</span>
              </span>
            )
          })}
        </div>
      )}
      {lines
        .filter((line) => !stats.includes(line))
        .map((line) => {
          const [, name, does] = EFFECT_NAME.exec(line) ?? []
          return (
            <p key={line} className="wiki-armory-effect">
              {name && <b>{name}: </b>}
              {does ?? line}
            </p>
          )
        })}
    </>
  )
}

/** An entry of a patch that changed few: its picture large, in the shape its part has in the game, and what it does. */
function LargeCard({ entry, group }: { entry: ArmoryEntry; group?: string }) {
  const text = useWikiText()
  const { named } = usePatchPlaces()
  const lines = itemChangeLines(entry.row.summary)
  const chips = lines.filter((line): line is ChipLine => CHIPS.has(line.kind))
  const words = lines.filter((line): line is WordLine => !CHIPS.has(line.kind))
  return (
    <article
      className="wiki-armory-large"
      id={entry.id}
      tabIndex={-1}
      data-place-host=""
      data-kind={entry.kind ?? undefined}
      data-named={named?.id === entry.id || undefined}
    >
      <Art entry={entry} large />
      <div className="wiki-armory-card-body" lang={entry.row.actualLocale ?? undefined}>
        <div className="wiki-armory-card-name">
          <h3>
            <Name entry={entry} />
          </h3>
          <PlaceShareLink place={entry.spot} name={entry.name} />
        </div>
        <p className="wiki-armory-large-kind">
          <ChangeKind kind={entry.kind ?? "UPDATED"} />
          {group && <span>{group}</span>}
          <PlaceWords place={entry.place} />
        </p>
        {chips.length > 0 && (
          <div className="wiki-armory-chips">
            {chips.map((line, index) => (
              <Chip key={index} line={line} />
            ))}
          </div>
        )}
        {!lines.length && (
          <p className="wiki-armory-quiet">
            {entry.effect
              ? text("Chưa ghi số liệu thay đổi. Công dụng hiện tại:", "The figures are not recorded yet. It gives:")
              : text("Chưa ghi số liệu thay đổi.", "The figures are not recorded yet.")}
          </p>
        )}
        {entry.effect && <Effect words={entry.effect} />}
        {words.map((line, index) => (
          <Line key={index} line={line} />
        ))}
      </div>
    </article>
  )
}

/** A new entry as a framed tile with the "New" mark, its picture over its name. */
function NewTile({ entry }: { entry: ArmoryEntry }) {
  const nameOf = useTierName()
  const { named } = usePatchPlaces()
  return (
    <div
      className="wiki-armory-new-tile"
      id={entry.id}
      tabIndex={-1}
      data-place-host=""
      data-named={named?.id === entry.id || undefined}
    >
      <Art entry={entry} />
      <span className="wiki-armory-new-name">
        <Name entry={entry} />
      </span>
      <span className="wiki-armory-new-group">
        {entry.tier ? nameOf(entry.tier) : null}
        <PlaceWords place={entry.place} />
      </span>
      <NewMark className="wiki-armory-new-tag" />
      <span className="wiki-armory-new-link">
        <PlaceShareLink place={entry.spot} name={entry.name} />
      </span>
    </div>
  )
}

/**
 * What came into the game, group by group: the tiles run on from line to line under a rail in the colour of their
 * group, which names it where the group or a line begins.
 */
function NewTiles({
  part,
  entries,
  groups,
}: {
  part: PatchEntryPart
  entries: readonly ArmoryEntry[]
  groups: readonly ArmoryGroup[]
}) {
  const text = useWikiText()
  const [grid, columns] = useGridColumns()
  if (!groups.length)
    return (
      <ul className="wiki-armory-new">
        {entries.map((entry) => (
          <li key={entry.id}>
            <NewTile entry={entry} />
          </li>
        ))}
      </ul>
    )
  const runs = armoryGroups(
    entries,
    groups.map((group) => group.code),
  )
  const firstOf = (run: number) => runs.slice(0, run).reduce((count, { entries: held }) => count + held.length, 0)
  return (
    <div ref={grid} className="wiki-armory-new" data-grouped="">
      {runs.map(({ category, entries: held }, run) => {
        const group = groups.find(({ code }) => code === category)
        const name = group?.name ?? text("Khác", "Other")
        return (
          <ul key={category ?? "other"} aria-label={name}>
            {held.map((entry, index) => (
              <li key={entry.id}>
                <TileRail
                  mark={group && <ArmoryGroupMark part={part} group={group} />}
                  name={name}
                  tone={group?.tone}
                  head={index === 0 || (firstOf(run) + index) % columns === 0}
                  tail={index === held.length - 1}
                />
                <NewTile entry={entry} />
              </li>
            ))}
          </ul>
        )
      })}
    </div>
  )
}

/**
 * What a patch changed in one part of the armory, laid out the way players look for it: what came into the game as
 * framed cards, with a map of the shop for new items; then the changed entries grouped as the game groups them, each
 * with its stats as chips (old value struck, new value in the colour of what it does); what left the game last, as
 * struck-out tiles. Chips on top filter the shelves. A patch that changed only a few shows each of them large instead.
 */
export function PatchArmory({
  part,
  entries,
  groups,
  shop = [],
}: {
  part: PatchEntryPart
  /** The entries, in the order of the patch (`inPatchOrder`). */
  entries: readonly ArmoryEntry[]
  /** The groups of this part, in the game's order; none for talents. */
  groups: readonly ArmoryGroup[]
  /** The shop groups that gain an item, as the patch leaves them; none when the places are not recorded. */
  shop?: readonly ShopMapGroup[]
}) {
  const text = useWikiText()
  const nameOf = useTierName()
  const [filter, setFilter] = useState<ArmoryFilter>(null)
  const { named: opened } = usePatchPlaces()
  useShownWhenNamed(entries, () => setFilter(null))
  const order = groups.map((group) => group.code)
  const shelves = armoryShelves(entries, order)
  const groupOf = (code: string | null) => groups.find((group) => group.code === code)
  const groupName = (code: string | null) => groupOf(code)?.name ?? code ?? text("Khác", "Other")
  const mark = (code: string | null) => {
    const group = groupOf(code)
    return group && <ArmoryGroupMark part={part} group={group} />
  }
  const kept = (entry: ArmoryEntry) => keepsArmoryEntry(filter, entry, order)
  const chips: { key: string; label: string; count: number; value: ArmoryFilter; mark?: ReactNode }[] = [
    ...(shelves.added.length
      ? [
          {
            key: "added",
            label: text("Mới", "New"),
            count: shelves.added.length,
            value: "added" as const,
            mark: <ChangeKindMark kind="ADDED" size={16} />,
          },
        ]
      : []),
    ...shelves.groups.map((group) => ({
      key: group.category ?? "other",
      label: groupName(group.category),
      count: group.entries.length,
      value: { category: group.category },
      mark: mark(group.category),
    })),
    ...(shelves.removed.length
      ? [
          {
            key: "removed",
            label: text("Đã gỡ", "Removed"),
            count: shelves.removed.length,
            value: "removed" as const,
            mark: <ChangeKindMark kind="REMOVED" size={16} />,
          },
        ]
      : []),
  ]
  const pressed = (value: ArmoryFilter) => JSON.stringify(value) === JSON.stringify(filter)
  const added = shelves.added.filter(kept)
  const removed = shelves.removed.filter(kept)
  const named = groups.length > 0
  // Where every changed entry is of one tier, naming it would say nothing.
  const tiered = new Set(shelves.groups.flatMap((group) => group.entries.map((entry) => entry.tier))).size > 1
  const sold = part === "item"
  const changed = shelves.groups
    .map(({ category, entries: held }) => ({ category, shown: held.filter(kept) }))
    .filter(({ shown }) => shown.length > 0)
  const headed = named || changed.length > 1 || added.length > 0 || removed.length > 0

  if (entries.length <= FEW)
    return (
      <PatchPanel part={part}>
        <div className="wiki-armory-few">
          {entries.map((entry) => (
            <LargeCard key={entry.id} entry={entry} group={groupOf(entry.category ?? null)?.name} />
          ))}
        </div>
        {sold && added.length > 0 && <PatchShopMap groups={shop} groupName={groupName} />}
      </PatchPanel>
    )

  return (
    <PatchPanel part={part}>
      {entries.length >= FILTER_FROM && chips.length > 1 && (
        <div className="wiki-armory-filter" role="group" aria-label={text("Lọc", "Filter")}>
          <button type="button" aria-pressed={filter === null} onClick={() => setFilter(null)}>
            {text("Tất cả", "All")} <b>{entries.length}</b>
          </button>
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              aria-pressed={pressed(chip.value)}
              onClick={() => setFilter(pressed(chip.value) ? null : chip.value)}
            >
              {chip.mark}
              {chip.label} <b>{chip.count}</b>
            </button>
          ))}
        </div>
      )}
      {added.length > 0 && (
        <div className="wiki-armory-shelf">
          <h3>{text(...NEW_ENTRIES[part])}</h3>
          <NewTiles part={part} entries={added} groups={groups} />
        </div>
      )}
      {sold && added.length > 0 && <PatchShopMap groups={shop} groupName={groupName} />}
      {changed.length > 0 && (
        <div className="wiki-armory-shelves">
          {changed.map(({ category, shown }) => (
            <div
              className="wiki-armory-shelf"
              key={category ?? "other"}
              style={{ "--shelf-tone": groupOf(category)?.tone } as CSSProperties}
            >
              {headed && (
                <h3>
                  {mark(category)}
                  {named ? groupName(category) : text("Thay đổi", "Changed")}
                  <small>{shown.length}</small>
                </h3>
              )}
              {inRuns(shown, (entry) => (tiered ? entry.tier : null)).map(({ part: tier, entries: level }) => (
                <div key={tier ?? "none"} className="wiki-armory-tier">
                  {tier && (
                    <p className="wiki-armory-tier-name">
                      {nameOf(tier)}
                      <small>{level.length}</small>
                    </p>
                  )}
                  <div className="wiki-armory-grid">
                    {level.map((entry) => (
                      <ArmoryCard key={entry.id} entry={entry} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      {removed.length > 0 && (
        <div className="wiki-armory-shelf">
          <h3>{sold ? text("Bị gỡ khỏi cửa hàng", "Taken out of the shop") : text("Đã gỡ", "Removed")}</h3>
          <ul className="wiki-armory-removed">
            {removed.map((entry) => (
              <li
                key={entry.id}
                id={entry.id}
                tabIndex={-1}
                data-place-host=""
                data-named={opened?.id === entry.id || undefined}
              >
                <Art entry={entry} />
                <s>
                  <Name entry={entry} />
                </s>
                <PlaceShareLink place={entry.spot} name={entry.name} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </PatchPanel>
  )
}
