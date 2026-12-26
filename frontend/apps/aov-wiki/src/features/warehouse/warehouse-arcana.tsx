import { useState, type CSSProperties, type ReactNode } from "react"
import { arcanaGroupLabel, compactArcanaName } from "@aov/ui/lib/arcana-names"
import { useWikiContext, wikiText } from "../../context/wiki-context"
import { ARCANA_SYMBOLS, arcanaSymbolLabel } from "@aov/ui/lib/arcana-symbols"
import {
  ARCANA_COLORS,
  arcanaChosenCodes,
  arcanaFilters,
  arcanaRows,
  type ArcanaColor,
  type WarehouseArcana,
} from "./use-item-catalog"
import { WarehouseArtwork } from "./warehouse-artwork"
import { WarehouseEntryLink } from "./warehouse-entry-link"
import { fillStyle } from "@aov/ui/lib/fill-grid"
import {
  ArcanaColorArt,
  arcanaColorName,
  ArcanaSymbolArt,
  EmptyGroup,
  FoldedGroup,
  GroupHeading,
} from "./warehouse-parts"
import { romanTier } from "../../lib/tier-names"
import {
  warehouseName,
  warehouseStatLabel,
  warehouseStatValue,
  warehouseText,
  type PublishedWarehouseRecord,
  type WarehouseEntry,
  type WarehouseStat,
} from "../../lib/warehouse-types"
// The arcana rows are drawn by the catalog's sheet, also where the Build page shows them without the catalog.
import "./warehouse-catalogs.css"
import { WikiTip } from "../../components/wiki-tip"
import { ChangeKindMark } from "../../components/change-tag"
import { changeKindLabel } from "@aov/ui/lib/change-kinds"
import { shiftTone } from "@aov/ui/lib/stat-shifts"
import { arcanaStatShifts } from "./arcana-change-model"
import { changedOnly } from "./arcana-changes-switch"
import { useArcanaBefore } from "./use-arcana-before"

/** An arcana page holds ten of each color, so ten pieces is what one arcana gives when it fills its color. */
const PIECES_PER_COLOR = 10

type Pieces = 1 | typeof PIECES_PER_COLOR

/** The name without the color and tier its group already states. Entries recorded in capitals read like the rest. */
export function arcanaTitle(entry: WarehouseArcana, locale: string) {
  const name = compactArcanaName(warehouseName(entry, locale), entry.content.color, entry.content.tier)
  if (name !== name.toLocaleUpperCase(locale) || name === name.toLocaleLowerCase(locale)) return name
  return name
    .split(" / ")
    .map((part) => part.charAt(0) + part.slice(1).toLocaleLowerCase(locale))
    .join(" / ")
}

type Row = ReturnType<typeof arcanaRows>[number]

const NONE: ReadonlySet<string> = new Set()

/**
 * One arcana as its stats, one to a line with the figure at the end. Its name only lists those same stats, so the row
 * leaves it to the reader's screen reader and the detail panel. An arcana the version on screen changed wears the mark
 * of the change on its picture, and each figure it changed keeps the old one struck through beside it.
 */
function ArcanaRow({
  entry,
  before,
  pieces,
  chosen,
  dimmed,
  selected,
  onOpen,
}: {
  entry: WarehouseArcana
  before?: readonly WarehouseStat[]
  pieces: Pieces
  chosen: ReadonlySet<string>
  dimmed: boolean
  selected: boolean
  onOpen: (entry: WarehouseEntry, element: HTMLElement) => void
}) {
  const { locale } = useWikiContext()
  const change = entry.changeKinds?.[0]
  const name = warehouseName(entry, locale) + (change ? `, ${changeKindLabel(change, locale)}` : "")
  return (
    <WarehouseEntryLink
      kind="arcana"
      entry={entry}
      selected={selected}
      onOpen={onOpen}
      className="wiki-arcana-row arcana-card"
      data-dimmed={(dimmed && !selected) || undefined}
      aria-label={wikiText(locale, `Xem ${name}`, `View ${name}`)}
    >
      <span className="wiki-arcana-row-art">
        <WarehouseArtwork entry={entry} kind="arcana" />
        {change && (
          <span className="wiki-arcana-row-change">
            <ChangeKindMark kind={change} size={16} />
          </span>
        )}
      </span>
      <ArcanaStatLines entry={entry} before={change ? before : undefined} pieces={pieces} chosen={chosen} />
    </WarehouseEntryLink>
  )
}

/** An arcana's stats, one to a line with the figure at the end, for one piece or several. */
export function ArcanaStatLines({
  entry,
  before,
  pieces = 1,
  chosen = NONE,
}: {
  entry: WarehouseArcana
  /** The arcana's stats before the version on screen changed them; their figures stand struck through. */
  before?: readonly WarehouseStat[]
  pieces?: number
  /** The stat codes the reader filtered on: those lines stay bright and the others step back. */
  chosen?: ReadonlySet<string>
}) {
  const { locale } = useWikiContext()
  const text = warehouseText(entry.content.translations, locale)
  const figure = (stat: WarehouseStat, value: number) => warehouseStatValue({ ...stat, value: value * pieces }, locale)
  return (
    <span className="wiki-arcana-row-stats" data-comparing={chosen.size ? "" : undefined}>
      {arcanaStatShifts(entry.content.stats, before).map((line) => (
        <span
          key={`${line.stat.key}${line.removed ? "-was" : ""}`}
          data-chosen={chosen.has(line.stat.key) || undefined}
          data-shift={line.removed ? "removed" : line.added ? "added" : shiftTone(line)}
        >
          <span>
            {warehouseStatLabel(line.stat.key, text, locale)}
            {line.added && <em>{wikiText(locale, "mới", "new")}</em>}
          </span>
          <b>
            {line.was !== undefined && <s>{figure(line.stat, line.was)}</s>}
            {line.removed ? <s>{figure(line.stat, line.stat.value)}</s> : figure(line.stat, line.stat.value)}
          </b>
        </span>
      ))}
      {!entry.content.stats.length && <span>{wikiText(locale, "Chưa có chỉ số", "No stats recorded")}</span>}
    </span>
  )
}

/** An arcana named by its stats in the shared stat names, as its rows show them, in the reader's language. */
export function arcanaStatName(entry: WarehouseArcana, locale: string) {
  const text = warehouseText(entry.content.translations, locale)
  const names = entry.content.stats.map((stat) => warehouseStatLabel(stat.key, text, locale))
  return names.length ? names.join(" / ") : arcanaTitle(entry, locale)
}

/**
 * One tier as columns of rows: a column for each color, or for each symbol of the color once a single color is chosen.
 * Within a color the arcana go by the symbol of their picture, so the ones that look alike stand together. A column
 * lists its arcana one to a line, so no row of a grid is ever left half empty.
 */
function ArcanaTier({
  rows,
  before,
  color,
  pieces,
  chosen,
  matches,
  selectedId,
  onOpen,
}: {
  rows: Row[]
  /** The stats of each arcana before the version on screen, by arcana. */
  before: ReadonlyMap<string, readonly WarehouseStat[]>
  color: string
  pieces: Pieces
  chosen: ReadonlySet<string>
  /** The arcana a stat filter matches; the others are dimmed. Null when nothing narrows the list. */
  matches: ReadonlySet<string> | null
  selectedId: string | null
  onOpen: (entry: WarehouseEntry, element: HTMLElement) => void
}) {
  const { locale } = useWikiContext()
  const chosenColor = ARCANA_COLORS.find((key) => key === color)
  const symbolGroups = (key: ArcanaColor, members: Row[]) =>
    ARCANA_SYMBOLS[key].map((symbol) => ({
      key: symbol,
      label: arcanaSymbolLabel(key, symbol, locale),
      art: <ArcanaSymbolArt color={key} symbol={symbol} />,
      rows: members.filter((row) => row.symbol === symbol),
    }))
  const columns: {
    key: string
    title: string
    art?: ReactNode
    groups: { key: string; label: string; art?: ReactNode; rows: Row[] }[]
  }[] = chosenColor
    ? symbolGroups(chosenColor, rows).map(({ key, label, art, rows: members }) => ({
        key,
        title: label,
        art,
        groups: [{ key, label: "", rows: members }],
      }))
    : ARCANA_COLORS.map((key: ArcanaColor) => ({
        key,
        title: wikiText(locale, `Ngọc ${arcanaColorName(key, locale)}`, `${arcanaColorName(key, locale)} arcana`),
        art: <ArcanaColorArt color={key} />,
        groups: symbolGroups(
          key,
          rows.filter((row) => row.entry.content.color === key),
        ),
      }))
  const shown = columns
    .map((column) => ({ ...column, groups: column.groups.filter((group) => group.rows.length) }))
    .filter((column) => column.groups.length)
  return (
    <div className="wiki-arcana-columns" style={{ "--columns": shown.length } as CSSProperties}>
      {shown.map((column) => (
        <section key={column.key} className="wiki-arcana-column" aria-label={column.title}>
          <h3>
            {column.art}
            {column.title}
            <small>{column.groups.reduce((total, group) => total + group.rows.length, 0)}</small>
          </h3>
          {column.groups.map((group) => (
            <div key={group.key} className="wiki-arcana-group">
              {group.label && column.groups.length > 1 && (
                <h4>
                  {group.art}
                  {group.label}
                </h4>
              )}
              <div
                className="wiki-arcana-rows"
                // A column on its own has the whole width, so its rows spread over several columns.
                data-fill={shown.length === 1 || undefined}
                style={shown.length === 1 ? (fillStyle(group.rows.length) as CSSProperties) : undefined}
              >
                {group.rows.map(({ entry }) => (
                  <ArcanaRow
                    key={entry.id}
                    entry={entry}
                    before={before.get(entry.id)}
                    pieces={pieces}
                    chosen={chosen}
                    dimmed={!!matches && !matches.has(entry.id)}
                    selected={entry.id === selectedId}
                    onOpen={onOpen}
                  />
                ))}
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}

/** Whether the figures are for one piece or for a color filled with it. */
function PiecesSwitch({ pieces, onChange }: { pieces: Pieces; onChange: (pieces: Pieces) => void }) {
  const { locale } = useWikiContext()
  return (
    <WikiTip
      title={wikiText(locale, "Chỉ số tính cho", "Stats shown for")}
      line={wikiText(
        locale,
        `Mỗi màu có ${PIECES_PER_COLOR} ô trong bảng ngọc. ${PIECES_PER_COLOR} viên là khi lắp kín một màu bằng viên đó.`,
        `An arcana page has ${PIECES_PER_COLOR} slots of each color. ${PIECES_PER_COLOR} pieces fill one color with that arcana.`,
      )}
    >
      <div
        className="wiki-arcana-pieces"
        role="group"
        aria-label={wikiText(locale, "Chỉ số tính cho", "Stats shown for")}
      >
        {([1, PIECES_PER_COLOR] as const).map((count) => (
          <button key={count} type="button" aria-pressed={pieces === count} onClick={() => onChange(count)}>
            {wikiText(locale, `${count} viên`, count === 1 ? "1 piece" : `${count} pieces`)}
          </button>
        ))}
      </div>
    </WikiTip>
  )
}

export function ArcanaCatalog({
  entries,
  group,
  params,
  selectedId,
  onSelect,
  onFilters,
}: {
  entries: PublishedWarehouseRecord[]
  group: string
  params: URLSearchParams
  selectedId: string | null
  onSelect: (entry: WarehouseEntry, button?: HTMLElement) => void
  onFilters: (filters: Record<string, string | null>) => void
}) {
  const { locale } = useWikiContext()
  const filters = arcanaFilters(params, group)
  // As on the item board, a stat filter leaves every arcana in its place and dims the ones it does not match, so the
  // columns never jump; only the color filter takes arcana off the page.
  const listed = arcanaRows(entries, { ...filters, stats: [] }, locale)
  const changed = listed.some(({ entry }) => !!entry.changeKinds?.length)
  // The switch over the board keeps it to what the version on screen changed; a version that changed none shows all.
  const rows = changed && changedOnly(params) ? listed.filter(({ entry }) => !!entry.changeKinds?.length) : listed
  const before = useArcanaBefore(changed)
  const matches =
    filters.stats.length > 0 ? new Set(arcanaRows(entries, filters, locale).map(({ entry }) => entry.id)) : null
  const [top, ...lower] = [...new Set(rows.map(({ entry }) => entry.content.tier))]
  // Kept in the address, so it stays as the reader changes filters or shares the link.
  const pieces: Pieces = params.get("pieces") === String(PIECES_PER_COLOR) ? PIECES_PER_COLOR : 1
  // What the reader did with the lower tiers by hand; untouched, they follow the filters and the open entry.
  const [lowerChosen, setLowerChosen] = useState<boolean>()
  const chosen = arcanaChosenCodes(filters.stats)
  const selectedTier = rows.find(({ entry }) => entry.id === selectedId)?.entry.content.tier
  if (!rows.length || matches?.size === 0) return <EmptyGroup />

  const tierTitle = (tier: number) =>
    ARCANA_COLORS.some((color) => color === filters.color)
      ? arcanaGroupLabel(filters.color as ArcanaColor, tier, locale)
      : wikiText(locale, `Ngọc bậc ${romanTier(tier)}`, `Tier ${romanTier(tier)} arcana`)
  const inTier = (tier: number) => rows.filter(({ entry }) => entry.content.tier === tier)
  const body = (tier: number) => (
    <ArcanaTier
      rows={inTier(tier)}
      before={before}
      color={filters.color}
      pieces={pieces}
      chosen={chosen}
      matches={matches}
      selectedId={selectedId}
      onOpen={onSelect}
    />
  )
  // The lower tiers stay folded while filtering, as they are rarely what the reader wants; their line says how many
  // arcana in them match. They open by themselves only for the open entry.
  const lowerMatches = matches
    ? rows.filter(({ entry }) => lower.includes(entry.content.tier) && matches.has(entry.id)).length
    : 0
  const lowerChanged = rows.filter(
    ({ entry }) => lower.includes(entry.content.tier) && !!entry.changeKinds?.length,
  ).length
  const lowerOpen = lowerChosen ?? (selectedTier !== undefined && lower.includes(selectedTier))
  const lowerNames = [...lower].reverse().map(romanTier)
  const lowerTiers = lowerNames.join(wikiText(locale, " và ", " and "))
  return (
    <div className="wiki-arcana">
      {/* The highest tier on screen is the one builds use, so it is always open. */}
      <section className="wiki-warehouse-section" aria-label={tierTitle(top)}>
        <GroupHeading
          title={tierTitle(top)}
          count={inTier(top).length}
          aside={
            <PiecesSwitch
              pieces={pieces}
              onChange={(count) => onFilters({ pieces: count === 1 ? null : String(count) })}
            />
          }
        />
        {body(top)}
      </section>
      {lower.length > 0 && (
        // Lower tiers only stand in until a player owns the top one: one quiet line until asked for.
        <FoldedGroup
          title={
            wikiText(locale, `Ngọc bậc ${lowerTiers}`, `Tier ${lowerTiers} arcana`) +
            (lowerMatches
              ? wikiText(locale, ` (${lowerMatches} khớp)`, ` (${lowerMatches} match)`)
              : lowerChanged
                ? wikiText(locale, ` (${lowerChanged} thay đổi)`, ` (${lowerChanged} changed)`)
                : "")
          }
          count={lower.reduce((total, tier) => total + inTier(tier).length, 0)}
          open={lowerOpen}
          onToggle={() => setLowerChosen(!lowerOpen)}
        >
          <p className="wiki-arcana-lower-note">
            {wikiText(
              locale,
              `Chỉ số thấp hơn bậc ${romanTier(top)}, chỉ dùng khi chưa có đủ ngọc bậc ${romanTier(top)}.`,
              `Lower stats than tier ${romanTier(top)}; only worth using until you own enough tier ${romanTier(top)} arcana.`,
            )}
          </p>
          {lower.map((tier) => (
            <section key={tier} className="wiki-arcana-lower-tier" aria-label={tierTitle(tier)}>
              <h3>
                {tierTitle(tier)}
                <small>{inTier(tier).length}</small>
              </h3>
              {body(tier)}
            </section>
          ))}
        </FoldedGroup>
      )}
    </div>
  )
}
