import { changeKindRank } from "@aov/ui/lib/change-kinds"
import { localeText } from "@aov/ui/lib/locale-text"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useEffect, useRef } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link, useLocation, useParams } from "react-router"
import { useWikiContext, wikiText, useWikiText } from "../../context/wiki-context"
import { releaseSummary } from "../../lib/patch-summary"
import { patchSourceLinks } from "../../lib/patch-sources"
import { notFoundMeta, patchMeta } from "../../lib/seo/page-meta"
import { usePageHead } from "../../lib/seo/use-page-head"
import { patchReleasesQuery, releaseDateValue, type PatchRelease } from "../../lib/updates-api"
import { PatchArmory } from "./patch-armory"
import { PatchFixes } from "./patch-fixes"
import { PatchHead } from "./patch-head"
import { PatchHeroes } from "./patch-hero-notes"
import { PatchKinds, type PatchKind } from "./patch-kinds"
import { PatchMarketChips } from "./patch-markets"
import { PatchSectionBar, type BarSection } from "./patch-section-bar"
import { PATCH_VIDEOS_ID, PatchVideoTimeline, usePatchVideos } from "./patch-videos"
import { ReleaseDate } from "./release-date"
import { TestServerMark } from "../../components/wiki-marks"
import { TestServerLead, TestServerNote } from "./test-server-lead"
import { usePatchNotes } from "./use-patch-notes"
import "./updates.css"

/**
 * The notes of one patch: a plain head with when each market got it, its heroes once, sorted by kind of change, then a
 * bar of its sections that stays in view while the heroes, the armory, the fixes and the videos scroll by. A patch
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

  // A shared link to the patch previews the splash art of the hero it changed most; the test server's page describes
  // itself.
  const lead = [...heroes]
    .sort((a, b) => changeKindRank(a.kind ?? "UPDATED") - changeKindRank(b.kind ?? "UPDATED"))
    .find((entry) => entry.splash)
  usePageHead(testServer ? null : patchMeta(release, locale, lead?.hero?.media.SPLASH?.currentVersion))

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
    <TestServerMark className="wiki-test-mark" />
  ) : variant?.isCurrent ? (
    <span className="wiki-updates-current">{text("Đang áp dụng", "Current")}</span>
  ) : null

  const kindCounts = new Map<string, number>()
  for (const entry of heroes)
    kindCounts.set(entry.kind ?? "UPDATED", (kindCounts.get(entry.kind ?? "UPDATED") ?? 0) + 1)
  const kinds: PatchKind[] = [...kindCounts.keys()]
    .sort((a, b) => changeKindRank(a) - changeKindRank(b))
    .map((kind) => ({
      kind,
      heroes: heroes
        .filter((entry) => (entry.kind ?? "UPDATED") === kind)
        .map((entry) => ({ id: entry.id, name: entry.name, image: entry.image })),
    }))
  const bar: BarSection[] = [
    ...(heroes.length > 0 ? [{ id: heroId, label: heroTitle, count: heroes.length }] : []),
    ...armory.map((section) => ({ id: section.id, label: text(...section.title), count: section.entries.length })),
    ...(fixes.length > 0 ? [{ id: "patch-fixes", label: text("Sửa lỗi", "Fixes"), count: fixes.length }] : []),
    ...(videos.length > 0 ? [{ id: PATCH_VIDEOS_ID, label: text("Video", "Videos"), count: videos.length }] : []),
  ]
  const heroNames = new Map(heroes.map((entry) => [entry.row.heroId ?? entry.hero?.id ?? "", entry.name]))
  const videoMarket =
    release.markets?.find((market) => market.region === "VN") ??
    (scope.region === "VN" && release.effectiveAt
      ? { region: "VN", timeZone: "Asia/Ho_Chi_Minh", effectiveAt: release.effectiveAt }
      : undefined)

  // An address that names a place on the page is followed once the notes that hold the place have arrived.
  const arrived = useRef(false)
  const ready = !notes.pending && bar.length > 0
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
      <PatchHead
        title={title}
        up={{ label: t("Ghi chú cập nhật", "Patch notes"), to: href("/updates") }}
        tag={tag}
        facts={facts}
        markets={markets}
        wide={wide}
      />
      <div className="wiki-patch-main">
        {testServer && <TestServerNote />}
        {summary.text && (
          <p className="wiki-patch-summary" lang={release.actualLocale ?? undefined}>
            {summary.text}
          </p>
        )}
        {heroes.length > 1 && <PatchKinds kinds={kinds} />}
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
            shop={section.domain === "ITEM" ? notes.shop : []}
          />
        ))}
        {fixes.length > 0 && <PatchFixes id="patch-fixes" title={fixesTitle} entries={fixes} />}
        <PatchVideoTimeline
          variantId={release.variantId}
          release={videoMarket}
          heroName={(heroId) => heroNames.get(heroId)}
          heading={testServer ? text("Video trải nghiệm", "Test server videos") : undefined}
        />

        {notes.pending &&
          (bar.length ? (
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
  // The patch's own head comes from PatchContent, which knows the art it is drawn over.
  usePageHead(
    !release && releases.isSuccess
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
