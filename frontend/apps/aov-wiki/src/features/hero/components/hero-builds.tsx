import { useMemo, useState } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { ArcanaPagePeek } from "@aov/ui/components/arcana-page-card"
import { EntityReferencePopover } from "@aov/ui/components/entity-reference-popover"
import { gearKindOf } from "@aov/ui/components/gear-frame"
import { GearReferenceIcon } from "@aov/ui/components/gear-reference-icon"
import { LocalTime } from "@aov/ui/components/local-time"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { arcanaPageLevel, arcanaPageTotals, type ArcanaStatsOf } from "@aov/ui/lib/arcana-totals"
import { countryReferenceFlag } from "@aov/ui/lib/country-references"
import {
  createEntityIndex,
  referenceTranslation,
  type EntityKind,
  type EntityReference,
} from "@aov/ui/lib/entity-rich-text"
import { BUILD_PART_NAMES } from "@aov/ui/lib/hero-builds"
import { marketName } from "@aov/ui/lib/locale-text"
import { ViewSwitch } from "../../../components/view-switch"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { buildHref, buildQueryOf } from "../../../lib/build-address"
import { useBranchTone } from "../../../lib/use-branch-tone"
import { useUsualBuilds } from "../../../lib/use-hero-builds"
import type { HeroWay, StoneMix, UsualColor, UsualPiece } from "../../../lib/usual-build"
import { warehouseCatalogQuery } from "../../../lib/warehouse-api"
import { warehouseStatLabel } from "../../../lib/warehouse-types"
import { wikiReferencesQuery } from "../../../lib/wiki-references"
import "./hero-builds.css"

const CAPTURE_DAY: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" }

const WAYS: Record<HeroWay, readonly [string, string]> = {
  JUNGLE: ["Đi rừng", "Jungle"],
  SUPPORT: ["Trợ thủ", "Support"],
  LANE: ["Đi đường", "Lane"],
}

/** What draws the pieces of a build: their names and icons, and what the armory knows of them. */
interface PieceFacts {
  entities: Map<string, EntityReference>
  index: ReturnType<typeof createEntityIndex>
  /** The branch colour of each enchantment, by identifier, which rims its icon as in the game. */
  tones: Map<string, string>
  arcana: { stats: ArcanaStatsOf; tier: (id: string) => number | null | undefined }
}

/** One item, enchantment, arcana or talent in its socket: its icon opens the same card as a mention in Wiki text. */
function Piece({ kind, id, facts, small }: { kind: EntityKind; id: string; facts: PieceFacts; small?: boolean }) {
  const { locale } = useWikiContext()
  const entity = facts.entities.get(`${kind}:${id}`)
  const icon = (
    <GearReferenceIcon
      kind={gearKindOf(kind) ?? "item"}
      entity={entity}
      tone={facts.tones.get(id)}
      className="wiki-usual-icon"
    />
  )
  if (!entity) return <span data-small={small || undefined}>{icon}</span>
  const name = referenceTranslation(entity, locale)?.name ?? ""
  return (
    <EntityReferencePopover entity={entity} locale={locale} context="wiki" index={facts.index} label={name}>
      <button
        type="button"
        className="wiki-usual-piece"
        data-round={kind !== "item" || undefined}
        data-small={small || undefined}
        aria-label={name}
      >
        {icon}
      </button>
    </EntityReferencePopover>
  )
}

/** How many of the players chose it, as a share; the count itself is told on hover and to screen readers. */
function Share({ players, of }: { players: number; of: number }) {
  const text = useWikiText()
  const words = text(`${players} trong ${of} người chơi`, `${players} of ${of} players`)
  return (
    <WikiTip title={words}>
      <span className="wiki-usual-share">
        <span aria-hidden="true">{Math.round((players / of) * 100)}%</span>
        <span className="sr-only">{words}</span>
      </span>
    </WikiTip>
  )
}

/** The line between what is usual and what others take in place of one of its pieces. */
function InsteadLine() {
  const text = useWikiText()
  return (
    <p className="wiki-usual-instead" aria-hidden="true">
      {text("Hay thay bằng", "Often replaced by")}
    </p>
  )
}

/**
 * One part of the usual build: its pieces on one line, and under a line of its own only what other players take in
 * place of one of them, each right below the piece it stands in for.
 */
function UsualShelf({
  name,
  kind,
  pieces,
  of,
  facts,
  numbered,
  named,
}: {
  name: string
  kind: "item" | "enchantment" | "spell"
  pieces: readonly UsualPiece[]
  of: number
  facts: PieceFacts
  numbered?: boolean
  /** Writes the name of each usual piece under it. */
  named?: boolean
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  return (
    <div
      className="wiki-usual-shelf"
      data-part={kind}
      style={{ gridTemplateColumns: `repeat(${pieces.length}, minmax(0, 1fr))` }}
    >
      <h3>{name}</h3>
      <ol className="wiki-usual-pieces">
        {pieces.map((piece, at) => {
          const entity = named && facts.entities.get(`${kind}:${piece.id}`)
          return (
            <li key={piece.id}>
              <span className="wiki-usual-first">
                <Piece kind={kind} id={piece.id} facts={facts} />
                {numbered && (
                  <span className="wiki-usual-order" aria-hidden="true">
                    {at + 1}
                  </span>
                )}
                {entity && <span className="wiki-usual-name">{referenceTranslation(entity, locale)?.name}</span>}
                <Share players={piece.players} of={of} />
              </span>
              {piece.instead.length > 0 && (
                <ul aria-label={text("Hay thay bằng", "Often replaced by")}>
                  {piece.instead.map((other) => (
                    <li key={other.id}>
                      <Piece kind={kind} id={other.id} facts={facts} small />
                      <Share players={other.players} of={of} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ol>
      {pieces.some((piece) => piece.instead.length > 0) && <InsteadLine />}
    </div>
  )
}

const COLOR_NAMES: Record<string, readonly [string, string]> = {
  RED: ["Đỏ", "Red"],
  PURPLE: ["Tím", "Purple"],
  GREEN: ["Xanh", "Green"],
}

/** The ten stones of one colour, each told by what it gives: many stones of a colour share one picture. */
function StoneSet({ mix, of, facts, small }: { mix: StoneMix; of: number; facts: PieceFacts; small?: boolean }) {
  const { locale } = useWikiContext()
  return (
    <div className="wiki-usual-mix">
      <ul>
        {mix.stones.map((stone) => (
          <li key={stone.id}>
            <span className="wiki-usual-stone">
              <Piece kind="arcana" id={stone.id} facts={facts} small={small} />
              <span className="wiki-usual-count">×{stone.quantity}</span>
            </span>
            <span className="wiki-usual-gives">
              {facts.arcana
                .stats(stone.id)
                ?.map((stat) => warehouseStatLabel(stat.key, undefined, locale))
                .join(", ")}
            </span>
          </li>
        ))}
      </ul>
      <Share players={mix.players} of={of} />
    </div>
  )
}

/** The usual arcana page, a line for each colour: how its ten places are filled, and how others fill them instead. */
function UsualArcana({ colors, of, facts }: { colors: readonly UsualColor[]; of: number; facts: PieceFacts }) {
  const text = useWikiText()
  const instead = text("Hay thay bằng", "Often replaced by")
  const varied = colors.some((entry) => entry.instead.length > 0)
  return (
    <div className="wiki-usual-arcana" data-varied={varied || undefined}>
      <header>
        <h3>{text(...BUILD_PART_NAMES.arcana)}</h3>
        <UsualRing stones={colors.flatMap((entry) => entry.stones)} facts={facts} />
      </header>
      {varied && (
        <p className="wiki-usual-arcana-instead" aria-hidden="true">
          {instead}
        </p>
      )}
      <ol>
        {colors.map((entry) => (
          <li key={entry.color}>
            <span className="wiki-usual-color">{COLOR_NAMES[entry.color] && text(...COLOR_NAMES[entry.color]!)}</span>
            <StoneSet mix={entry} of={of} facts={facts} />
            {entry.instead.length > 0 && (
              <div className="wiki-usual-others" role="group" aria-label={instead}>
                {entry.instead.map((mix) => (
                  <StoneSet key={mix.stones.map((stone) => stone.id).join()} mix={mix} of={of} facts={facts} small />
                ))}
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}

/** The level ring of the usual arcana page; it opens the page with its totals. */
function UsualRing({ stones, facts }: { stones: StoneMix["stones"]; facts: PieceFacts }) {
  const { locale } = useWikiContext()
  const page = stones.map((entry) => ({ id: entry.id, count: entry.quantity }))
  return (
    <ArcanaPagePeek
      level={arcanaPageLevel(page, facts.arcana.tier)}
      totals={arcanaPageTotals(page, facts.arcana.stats)}
      pieces={stones.map((entry) => {
        const entity = facts.entities.get(`arcana:${entry.id}`)
        return {
          key: entry.id,
          name: entity ? (referenceTranslation(entity, locale)?.name ?? "") : "",
          entity,
          count: entry.quantity,
          stats: facts.arcana.stats(entry.id),
        }
      })}
      peek={(piece, face) =>
        piece.entity ? (
          <EntityReferencePopover
            entity={piece.entity}
            locale={locale}
            context="wiki"
            index={facts.index}
            label={piece.name}
          >
            <button type="button" className="wiki-usual-piece" data-round aria-label={`${piece.name} ×${piece.count}`}>
              {face}
            </button>
          </EntityReferencePopover>
        ) : null
      }
      locale={locale}
      className="wiki-usual-ring"
    />
  )
}

function Flag({ code }: { code: string }) {
  const { locale } = useWikiContext()
  const flag = countryReferenceFlag(code)
  const name = marketName(code, locale)
  if (!flag) return <span>{name}</span>
  return (
    <WikiTip title={name}>
      <img className="wiki-usual-flag" src={flag} alt={name} />
    </WikiTip>
  )
}

/**
 * What the top players of every market usually build on the hero (ADR-026), added up instead of listed build by build:
 * the usual items, enchantments, talent and arcana, and for each piece what others take in its place. The section stays
 * away while no market has a build of the hero.
 */
export function HeroBuilds({ heroCode }: { heroCode: string }) {
  const scope = useWikiContext()
  const { locale, href } = scope
  const text = useWikiText()
  const { usual, readings } = useUsualBuilds(heroCode)
  const references = useQuery(wikiReferencesQuery(scope))
  const enchantments = useQuery(warehouseCatalogQuery("enchantments", scope))
  const arcana = useQuery(warehouseCatalogQuery("arcana", scope))
  const branchTone = useBranchTone()
  const [chosen, setWay] = useState<HeroWay | null>(null)

  const facts = useMemo<PieceFacts>(() => {
    const entities = references.data?.entities ?? []
    const stones = new Map(
      (arcana.data ?? []).flatMap((entry) => (entry.kind === "arcana" ? [[entry.id, entry.content] as const] : [])),
    )
    return {
      entities: new Map(entities.map((entity) => [`${entity.kind}:${entity.id}`, entity])),
      index: createEntityIndex(entities, locale, references.data?.fallbackLocale ?? "vi-VN"),
      tones: new Map(
        (enchantments.data ?? []).flatMap((entry) => {
          const tone = entry.kind === "enchantments" ? branchTone(entry.content.branchCode) : undefined
          return tone ? [[entry.id, tone] as const] : []
        }),
      ),
      arcana: { stats: (id) => stones.get(id)?.stats ?? undefined, tier: (id) => stones.get(id)?.tier },
    }
  }, [references.data, enchantments.data, arcana.data, branchTone, locale])

  const shown = usual.find((entry) => entry.way === chosen) ?? usual[0]
  if (!shown) return null
  const newest = readings
    .flatMap((reading) => reading.sources)
    .reduce((best, source) => (source.capturedAt > best.capturedAt ? source : best))
  return (
    <section className="wiki-usual" aria-labelledby="wiki-hero-builds">
      <header className="wiki-hero-section-head" data-choices={usual.length > 1 || undefined}>
        <h2 id="wiki-hero-builds" tabIndex={-1}>
          {text("Build thường lên", "Usual build")}
        </h2>
        {usual.length > 1 && (
          <ViewSwitch
            label={text("Cách chơi", "Way to play")}
            options={usual.map(({ way }) => ({ value: way, label: text(...WAYS[way]) }))}
            value={shown.way}
            onChange={setWay}
          />
        )}
      </header>
      <div className="wiki-usual-origin">
        <MetaFacts
          facts={[
            {
              key: "players",
              icon: <WikiIcon name="badge" size={14} />,
              value: text(`${shown.players} người chơi hàng đầu`, `${shown.players} top players`),
            },
            {
              key: "markets",
              value: (
                <span className="wiki-usual-flags">
                  {readings.map((reading) => (
                    <Flag key={reading.regionCode} code={reading.regionCode} />
                  ))}
                </span>
              ),
            },
            {
              key: "captured",
              icon: <WikiIcon name="season" size={14} />,
              label: text("Ghi ngày", "Recorded"),
              value: (
                <LocalTime
                  value={newest.capturedAt}
                  sourceTimeZone={newest.sourceTimeZone}
                  format={CAPTURE_DAY}
                  locale={locale}
                />
              ),
            },
          ]}
        />
        {/* The armory's Build page takes the usual build as it is, to change an item or two. */}
        <Link className="wiki-usual-open" to={href(buildHref(heroCode, buildQueryOf(shown.build)))}>
          <WikiIcon name="carry" size={14} />
          {text("Mở trong Build", "Open in Build")}
        </Link>
      </div>
      <UsualShelf
        name={text("Trang bị", "Items")}
        kind="item"
        pieces={shown.items}
        of={shown.players}
        facts={facts}
        numbered
      />
      <div className="wiki-usual-parts">
        <UsualShelf
          name={text(...BUILD_PART_NAMES.enchantments)}
          kind="enchantment"
          pieces={shown.enchantments}
          of={shown.players}
          facts={facts}
        />
        {shown.spell && (
          <UsualShelf
            name={text(...BUILD_PART_NAMES.spell)}
            kind="spell"
            pieces={[shown.spell]}
            of={shown.players}
            facts={facts}
            named
          />
        )}
      </div>
      {shown.arcana.length > 0 && <UsualArcana colors={shown.arcana} of={shown.players} facts={facts} />}
    </section>
  )
}
