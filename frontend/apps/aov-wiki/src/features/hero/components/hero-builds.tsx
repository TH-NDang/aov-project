import { useMemo, useState, type ReactNode } from "react"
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
import type { Choice, EnchantmentGroup, HeroWay, UsualBuild } from "../../../lib/usual-build"
import { warehouseCatalogQuery } from "../../../lib/warehouse-api"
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

/** The six usual items in buying order, each over what is held in its place. */
function UsualItems({ usual, facts }: { usual: UsualBuild; facts: PieceFacts }) {
  const text = useWikiText()
  const swaps = usual.items.some((item) => item.instead.length > 0)
  return (
    <div className="wiki-usual-shelf">
      <ol className="wiki-usual-items">
        {usual.items.map((item, at) => (
          <li key={item.id}>
            <span className="wiki-usual-first">
              <Piece kind="item" id={item.id} facts={facts} />
              <span className="wiki-usual-order" aria-hidden="true">
                {at + 1}
              </span>
              <Share players={item.players} of={usual.players} />
            </span>
            {item.instead.length > 0 && (
              <ul aria-label={text("Hay thay bằng", "Often replaced by")}>
                {item.instead.map((other) => (
                  <li key={other.id}>
                    <Piece kind="item" id={other.id} facts={facts} small />
                    <Share players={other.players} of={usual.players} />
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
      {swaps && (
        <p className="wiki-usual-instead" aria-hidden="true">
          {text("Hay thay bằng", "Often replaced by")}
        </p>
      )}
    </div>
  )
}

function EnchantmentChoice({ group, of, facts }: { group: EnchantmentGroup; of: number; facts: PieceFacts }) {
  return (
    <span className="wiki-usual-group">
      {group.ids.map((id) => (
        <Piece key={id} kind="enchantment" id={id} facts={facts} />
      ))}
      <Share players={group.players} of={of} />
    </span>
  )
}

function UsualArcana({ usual, facts }: { usual: UsualBuild; facts: PieceFacts }) {
  const { locale } = useWikiContext()
  const page = usual.arcana.map((entry) => ({ id: entry.id, count: entry.quantity }))
  return (
    <>
      <ArcanaPagePeek
        level={arcanaPageLevel(page, facts.arcana.tier)}
        totals={arcanaPageTotals(page, facts.arcana.stats)}
        pieces={usual.arcana.map((entry) => {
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
              <button
                type="button"
                className="wiki-usual-piece"
                data-round
                aria-label={`${piece.name} ×${piece.count}`}
              >
                {face}
              </button>
            </EntityReferencePopover>
          ) : null
        }
        locale={locale}
        className="wiki-usual-ring"
      />
      {usual.arcana.map((entry) => (
        <span key={entry.id} className="wiki-usual-stone">
          <Piece kind="arcana" id={entry.id} facts={facts} />
          <span className="wiki-usual-count">×{entry.quantity}</span>
        </span>
      ))}
    </>
  )
}

function UsualSpells({ spells, of, facts }: { spells: readonly Choice[]; of: number; facts: PieceFacts }) {
  const { locale } = useWikiContext()
  return spells.map((spell) => {
    const entity = facts.entities.get(`spell:${spell.id}`)
    return (
      <span key={spell.id} className="wiki-usual-spell">
        <Piece kind="spell" id={spell.id} facts={facts} />
        <span>
          <span>{entity && referenceTranslation(entity, locale)?.name}</span>
          <Share players={spell.players} of={of} />
        </span>
      </span>
    )
  })
}

/** The flag of a market; it names the market itself unless its name stands beside it (`named`). */
function Flag({ code, named }: { code: string; named?: boolean }) {
  const { locale } = useWikiContext()
  const flag = countryReferenceFlag(code)
  const name = marketName(code, locale)
  if (!flag) return named ? null : <span>{name}</span>
  if (named) return <img className="wiki-usual-flag" src={flag} alt="" />
  return (
    <WikiTip title={name}>
      <img className="wiki-usual-flag" src={flag} alt={name} />
    </WikiTip>
  )
}

function Part({ name, part, children }: { name: string; part: string; children: ReactNode }) {
  return (
    <div data-part={part}>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  )
}

/**
 * What the top players of every market usually build on the hero (ADR-026), added up instead of listed build by build:
 * the six usual items and what goes in their place, then the talent, enchantments and arcana, and what one market does
 * unlike the others. The section stays away while no market has a build of the hero.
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
      <UsualItems usual={shown} facts={facts} />
      <dl className="wiki-usual-parts">
        <Part name={text(...BUILD_PART_NAMES.enchantments)} part="enchantments">
          <span className="wiki-usual-branch">
            {shown.main.map((group) => (
              <EnchantmentChoice key={group.ids.join()} group={group} of={shown.players} facts={facts} />
            ))}
          </span>
          <span className="wiki-usual-branch">
            {shown.side.map((group) => (
              <EnchantmentChoice key={group.ids.join()} group={group} of={shown.players} facts={facts} />
            ))}
          </span>
        </Part>
        {shown.arcana.length > 0 && (
          <Part name={text(...BUILD_PART_NAMES.arcana)} part="arcana">
            <UsualArcana usual={shown} facts={facts} />
          </Part>
        )}
        {shown.spells.length > 0 && (
          <Part name={text(...BUILD_PART_NAMES.spell)} part="spell">
            <UsualSpells spells={shown.spells} of={shown.players} facts={facts} />
          </Part>
        )}
      </dl>
      {shown.markets.length > 0 && (
        <div className="wiki-usual-markets">
          <h3>{text("Mỗi nơi chuộng", "What each market prefers")}</h3>
          <ul>
            {shown.markets.map((market) => (
              <li key={market.regionCode}>
                <Flag code={market.regionCode} named />
                <span className="wiki-usual-market">{marketName(market.regionCode, locale)}</span>
                {market.items.map((item) => (
                  <Piece key={item.id} kind="item" id={item.id} facts={facts} small />
                ))}
                {market.spells.map((spell) => (
                  <Piece key={spell.id} kind="spell" id={spell.id} facts={facts} small />
                ))}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
