import { useMemo, type ReactNode } from "react"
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
import { PRIMARY_SLOTS } from "@aov/ui/lib/enchantment-set"
import { BUILD_PART_NAMES } from "@aov/ui/lib/hero-builds"
import { marketName } from "@aov/ui/lib/locale-text"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { buildHref, buildQueryOf } from "../../../lib/build-address"
import { useBranchTone } from "../../../lib/use-branch-tone"
import { useUsualBuilds } from "../../../lib/use-hero-builds"
import type { Choice, HeroWay, StoneMix, UsualBuild, UsualColor, UsualPiece } from "../../../lib/usual-build"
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

/**
 * The usual items or enchantments on one line, and under a rule what other players take in the place of each, right
 * below it. The two side enchantments stand apart from the three of the main branch by an empty column.
 */
function UsualRow({
  name,
  kind,
  pieces,
  of,
  facts,
  heading: Heading,
}: {
  name: string
  kind: "item" | "enchantment"
  pieces: readonly UsualPiece[]
  of: number
  facts: PieceFacts
  heading: "h3" | "h4"
}) {
  const text = useWikiText()
  const instead = text("Thay bằng", "Replaced by")
  const main = kind === "enchantment" ? PRIMARY_SLOTS.length : pieces.length
  return (
    <div className="wiki-usual-row">
      <Heading className="wiki-usual-name">{name}</Heading>
      <ol className="wiki-usual-places">
        {pieces.map((piece, at) => (
          <li key={piece.id} style={{ gridColumn: at < main ? at + 1 : at + 2 }}>
            <span className="wiki-usual-first">
              <Piece kind={kind} id={piece.id} facts={facts} />
              <Share players={piece.players} of={of} />
            </span>
            {piece.instead.length > 0 && <Others kind={kind} choices={piece.instead} of={of} facts={facts} />}
          </li>
        ))}
      </ol>
      {pieces.some((piece) => piece.instead.length > 0) && (
        <p className="wiki-usual-instead" aria-hidden="true">
          {instead}
        </p>
      )}
    </div>
  )
}

/** What other players take in the place of one piece, the most common first. */
function Others({
  kind,
  choices,
  of,
  facts,
}: {
  kind: EntityKind
  choices: readonly Choice[]
  of: number
  facts: PieceFacts
}) {
  const text = useWikiText()
  return (
    <ul className="wiki-usual-others" aria-label={text("Thay bằng", "Replaced by")}>
      {choices.map((other) => (
        <li key={other.id}>
          <Piece kind={kind} id={other.id} facts={facts} small />
          <Share players={other.players} of={of} />
        </li>
      ))}
    </ul>
  )
}

/** The usual talent on a line of its own, so that it does not read as one of the enchantments. */
function UsualTalent({
  spell,
  of,
  facts,
  heading: Heading,
}: {
  spell: UsualPiece
  of: number
  facts: PieceFacts
  heading: "h3" | "h4"
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const entity = facts.entities.get(`spell:${spell.id}`)
  return (
    <div className="wiki-usual-lines">
      <div className="wiki-usual-head">
        <Heading className="wiki-usual-name">{text(...BUILD_PART_NAMES.spell)}</Heading>
        {spell.instead.length > 0 && (
          <span className="wiki-usual-beside" aria-hidden="true">
            {text("Thay bằng", "Replaced by")}
          </span>
        )}
      </div>
      <div className="wiki-usual-line">
        <div className="wiki-usual-talent">
          <Piece kind="spell" id={spell.id} facts={facts} />
          <span className="wiki-usual-gives">{entity && referenceTranslation(entity, locale)?.name}</span>
          <Share players={spell.players} of={of} />
        </div>
        {spell.instead.length > 0 && <Others kind="spell" choices={spell.instead} of={of} facts={facts} />}
      </div>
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

/** The usual arcana, a line for each colour: how its ten sockets are filled, and beside it how others fill them. */
function UsualArcana({
  colors,
  of,
  facts,
  heading: Heading,
  note,
}: {
  colors: readonly UsualColor[]
  of: number
  facts: PieceFacts
  heading: "h3" | "h4"
  /** Whose arcana it is, where one page stands for every way to play. */
  note?: ReactNode
}) {
  const text = useWikiText()
  const instead = text("Thay bằng", "Replaced by")
  const varies = colors.some((usual) => usual.instead.length > 0)
  return (
    <div className="wiki-usual-lines wiki-usual-arcana">
      <div className="wiki-usual-head">
        <Heading className="wiki-usual-name">{text(...BUILD_PART_NAMES.arcana)}</Heading>
        {note}
        <UsualRing stones={colors.flatMap((entry) => entry.stones)} facts={facts} />
        {varies && (
          <span className="wiki-usual-beside" aria-hidden="true">
            {instead}
          </span>
        )}
      </div>
      <ol>
        {colors.map((usual) => (
          <li
            key={usual.color}
            className="wiki-usual-line"
            aria-label={COLOR_NAMES[usual.color] && text(...COLOR_NAMES[usual.color]!)}
          >
            <StoneSet mix={usual} of={of} facts={facts} />
            {usual.instead.length > 0 && (
              <div className="wiki-usual-mixes" role="group" aria-label={instead}>
                <span className="wiki-usual-below" aria-hidden="true">
                  {instead}
                </span>
                {usual.instead.map((mix) => (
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

/** Everything of one way to play the hero; its arcana is left out where one page stands for every way. */
function UsualParts({
  build,
  facts,
  heading,
  arcana,
}: {
  build: UsualBuild
  facts: PieceFacts
  heading: "h3" | "h4"
  arcana: boolean
}) {
  const text = useWikiText()
  const same = { of: build.players, facts, heading }
  return (
    <>
      <UsualRow name={text("Trang bị", "Items")} kind="item" pieces={build.items} {...same} />
      <UsualRow
        name={text(...BUILD_PART_NAMES.enchantments)}
        kind="enchantment"
        pieces={build.enchantments}
        {...same}
      />
      {build.spell && <UsualTalent spell={build.spell} {...same} />}
      {arcana && build.arcana.length > 0 && <UsualArcana colors={build.arcana} {...same} />}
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
  const { usual, shared, readings } = useUsualBuilds(heroCode)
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
      <div className="wiki-usual-ways" data-split={usual.length > 1 || undefined} data-shared={shared ? "" : undefined}>
        {usual.length === 1 ? (
          <div className="wiki-usual-panel">
            <UsualParts build={first} facts={facts} heading="h3" arcana />
          </div>
        ) : (
          usual.map((build) => (
            <section key={build.way} className="wiki-usual-panel" aria-labelledby={`wiki-usual-${build.way}`}>
              <header>
                <h3 id={`wiki-usual-${build.way}`}>{text(...WAYS[build.way])}</h3>
                <span>{text(`${build.players} người`, `${build.players} players`)}</span>
                <OpenInBuild heroCode={heroCode} build={build} />
              </header>
              <UsualParts build={build} facts={facts} heading="h4" arcana={!shared} />
            </section>
          ))
        )}
        {shared && (
          <div className="wiki-usual-panel">
            <UsualArcana
              colors={shared}
              of={players}
              facts={facts}
              heading="h3"
              note={
                <span className="wiki-usual-note">
                  {usual.length === 2 ? text("Cả hai cách chơi", "Both ways") : text("Mọi cách chơi", "Every way")}
                </span>
              }
            />
          </div>
        )}
      </div>
    </section>
  )
}
