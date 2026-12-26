import { changeKindLabel } from "@aov/ui/lib/change-kinds"
import { useState, type CSSProperties, type ReactNode } from "react"
import { Link } from "react-router"
import { ChangeKindMark } from "../../components/change-tag"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { itemChangeLines, type ItemChangeLine } from "../../lib/item-change-lines"
import { changeShortWord } from "../../lib/change-short-word"
import { armoryGroups, armoryKinds, keepsArmoryEntry, zoneRows, type ArmoryFilter } from "../../lib/patch-armory"
import { inRuns } from "../../lib/patch-order"
import type { PatchEntryPart, PatchPlace } from "../../lib/patch-address"
import type { ShopPlace } from "../../lib/patch-shop"
import { shopRole } from "../../lib/shop-roles"
import type { PatchChangeRow } from "../../lib/updates-api"
import { ArmoryGroupMark } from "./armory-group-mark"
import { GroupRail, TileRail } from "./group-rail"
import { KindZone } from "./patch-kind"
import { PlaceShareLink } from "./patch-place-link"
import { PatchPanel } from "./patch-panel"
import { PatchShopMap, type ShopMapGroup } from "./patch-shop-map"
import { usePatchPlaces, useShownWhenNamed } from "./use-patch-place"
import type { ArmoryGroup } from "./use-armory-groups"
import { useGridColumns } from "./use-grid-columns"
import { TierMark } from "./tier-mark"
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
/** This many entries or fewer are shown large, each with what it does, instead of by group. */
const FEW = 4

const MINUS = "−"
/** A kind of change that covers more entries than this takes the whole width; those with fewer share it. */
const SHARES_WIDTH = 8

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

/** A changed entry: its picture and name, its stats as chips, then its passives, notes and recipe. */
function ArmoryCard({ entry, as: Title }: { entry: ArmoryEntry; as: "h4" | "h5" }) {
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
          <Title className="wiki-armory-card-title">
            <Name entry={entry} />
          </Title>
          <PlaceShareLink place={entry.spot} name={entry.name} />
        </div>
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
          <h4 className="wiki-armory-card-title">
            <Name entry={entry} />
          </h4>
          <PlaceShareLink place={entry.spot} name={entry.name} />
        </div>
        {(group || entry.place) && (
          <p className="wiki-armory-large-group">
            {group && <span>{group}</span>}
            <PlaceWords place={entry.place} />
          </p>
        )}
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

/** A new entry as a framed tile, its picture over its name. */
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
      <span className="wiki-armory-new-link">
        <PlaceShareLink place={entry.spot} name={entry.name} />
      </span>
    </div>
  )
}

/**
 * What came into the game, group by group: the tiles run on from line to line under the rail of their group, which
 * names it where the group or a line begins.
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

/** What a patch takes out of the game: dim tiles with their names struck. */
function RemovedTiles({ entries }: { entries: readonly ArmoryEntry[] }) {
  const { named } = usePatchPlaces()
  return (
    <ul className="wiki-armory-removed">
      {entries.map((entry) => (
        <li
          key={entry.id}
          id={entry.id}
          tabIndex={-1}
          data-place-host=""
          data-named={named?.id === entry.id || undefined}
        >
          <Art entry={entry} />
          <s>
            <Name entry={entry} />
          </s>
          <PlaceShareLink place={entry.spot} name={entry.name} />
        </li>
      ))}
    </ul>
  )
}

/** What a patch changed in one way, group by group under their rails, each tier of a group beside its numeral. */
function ChangedCards({
  part,
  entries,
  groups,
  tiered,
}: {
  part: PatchEntryPart
  entries: readonly ArmoryEntry[]
  groups: readonly ArmoryGroup[]
  /** Whether the entries of the part are told apart by tier. */
  tiered: boolean
}) {
  const text = useWikiText()
  const nameOf = useTierName()
  const cards = (held: readonly ArmoryEntry[]) => (
    <div className="wiki-armory-grid">
      {held.map((entry) => (
        <ArmoryCard key={entry.id} entry={entry} as={groups.length ? "h5" : "h4"} />
      ))}
    </div>
  )
  if (!groups.length) return cards(entries)
  return (
    <div className="wiki-armory-groups">
      {armoryGroups(
        entries,
        groups.map((group) => group.code),
      ).map(({ category, entries: held }) => {
        const group = groups.find(({ code }) => code === category)
        const levels = tiered ? inRuns(held, (entry) => entry.tier ?? 0) : []
        const across = Math.max(...(tiered ? levels.map(({ entries: level }) => level.length) : [held.length]))
        return (
          <div key={category ?? "other"} className="wiki-armory-group" style={{ "--across": across } as CSSProperties}>
            <GroupRail
              as="h4"
              mark={group && <ArmoryGroupMark part={part} group={group} />}
              name={group?.name ?? text("Khác", "Other")}
              count={held.length}
            />
            {tiered
              ? levels.map(({ part: tier = 0, entries: level }) => (
                  <div key={tier} className="wiki-armory-level" role="group" aria-label={nameOf(tier)}>
                    <TierMark tier={tier} />
                    {cards(level)}
                  </div>
                ))
              : cards(held)}
          </div>
        )
      })}
    </div>
  )
}

/**
 * What a patch changed in one part of the armory, first by what was done, as players look for it: a zone for all that is
 * new, with a map of the shop for new items, then one for what was remade, buffed, nerfed and balanced, and one for what
 * left the game. A zone holds its entries by group and tier, or each of them large when the patch changed only a few;
 * zones with little in them stand two by two, the buffs beside the nerfs. Chips on top leave one kind of change or one group.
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
  const { locale } = useWikiContext()
  const text = useWikiText()
  const [filter, setFilter] = useState<ArmoryFilter>(null)
  useShownWhenNamed(entries, () => setFilter(null))
  const order = groups.map((group) => group.code)
  const groupOf = (code: string | null | undefined) => groups.find((group) => group.code === code)
  const groupName = (code: string | null) => groupOf(code)?.name ?? code ?? text("Khác", "Other")
  const sold = part === "item"
  const map = (kind: string) =>
    sold && kind === "ADDED" && shop.length > 0 && <PatchShopMap groups={shop} groupName={groupName} />

  const kinds = armoryKinds(entries)
  const parts = groups.length > 0 ? armoryGroups(entries, order) : []
  // Where every changed entry is of one tier, naming it would say nothing.
  const tiered = new Set(entries.map((entry) => entry.tier)).size > 1
  const zones = armoryKinds(entries.filter((entry) => keepsArmoryEntry(filter, entry, order)))
  const rows = zoneRows(zones, ({ kind, entries: held }) => held.length > SHARES_WIDTH || !!map(kind))
  const contents = (kind: string, held: readonly ArmoryEntry[]) => {
    if (entries.length <= FEW)
      return (
        <div className="wiki-armory-few">
          {held.map((entry) => (
            <LargeCard key={entry.id} entry={entry} group={groupOf(entry.category)?.name} />
          ))}
        </div>
      )
    if (kind === "ADDED") return <NewTiles part={part} entries={held} groups={groups} />
    if (kind === "REMOVED") return <RemovedTiles entries={held} />
    return <ChangedCards part={part} entries={held} groups={groups} tiered={tiered} />
  }
  const chip = (value: NonNullable<ArmoryFilter>, count: number, name: ReactNode) => {
    const pressed = JSON.stringify(value) === JSON.stringify(filter)
    return (
      <button
        key={JSON.stringify(value)}
        type="button"
        aria-pressed={pressed}
        onClick={() => setFilter(pressed ? null : value)}
      >
        {name} <b>{count}</b>
      </button>
    )
  }
  return (
    <PatchPanel part={part}>
      {entries.length >= FILTER_FROM && (kinds.length > 1 || parts.length > 1) && (
        <div className="wiki-armory-filter" role="group" aria-label={text("Lọc", "Filter")}>
          <span>
            <button type="button" aria-pressed={filter === null} onClick={() => setFilter(null)}>
              {text("Tất cả", "All")} <b>{entries.length}</b>
            </button>
            {kinds.length > 1 &&
              kinds.map(({ kind, entries: held }) =>
                chip(
                  { kind },
                  held.length,
                  <>
                    <ChangeKindMark kind={kind} size={16} />
                    <span title={changeKindLabel(kind, locale)}>{changeShortWord(kind, locale)}</span>
                  </>,
                ),
              )}
          </span>
          {parts.length > 1 && (
            <span>
              {parts.map(({ category, entries: held }) => {
                const group = groupOf(category)
                return chip(
                  { category },
                  held.length,
                  <>
                    {group && <ArmoryGroupMark part={part} group={group} />}
                    {groupName(category)}
                  </>,
                )
              })}
            </span>
          )}
        </div>
      )}
      <div className="wiki-armory-zones">
        {rows.map((row) => (
          <div key={row[0].kind} className="wiki-armory-row">
            {row.map(({ kind, entries: held }) => (
              <KindZone key={kind} as="h3" kind={kind} count={held.length} className="wiki-armory-zone">
                {contents(kind, held)}
                {map(kind)}
              </KindZone>
            ))}
          </div>
        ))}
      </div>
    </PatchPanel>
  )
}
