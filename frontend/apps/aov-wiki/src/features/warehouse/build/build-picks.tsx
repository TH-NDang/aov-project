import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { enchantmentBranches } from "@aov/ui/lib/hero-builds"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import type { PublicBuild } from "../../../lib/hero-api"
import { useUsualBuilds } from "../../../lib/use-hero-builds"
import type { HeroWay } from "../../../lib/usual-build"
import { buildQueryOf, type BuildQuery } from "../../../lib/build-address"
import { warehouseName, type WarehouseEntry, type WarehouseKind } from "../../../lib/warehouse-types"
import { EmptyArtwork, WarehouseArtwork } from "../warehouse-artwork"
import { sameBuild } from "./build-model"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-picks.css"

/** What each way to play is called on a wide page and, shorter, on a phone, whose line has little room for it. */
const WAYS: Record<HeroWay, { wide: readonly [string, string]; short: readonly [string, string] }> = {
  JUNGLE: { wide: ["Thường lên khi đi rừng", "Usual in the jungle"], short: ["Đi rừng", "Jungle"] },
  SUPPORT: { wide: ["Thường lên khi trợ thủ", "Usual as support"], short: ["Trợ thủ", "Support"] },
  LANE: { wide: ["Thường lên khi đi đường", "Usual in lane"], short: ["Đi đường", "Lane"] },
}

function Art({ entry, kind }: { entry: WarehouseEntry | undefined; kind: WarehouseKind }) {
  return entry ? <WarehouseArtwork entry={entry} kind={kind} /> : <EmptyArtwork kind={kind} />
}

/** One usual build on a line that puts it on the board: its six items, then its enchantments and talent. */
function Pick({
  build,
  label,
  current,
  wide,
  catalog,
  onApply,
}: {
  build: PublicBuild
  label: string
  current: boolean
  wide: boolean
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
        <span className="wiki-build-pick-name">{label}</span>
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
        <span className="wiki-build-pick-state" data-on={current ? "" : undefined}>
          {current ? (
            <>
              <WikiIcon name="check" size={14} />
              <span>{text("Đang dùng", "In use")}</span>
            </>
          ) : wide ? (
            text("Dùng bộ này", "Use it")
          ) : (
            text("Dùng", "Use")
          )}
        </span>
      </button>
    </li>
  )
}

/**
 * What top players usually build on the hero, as the hero page shows it (ADR-026), one line for each way to play it,
 * ready to put on the board. The one on the board is marked, so a reader sees which build they changed. A hero without
 * any takes no room.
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
  const wide = usePageLayout() === "wide"
  const { pending, usual } = useUsualBuilds(heroCode)

  if (pending)
    return (
      <div className="wiki-build-picks" aria-busy="true">
        <span className="wiki-build-pick-loading" />
      </div>
    )
  if (!usual.length) return null
  return (
    <ol className="wiki-build-picks" aria-label={text("Build thường lên", "Usual builds")}>
      {usual.map(({ way, build }) => (
        <Pick
          key={way}
          build={build}
          label={
            usual.length > 1
              ? text(...WAYS[way][wide ? "wide" : "short"])
              : wide
                ? text("Build thường lên", "Usual build")
                : text("Thường lên", "Usual")
          }
          wide={wide}
          current={sameBuild(buildQueryOf(build), current)}
          catalog={catalog}
          onApply={onApply}
        />
      ))}
    </ol>
  )
}
