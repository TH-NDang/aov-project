import { useMemo } from "react"
import { BadgeCheck, ChevronDown, ChevronUp, ExternalLink } from "lucide-react"
import { toast } from "sonner"
import { MachineBuildOverview } from "@aov/ui/components/machine-build-overview"
import { MachineBuildReasons } from "@aov/ui/components/machine-build-reasons"
import { Button } from "@aov/ui/components/button"
import type { ItemNotes, MachineNames } from "@aov/ui/lib/machine-build"
import { publicSiteUrl } from "@aov/ui/lib/public-site-url"
import { wikiEntryPath, wikiPageUrl } from "@aov/ui/lib/wiki-routes"
import { useSession } from "@/app/auth/auth-gate"
import { DraftBar } from "@/components/draft-bar"
import { EntryPage } from "@/components/entry-page"
import { HeroFace } from "@/components/hero-line"
import { referenceName, useBuildReferences } from "@/features/builds/build-references"
import { ReferenceIcon } from "@/features/builds/reference-picker"
import type { PublicHero } from "@/lib/public-heroes"
import { MachineBuildItem } from "./machine-build-item"
import { MachineBuildNote } from "./machine-build-note"
import type { BuildReview, MachineRun } from "./machine-builds-api"
import { machineItems, STATUS_LABELS, wayOf, withItem, type MachineBuildRow } from "./machine-builds-model"
import { useReviewBuild } from "./use-machine-builds"
import "./machine-build-entry.css"

const TOAST = "machine-build-saved"

/** Changes the build; `done` is said once it is saved. */
export type ChangeBuild = (to: (now: BuildReview) => BuildReview, done: string, then?: () => void) => void

/**
 * One build of the machine: its items, each changed where it stands, why each is there, and the bar that lets it
 * through. Every change is saved at once and can be taken back.
 */
export function MachineBuildEntry({
  run,
  notes,
  row: { build, name, faceUrl },
  heroes,
  around,
  onOpen,
  onDecided,
  onBack,
}: {
  run: MachineRun
  notes: ItemNotes
  row: MachineBuildRow
  heroes: readonly PublicHero[] | undefined
  /** The builds before and after this one in the list as it is narrowed. */
  around: { before?: MachineBuildRow; after?: MachineBuildRow }
  onOpen: (id: string) => void
  /** The build was let through or turned down. */
  onDecided: () => void
  onBack: () => void
}) {
  const canReview = !!useSession().actor?.capabilities.includes("hero:publish")
  const references = useBuildReferences({ ahead: true })
  const save = useReviewBuild(run.id)
  const names = useMemo<MachineNames>(() => {
    const known = new Map(heroes?.map((hero) => [hero.id, hero.name]))
    return {
      item: (id) => referenceName(references.lookup("item", id), "món không còn trong danh mục"),
      hero: (id) => known.get(id) ?? "tướng không còn trên Wiki",
    }
  }, [heroes, references])

  const change: ChangeBuild = (to, done, then) =>
    save.mutate(
      { id: build.id, to },
      {
        onSuccess: (before) => {
          toast.success(done, {
            id: TOAST,
            action: { label: "Hoàn tác", onClick: () => save.mutate({ id: build.id, to: () => before }) },
          })
          then?.()
        },
      },
    )
  const step = (to: MachineBuildRow | undefined, label: string, Icon: typeof ChevronUp) => (
    <Button
      type="button"
      size="icon"
      variant="ghost"
      disabled={!to}
      aria-label={label}
      title={to ? `${label}: ${to.name}` : label}
      onClick={() => to && onOpen(to.build.id)}
    >
      <Icon />
    </Button>
  )
  const put = (slot: number, id: string) =>
    change((now) => ({ ...now, items: withItem(now.items, slot, id) }), `Đã đổi món ô ${slot + 1} của ${name}`)
  const told = { hero: name, items: build.items, made: build.made, notes, names }
  const icon = (id: string, small?: boolean) => (
    <ReferenceIcon kind="item" id={id} references={references} className={small ? "size-9" : "size-12"} />
  )
  const changed = build.items.join() !== machineItems(build).join()
  return (
    <EntryPage
      mark={<HeroFace url={faceUrl} />}
      name={name}
      tabs={<span className="type-meta shrink-0">{wayOf(build)}</span>}
      actions={
        <>
          {step(around.before, "Build trước", ChevronUp)}
          {step(around.after, "Build sau", ChevronDown)}
        </>
      }
      bar={canReview && <ReviewBar run={run} row={{ build, name }} onChange={change} onDecided={onDecided} />}
      onBack={onBack}
    >
      <section className="mbe-build" aria-label="Sáu món">
        <MachineBuildOverview
          {...told}
          piece={(_, slot) => (
            <MachineBuildItem
              items={build.items}
              slot={slot}
              references={references}
              onPut={canReview ? put : undefined}
            />
          )}
          icon={(id) => icon(id, true)}
        />
        {changed && (
          <p className="mbe-changed type-body">
            Bạn đã đổi build của máy.
            {canReview && (
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto px-1"
                onClick={() =>
                  change((now) => ({ ...now, items: machineItems(build) }), `Đã lấy lại build máy tạo của ${name}`)
                }
              >
                Lấy lại build của máy
              </Button>
            )}
          </p>
        )}
        <MachineBuildNote note={build.note} name={name} onChange={canReview ? change : undefined} />
      </section>
      <MachineBuildReasons
        heading="h2"
        {...told}
        icon={icon}
        onTake={canReview ? (trial) => put(build.items.indexOf(trial.replaces), trial.itemId) : undefined}
      />
    </EntryPage>
  )
}

/** Where a build stands on its way to the Wiki, and the ways on and back. */
function ReviewBar({
  run,
  row: { build, name },
  onChange,
  onDecided,
}: {
  run: MachineRun
  row: Pick<MachineBuildRow, "build" | "name">
  onChange: ChangeBuild
  onDecided: () => void
}) {
  const to = (status: BuildReview["status"], done: string, then?: () => void) => () =>
    onChange((now) => ({ ...now, status }), done, then)
  const waiting = build.status === "WAITING"
  const approved = build.status === "APPROVED"
  return (
    <DraftBar
      label="Việc duyệt"
      state={STATUS_LABELS[build.status]}
      unsaved={waiting}
      disabled={false}
      drop={
        waiting
          ? { label: "Bỏ build này", onClick: to("REJECTED", `Đã bỏ build của ${name}`, onDecided) }
          : { label: "Để chờ duyệt lại", onClick: to("WAITING", `Build của ${name} chờ duyệt lại`) }
      }
    >
      {approved ? (
        <Button asChild variant="outline">
          <a href={wikiAddress(build.heroCode ?? build.heroId, run)} target="_blank" rel="noreferrer">
            <ExternalLink /> Xem trên Wiki
          </a>
        </Button>
      ) : (
        <Button type="button" onClick={to("APPROVED", `Đã duyệt build của ${name}`, onDecided)}>
          <BadgeCheck /> Duyệt
        </Button>
      )}
    </DraftBar>
  )
}

/** The hero's page on the Wiki, read at the version the build is for. */
function wikiAddress(hero: string, { patchVariantId }: MachineRun) {
  const site = publicSiteUrl(import.meta.env?.VITE_WIKI_URL, 5173, window.location.origin)
  const address = new URL(wikiPageUrl(site, wikiEntryPath("hero", hero), "vi-VN"))
  address.searchParams.set("patch", patchVariantId)
  return address.href
}
