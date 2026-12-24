import { useMemo, useState, type ReactNode } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { EntityReferencePopover } from "@aov/ui/components/entity-reference-popover"
import { GearReferenceIcon } from "@aov/ui/components/gear-reference-icon"
import { gearKindOf } from "@aov/ui/components/gear-frame"
import { LocalTime } from "@aov/ui/components/local-time"
import { ArcanaPagePeek } from "@aov/ui/components/arcana-page-card"
import { arcanaPageLevel, arcanaPageTotals, type ArcanaStatsOf } from "@aov/ui/lib/arcana-totals"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import {
  createEntityIndex,
  referenceTranslation,
  type EntityKind,
  type EntityReference,
} from "@aov/ui/lib/entity-rich-text"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiContext, wikiText, useWikiText } from "../../../context/wiki-context"
import { wikiReferencesQuery } from "../../../lib/wiki-references"
import { warehouseCatalogQuery } from "../../../lib/warehouse-api"
import { useBranchTone } from "../../../lib/use-branch-tone"
import { PatchName } from "../../../components/hero-patch-name"
import type { BuildSource, PublicBuild } from "../../../lib/hero-api"
import { useHeroBuilds } from "../../../lib/use-hero-builds"
import { MarketSwitch } from "../../../components/market-switch"
import { buildHref, buildQueryOf } from "../../../lib/build-address"
import { marketName } from "@aov/ui/lib/locale-text"
import { BUILD_PART_NAMES, buildsHaveArcana, chosenTogether, enchantmentBranches } from "@aov/ui/lib/hero-builds"
import "./hero-builds.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"

const CAPTURE_DAY: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" }

type Entities = Map<string, EntityReference>
/** The branch colour of each enchantment, by identifier, which rims its icon as in the game. */
type Tones = Map<string, string>
type EntityIndex = ReturnType<typeof createEntityIndex>
/** What the armory knows of each arcana, by identifier: its stats for the page totals and its tier for the level. */
type ArcanaFacts = { stats: ArcanaStatsOf; tier: (id: string) => number | null | undefined }

/**
 * The ring before a build's arcana, as in the game: the page's level in it, and on hover the card every app shows for
 * an arcana page, whose stones open the same card as a mention in Wiki text, with the way to their page.
 */
function BuildArcanaRing({
  build,
  facts,
  entities,
  index,
  locale,
}: {
  build: PublicBuild
  facts: ArcanaFacts
  entities: Entities
  index: EntityIndex
  locale: string
}) {
  const page = build.arcana.map((entry) => ({ id: entry.arcanaId, count: entry.quantity }))
  return (
    <ArcanaPagePeek
      level={arcanaPageLevel(page, facts.tier)}
      totals={arcanaPageTotals(page, facts.stats)}
      pieces={build.arcana.map((entry) => {
        const entity = entities.get(`arcana:${entry.arcanaId}`)
        return {
          key: entry.arcanaId,
          name: entity ? (referenceTranslation(entity, locale)?.name ?? "") : "",
          entity,
          count: entry.quantity,
          stats: facts.stats(entry.arcanaId),
        }
      })}
      peek={(piece, face) =>
        piece.entity ? (
          <EntityReferencePopover entity={piece.entity} locale={locale} context="wiki" index={index} label={piece.name}>
            <button
              type="button"
              className="wiki-build-trigger"
              data-round
              aria-label={`${piece.name} ×${piece.count}`}
            >
              {face}
            </button>
          </EntityReferencePopover>
        ) : null
      }
      locale={locale}
      className="wiki-build-ring"
    />
  )
}

/** One item, enchantment, arcana or spell in its socket: its icon opens the same card as a mention in Wiki text. */
function Piece({
  kind,
  id,
  entities,
  index,
  tones,
  round,
  count,
  children,
}: {
  kind: EntityKind
  id: string
  entities: Entities
  index: EntityIndex
  tones: Tones
  round?: boolean
  /** How many of it the build holds, written small under its icon, as arcana pages count their pieces. */
  count?: number
  children?: ReactNode
}) {
  const { locale } = useWikiContext()
  const entity = entities.get(`${kind}:${id}`)
  const name = entity ? (referenceTranslation(entity, locale)?.name ?? "") : ""
  const icon = (
    <span className="wiki-build-piece" data-round={round || undefined} data-counted={count != null || undefined}>
      <GearReferenceIcon
        kind={gearKindOf(kind) ?? "item"}
        entity={entity}
        tone={tones.get(id)}
        className="wiki-build-icon"
      />
      {count != null && <span className="wiki-build-count">×{count}</span>}
      {children}
    </span>
  )
  if (!entity) return icon
  return (
    <EntityReferencePopover entity={entity} locale={locale} context="wiki" index={index} label={name}>
      <button type="button" className="wiki-build-trigger" aria-label={name}>
        {icon}
      </button>
    </EntityReferencePopover>
  )
}

/** What a build is made of, named once: above the first build when they line up in columns, on each build otherwise. */
function useBuildLabels() {
  const { locale } = useWikiContext()
  return {
    items: wikiText(locale, ...BUILD_PART_NAMES.items),
    enchantments: wikiText(locale, ...BUILD_PART_NAMES.enchantments),
    arcana: wikiText(locale, ...BUILD_PART_NAMES.arcana),
    spell: wikiText(locale, ...BUILD_PART_NAMES.spell),
  }
}

function BuildRow({
  heroCode,
  build,
  number,
  withArcana,
  entities,
  index,
  tones,
  arcanaFacts,
}: {
  heroCode: string
  build: PublicBuild
  /** The build's place in the list; a list of one names none. */
  number?: number
  /** Whether the list has a column for arcana at all. */
  withArcana: boolean
  entities: Entities
  index: EntityIndex
  tones: Tones
  arcanaFacts: ArcanaFacts
}) {
  const { locale, href } = useWikiContext()
  const text = useWikiText()
  const labels = useBuildLabels()
  const spell = build.spellId ? entities.get(`spell:${build.spellId}`) : undefined
  const enchantments = enchantmentBranches(build.enchantments)
  const piece = (kind: EntityKind, id: string, round?: boolean, extra?: ReactNode, count?: number) => (
    <Piece
      key={`${kind}:${id}`}
      kind={kind}
      id={id}
      entities={entities}
      index={index}
      tones={tones}
      round={round}
      count={count}
    >
      {extra}
    </Piece>
  )
  return (
    <li className="wiki-build">
      <div className="wiki-build-name">
        {number != null && <h3>{text(`Bộ ${number}`, `Build ${number}`)}</h3>}
        {build.positions.length > 1 && <span>{text(...chosenTogether(build.positions.length))}</span>}
        {/* The armory's Build page takes the build as it is, to change an item or two. */}
        <Link className="wiki-build-open" to={href(buildHref(heroCode, buildQueryOf(build)))}>
          <WikiIcon name="carry" size={14} />
          {text("Mở trong Build", "Open in Build")}
        </Link>
      </div>
      <dl>
        <div data-part="items">
          <dt>{labels.items}</dt>
          <dd>
            {build.items.map((item) =>
              piece("item", item.itemId, false, <span className="wiki-build-order">{item.slot}</span>),
            )}
          </dd>
        </div>
        <div data-part="enchantments">
          <dt>{labels.enchantments}</dt>
          <dd>
            {enchantments.main.map((entry) => piece("enchantment", entry.enchantmentId, true))}
            <span className="wiki-build-split" aria-hidden="true" />
            {enchantments.side.map((entry) => piece("enchantment", entry.enchantmentId, true))}
          </dd>
        </div>
        {withArcana && (
          <div data-part="arcana">
            <dt>{labels.arcana}</dt>
            <dd>
              {build.arcana.length ? (
                <>
                  <BuildArcanaRing
                    build={build}
                    facts={arcanaFacts}
                    entities={entities}
                    index={index}
                    locale={locale}
                  />
                  {build.arcana.map((entry) => piece("arcana", entry.arcanaId, true, undefined, entry.quantity))}
                </>
              ) : (
                <span className="wiki-build-missing">{text("Chưa có bảng ngọc", "No arcana page yet")}</span>
              )}
            </dd>
          </div>
        )}
        <div data-part="spell">
          <dt>{labels.spell}</dt>
          <dd>
            {build.spellId && piece("spell", build.spellId, true)}
            {spell && <span>{referenceTranslation(spell, locale)?.name}</span>}
          </dd>
        </div>
      </dl>
    </li>
  )
}

/** The builds of one tab of the game's recommendations, with where and when they were read. */
function BuildSourceBlock({
  heroCode,
  source,
  regionCode,
  entities,
  index,
  tones,
  arcanaFacts,
}: {
  heroCode: string
  source: BuildSource
  /** The market the builds were read in; left out when the switch above already says it. */
  regionCode?: string
  entities: Entities
  index: EntityIndex
  tones: Tones
  arcanaFacts: ArcanaFacts
}) {
  const { locale, options } = useWikiContext()
  const text = useWikiText()
  const labels = useBuildLabels()
  const patch = options?.patches.find((item) => item.code === source.patchCode)
  // A phone starts from the first build, the one the game lists first, a wide page from three; the rest open on request.
  const limit = usePageLayout() === "compact" ? 1 : 3
  const [expanded, setExpanded] = useState(false)
  const shown = expanded ? source.builds : source.builds.slice(0, limit)
  const withArcana = buildsHaveArcana(source.builds)
  const hidden = source.builds.length - limit

  return (
    <div className="wiki-builds-source">
      <p className="wiki-builds-origin">
        {/* Where and when, in as few words as tell it; the missing arcana is said where it would stand. */}
        <MetaFacts
          facts={[
            { key: "source", icon: <WikiIcon name="badge" size={14} />, value: source.sourceLabel },
            regionCode && {
              key: "server",
              icon: <WikiIcon name="globe" size={14} />,
              value: marketName(regionCode, locale),
            },
            {
              key: "captured",
              icon: <WikiIcon name="season" size={14} />,
              label: text("Chụp ngày", "Captured"),
              value: (
                <LocalTime
                  value={source.capturedAt}
                  sourceTimeZone={source.sourceTimeZone}
                  format={CAPTURE_DAY}
                  locale={locale}
                />
              ),
            },
            source.patchCode && {
              key: "patch",
              icon: <WikiIcon name="patch" size={14} />,
              label: text("Bản", "Version"),
              value: patch ? <PatchName patch={patch} /> : source.patchCode,
            },
          ]}
        />
      </p>
      <ol className="wiki-build-list" data-arcana={withArcana || undefined}>
        {/* The column names when the builds line up as rows; each build still names its own parts for assistive technology. */}
        <li className="wiki-build-columns" aria-hidden="true">
          <span />
          <span>{labels.items}</span>
          <span>{labels.enchantments}</span>
          <span>{labels.spell}</span>
        </li>
        {shown.map((build, position) => (
          <BuildRow
            key={build.contentKey}
            heroCode={heroCode}
            build={build}
            number={source.builds.length > 1 ? position + 1 : undefined}
            withArcana={withArcana}
            entities={entities}
            index={index}
            tones={tones}
            arcanaFacts={arcanaFacts}
          />
        ))}
      </ol>
      {hidden > 0 && (
        <button
          type="button"
          className="wiki-hero-more"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <WikiIcon name="chevron" size={16} />
          {expanded ? text("Thu gọn", "Show less") : text(`Xem thêm ${hidden} bộ`, `Show ${hidden} more`)}
        </button>
      )}
    </div>
  )
}

/**
 * The builds the game recommends for this hero, as last captured and confirmed (ADR-026). The section stays away when
 * nothing has been captured for the hero, so most pages are unchanged until captures cover them.
 */
export function HeroBuilds({ heroCode }: { heroCode: string }) {
  const scope = useWikiContext()
  const { locale } = scope
  const { reading, sources, markets, market, setMarket } = useHeroBuilds(heroCode)
  const references = useQuery(wikiReferencesQuery(scope))
  const enchantments = useQuery(warehouseCatalogQuery("enchantments", scope))
  const arcana = useQuery(warehouseCatalogQuery("arcana", scope))
  const branchTone = useBranchTone()
  const settings = references.data
  const entities = useMemo(
    () => new Map((settings?.entities ?? []).map((entity) => [`${entity.kind}:${entity.id}`, entity])),
    [settings],
  )
  const index = useMemo(
    () => createEntityIndex(settings?.entities ?? [], locale, settings?.fallbackLocale ?? "vi-VN"),
    [settings, locale],
  )
  const tones = useMemo(
    () =>
      new Map(
        (enchantments.data ?? []).flatMap((entry) => {
          const tone = entry.kind === "enchantments" ? branchTone(entry.content.branchCode) : undefined
          return tone ? [[entry.id, tone] as const] : []
        }),
      ),
    [enchantments.data, branchTone],
  )
  const arcanaFacts = useMemo<ArcanaFacts>(() => {
    const found = new Map(
      (arcana.data ?? []).flatMap((entry) => (entry.kind === "arcana" ? [[entry.id, entry.content] as const] : [])),
    )
    return { stats: (id) => found.get(id)?.stats ?? undefined, tier: (id) => found.get(id)?.tier }
  }, [arcana.data])
  if (!sources.length) return null

  return (
    <section className="wiki-builds" aria-labelledby="wiki-hero-builds" aria-busy={reading.isPlaceholderData}>
      <header className="wiki-hero-section-head" data-choices={markets.length > 1 || undefined}>
        <h2 id="wiki-hero-builds" tabIndex={-1}>
          {wikiText(locale, "Build đề cử", "Recommended builds")}
          <small>{sources.reduce((total, source) => total + source.builds.length, 0)}</small>
        </h2>
        <MarketSwitch markets={markets} market={market} onChange={setMarket} />
      </header>
      {sources.map((source) => (
        <BuildSourceBlock
          key={source.captureId}
          heroCode={reading.data!.heroCode}
          source={source}
          regionCode={markets.length > 1 ? undefined : reading.data!.regionCode}
          entities={entities}
          index={index}
          tones={tones}
          arcanaFacts={arcanaFacts}
        />
      ))}
    </section>
  )
}
