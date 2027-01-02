import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { DialogTrigger } from "@aov/ui/components/public-overlay"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiImage } from "../../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { buildHref } from "../../../lib/build-address"
import { heroDetailQuery } from "../../../lib/hero-api"
import { currentScope } from "../../../lib/hero-forms"
import { patchDay } from "../../../lib/history-days"
import { versionDay } from "../../../lib/build-look"
import { useMediaQuery } from "../../../lib/use-media-query"
import { STATS_BESIDE } from "./build-bench"
import { BuildActives } from "./build-actives"
import { readBuildSet } from "./build-model"
import { BuildOverview } from "./build-overview"
import { BuildShare, type BuildShareSource } from "./build-share"
import { BuildStats, type BuildStatsReading } from "./build-stats"
import { BuildStatsBar } from "./build-stats-bar"
import type { SharedBuild, SharedPicture } from "./shared-build"
import { useLoadout } from "./use-loadout"
import "./build-bench.css"
import "./build-view.css"

/**
 * A build someone sent, as a page to read (ADR-092): the hero in the skin its maker chose with the build's name and
 * note, then the whole build and what it adds up to. "Open in Build" goes on to the editor with the same pieces.
 */
export function BuildView({
  build,
  items,
  ...source
}: BuildShareSource & {
  build: SharedBuild
  items: readonly (string | null)[]
}) {
  const { hero, query, catalog } = source
  const scope = useWikiContext()
  const { href, options, shownPatch } = scope
  const text = useWikiText()
  const beside = useMediaQuery(STATS_BESIDE)
  const loadout = useLoadout({ hero, set: query.set, slots: query.slots, catalog })
  const stats = loadout.read(items)
  const reading: BuildStatsReading = {
    stats,
    after: null,
    moments: loadout.readMoments(items),
    hero,
    own: loadout.own,
    slots: query.slots,
    counted: loadout.counted,
    pending: loadout.pending,
    hasSet: readBuildSet(query.set, (code) => catalog.enchantment.has(code)).some(Boolean),
  }
  const { name = null, day = null } = build.look ?? {}
  const current = shownPatch?.playedIn ? shownPatch : options?.patches.find((patch) => patch.isCurrent)
  const today = patchDay(current, current?.code)
  // A build made before the version in force says so: what it adds up to is read by the game of today.
  const version =
    day &&
    (today && day < today
      ? text(
          `Bản ${versionDay(day)}, nay đã là bản ${versionDay(today)}`,
          `Version ${versionDay(day)}, now on version ${versionDay(today)}`,
        )
      : text(`Bản ${versionDay(day)}`, `Version ${versionDay(day)}`))
  // The hero list has no wide artwork, so a build whose maker chose no skin reads the hero's own answer for it.
  const plain = !!hero && !build.skin?.art
  const detail = useQuery({ ...heroDetailQuery(hero?.id ?? "", currentScope(scope)), enabled: plain })
  const waits = plain && detail.isPending
  const portrait = build.hero?.art && !waits ? { url: build.hero.art } : undefined
  const art: SharedPicture | undefined = build.skin?.art ?? detail.data?.media.SPLASH?.currentVersion ?? portrait
  // Artwork is wide; a portrait, and a picture whose size is not known, stands upright at the edge.
  const wide = waits || (!!art?.width && !!art.height && art.width > art.height)

  return (
    <>
      <header className="wiki-build-view-head" data-art={art || waits ? (wide ? "wide" : "upright") : undefined}>
        {art && (
          <WikiImage
            key={art.url}
            className="wiki-build-view-art"
            src={art.url}
            focus={art.focalPoint}
            frameWidth={wide ? 960 : 420}
            loading="eager"
            alt=""
          />
        )}
        <div className="wiki-build-view-words">
          <h1>{name ?? build.hero?.name ?? text("Build", "Build")}</h1>
          {build.look?.note && <p>{build.look.note}</p>}
          {((name && build.hero) || build.skin || version) && (
            <div className="wiki-build-view-facts">
              {name && build.hero && (
                <strong>
                  {build.hero.head && <WikiImage src={build.hero.head} frameWidth={28} loading="eager" alt="" />}
                  {build.hero.name}
                </strong>
              )}
              {build.skin && <span>{build.skin.name}</span>}
              {version && <span>{version}</span>}
            </div>
          )}
        </div>
        <div className="wiki-build-view-ways">
          <Link to={href(buildHref(hero?.code, query))} data-main="">
            <WikiIcon name="carry" size={16} />
            {text("Mở trong Build", "Open in Build")}
          </Link>
          <BuildShare {...source}>
            <DialogTrigger>
              <WikiIcon name="share" size={16} />
              {text("Chia sẻ", "Share")}
            </DialogTrigger>
          </BuildShare>
        </div>
      </header>
      <div className="wiki-build-bench">
        <div className="wiki-build-bench-main">
          <section className="wiki-build-panel" data-part="overview">
            <BuildOverview
              query={query}
              hero={undefined}
              own={loadout.own}
              stats={stats}
              items={items}
              catalog={catalog}
            />
          </section>
        </div>
        {beside ? (
          <aside className="wiki-build-bench-stats" data-under-header>
            <div>
              <BuildStats {...reading} catalog={catalog} />
            </div>
            <BuildActives items={items} catalog={catalog} />
          </aside>
        ) : (
          <BuildStatsBar {...reading} items={items} catalog={catalog} />
        )}
      </div>
    </>
  )
}
