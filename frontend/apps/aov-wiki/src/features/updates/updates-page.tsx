import { localeText } from "@aov/ui/lib/locale-text"
import { dateFormat } from "@aov/ui/lib/time-zone"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { useQueries, useQuery } from "@tanstack/react-query"
import { Link, useSearchParams } from "react-router"
import { CatalogHeading } from "../../layout/catalog-heading"
import { SlideRow } from "../../components/slide-row"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, wikiText, useWikiText, type WikiPatch, type WikiSeason } from "../../context/wiki-context"
import { heroCatalogQuery } from "../../lib/hero-api"
import { patchPath } from "../../lib/patch-address"
import { nearestPatch } from "../../lib/patch-places"
import { patchRelease } from "../../lib/seo/page-meta"
import { useKeptRows } from "../../lib/use-scroll-memory"
import {
  patchChangesQuery,
  patchReleasesQuery,
  releaseDateValue,
  testServerQuery,
  type PatchRelease,
} from "../../lib/updates-api"
import { useHeroForms } from "../../lib/hero-form-index"
import { PatchRow } from "./patch-row"
import type { HeroFace, HeroRow } from "./hero-rows"
import "./updates.css"

/** How many patches come into view at a time; each one reads its own notes. */
const BATCH = 12

/** The address keeps the season the reader picked, so going back finds the list as it was. */
const SEASON_PARAM = "season"

const DAY: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }

/** The heroes or forms a season brought into the game, each with its own face. */
function Arrivals({ label, heroes }: { label: string; heroes: (HeroFace & { id: string })[] }) {
  if (!heroes.length) return null
  return (
    <span className="wiki-updates-plate-new">
      {label}
      {heroes.map((hero) => (
        <span key={hero.id}>
          <span className="wiki-updates-plate-face" aria-hidden="true">
            {hero.image && <WikiImage frameWidth={32} src={hero.image} alt="" />}
          </span>
          {hero.name}
        </span>
      ))}
    </span>
  )
}

/**
 * A season's plate on the timeline: its name, the days of its first and last patch, how many patches it had, the
 * heroes it brought into the game and the new forms of heroes already out. It reads the same notes as its patches' rows.
 */
function SeasonPlate({
  season,
  releases,
  variants,
  faces,
}: {
  season: WikiSeason | undefined
  releases: PatchRelease[]
  variants: ReadonlyMap<string, WikiPatch>
  faces: ReadonlyMap<string, HeroFace>
}) {
  const scope = useWikiContext()
  const text = useWikiText()
  const forms = useHeroForms()
  const notes = useQueries({ queries: releases.map((release) => patchChangesQuery(scope, release, "HERO")) })
  const days = releases
    .map((release) => releaseDateValue(variants.get(release.variantId)?.regionalDate, release.effectiveAt))
    .filter((day): day is string => !!day)
    .map((day) => Date.parse(day.length === 10 ? `${day}T00:00:00Z` : day))
    .sort((a, b) => a - b)
  const format = dateFormat(scope.locale, DAY)
  // Oldest patch first. Each form that came out stands on its own: a hero's first form as a new hero, a later one as a
  // new form (ADR-024). The part a hero's forms share never brings the hero.
  const launched = forms
    .together([...notes].reverse().flatMap((note) => (note.data ?? []) as HeroRow[]))
    .flatMap((row) => {
      const launch = forms.launchOf(row)
      const face = faces.get(row.heroId ?? "")
      return launch && face ? [{ id: row.heroId ?? face.name, launch, ...face }] : []
    })
  const brought = launched.filter((hero) => hero.launch === "RELEASE")
  const newForms = launched.filter((hero) => hero.launch === "NEW_FORM")
  return (
    <header className="wiki-updates-plate">
      <h2>{season?.displayName ?? text("Ghi chú cập nhật", "Patch notes")}</h2>
      <span className="wiki-updates-plate-facts">
        {days.length > 0 && (
          <span>
            {format.format(days[0])}
            {days.length > 1 && ` – ${format.format(days.at(-1)!)}`}
          </span>
        )}
        <span>
          {text(`${releases.length} bản cập nhật`, releases.length === 1 ? "1 update" : `${releases.length} updates`)}
        </span>
      </span>
      <Arrivals label={text("Tướng mới", brought.length === 1 ? "New hero" : "New heroes")} heroes={brought} />
      <Arrivals label={text("Dạng mới", newForms.length === 1 ? "New form" : "New forms")} heroes={newForms} />
    </header>
  )
}

/** Says that no patch has the name in the address, over the whole list, and leads to the one nearest that day. */
function UnknownPatch({ name, releases }: { name: string; releases: readonly PatchRelease[] }) {
  const { href } = useWikiContext()
  const text = useWikiText()
  const near = nearestPatch(name, releases, (release) => patchRelease(release)?.day)
  return (
    <p className="wiki-updates-unknown" role="status">
      <WikiIcon name="info" size={16} />
      <span>{text("Chưa có bản cập nhật nào mang tên trong link.", "No update has the name in the link.")}</span>
      {near && <Link to={href(patchPath(near))}>{text(`Gần nhất: ${near.title}`, `Nearest: ${near.title}`)}</Link>}
    </p>
  )
}

/** `unknown` is the name of a patch that is not there: its address shows the list, with a line about it. */
export function UpdatesPage({ unknown }: { unknown?: string }) {
  const scope = useWikiContext()
  const { locale } = scope
  const t = localeText(locale)
  const text = useWikiText()
  const [params, setParams] = useSearchParams()
  const releases = useQuery(patchReleasesQuery(scope))
  // The newest patch on the game's test server leads the timeline, ahead of what has come out (ADR-052).
  const testServer = useQuery(testServerQuery(scope)).data?.[0]
  // Names and portraits come from the hero list the home page and the hero library already keep.
  const catalog = useQuery(heroCatalogQuery(scope))
  const seasons = scope.options?.seasons ?? []
  const variants = new Map(scope.options?.patches.map((patch) => [patch.id, patch]))
  const seasonOrder = (id: string | undefined) => seasons.find((season) => season.id === id)?.ordinal ?? -1

  const faces = new Map<string, HeroFace>()
  for (const hero of catalog.data?.items ?? []) {
    const portrait = hero.portrait?.currentVersion?.url
    const image = hero.head?.currentVersion?.url ?? portrait
    // A hero with forms has no face of its own in these lists: its pictures are one form's (ADR-024).
    faces.set(hero.id, hero.forms?.length ? { name: hero.name } : { name: hero.name, image, portrait })
    for (const form of hero.forms ?? [])
      faces.set(form.id, {
        name: form.name,
        image: form.head?.currentVersion?.url ?? form.portrait?.currentVersion?.url,
        portrait: form.portrait?.currentVersion?.url,
      })
  }

  // Newest first: seasons by their order, then patches by the game's order inside a season. The creation sequence only
  // breaks ties, since older patches can be entered after newer ones.
  const all = [...(releases.data ?? [])].sort((a, b) => {
    const [first, second] = [variants.get(a.variantId), variants.get(b.variantId)]
    return (
      seasonOrder(second?.seasonId) - seasonOrder(first?.seasonId) ||
      (second?.ordinal ?? 0) - (first?.ordinal ?? 0) ||
      b.sequence - a.sequence
    )
  })
  const seasonOf = (release: PatchRelease) => variants.get(release.variantId)?.seasonId ?? ""
  const listed = seasons.filter((season) => all.some((release) => seasonOf(release) === season.id))
  listed.sort((a, b) => b.ordinal - a.ordinal)
  const picked = listed.find((season) => season.id === params.get(SEASON_PARAM))?.id ?? null
  const ordered = picked ? all.filter((release) => seasonOf(release) === picked) : all
  const revealed = useKeptRows(ordered, `${scope.region}:${scope.locale}:${picked ?? ""}`, BATCH)
  const groups = new Map<string, PatchRelease[]>()
  for (const release of revealed.rows)
    groups.set(seasonOf(release), [...(groups.get(seasonOf(release)) ?? []), release])
  // A season's first patch is the one of its lowest order among every patch the market knows of it.
  const opener = (release: PatchRelease) => {
    const variant = variants.get(release.variantId)
    if (!variant) return false
    const first = Math.min(
      ...[...variants.values()].filter((entry) => entry.seasonId === variant.seasonId).map((entry) => entry.ordinal),
    )
    return variant.ordinal === first
  }
  // The patch in force stands larger in the list: the newest one while none is marked.
  const current = all.find((release) => variants.get(release.variantId)?.isCurrent) ?? all[0]
  const pick = (seasonId: string | null) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (seasonId) next.set(SEASON_PARAM, seasonId)
        else next.delete(SEASON_PARAM)
        return next
      },
      { replace: true },
    )

  return (
    <>
      <CatalogHeading title={text("Ghi chú cập nhật", "Patch notes")} count={all.length || undefined} />
      {unknown !== undefined && <UnknownPatch name={unknown} releases={all} />}
      {listed.length > 1 && (
        <nav className="wiki-updates-seasons" aria-label={text("Mùa", "Seasons")}>
          <SlideRow chosen={picked} row={{ className: "wiki-updates-seasons-row" }}>
            <button type="button" aria-pressed={!picked} onClick={() => pick(null)}>
              {text("Tất cả", "All")}
            </button>
            {listed.map((season) => (
              <button
                key={season.id}
                type="button"
                aria-pressed={picked === season.id}
                onClick={() => pick(picked === season.id ? null : season.id)}
              >
                {season.displayName}
              </button>
            ))}
          </SlideRow>
        </nav>
      )}
      {testServer && !picked && (
        <ol className="wiki-updates-test">
          <PatchRow release={testServer} faces={faces} testServer />
        </ol>
      )}
      {releases.isPending ? (
        <div className="wiki-updates-skeleton" role="status">
          <span className="sr-only">{t("Đang tải…", "Loading…")}</span>
          <span />
          <span />
          <span />
        </div>
      ) : releases.isError ? (
        <div role="status" className="wiki-updates-state">
          <p>{wikiText(locale, "Chưa tải được danh sách cập nhật.", "Could not load the updates.")}</p>
          <button type="button" onClick={() => void releases.refetch()}>
            {t("Thử lại", "Retry")}
          </button>
        </div>
      ) : !ordered.length ? (
        <p role="status" className="wiki-updates-state wiki-mascot-state">
          {wikiText(locale, "Chưa có bản cập nhật được công bố.", "No updates have been published yet.")}
        </p>
      ) : (
        <>
          {[...groups].map(([seasonId, items]) => (
            <section key={seasonId} className="wiki-updates-season">
              <SeasonPlate
                season={seasons.find((season) => season.id === seasonId)}
                releases={all.filter((release) => seasonOf(release) === seasonId)}
                variants={variants}
                faces={faces}
              />
              <ol>
                {items.map((release) => (
                  <PatchRow
                    key={release.id}
                    release={release}
                    variant={variants.get(release.variantId)}
                    faces={faces}
                    weight={opener(release) ? "opener" : release === current ? "current" : "regular"}
                  />
                ))}
              </ol>
            </section>
          ))}
          <InfiniteScroll
            query={revealed.loader}
            label={wikiText(locale, "Đang tải thêm bản cập nhật", "Loading more updates")}
          />
        </>
      )}
    </>
  )
}
