import { changeKindRank } from "@aov/ui/lib/change-kinds"
import { localeText } from "@aov/ui/lib/locale-text"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import type { SharedLink } from "@aov/ui/components/share-link"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { patchPath, type PatchPart, type PatchPlace } from "../../lib/patch-address"
import { releaseSummary } from "../../lib/patch-summary"
import { patchSourceLinks } from "../../lib/patch-sources"
import { patchMeta, SITE_NAME } from "../../lib/seo/page-meta"
import { usePageHead } from "../../lib/seo/use-page-head"
import { releaseDateValue, type PatchRelease } from "../../lib/updates-api"
import { PatchArmory } from "./patch-armory"
import { PatchFixes } from "./patch-fixes"
import { PatchHead } from "./patch-head"
import { PatchHeroes } from "./patch-hero-notes"
import { PatchKinds, type PatchKind } from "./patch-kinds"
import { PatchMarketChips } from "./patch-markets"
import { MissingPlace } from "./patch-section"
import { PatchSectionBar, type BarEntry, type BarSection } from "./patch-section-bar"
import { PatchVideoTimeline } from "./patch-videos"
import { ReleaseDate } from "./release-date"
import { TestServerMark } from "../../components/wiki-marks"
import { TestServerLead, TestServerNote } from "./test-server-lead"
import { sharedEntry, sharedLines, sharedPatchMeta, toldPatch } from "./shared-patch"
import { usePatchNotes } from "./use-patch-notes"
import { PatchPlacesProvider, useNamedPlace } from "./use-patch-place"
import "./updates.css"

/**
 * The notes of one patch: a plain head with when each market got it, its heroes once, sorted by kind of change, then a
 * bar of its sections that stays in view while the heroes, the armory, the fixes and the videos scroll by. A patch
 * on the game's test server (ADR-052) reads the same way: its changes come from the test server's notes, and its heroes
 * and armory are drawn as they are now, since the patch has not come out yet. Each part and each entry has a link of its
 * own (ADR-087), which the address names once the reader goes there.
 */
export function PatchContent({ release, testServer = false }: { release: PatchRelease; testServer?: boolean }) {
  const scope = useWikiContext()
  const { locale, href, link } = scope
  const t = localeText(locale)
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  const notes = usePatchNotes(release, testServer)
  const { variant, heroes, armory, fixes, videos } = notes
  const season = scope.options?.seasons.find((item) => item.id === variant?.seasonId)

  // A shared link to the patch previews the splash art of the hero it changed most; the test server's page describes
  // itself.
  const lead = [...heroes]
    .sort((a, b) => changeKindRank(a.kind ?? "UPDATED") - changeKindRank(b.kind ?? "UPDATED"))
    .find((entry) => entry.splash)
  const told = toldPatch(notes.shared, locale)
  usePageHead(testServer ? null : patchMeta({ ...release, told }, locale, lead?.hero?.media.SPLASH?.currentVersion))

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
        .map(({ spot, name, image }) => ({ spot, name, image })),
    }))
  const listed = (part: PatchPart, entries: readonly BarEntry[]): BarSection[] =>
    entries.length ? [{ part, count: entries.length, entries }] : []
  const bar: BarSection[] = [
    ...listed("hero", heroes),
    ...armory.flatMap((section) => listed(section.part, section.entries)),
    ...listed("fixes", fixes),
    ...(videos.length ? [{ part: "video" as const, count: videos.length, entries: [] }] : []),
  ]
  const heroNames = new Map(heroes.map((entry) => [entry.row.heroId ?? entry.hero?.id ?? "", entry.name]))
  const videoMarket =
    release.markets?.find((market) => market.region === "VN") ??
    (scope.region === "VN" && release.effectiveAt
      ? { region: "VN", timeZone: "Asia/Ho_Chi_Minh", effectiveAt: release.effectiveAt }
      : undefined)

  const { named, missing, stepTo } = useNamedPlace(notes.shared, !notes.pending)
  const addressOf = (place: PatchPlace | null) =>
    new URL(link(patchPath({ code: release.code, onTest: testServer }, place)), window.location.origin).href
  const linkOf = (place: PatchPlace | null): SharedLink => {
    const entry = sharedEntry(notes.shared, place)
    const lines = entry ? sharedLines(entry, notes.skillsOf(entry.row.heroId), locale) : []
    const { heading, description, card } = sharedPatchMeta(notes.shared, place, locale, { lines })
    return { url: addressOf(place), title: heading, description, image: card?.url, site: SITE_NAME }
  }
  const title = release.title || release.code
  const empty = !notes.pending && !notes.failed && !heroes.length && !armory.length && !fixes.length
  return (
    <PatchPlacesProvider value={{ named, missing, stepTo, addressOf, linkOf }}>
      <PatchHead
        title={title}
        up={{ label: t("Ghi chú cập nhật", "Patch notes"), to: href("/updates") }}
        tag={tag}
        facts={facts}
        markets={markets}
        wide={wide}
      />
      <div className="wiki-patch-main">
        {missing?.openedAt === null && <MissingPlace />}
        {testServer && <TestServerNote />}
        {summary.text && (
          <p className="wiki-patch-summary" lang={release.actualLocale ?? undefined}>
            {summary.text}
          </p>
        )}
        {heroes.length > 1 && <PatchKinds kinds={kinds} />}
        <PatchSectionBar title={title} sections={bar} />

        {heroes.length > 0 && (
          <PatchHeroes heroes={heroes} variantId={release.variantId} sharedSummary={notes.sharedSummary} />
        )}
        {armory.map((section) => (
          <PatchArmory
            key={section.domain}
            part={section.part}
            entries={section.entries}
            groups={section.domain === "ITEM" ? notes.shopGroups : []}
            shop={section.domain === "ITEM" ? notes.shop : []}
          />
        ))}
        {fixes.length > 0 && <PatchFixes entries={fixes} />}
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
    </PatchPlacesProvider>
  )
}
