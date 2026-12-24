import { enchantmentBranches } from "@aov/ui/lib/hero-builds"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import type { PublicBuild } from "../../../lib/hero-api"
import { useHeroBuilds } from "../../../lib/use-hero-builds"
import { MarketSwitch } from "../../../components/market-switch"
import { buildQueryOf, type BuildQuery } from "../../../lib/build-address"
import { warehouseName, type WarehouseEntry, type WarehouseKind } from "../../../lib/warehouse-types"
import { EmptyArtwork, WarehouseArtwork } from "../warehouse-artwork"
import { sameBuild } from "./build-model"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-picks.css"

function Art({ entry, kind }: { entry: WarehouseEntry | undefined; kind: WarehouseKind }) {
  return entry ? <WarehouseArtwork entry={entry} kind={kind} /> : <EmptyArtwork kind={kind} />
}

/** One recommended build as a card that puts it on the board: its six items, then its enchantments and talent. */
function PickCard({
  build,
  label,
  current,
  catalog,
  onApply,
}: {
  build: PublicBuild
  label: string
  current: boolean
  catalog: BuildCatalog
  onApply: (query: BuildQuery) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const items = [...build.items].sort((a, b) => a.slot - b.slot).map((item) => catalog.item.get(item.code ?? ""))
  const branches = enchantmentBranches(build.enchantments)
  const enchantments = [...branches.main, ...branches.side].map((entry) => catalog.enchantment.get(entry.code ?? ""))
  const spell = build.spellCode ? catalog.spell.get(build.spellCode) : undefined
  const names = [...items, spell].flatMap((entry) => (entry ? [warehouseName(entry, locale)] : []))
  return (
    <li>
      <button
        type="button"
        className="wiki-build-pick"
        aria-pressed={current}
        onClick={() => onApply(buildQueryOf(build))}
      >
        <span className="wiki-build-pick-head">
          <span>{label}</span>
          {current ? (
            <span className="wiki-build-pick-state" data-on="">
              <WikiIcon name="check" size={14} />
              {text("Đang dùng", "In use")}
            </span>
          ) : (
            <span className="wiki-build-pick-state">{text("Dùng bộ này", "Use it")}</span>
          )}
        </span>
        <span className="wiki-build-pick-items" aria-hidden="true">
          {items.map((entry, at) => (
            <Art key={at} entry={entry} kind="items" />
          ))}
        </span>
        <span className="wiki-build-pick-rest" aria-hidden="true">
          {enchantments.map((entry, at) => (
            <Art key={at} entry={entry} kind="enchantments" />
          ))}
          <span className="wiki-build-pick-spell">
            <Art entry={spell} kind="spells" />
            {spell && warehouseName(spell, locale)}
          </span>
        </span>
        <span className="sr-only">{names.join(", ")}</span>
      </button>
    </li>
  )
}

/**
 * The builds the game recommends for the hero, as the hero page lists them (ADR-026), each ready to put on the board.
 * The one on the board is marked, so a reader sees which build they changed. A hero without any takes no room.
 */
export function BuildPicks({
  heroCode,
  current,
  catalog,
  onApply,
}: {
  heroCode: string
  current: BuildQuery
  catalog: BuildCatalog
  onApply: (query: BuildQuery) => void
}) {
  const text = useWikiText()
  const { reading, sources, markets, market, setMarket } = useHeroBuilds(heroCode)

  if (reading.isPending)
    return (
      <div className="wiki-build-picks" aria-busy="true">
        <span className="wiki-build-pick-loading" />
        <span className="wiki-build-pick-loading" />
      </div>
    )
  if (!sources.length) return null
  return (
    <div className="wiki-build-picks-block" aria-busy={reading.isPlaceholderData}>
      <MarketSwitch markets={markets} market={market} onChange={setMarket} />
      <ol className="wiki-build-picks" aria-label={text("Build đề cử", "Recommended builds")}>
        {sources.flatMap((source) =>
          source.builds.map((build, at) => (
            <PickCard
              key={`${source.captureId}:${build.contentKey}`}
              build={build}
              label={source.builds.length > 1 ? `${source.sourceLabel} #${at + 1}` : source.sourceLabel}
              current={sameBuild(buildQueryOf(build), current)}
              catalog={catalog}
              onApply={onApply}
            />
          )),
        )}
      </ol>
    </div>
  )
}
