import { Fragment, useMemo } from "react"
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
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { buildHref, buildQueryOf } from "../../../lib/build-address"
import { useBranchTone } from "../../../lib/use-branch-tone"
import { useUsualBuilds } from "../../../lib/use-hero-builds"
import {
  scattered,
  type ColorLine,
  type HeroWay,
  type StoneMix,
  type UsualBuild,
  type UsualPiece,
  type UsualSet,
} from "../../../lib/usual-build"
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

/** The players left in a place, each with something of their own, so its shares add up. */
function Scattered({ players, of }: { players: number; of: number }) {
  const text = useWikiText()
  return (
    <span className="wiki-usual-scattered">
      {text("Khác", "Other")}
      <Share players={players} of={of} />
    </span>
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
 * place of one of them, each right below the piece it stands in for. Pieces that only go in together share a frame.
 */
function UsualShelf({
  name,
  kind,
  pieces,
  sets = [],
  of,
  facts,
  numbered,
  named,
  heading: Heading = "h3",
}: {
  name: string
  kind: "item" | "enchantment" | "spell"
  pieces: readonly UsualPiece[]
  /** What others take in the place of several pieces as a whole. */
  sets?: readonly UsualSet[]
  of: number
  facts: PieceFacts
  numbered?: boolean
  /** Writes the name of each usual piece under it. */
  named?: boolean
  /** The level of its name: one lower under the name of a way. */
  heading?: "h3" | "h4"
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const places = pieces.map((piece, at) => {
    const wholes = sets.filter(({ from, ids }) => at >= from && at < from + ids.length)
    return { piece, rest: scattered(of, [piece, ...piece.instead, ...wholes]) }
  })
  return (
    <div
      className="wiki-usual-shelf"
      data-part={kind}
      data-sets={sets.length > 0 || undefined}
      style={{ gridTemplateColumns: `repeat(${pieces.length}, minmax(0, 1fr))` }}
    >
      <Heading className="wiki-usual-name-of">{name}</Heading>
      <ol className="wiki-usual-pieces">
        {places.map(({ piece, rest }, at) => {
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
              {piece.instead.length + rest > 0 && (
                <ul aria-label={text("Hay thay bằng", "Often replaced by")}>
                  {piece.instead.map((other) => (
                    <li key={other.id}>
                      <Piece kind={kind} id={other.id} facts={facts} small />
                      <Share players={other.players} of={of} />
                    </li>
                  ))}
                  {rest > 0 && (
                    <li>
                      <Scattered players={rest} of={of} />
                    </li>
                  )}
                </ul>
              )}
            </li>
          )
        })}
      </ol>
      {sets.length > 0 && (
        <ul className="wiki-usual-sets" aria-label={text("Hay thay cả bộ bằng", "Often replaced as a set by")}>
          {sets.map((set) => (
            <li key={set.ids.join()} style={{ gridColumn: `${set.from + 1} / span ${set.ids.length}` }}>
              {set.ids.map((id) => (
                <Piece key={id} kind={kind} id={id} facts={facts} small />
              ))}
              <Share players={set.players} of={of} />
            </li>
          ))}
        </ul>
      )}
      {(sets.length > 0 || places.some(({ piece, rest }) => piece.instead.length + rest > 0)) && <InsteadLine />}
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

/**
 * The usual arcana, a line for each colour: how its ten places are filled, and how others fill them instead. A colour
 * the ways to play the hero fill unlike has a line for each way.
 */
function UsualArcana({
  colors,
  usual,
  facts,
}: {
  colors: readonly ColorLine[]
  usual: readonly UsualBuild[]
  facts: PieceFacts
}) {
  const text = useWikiText()
  const instead = text("Hay thay bằng", "Often replaced by")
  const lines = colors.map(({ color, fills }) => ({
    color,
    fills: fills.map((fill) => ({ ...fill, rest: scattered(fill.of, [fill, ...fill.instead]) })),
  }))
  const varied = lines.some(({ fills }) => fills.some((fill) => fill.instead.length + fill.rest > 0))
  const split = colors.some(({ fills }) => fills.length > 1)
  const everyWay = usual.length === 2 ? (["Cả hai", "Both"] as const) : (["Tất cả", "All"] as const)
  return (
    <div className="wiki-usual-arcana" data-varied={varied || undefined} data-split={split || undefined}>
      <header>
        <h3 className="wiki-usual-name-of">{text(...BUILD_PART_NAMES.arcana)}</h3>
        {(split ? usual : usual.slice(0, 1)).map(({ way, arcana }) => (
          <span key={way} className="wiki-usual-page">
            <UsualRing stones={arcana.flatMap((entry) => entry.stones)} facts={facts} />
            {split && text(...WAYS[way])}
          </span>
        ))}
      </header>
      {varied && (
        <p className="wiki-usual-arcana-instead" aria-hidden="true">
          {instead}
        </p>
      )}
      <ol>
        {lines.map(({ color, fills }) => (
          <li key={color}>
            <span className="wiki-usual-color">{COLOR_NAMES[color] && text(...COLOR_NAMES[color]!)}</span>
            {fills.map((fill) => (
              <Fragment key={fill.way ?? "all"}>
                {split && (
                  <span className="wiki-usual-fill-way">{text(...(fill.way ? WAYS[fill.way] : everyWay))}</span>
                )}
                <StoneSet mix={fill} of={fill.of} facts={facts} />
                {fill.instead.length + fill.rest > 0 && (
                  <div className="wiki-usual-others" role="group" aria-label={instead}>
                    {fill.instead.map((mix) => (
                      <StoneSet
                        key={mix.stones.map((stone) => stone.id).join()}
                        mix={mix}
                        of={fill.of}
                        facts={facts}
                        small
                      />
                    ))}
                    {fill.rest > 0 && <Scattered players={fill.rest} of={fill.of} />}
                  </div>
                )}
              </Fragment>
            ))}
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

/** The items, enchantments and talent of one way to play the hero. */
function UsualGear({ build, facts, heading }: { build: UsualBuild; facts: PieceFacts; heading?: "h3" | "h4" }) {
  const text = useWikiText()
  return (
    <>
      <UsualShelf
        name={text("Trang bị", "Items")}
        kind="item"
        pieces={build.items}
        of={build.players}
        facts={facts}
        heading={heading}
        numbered
      />
      <div className="wiki-usual-parts">
        <UsualShelf
          name={text(...BUILD_PART_NAMES.enchantments)}
          kind="enchantment"
          pieces={build.enchantments}
          sets={build.enchantmentSets}
          of={build.players}
          facts={facts}
          heading={heading}
        />
        {build.spell && (
          <UsualShelf
            name={text(...BUILD_PART_NAMES.spell)}
            kind="spell"
            pieces={[build.spell]}
            of={build.players}
            facts={facts}
            heading={heading}
            named
          />
        )}
      </div>
    </>
  )
}

/** The armory's Build page takes the usual build as it is, to change an item or two. */
function OpenInBuild({ heroCode, build }: { heroCode: string; build: UsualBuild }) {
  const { href } = useWikiContext()
  const text = useWikiText()
  return (
    <Link className="wiki-usual-open" to={href(buildHref(heroCode, buildQueryOf(build.build)))}>
      <WikiIcon name="carry" size={14} />
      {text("Mở trong Build", "Open in Build")}
    </Link>
  )
}

/**
 * What the top players of every market usually build on the hero (ADR-026), added up instead of listed build by build:
 * the usual items, enchantments, talent and arcana, and for each piece what others take in its place. A hero played more
 * than one way shows every way at once, side by side. The section stays away while no market has a build of the hero.
 */
export function HeroBuilds({ heroCode }: { heroCode: string }) {
  const scope = useWikiContext()
  const { locale } = scope
  const text = useWikiText()
  const { usual, colors, readings } = useUsualBuilds(heroCode)
  const references = useQuery(wikiReferencesQuery(scope))
  const enchantments = useQuery(warehouseCatalogQuery("enchantments", scope))
  const arcana = useQuery(warehouseCatalogQuery("arcana", scope))
  const branchTone = useBranchTone()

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

  const [first] = usual
  if (!first) return null
  const players = usual.reduce((sum, build) => sum + build.players, 0)
  const newest = readings
    .flatMap((reading) => reading.sources)
    .reduce((best, source) => (source.capturedAt > best.capturedAt ? source : best))
  return (
    <section className="wiki-usual" aria-labelledby="wiki-hero-builds">
      <header className="wiki-hero-section-head">
        <h2 id="wiki-hero-builds" tabIndex={-1}>
          {text("Build thường lên", "Usual build")}
        </h2>
      </header>
      <div className="wiki-usual-origin">
        <MetaFacts
          facts={[
            {
              key: "players",
              icon: <WikiIcon name="badge" size={14} />,
              value: text(`${players} người chơi hàng đầu`, `${players} top players`),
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
        {usual.length === 1 && <OpenInBuild heroCode={heroCode} build={first} />}
      </div>
      {usual.length === 1 ? (
        <UsualGear build={first} facts={facts} />
      ) : (
        <div className="wiki-usual-ways">
          {usual.map((build) => (
            <section key={build.way} className="wiki-usual-way" aria-labelledby={`wiki-usual-${build.way}`}>
              <header>
                <h3 id={`wiki-usual-${build.way}`}>{text(...WAYS[build.way])}</h3>
                <span>{text(`${build.players} người`, `${build.players} players`)}</span>
                <OpenInBuild heroCode={heroCode} build={build} />
              </header>
              <UsualGear build={build} facts={facts} heading="h4" />
            </section>
          ))}
        </div>
      )}
      {colors.length > 0 && <UsualArcana colors={colors} usual={usual} facts={facts} />}
    </section>
  )
}
