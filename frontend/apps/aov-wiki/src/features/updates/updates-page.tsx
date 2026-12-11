import { groupRows } from "@aov/ui/lib/hero-form-changes"
import { localeText } from "@aov/ui/lib/locale-text"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { useQueries, useQuery } from "@tanstack/react-query"
import { useSearchParams } from "react-router"
import { useWikiContext, wikiText, useWikiText, type WikiPatch, type WikiSeason } from "../../context/wiki-context"
import { heroCatalogQuery } from "../../lib/hero-api"
import { useKeptRows } from "../../lib/use-scroll-memory"
import {
  patchChangesQuery,
  patchReleasesQuery,
  releaseDateValue,
  testServerQuery,
  type PatchRelease,
} from "../../lib/updates-api"
import { FormFaces } from "../../components/form-faces"
import { FormTags } from "../../components/form-tags"
import { useHeroForms, type HeroForms } from "../../lib/hero-form-index"
import type { FormLabel } from "../../lib/hero-form-labels"
import { PatchRow } from "./patch-row"
import { UpdatesShowcase, type HeroFace, type HeroRow } from "./updates-showcase"
import "./updates.css"

/** How many patches come into view at a time; each one reads its own notes. */
const BATCH = 12

/** The address keeps the season the reader picked, so going back finds the list as it was. */
const SEASON_PARAM = "season"

const DAY: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }

/** A hero a season brought, or a hero a season gave a new form: its face and name, then the forms that came out. */
interface SeasonArrival {
  id: string
  name: string
  image?: string
  forms: FormLabel[]
}

/**
 * What a season brought into the game, from its patches' hero notes: the heroes that came out, then the new forms of
 * heroes that were already out (ADR-024). A hero with forms is named once, with the forms that came out this season.
 */
function seasonArrivals(rows: HeroRow[], forms: HeroForms, faces: ReadonlyMap<string, HeroFace>) {
  const heroes: SeasonArrival[] = []
  const newForms: SeasonArrival[] = []
  for (const group of forms.group(rows)) {
    const launched = groupRows(group)
      .map((row) => ({ row, kind: forms.kindOf(row) }))
      .filter(({ kind }) => kind === "RELEASE" || kind === "NEW_FORM")
    if (!launched.length) continue
    const face = faces.get(group.heroId)
    const look = forms.lookOf(group)
    const name = look?.name ?? face?.name
    if (!name) continue
    const labels = launched.flatMap(({ row }) => {
      const label = row.heroId === group.heroId ? undefined : forms.labelOf(row)
      return label ? [label] : []
    })
    const arrival = { id: group.heroId, name, image: face?.image ?? look?.image, forms: labels }
    if (launched.some(({ kind }) => kind === "RELEASE")) heroes.push(arrival)
    else newForms.push(arrival)
  }
  return { heroes, newForms }
}

function ArrivalList({ label, arrivals }: { label: string; arrivals: SeasonArrival[] }) {
  if (!arrivals.length) return null
  return (
    <span className="wiki-updates-plate-new">
      {label}
      {arrivals.map((hero) => {
        // A hero with forms is drawn as the forms that came out, each in its own picture, in the tags' order.
        const own = hero.forms.flatMap((form) => form.image ?? [])
        return (
          <span key={hero.id}>
            <span className="wiki-updates-plate-face" aria-hidden="true">
              <FormFaces images={own.length ? own : [hero.image]} frameWidth={32} />
            </span>
            {hero.name}
            <FormTags forms={hero.forms} pictures={!own.length} />
          </span>
        )
      })}
    </span>
  )
}

/**
 * A season's plate on the timeline: its name, the days of its first and last patch, how many patches it had, the
 * heroes it brought into the game and the new forms it gave heroes already out. It reads the same notes as its
 * patches' rows.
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
  const format = new Intl.DateTimeFormat(scope.locale, DAY)
  // Oldest patch first, so a hero's forms are listed in the order they came out.
  const rows = [...notes].reverse().flatMap((note) => (note.data ?? []) as HeroRow[])
  const { heroes, newForms } = seasonArrivals(rows, forms, faces)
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
      <ArrivalList label={text("Tướng mới", heroes.length === 1 ? "New hero" : "New heroes")} arrivals={heroes} />
      <ArrivalList label={text("Dạng mới", newForms.length === 1 ? "New form" : "New forms")} arrivals={newForms} />
    </header>
  )
}

export function UpdatesPage() {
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
    faces.set(hero.id, { name: hero.name, image, portrait })
    for (const form of hero.forms ?? [])
      faces.set(form.id, {
        name: form.name,
        image: form.head?.currentVersion?.url ?? form.portrait?.currentVersion?.url ?? image,
        portrait: form.portrait?.currentVersion?.url ?? portrait,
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
      <UpdatesShowcase releases={all} variants={variants} faces={faces} testServer={testServer} />
      {listed.length > 1 && (
        <nav className="wiki-updates-seasons" aria-label={text("Mùa", "Seasons")}>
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
                    weight={opener(release) ? "opener" : "regular"}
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
