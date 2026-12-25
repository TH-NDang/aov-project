import { useEffect, useMemo, useRef, useState } from "react"
import { ChevronDown, ChevronUp } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@aov/ui/components/button"
import { buildsHaveArcana } from "@aov/ui/lib/hero-builds"
import { marketName } from "@aov/ui/lib/locale-text"
import { confirmAction } from "@/components/confirm-dialog"
import { EntryPage } from "@/components/entry-page"
import { HeroFace } from "@/components/hero-line"
import { EmptyState } from "@/components/query-state"
import { MarketFlag } from "@/features/publishing/components/setup/market-badge"
import { useSourceUrls } from "../files/source-links"
import { BuildSetView, type ChangeSet } from "./build-set"
import { useBuildReferences } from "./build-references"
import type { BuildHero, CaptureDetail } from "./builds-api"
import {
  buildSets,
  draftOf,
  heroName,
  missingParts,
  nameInGame,
  nextHeroToReview,
  openBuilds,
  RESULT_LABELS,
  type BuildDraft,
} from "./builds-model"
import { useBuildFit } from "./use-build-fit"
import type { BuildPictures } from "./use-build-pictures"
import { useSaveBuilds } from "./use-builds"

const TOAST = "build-saved"

const waits = (draft: BuildDraft) => draft.needsReview || missingParts(draft).length > 0

/**
 * The builds of one hero, each changed where it stands. Every change is saved at once and can be taken back; once the
 * last build in review is approved, the next hero with one opens.
 */
export function HeroBuilds({
  capture,
  hero,
  faceUrl,
  around,
  pictures,
  canWrite,
  onOpen,
  onBack,
}: {
  capture: CaptureDetail
  hero: BuildHero
  faceUrl?: string
  /** The heroes before and after this one in the list as it is narrowed. */
  around: { before?: BuildHero; after?: BuildHero }
  pictures: BuildPictures
  canWrite: boolean
  onOpen: (heroId: string) => void
  onBack: () => void
}) {
  const references = useBuildReferences()
  const fit = useBuildFit()
  const save = useSaveBuilds(capture.id)
  const sets = useMemo(() => buildSets(hero.builds), [hero.builds])
  const urls = useSourceUrls(hero.builds.map((build) => build.imageId))

  // Approving goes from one build to the next with the same key, also into the next hero. One with a piece missing
  // cannot be approved yet, so it is only gone to.
  const root = useRef<HTMLDivElement>(null)
  const [approved, setApproved] = useState<string[]>([])
  const followed = useRef(approved)
  useEffect(() => {
    const shown = !hero.builds.some((build) => build.needsReview && approved.includes(build.id))
    if (followed.current === approved || !shown) return
    const onward = openBuilds(hero) ? null : nextHeroToReview(capture, hero.heroId)
    if (onward) return onOpen(onward.heroId)
    followed.current = approved
    const find = (mark: string) => root.current?.querySelector<HTMLElement>(mark)
    const next = find("[data-approve]") ?? find("[data-review]")
    next?.focus()
  })

  const apply: ChangeSet = (set, to, done) => {
    const ids = set.builds.map((build) => build.id)
    let approves = false
    save.mutate(
      {
        ids,
        to: (draft) => {
          const next = to(draft)
          approves ||= draft.needsReview && !waits(next)
          return next
        },
      },
      {
        onSuccess: (before) => {
          toast.success(done, {
            id: TOAST,
            action: {
              label: "Hoàn tác",
              onClick: () => save.mutate({ ids, to: (draft, id) => before.get(id) ?? draft }),
            },
          })
          if (approves) setApproved(ids)
        },
      },
    )
  }

  // A capture on the Wiki is all reviewed, so one build back in review takes the whole of it off.
  const change: ChangeSet = (set, to, done) => {
    if (!capture.confirmedAt || !set.builds.some((build) => waits(to(draftOf(build))))) return apply(set, to, done)
    void confirmAction({
      title: "Gỡ lần chụp này khỏi Wiki?",
      description: "Bộ này sẽ phải duyệt lại, nên cả lần chụp rời Wiki cho tới khi bạn đưa lên lần nữa.",
      confirmLabel: "Vẫn đổi",
    }).then((accepted) => {
      if (accepted) apply(set, to, done)
    })
  }

  const step = (to: BuildHero | undefined, label: string, Icon: typeof ChevronUp) => (
    <Button
      type="button"
      size="icon"
      variant="ghost"
      disabled={!to}
      aria-label={label}
      title={to ? `${label}: ${heroName(to)}` : label}
      onClick={() => to && onOpen(to.heroId)}
    >
      <Icon />
    </Button>
  )
  const waiting = openBuilds(hero)
  const inGame = nameInGame(hero)
  return (
    <EntryPage
      key={hero.heroId}
      mark={<HeroFace url={faceUrl} />}
      name={heroName(hero)}
      tabs={
        <span className="inline-flex shrink-0 items-center gap-1.5 type-meta">
          <MarketFlag code={capture.regionCode} />
          {marketName(capture.regionCode, "vi-VN")}
          {inGame && <span className="etp-wide ml-1.5">Trong game: {inGame}</span>}
        </span>
      }
      actions={
        <>
          {waiting > 0 && <span className="type-meta etp-wide mr-2">{waiting} bộ chờ duyệt</span>}
          {step(around.before, "Tướng trước", ChevronUp)}
          {step(around.after, "Tướng sau", ChevronDown)}
        </>
      }
      onBack={onBack}
    >
      <div ref={root} className="grid gap-6">
        {sets.map((set) => (
          <BuildSetView
            key={set.builds[0]!.id}
            set={set}
            hero={hero}
            references={references}
            fit={fit}
            urls={urls}
            withArcana={buildsHaveArcana(hero.builds)}
            pictures={pictures}
            onChange={canWrite ? change : undefined}
          />
        ))}
        {!sets.length && <EmptyState>{RESULT_LABELS[hero.result]}</EmptyState>}
      </div>
    </EntryPage>
  )
}
