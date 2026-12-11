import { changeKindRank } from "@aov/ui/lib/change-kinds"
import { groupKinds } from "@aov/ui/lib/hero-form-changes"
import { localeText } from "@aov/ui/lib/locale-text"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useEffect, useRef } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link, useLocation, useParams } from "react-router"
import { ChangeKindMark } from "../../components/change-tag"
import { useWikiContext, wikiText, useWikiText } from "../../context/wiki-context"
import { armoryShelves } from "../../lib/patch-armory"
import { releaseSummary } from "../../lib/patch-summary"
import { patchSourceLinks } from "../../lib/patch-sources"
import { notFoundMeta, patchMeta } from "../../lib/seo/page-meta"
import { usePageHead } from "../../lib/seo/use-page-head"
import { patchReleasesQuery, releaseDateValue, type PatchRelease } from "../../lib/updates-api"
import { PatchArmory } from "./patch-armory"
import { PatchBanner, type BannerHero } from "./patch-banner"
import { PatchFixes } from "./patch-fixes"
import { PatchHeroes } from "./patch-hero-notes"
import { PatchMarketChips } from "./patch-markets"
import { PatchOverview, type OverviewKind, type OverviewTile } from "./patch-overview"
import { PatchSectionBar, type BarSection } from "./patch-section-bar"
import { PATCH_VIDEOS_ID, PatchVideoTimeline, usePatchVideos } from "./patch-videos"
import { ReleaseDate } from "./release-date"
import { TestServerLead, TestServerNote, TestServerTag } from "./test-server-lead"
import { usePatchNotes } from "./use-patch-notes"
import "./updates.css"

/** How many heroes stand as cards in the head of the page; a last card counts them all. */
const CAST = 6

/** How many fixed things a count names before it stops. */
const FIX_NAMES = 3

/**
 * The notes of one patch: a head with its heroes and when each market got it, a count of everything it holds, its
 * videos, then a bar of its sections that stays in view while the heroes, the armory and the fixes scroll by. A patch
 * on the game's test server (ADR-052) reads the same way: its changes come from the test server's notes, and its heroes
 * and armory are drawn as they are now, since the patch has not come out yet.
 */
export function PatchContent({ release, testServer = false }: { release: PatchRelease; testServer?: boolean }) {
  const scope = useWikiContext()
  const { locale, href } = scope
  const t = localeText(locale)
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  const { hash } = useLocation()
  const notes = usePatchNotes(release, testServer)
  const { variant, heroes, armory, fixes } = notes
  const season = scope.options?.seasons.find((item) => item.id === variant?.seasonId)
  const videos = usePatchVideos(release.variantId).data ?? []
  const fixesTitle = text("Sửa lỗi và tối ưu", "Fixes and optimisations")
  const heroTitle = text("Tướng", "Heroes")
  const heroId = notes.heroSection?.id ?? "patch-hero"

  // The head: the heroes with the strongest changes first, over the splash art of the first one that has it.
  const byKind = [...heroes].sort((a, b) => changeKindRank(a.kind ?? "UPDATED") - changeKindRank(b.kind ?? "UPDATED"))
  const cast: BannerHero[] = byKind.slice(0, CAST).map((entry) => ({
    id: entry.id,
    name: entry.name,
    kind: entry.kind ?? "UPDATED",
    portrait: entry.portrait ?? entry.image,
    portraits: entry.portraits,
    settled: entry.settled,
  }))
  const backdrop = byKind.find((entry) => entry.splash)?.splash

  const summary = releaseSummary(release.summary)
  const links = patchSourceLinks(release.sources, notes.recordedSource ?? summary.source)
  const markets =
    (release.markets?.length ?? 0) > 0 || links.length > 0 ? (
      <PatchMarketChips
        markets={release.markets ?? []}
        sources={links}
        headDay={!testServer && !!releaseDateValue(variant?.regionalDate, release.effectiveAt)}
      />
    ) : null
  const facts = testServer ? (
    <TestServerLead release={release} tag={false} />
  ) : (
    <MetaFacts
      look="pairs"
      facts={[
        season?.displayName && { key: "season", label: text("Mùa", "Season"), value: season.displayName },
        releaseDateValue(variant?.regionalDate, release.effectiveAt) && {
          key: "date",
          label: text("Áp dụng", "In effect"),
          value: <ReleaseDate regionalDate={variant?.regionalDate} effectiveAt={release.effectiveAt} />,
        },
      ]}
    />
  )
  const tag = testServer ? (
    <TestServerTag />
  ) : variant?.isCurrent ? (
    <span className="wiki-updates-current">{text("Đang áp dụng", "Current")}</span>
  ) : null

  // The counts under the head, and the bar of sections: the same sections, each with how many entries it holds.
  // A hero with forms stands under every kind its forms took, with the forms that took it (ADR-024).
  const kinds: OverviewKind[] = groupKinds(heroes.flatMap((entry) => entry.kinds)).map((kind) => ({
    kind,
    heroes: heroes
      .filter((entry) => entry.kinds.includes(kind))
      .map((entry) => {
        const took = entry.parts.filter((part) => part.kind === kind)
        const labels = took.flatMap((part) => (part.form ? [part.form] : []))
        // The forms that took the kind, each in its own picture; the shared part alone stands as every form.
        const images = labels.length
          ? labels.flatMap((label) => label.image ?? [])
          : took.some((part) => part.shared)
            ? entry.formImages
            : undefined
        return { id: entry.id, name: entry.name, image: entry.image, images, forms: labels }
      }),
  }))
  const order = notes.shopGroups.map((group) => group.code)
  const tiles = (
    [
      heroes.length > 0 && {
        key: "heroes",
        target: heroId,
        count: heroes.length,
        label: heroTitle,
        detail: kinds.map(({ kind, heroes: of }) => (
          <span key={kind} className="wiki-updates-kind" data-kind={kind}>
            <ChangeKindMark kind={kind} size={14} />
            {of.length}
          </span>
        )),
      },
      ...armory.map((section) => {
        const shelves = armoryShelves(section.entries, order)
        const changed = section.entries.length - shelves.added.length - shelves.removed.length
        const parts = [
          shelves.added.length > 0 && text(`${shelves.added.length} mới`, `${shelves.added.length} new`),
          shelves.removed.length > 0 && text(`${shelves.removed.length} bị gỡ`, `${shelves.removed.length} removed`),
          changed > 0 &&
            (shelves.added.length || shelves.removed.length) &&
            text(`${changed} thay đổi`, `${changed} changed`),
        ].filter(Boolean)
        return {
          key: section.domain,
          target: section.id,
          count: section.entries.length,
          label: text(...section.title),
          detail: parts.length ? parts.join(", ") : undefined,
        }
      }),
      fixes.length > 0 && {
        key: "fixes",
        target: "patch-fixes",
        count: fixes.length,
        label: text("Sửa lỗi", "Fixes"),
        detail: `${fixes
          .slice(0, FIX_NAMES)
          .map((entry) => entry.name)
          .join(", ")}${fixes.length > FIX_NAMES ? "…" : ""}`,
      },
      videos.length > 0 && {
        key: "videos",
        target: PATCH_VIDEOS_ID,
        count: videos.length,
        label: text("Video", "Videos"),
      },
    ] as (OverviewTile | false)[]
  ).filter((tile): tile is OverviewTile => tile !== false)
  // The bar stands under the videos and leads to the notes below it, so it has no tab for them.
  const bar: BarSection[] = tiles
    .filter((tile) => tile.key !== "videos")
    .map((tile) => ({
      id: tile.target,
      label: tile.key === "fixes" ? text("Sửa lỗi", "Fixes") : tile.label,
      count: tile.count,
    }))
  // A video of a form names the form with its hero; a video of the hero, the hero.
  const heroNames = new Map(
    heroes.flatMap((entry) => [
      [entry.heroId, entry.name] as const,
      ...entry.parts.map(
        (part) => [part.row.heroId ?? "", part.form ? `${entry.name} ${part.form.label}` : entry.name] as const,
      ),
    ]),
  )
  const videoMarket =
    release.markets?.find((market) => market.region === "VN") ??
    (scope.region === "VN" && release.effectiveAt
      ? { region: "VN", timeZone: "Asia/Ho_Chi_Minh", effectiveAt: release.effectiveAt }
      : undefined)

  // An address that names a place on the page is followed once the notes that hold the place have arrived.
  const arrived = useRef(false)
  const ready = !notes.pending && tiles.length > 0
  useEffect(() => {
    if (arrived.current || !ready || hash.length < 2) return
    // After the app's own return to the top of a new address, which runs once this effect has.
    const frame = requestAnimationFrame(() => {
      arrived.current = true
      document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: "start" })
    })
    return () => cancelAnimationFrame(frame)
  }, [ready, hash])

  const title = release.title || release.code
  const empty = !notes.pending && !notes.failed && !heroes.length && !armory.length && !fixes.length
  return (
    <>
      <PatchBanner
        title={title}
        trail={[
          { label: t("Trang chủ", "Home"), to: href("/") },
          { label: t("Ghi chú cập nhật", "Patch notes"), to: href("/updates") },
          { label: testServer ? t("Máy chủ thử nghiệm", "Test server") : title },
        ]}
        tag={tag}
        facts={facts}
        markets={markets}
        heroes={cast}
        all={heroes.length > 3 ? { count: heroes.length, target: heroId } : null}
        backdrop={backdrop}
        wide={wide}
        testServer={testServer}
      />
      <div className="wiki-patch-main">
        {testServer && <TestServerNote />}
        {summary.text && (
          <p className="wiki-patch-summary" lang={release.actualLocale ?? undefined}>
            {summary.text}
          </p>
        )}
        <PatchOverview tiles={tiles} kinds={heroes.length > 1 ? kinds : []} />
        <PatchVideoTimeline
          variantId={release.variantId}
          release={videoMarket}
          heroName={(heroId) => heroNames.get(heroId)}
          heading={testServer ? text("Video trải nghiệm", "Test server videos") : undefined}
        />
        <PatchSectionBar sections={bar} heroes={heroes} wide={wide} />

        {heroes.length > 0 && (
          <PatchHeroes
            id={heroId}
            title={heroTitle}
            heroes={heroes}
            variantId={release.variantId}
            sharedSummary={notes.sharedSummary}
          />
        )}
        {armory.map((section) => (
          <PatchArmory
            key={section.domain}
            id={section.id}
            title={text(...section.title)}
            entries={section.entries}
            groups={section.domain === "ITEM" ? notes.shopGroups : []}
          />
        ))}
        {fixes.length > 0 && <PatchFixes id="patch-fixes" title={fixesTitle} entries={fixes} />}

        {notes.pending &&
          (tiles.length ? (
            <p role="status" className="wiki-updates-state">
              {t("Đang tải…", "Loading…")}
            </p>
          ) : (
            <div className="wiki-updates-skeleton" role="status">
              <span className="sr-only">{t("Đang tải…", "Loading…")}</span>
              <span />
              <span />
              <span />
            </div>
          ))}
        {notes.failed && (
          <div role="status" className="wiki-updates-state">
            <p>{text("Chưa tải được hết ghi chú của bản cập nhật.", "Some notes could not be loaded.")}</p>
            <button type="button" onClick={notes.retry}>
              {t("Thử lại", "Retry")}
            </button>
          </div>
        )}
        {empty && (
          <p role="status" className="wiki-updates-state wiki-mascot-state">
            {testServer
              ? text("Chưa có thay đổi nào được ghi.", "No changes recorded yet.")
              : text(
                  "Bản cập nhật này chưa có ghi chú gameplay được công bố.",
                  "This update has no published gameplay notes yet.",
                )}
          </p>
        )}
      </div>
    </>
  )
}

export function PatchDetailPage() {
  const scope = useWikiContext()
  const { locale, href } = scope
  const t = localeText(locale)
  const { patchCode } = useParams()
  const releases = useQuery(patchReleasesQuery(scope))
  const release = releases.data?.find((item) => item.code === patchCode || item.id === patchCode)
  usePageHead(
    release
      ? patchMeta(release, locale)
      : releases.isSuccess
        ? notFoundMeta(locale, `/updates/${encodeURIComponent(patchCode ?? "")}`, "updates")
        : null,
  )

  return (
    <>
      {release ? (
        <PatchContent key={release.id} release={release} />
      ) : releases.isPending ? (
        <div className="wiki-updates-skeleton" role="status">
          <span className="sr-only">{t("Đang tải…", "Loading…")}</span>
          <span />
          <span />
          <span />
        </div>
      ) : releases.isError ? (
        <div role="status" className="wiki-updates-state">
          <p>{wikiText(locale, "Chưa tải được bản cập nhật.", "Could not load this update.")}</p>
          <button type="button" onClick={() => void releases.refetch()}>
            {t("Thử lại", "Retry")}
          </button>
        </div>
      ) : (
        <div role="status" className="wiki-updates-state wiki-mascot-state">
          <h1>{wikiText(locale, "Không tìm thấy bản cập nhật", "Update not found")}</h1>
          <Link to={href("/updates")}>{wikiText(locale, "Xem tất cả bản cập nhật", "See all updates")}</Link>
        </div>
      )}
    </>
  )
}
