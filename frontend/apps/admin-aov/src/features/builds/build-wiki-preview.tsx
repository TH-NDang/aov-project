import { useId } from "react"
import { LocalTime } from "@aov/ui/components/local-time"
import { buildsHaveArcana, chosenTogether } from "@aov/ui/lib/hero-builds"
import { marketName } from "@aov/ui/lib/locale-text"
import type { BuildHero, CaptureDetail } from "./builds-api"
import { BuildParts } from "./build-parts"
import type { BuildReferences } from "./build-references"
import { draftOf, wikiBuilds } from "./builds-model"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { CalendarDays, Camera, GitCommitHorizontal, Globe } from "lucide-react"

const DAY: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" }

/**
 * The hero's builds of this capture as the hero page on the Wiki will show them once the capture is confirmed: where
 * and when they were read, then each build once, with how many players chose it.
 */
export function BuildWikiPreview({
  capture,
  hero,
  references,
}: {
  capture: CaptureDetail
  hero: BuildHero
  references: BuildReferences
}) {
  const titleId = useId()
  const builds = wikiBuilds(hero.builds)
  const withArcana = buildsHaveArcana(hero.builds)
  return (
    <section aria-labelledby={titleId} className="grid gap-1.5 rounded-lg border bg-card px-4 py-3.5">
      <h3 id={titleId} className="flex items-baseline gap-2">
        <span className="type-section-title">Build đề cử</span>
        <span className="type-meta tabular-nums">{builds.length}</span>
      </h3>
      <p className="type-meta">
        <MetaFacts
          facts={[
            { key: "source", icon: <Camera aria-hidden />, value: capture.sourceLabel },
            { key: "market", icon: <Globe aria-hidden />, value: marketName(capture.regionCode, "vi-VN") },
            {
              key: "day",
              icon: <CalendarDays aria-hidden />,
              value: <LocalTime value={capture.capturedAt} sourceTimeZone={capture.sourceTimeZone} format={DAY} />,
            },
            capture.patchCode && {
              key: "patch",
              icon: <GitCommitHorizontal aria-hidden />,
              value: (
                <>
                  Bản <LocalTime value={capture.patchCode} format={DAY} fallback={capture.patchCode} />
                </>
              ),
            },
          ]}
        />
      </p>
      {builds.length ? (
        <ol className="divide-y">
          {builds.map(({ build, positions }, index) => (
            <li key={build.id} className="grid gap-2.5 py-3.5 last:pb-1">
              {(builds.length > 1 || positions.length > 1) && (
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  {builds.length > 1 && <h4 className="text-base font-semibold">Bộ {index + 1}</h4>}
                  {positions.length > 1 && <span className="type-meta">{chosenTogether(positions.length)[0]}</span>}
                </div>
              )}
              <BuildParts parts={draftOf(build)} references={references} withArcana={withArcana} />
            </li>
          ))}
        </ol>
      ) : (
        <p className="py-3 type-body text-muted-foreground">Tướng này không có bộ nào, Wiki sẽ không hiện phần này.</p>
      )}
    </section>
  )
}
