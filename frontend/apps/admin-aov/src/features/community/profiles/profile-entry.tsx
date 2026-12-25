import { useEffect, useRef, useState } from "react"
import { useBeforeUnload } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { ArrowLeft, ExternalLink, TriangleAlert } from "lucide-react"
import { toast } from "sonner"
import { isCommunityProfile, isIndividualProfile } from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import { OfficialBadge } from "@aov/ui/components/official-badge"
import { playerName } from "@aov/ui/lib/player-name"
import { confirmDiscard } from "@/components/confirm-dialog"
import { DraftBar } from "@/components/draft-bar"
import { EntryPage } from "@/components/entry-page"
import { WayBackLink } from "@/components/way-back-link"
import type { BackLink } from "@/features/competition/peek/peek-model"
import type { Access } from "@/features/esports/pages/esports-shell"
import { useFormKeys } from "@/hooks/use-form-keys"
import { useLeaveGuard } from "@/hooks/use-leave-guard"
import { pageKeys, publicSite } from "../api/page-api"
import { directoryApi } from "../directory/directory-api"
import { profileGaps, profileIssue, type ProfileSpot } from "../model/profile-draft-model"
import { ProfileFacts } from "./profile-facts"
import { ProfileMenu } from "./profile-menu"
import { ProfileParts, type LongPart } from "./profile-parts"
import { ProfilePictures } from "./profile-pictures"
import { useProfileDraft, type OpenedProfile } from "./use-profile-draft"
import "./profile-entry.css"

const LONG: readonly string[] = ["biography", "roster", "history", "achievements", "sources"] satisfies LongPart[]

/**
 * One profile, read as a page and changed where it stands. What is changed stays here until the bar at the bottom saves
 * it; for a profile already on Stream that is one step, for readers have the page open.
 */
export function ProfileEntry({
  opened,
  access,
  back,
  part,
  onBack,
  onGone,
}: {
  opened: OpenedProfile
  access: Access
  /** Where the profile was opened from, such as a tournament, when that was not its list. */
  back: BackLink | null
  /** The part the link that opened it asked for. */
  part?: "roster" | "tournaments"
  onBack: () => void
  /** The profile was deleted or folded into another one. */
  onGone: () => void
}) {
  const { page } = opened
  const { kind, published, entityId } = page
  const { actorKey, canWrite, canPublish } = access
  const root = useRef<HTMLDivElement>(null)
  const draft = useProfileDraft(opened)
  const [editing, setEditing] = useState<LongPart | null>(null)
  const [uploading, setUploading] = useState(false)
  const { content, fields, dirty, pageDirty, busy, save } = draft
  const canEdit = canWrite && !busy
  const records = kind === "TEAM" ? "teams" : kind === "PLAYER" ? "players" : null
  const standing = useQuery({
    queryKey: pageKeys.directory.standing(actorKey, records ?? "teams", entityId ?? ""),
    queryFn: ({ signal }) => directoryApi.standing(records!, entityId!, signal),
    enabled: !!records && !!entityId,
    staleTime: 60_000,
  })

  // The guard also holds a step to another profile of the same list, which only changes the query.
  useLeaveGuard(
    ({ currentLocation, nextLocation }) =>
      (dirty || uploading) &&
      (currentLocation.pathname !== nextLocation.pathname ||
        ["open", "record"].some((key) => valueOf(currentLocation.search, key) !== valueOf(nextLocation.search, key))),
    async () => {
      if (uploading) {
        toast.info("Ảnh đang tải lên, vui lòng chờ.")
        return false
      }
      return confirmDiscard({
        title: "Rời hồ sơ này?",
        description: "Hồ sơ có thay đổi chưa lưu.",
        confirmLabel: "Bỏ thay đổi",
      })
    },
  )
  useBeforeUnload((event) => {
    if (!dirty && !uploading) return
    event.preventDefault()
    event.returnValue = ""
  })

  useEffect(() => {
    if (part) root.current?.querySelector(`[data-spot="${part}"]`)?.scrollIntoView?.({ block: "start" })
    // Only as the profile opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Brings the place a warning is about to hand: its form opens, its list or button takes the focus. */
  const go = (spot: ProfileSpot) => {
    if (LONG.includes(spot)) setEditing(spot as LongPart)
    const place = root.current?.querySelector<HTMLElement>(`[data-spot="${spot}"]`)
    place?.scrollIntoView?.({ block: "center" })
    const control = [...(place?.querySelectorAll<HTMLElement>("input, select, button") ?? [])].at(
      spot === "links" ? -1 : 0,
    )
    control?.focus()
    if (spot === "picture" || (control && control.matches(".fct-add, .fct-edit"))) control?.click()
  }
  const send = (publish: boolean) => {
    if (busy || uploading || !(dirty || publish)) return
    const issue = profileIssue(kind, content, fields)
    if (issue) {
      toast.error(issue.message)
      return go(issue.spot)
    }
    if (publish && !content.sources.length) {
      toast.error("Cần ít nhất một nguồn để xuất bản.")
      return go("sources")
    }
    save.mutate(
      { publish },
      {
        onSuccess: () => {
          setEditing(null)
          toast.success(publish ? "Đã xuất bản." : "Đã lưu.")
        },
      },
    )
  }
  // A page already on Stream takes what changed with it; the record alone is not read there.
  const toStream = published && canPublish && pageDirty
  useFormKeys({ submit: () => dirty && send(toStream) })

  const gaps = canWrite ? profileGaps(page, content, fields) : []
  const failure = save.error ?? draft.withdraw.error ?? draft.remove.error
  const name = kind === "PLAYER" ? playerName(content.name) : content.name
  return (
    <div ref={root} className="contents">
      <EntryPage
        name={name || "Chưa đặt tên"}
        tabs={
          <>
            {isCommunityProfile(kind) && page.represented && (
              <OfficialBadge className="size-4 shrink-0" label="Đại diện đã xác minh" />
            )}
            {!published && <span className="pfe-state type-meta">Bản nháp</span>}
            {page.live && <span className="pfe-state type-meta">Đang phát</span>}
          </>
        }
        actions={
          <>
            {published ? (
              <Button variant="outline" size="sm" asChild>
                <a href={`${publicSite}/pages/${page.code}`} target="_blank" rel="noreferrer" title="Xem trên Stream">
                  <ExternalLink />
                  <span className="etp-wide">Xem trên Stream</span>
                </a>
              </Button>
            ) : (
              canPublish &&
              !dirty && (
                <Button size="sm" disabled={busy || uploading} onClick={() => send(true)}>
                  Xuất bản
                </Button>
              )
            )}
            <ProfileMenu
              page={page}
              draft={draft}
              access={access}
              locked={dirty || uploading}
              onPublish={() => send(true)}
              onGone={onGone}
            />
          </>
        }
        notice={
          back && (
            <WayBackLink
              to={back.to}
              className="inline-flex min-w-0 items-center gap-2 underline-offset-4 hover:underline"
            >
              <ArrowLeft aria-hidden className="size-4 shrink-0" />
              <span className="truncate">{back.label}</span>
            </WayBackLink>
          )
        }
        bar={
          dirty && (
            <DraftBar
              state={save.isPending ? "Đang lưu…" : "Chưa lưu"}
              unsaved
              disabled={busy || uploading}
              drop={{
                label: "Bỏ",
                onClick: () => {
                  setEditing(null)
                  draft.drop()
                },
              }}
            >
              {canPublish && pageDirty && (
                <Button type="button" variant="outline" disabled={busy || uploading} onClick={() => send(!published)}>
                  {published ? "Lưu nháp" : "Xuất bản"}
                </Button>
              )}
              <Button type="button" disabled={busy || uploading} title="Ctrl Enter" onClick={() => send(toStream)}>
                {toStream ? "Xuất bản" : pageDirty ? "Lưu nháp" : "Lưu"}
              </Button>
            </DraftBar>
          )
        }
        onBack={onBack}
      >
        {failure && (
          <p role="alert" className="type-body text-destructive">
            {failure.message}
          </p>
        )}
        {gaps.length > 0 && (
          <p className="pfe-gaps type-body">
            <TriangleAlert aria-hidden className="size-4 shrink-0" />
            <span>
              Còn thiếu{" "}
              {gaps.map(({ spot, label }, at) => (
                <span key={spot}>
                  {at > 0 && ", "}
                  <button type="button" onClick={() => go(spot)}>
                    {label}
                  </button>
                </span>
              ))}
            </span>
          </p>
        )}
        <div className="pfe-top">
          {!isIndividualProfile(kind) && (
            <ProfilePictures kind={kind} code={page.code} draft={draft} canEdit={canEdit} onBusy={setUploading} />
          )}
          <ProfileFacts opened={opened} draft={draft} standing={standing.data} access={access} canEdit={canEdit} />
        </div>
        <ProfileParts
          opened={opened}
          draft={draft}
          lineup={standing.data && "lineup" in standing.data ? standing.data : null}
          access={access}
          canEdit={canEdit}
          editing={editing}
          onEdit={setEditing}
          showTournaments={part === "tournaments"}
        />
      </EntryPage>
    </div>
  )
}

const valueOf = (search: string, key: string) => new URLSearchParams(search).get(key)
