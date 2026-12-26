import { GameCurrencyIcon } from "@aov/ui/components/game-currency-icon"
import { changeKindLabel } from "@aov/ui/lib/change-kinds"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { Fragment, useState, type CSSProperties, type ReactNode } from "react"
import { Link } from "react-router"
import { ChangeKindMark } from "../../components/change-tag"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { itemChangeLines, type ItemChangeLine } from "../../lib/item-change-lines"
import { changeShortWord } from "../../lib/change-short-word"
import type { EntryContents } from "../../lib/entry-contents"
import {
  armoryGroups,
  armoryKinds,
  armoryTiers,
  keepsArmoryEntry,
  tierRows,
  zoneRows,
  type ArmoryFilter,
} from "../../lib/patch-armory"
import type { PatchEntryPart, PatchPlace } from "../../lib/patch-address"
import type { ShopPlace } from "../../lib/patch-shop"
import { shopRole } from "../../lib/shop-roles"
import type { PatchChangeRow } from "../../lib/updates-api"
import { ArmoryGroupMark } from "./armory-group-mark"
import { GroupRail } from "./group-rail"
import { KindZone } from "./patch-kind"
import { PlaceShareLink } from "./patch-place-link"
import { PatchPanel } from "./patch-panel"
import { PatchShopMap, type ShopMapGroup } from "./patch-shop-map"
import { usePatchPlaces, useShownWhenNamed } from "./use-patch-place"
import type { ArmoryGroup } from "./use-armory-groups"
import { TierMark } from "./tier-mark"
import { TierStrip } from "./tier-strip"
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
  /** What it gives in the game as the patch leaves it, for one that is new or whose note gives no figures. */
  gives?: EntryContents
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
/** Of two groups side by side, one with this many entries in a tier takes twice the width of the other. */
const BROAD = 3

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

interface CardProps {
  entry: ArmoryEntry
  as: "h4" | "h5"
  /** Shown a second time, in a drawer: the place on the page and its link belong to the first. */
  copy?: boolean
}

/** What makes a card a place on the page: its id, and the brighter edge of the one a link names. */
function usePlaceProps({ entry, copy }: Pick<CardProps, "entry" | "copy">) {
  const { named } = usePatchPlaces()
  if (copy) return {}
  return {
    id: entry.id,
    tabIndex: -1,
    "data-place-host": "",
    "data-named": named?.id === entry.id || undefined,
  }
}

/** A changed entry: its picture and name, its stats as chips, then its passives, notes and recipe. */
function ArmoryCard({ entry, as: Title, copy }: CardProps) {
  const place = usePlaceProps({ entry, copy })
  const { chips, words } = noteLines(entry)
  // The recipe closes the card, after the passives and the notes.
  const ordered = [...words.filter((line) => line.kind !== "recipe"), ...words.filter((line) => line.kind === "recipe")]
  return (
    <article className="wiki-armory-card" {...place}>
      <Art entry={entry} />
      <div className="wiki-armory-card-body" lang={entry.row.actualLocale ?? undefined}>
        <div className="wiki-armory-card-name">
          <Title className="wiki-armory-card-title">
            <Name entry={entry} />
          </Title>
          {!copy && <PlaceShareLink place={entry.spot} name={entry.name} />}
        </div>
        <Chips lines={chips} />
        {ordered.map((line, index) => (
          <Line key={index} line={line} />
        ))}
      </div>
    </article>
  )
}

/** What an entry gives: its stats, amounts first, then what it does, each effect led by its name. */
function Contents({ gives }: { gives: EntryContents }) {
  return (
    <>
      {gives.stats.length > 0 && (
        <p className="wiki-armory-stats">
          {gives.stats.map(({ label, amount }) => (
            <span key={label}>
              <b>{amount}</b> {label}
            </span>
          ))}
        </p>
      )}
      {gives.effects.map(({ lead, text }, index) => (
        <p key={index} className="wiki-armory-effect">
          {lead && <b>{lead}: </b>}
          {text}
        </p>
      ))}
    </>
  )
}

/** What a new item is built from, each part with its picture. */
function Parts({ gives }: { gives: EntryContents }) {
  const text = useWikiText()
  if (!gives.parts.length) return null
  return (
    <p className="wiki-armory-parts">
      {text("Ghép từ", "Built from")}
      {gives.parts.map(({ id, name, image, quantity }) => (
        <span key={id}>
          {image && <WikiImage className="wiki-armory-part-art" frameWidth={32} src={image} alt="" />}
          {name}
          {quantity > 1 && ` ×${quantity}`}
        </span>
      ))}
    </p>
  )
}

/** What a new entry costs and where its shop sells it, after the group when its card stands under no group's name. */
function Facts({ entry, group }: { entry: ArmoryEntry; group?: string }) {
  const text = useWikiText()
  const price = entry.kind === "ADDED" ? entry.gives?.price : undefined
  if (!group && !entry.place && !price) return null
  return (
    <p className="wiki-armory-facts">
      {price && (
        <b>
          <GameCurrencyIcon currency="gold" size={16} title={text("Giá vàng", "Gold price")} />
          {formatGameNumber(price)}
        </b>
      )}
      {group && <span>{group}</span>}
      <PlaceWords place={entry.place} />
    </p>
  )
}

/**
 * The note of an entry as the lines a card shows: its figures as chips, then the rest. A new entry whose contents are
 * known needs none, as its note only says that it is new and where it stands.
 */
function noteLines({ kind, gives, row }: ArmoryEntry) {
  const lines = kind === "ADDED" && gives ? [] : itemChangeLines(row.summary)
  return {
    chips: lines.filter((line): line is ChipLine => CHIPS.has(line.kind)),
    words: lines.filter((line): line is WordLine => !CHIPS.has(line.kind)),
  }
}

function Chips({ lines }: { lines: readonly ChipLine[] }) {
  if (!lines.length) return null
  return (
    <div className="wiki-armory-chips">
      {lines.map((line, index) => (
        <Chip key={index} line={line} />
      ))}
    </div>
  )
}

/** An entry of a patch that changed few: its picture large, in the shape its part has in the game, and what it does. */
function LargeCard({ entry, group }: { entry: ArmoryEntry; group?: string }) {
  const text = useWikiText()
  const { named } = usePatchPlaces()
  const { chips, words } = noteLines(entry)
  const { gives } = entry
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
        <Facts entry={entry} group={group} />
        <Chips lines={chips} />
        {!chips.length && !words.length && !(entry.kind === "ADDED" && gives) && (
          <p className="wiki-armory-quiet">
            {gives
              ? text("Chưa ghi số liệu thay đổi. Công dụng hiện tại:", "The figures are not recorded yet. It gives:")
              : text("Chưa ghi số liệu thay đổi.", "The figures are not recorded yet.")}
          </p>
        )}
        {gives && <Contents gives={gives} />}
        {words.map((line, index) => (
          <Line key={index} line={line} />
        ))}
        {entry.kind === "ADDED" && gives && <Parts gives={gives} />}
      </div>
    </article>
  )
}

/**
 * A new entry as a card with cut corners, read as the shop of the game shows it: its picture, name and price on top, then
 * all it gives, and what it is built from at the foot. Until its contents are known, its note stands there.
 */
function NewCard({ entry, as: Title, copy }: CardProps) {
  const place = usePlaceProps({ entry, copy })
  const { chips, words } = noteLines(entry)
  const { gives } = entry
  return (
    <article className="wiki-armory-new" {...place}>
      <header>
        <Art entry={entry} />
        <div>
          <Title className="wiki-armory-card-title">
            <Name entry={entry} />
          </Title>
          <Facts entry={entry} />
        </div>
        {!copy && (
          <span className="wiki-armory-new-link">
            <PlaceShareLink place={entry.spot} name={entry.name} />
          </span>
        )}
      </header>
      {gives && <Contents gives={gives} />}
      <Chips lines={chips} />
      {words.map((line, index) => (
        <Line key={index} line={line} />
      ))}
      {gives && <Parts gives={gives} />}
    </article>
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

/**
 * What a patch did in one way, group by group under their names. The tiers of a part share their rows: a tier starts at
 * the same height in every group side by side, and its line runs down to the group's next one, so a group reads from
 * its highest tier to its lowest while a row reads across the groups. On a phone the groups stand one under another,
 * and the items below the highest tier slide sideways.
 */
function GroupedCards({
  card: Card,
  columns = false,
  part,
  entries,
  groups,
  tiers,
}: {
  /** The card of an entry. */
  card: (props: CardProps) => ReactNode
  /** Whether each group is a column of its own, for cards that hold much. */
  columns?: boolean
  part: PatchEntryPart
  entries: readonly ArmoryEntry[]
  groups: readonly ArmoryGroup[]
  /** The tiers the entries of the part are told apart by, highest first; none where they are all of one. */
  tiers: readonly number[]
}) {
  const text = useWikiText()
  const nameOf = useTierName()
  const compact = usePageLayout() === "compact"
  const cards = (held: readonly ArmoryEntry[], copy = false) =>
    held.map((entry) => <Card key={entry.id} entry={entry} as={groups.length ? "h5" : "h4"} copy={copy} />)
  if (!groups.length) return <div className="wiki-armory-grid">{cards(entries)}</div>
  const tiered = tiers.length > 0
  const standing = armoryGroups(
    entries,
    groups.map((group) => group.code),
  )
  return (
    <div
      className="wiki-armory-groups"
      data-columns={(columns && !tiered) || undefined}
      data-tiered={tiered || undefined}
      data-pairs={(standing.length === 4 && entries.length <= SHARES_WIDTH) || undefined}
      style={{ "--rows": tiers.length + 1 } as CSSProperties}
    >
      {standing.map(({ category, entries: held }) => {
        const group = groups.find(({ code }) => code === category)
        const name = group?.name ?? text("Khác", "Other")
        const levels = tierRows(held, tiers)
        const across = Math.max(...(tiered ? levels : [{ entries: held }]).map((level) => level.entries.length))
        return (
          <div
            key={category ?? "other"}
            className="wiki-armory-group"
            data-broad={(standing.length === 2 && across >= BROAD) || undefined}
            style={{ "--across": across } as CSSProperties}
          >
            <GroupRail
              as="h4"
              mark={group && <ArmoryGroupMark part={part} group={group} />}
              name={name}
              count={held.length}
            />
            {!tiered && <div className="wiki-armory-grid">{cards(held)}</div>}
            {levels.map(({ tier, entries: level, row, next, late }) => (
              <Fragment key={tier}>
                {late && <span className="wiki-armory-run" data-lead="" style={{ gridRow: `2 / ${row}` }} />}
                <div className="wiki-armory-level" role="group" aria-label={nameOf(tier)} style={{ gridRow: row }}>
                  <TierMark tier={tier} />
                  {compact && part === "item" && tier < tiers[0]! && level.length > 1 ? (
                    <TierStrip group={name} tier={tier} count={level.length} cards={(copy) => cards(level, copy)} />
                  ) : (
                    <div className="wiki-armory-grid">{cards(level)}</div>
                  )}
                </div>
                {next > row + 1 && <span className="wiki-armory-run" style={{ gridRow: `${row + 1} / ${next}` }} />}
              </Fragment>
            ))}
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
  const tiers = armoryTiers(entries)
  const zones = armoryKinds(entries.filter((entry) => keepsArmoryEntry(filter, entry, order)))
  // Groups whose tiers read across them need room to stand side by side.
  const across = (held: readonly ArmoryEntry[]) =>
    tiers.length > 0 && entries.length > FEW && armoryGroups(held, order).length > 1
  const rows = zoneRows(
    zones,
    ({ kind, entries: held }) => held.length > SHARES_WIDTH || (kind !== "REMOVED" && across(held)) || !!map(kind),
  )
  const contents = (kind: string, held: readonly ArmoryEntry[]) => {
    if (entries.length <= FEW)
      return (
        <div className="wiki-armory-few">
          {held.map((entry) => (
            <LargeCard key={entry.id} entry={entry} group={groupOf(entry.category)?.name} />
          ))}
        </div>
      )
    if (kind === "REMOVED") return <RemovedTiles entries={held} />
    const shared = { part, entries: held, groups, tiers }
    return kind === "ADDED" ? (
      <GroupedCards card={NewCard} columns {...shared} />
    ) : (
      <GroupedCards card={ArmoryCard} {...shared} />
    )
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
