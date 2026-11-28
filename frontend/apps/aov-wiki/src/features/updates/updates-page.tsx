import { localeText } from "@aov/ui/lib/locale-text"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { ChangeKindMark } from "../../components/change-tag"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { TooltipProvider } from "@aov/ui/components/tooltip"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useRevealedRows } from "@aov/ui/hooks/use-revealed-rows"
import { patchChangeLabel } from "../../lib/change-kinds"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { WikiTip } from "../../components/wiki-tip"
import { useWikiContext, wikiText, type WikiPatch, useWikiText } from "../../context/wiki-context"
import { changeSetKind } from "../../lib/wiki-change-format"
import { heroCatalogQuery } from "../../lib/hero-api"
import { patchChangesQuery, patchReleasesQuery, releaseDateValue, type PatchRelease } from "../../lib/updates-api"
import { patchDayLabel } from "../../lib/patch-day-label"
import { UpdatesShowcase, type HeroFace, type HeroRow } from "./updates-showcase"
import "./updates.css"

/** The order readers look for: who is new, who was remade, who got stronger, who got weaker, then the rest. */
const KIND_ORDER = ["RELEASE", "ADDED", "REWORK", "BUFF", "NERF", "ADJUSTMENT", "BALANCE", "FIX", "UPDATED", "REMOVED"]

/** How many portraits a row shows before it counts the rest: what fits beside the text, or across a small phone. */
const FACES = { wide: 8, compact: 6 }

/** How many hero names a kind's tooltip lists before it counts the rest. */
const TIP_NAMES = 6

/** How many patches come into view at a time; each one reads its own summary. */
const BATCH = 12

const kindRank = (kind: string) => KIND_ORDER.indexOf(kind) + 1 || 99

/**
 * One patch of the list, read at a glance: its day large with the year under it; its name with "Current" when it is in
 * force; the patch's own one-line summary of what it brought; how many heroes it changed with a mark and a number for
 * each kind of change; and the faces of those heroes, ordered by kind, each with its kind's mark on the corner. Resting
 * the pointer on a kind's mark names the kind and its heroes; on a face, the hero and what changed.
 */
function PatchRow({
  release,
  variant,
  faces,
}: {
  release: PatchRelease
  variant?: WikiPatch
  faces: ReadonlyMap<string, HeroFace>
}) {
  const scope = useWikiContext()
  const { locale, href } = scope
  const text = useWikiText()
  const faceCount = FACES[usePageLayout()]
  // The day as the market set it, written as the home page writes it (dd/mm), the year under it.
  const zone = scope.regions.find((market) => market.code === scope.region)?.timeZone ?? "Asia/Ho_Chi_Minh"
  const released = releaseDateValue(variant?.regionalDate, release.effectiveAt)
  const day = released ? patchDayLabel(released, zone) : null
  const year = released ? patchDayLabel(released, zone, "year") : null
  // The same notes the patch page reads, so opening the patch afterwards needs no second request.
  const changes = useQuery(patchChangesQuery(scope, release, "HERO"))
  const rows: HeroRow[] = changes.data ?? []
  const kinds = new Map<string, number>()
  for (const row of rows) {
    const kind = changeSetKind(row) ?? "UPDATED"
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1)
  }
  const ordered = [...kinds].sort(([a], [b]) => kindRank(a) - kindRank(b) || a.localeCompare(b))
  // The faces follow the same order as the counts, so each kind's heroes stand together.
  const heroes = rows
    .map((row) => ({
      kind: changeSetKind(row) ?? "UPDATED",
      hero: faces.get(row.heroId ?? "") ?? faces.get(row.holderId ?? ""),
    }))
    .sort((a, b) => kindRank(a.kind) - kindRank(b.kind))
  const pictured = heroes.filter((entry): entry is { kind: string; hero: HeroFace & { image: string } } =>
    Boolean(entry.hero?.image),
  )
  const names = heroes.flatMap(({ hero }) => (hero ? [hero.name] : []))
  const tally = ordered.map(([kind, count]) => `${count} ${patchChangeLabel(kind, locale)}`).join(", ")
  // A kind's tooltip names its heroes, the first few and how many more.
  const kindNames = (kind: string) => {
    const of = heroes.flatMap((entry) => (entry.kind === kind && entry.hero ? [entry.hero.name] : []))
    const shown = of.slice(0, TIP_NAMES).join(", ")
    return of.length > TIP_NAMES
      ? `${shown} ${text(`và ${of.length - TIP_NAMES} tướng khác`, `and ${of.length - TIP_NAMES} more`)}`
      : shown
  }

  return (
    <li>
      <Link
        to={href(`/updates/${release.code}`)}
        className="wiki-updates-row"
        data-current={variant?.isCurrent || undefined}
      >
        <span className="wiki-updates-when">
          {day ? (
            <>
              <span className="wiki-updates-day">{day}</span>
              <span className="wiki-updates-year">{year}</span>
            </>
          ) : (
            <span className="wiki-updates-day">{release.code}</span>
          )}
        </span>
        <span className="wiki-updates-copy">
          <span className="wiki-updates-title">
            <strong>{release.title || release.code}</strong>
            {variant?.isCurrent && <span className="wiki-updates-current">{text("Đang áp dụng", "Current")}</span>}
          </span>
          {release.summary && <span className="wiki-updates-brief">{release.summary}</span>}
          {changes.isError ? (
            <span className="wiki-updates-summary">
              {text("Chưa tải được tóm tắt thay đổi.", "The summary of changes could not be loaded.")}
            </span>
          ) : rows.length ? (
            <span
              className="wiki-updates-summary"
              aria-label={`${text(`${rows.length} tướng`, rows.length === 1 ? "1 hero" : `${rows.length} heroes`)}: ${tally}`}
            >
              <b aria-hidden="true">
                {text(`${rows.length} tướng`, rows.length === 1 ? "1 hero" : `${rows.length} heroes`)}
              </b>
              {ordered.map(([kind, count]) => (
                <WikiTip
                  key={kind}
                  title={
                    <>
                      <ChangeKindMark kind={kind} size={16} />
                      {patchChangeLabel(kind, locale)} ·{" "}
                      {text(`${count} tướng`, count === 1 ? "1 hero" : `${count} heroes`)}
                    </>
                  }
                  line={kindNames(kind)}
                >
                  <span className="wiki-updates-kind" data-kind={kind} aria-hidden="true">
                    <ChangeKindMark kind={kind} size={18} />
                    <b>{count}</b>
                  </span>
                </WikiTip>
              ))}
            </span>
          ) : null}
        </span>
        <span className="wiki-updates-faces" aria-busy={changes.isPending || undefined}>
          {pictured.slice(0, faceCount).map(({ kind, hero }, index) => (
            <WikiTip key={index} title={hero.name} line={patchChangeLabel(kind, locale)}>
              <span className="wiki-updates-face">
                <WikiImage frameWidth={32} src={hero.image} alt="" />
                <span className="wiki-updates-face-pip">
                  <ChangeKindMark kind={kind} size={14} />
                </span>
              </span>
            </WikiTip>
          ))}
          {rows.length > faceCount && pictured.length >= faceCount && (
            <span className="wiki-updates-more" aria-hidden="true">
              +{rows.length - faceCount}
            </span>
          )}
          {names.length > 0 && <span className="sr-only">{names.join(", ")}</span>}
        </span>
        <WikiIcon name="chevronRight" size={20} />
      </Link>
    </li>
  )
}

export function UpdatesPage() {
  const scope = useWikiContext()
  const { locale } = scope
  const t = localeText(locale)
  const releases = useQuery(patchReleasesQuery(scope))
  // Names and portraits come from the hero list the home page and the hero library already keep.
  const catalog = useQuery(heroCatalogQuery(scope))
  const seasons = scope.options?.seasons ?? []
  const variants = new Map(scope.options?.patches.map((patch) => [patch.id, patch]))
  const seasonOrder = (id: string | undefined) => seasons.find((season) => season.id === id)?.ordinal ?? -1

  const faces = new Map<string, HeroFace>()
  for (const hero of catalog.data?.items ?? []) {
    const image = hero.head?.currentVersion?.url ?? hero.portrait?.currentVersion?.url
    faces.set(hero.id, { name: hero.name, image })
    for (const form of hero.forms ?? [])
      faces.set(form.id, {
        name: form.name,
        image: form.head?.currentVersion?.url ?? form.portrait?.currentVersion?.url ?? image,
      })
  }

  // Newest first: seasons by their order, then patches by the game's order inside a season. The creation sequence only
  // breaks ties, since older patches can be entered after newer ones.
  const ordered = [...(releases.data ?? [])].sort((a, b) => {
    const [first, second] = [variants.get(a.variantId), variants.get(b.variantId)]
    return (
      seasonOrder(second?.seasonId) - seasonOrder(first?.seasonId) ||
      (second?.ordinal ?? 0) - (first?.ordinal ?? 0) ||
      b.sequence - a.sequence
    )
  })
  const revealed = useRevealedRows(ordered, `${scope.region}:${scope.locale}`, BATCH)
  const groups = new Map<string, PatchRelease[]>()
  for (const release of revealed.rows) {
    const season = variants.get(release.variantId)?.seasonId ?? ""
    groups.set(season, [...(groups.get(season) ?? []), release])
  }
  const total = (seasonId: string) =>
    ordered.filter((release) => (variants.get(release.variantId)?.seasonId ?? "") === seasonId).length

  return (
    <>
      <UpdatesShowcase releases={ordered} variants={variants} faces={faces} />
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
              <header className="wiki-updates-heading">
                <h2>
                  {seasons.find((season) => season.id === seasonId)?.displayName ??
                    t("Ghi chú cập nhật", "Patch notes")}
                  <small>
                    {wikiText(
                      locale,
                      `${total(seasonId)} bản cập nhật`,
                      total(seasonId) === 1 ? "1 update" : `${total(seasonId)} updates`,
                    )}
                  </small>
                </h2>
              </header>
              {/* Marks and faces name themselves in a tooltip; neighbouring ones open without a new wait. */}
              <TooltipProvider delayDuration={120}>
                <ol>
                  {items.map((release) => (
                    <PatchRow
                      key={release.id}
                      release={release}
                      variant={variants.get(release.variantId)}
                      faces={faces}
                    />
                  ))}
                </ol>
              </TooltipProvider>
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
