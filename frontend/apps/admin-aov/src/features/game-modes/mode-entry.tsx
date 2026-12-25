import { Fragment, useRef, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { BookOpen, Copy, ExternalLink, Link2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@aov/ui/components/button"
import { DropdownMenuItem } from "@aov/ui/components/dropdown-menu"
import { publicSiteUrl } from "@aov/ui/lib/public-site-url"
import { DATE_TIME_FORMAT, formatInZone, useUserTimeZone } from "@aov/ui/lib/time-zone"
import { wikiEntryPath, wikiPageUrl } from "@aov/ui/lib/wiki-routes"
import { useSession } from "@/app/auth/auth-gate"
import { EntryPage } from "@/components/entry-page"
import { PageActionsMenu } from "@/components/page-actions-menu"
import { ErrorState, LoadingState } from "@/components/query-state"
import { ToolSheet } from "@/components/tool-sheet"
import { VersionMenuItem, VersionSheet } from "@/components/version-sheet"
import { PublicSlugsPanel } from "@/features/public-slugs/public-slugs-panel"
import { gameModeApi, gameModeKeys, type AdminMode, type AdminSummary, type ModeContent } from "./game-mode-api"
import { missingLabel } from "./game-mode-import"
import { IntroPart } from "./intro-part"
import { ModeArt } from "./mode-art"
import { ModeFacts } from "./mode-facts"
import { ModeParts } from "./mode-parts"
import { withoutBlanks } from "./mode-rows"
import { RevisionBar } from "./revision-bar"
import { modePictures } from "./mode-pictures"
import { usePictures } from "./use-pictures"
import { useRevisionDraft } from "./use-revision-draft"
import "./mode-entry.css"

const WIKI_URL = publicSiteUrl(import.meta.env?.VITE_WIKI_URL, 5173, window.location.origin)

/** The fact each field that publishing asks for is changed at. */
const SPOTS: Record<string, string> = { name: "name", group: "group", "availability.status": "availability" }

/**
 * One mode, read as a page and changed where it stands. What is changed stays here until the bar at the bottom keeps it
 * as a draft or publishes it.
 */
export function ModeEntry({
  mode,
  summary,
  onBack,
}: {
  mode: AdminMode
  /** What the list knows of its guide and its map. */
  summary?: AdminSummary
  onBack: () => void
}) {
  const { id, code } = mode
  const client = useQueryClient()
  const timeZone = useUserTimeZone()
  const root = useRef<HTMLDivElement>(null)
  const capabilities = useSession().actor?.capabilities ?? []
  const canWrite = capabilities.includes("gamemode:write")
  const [sheet, setSheet] = useState<"versions" | "slugs" | null>(null)
  // Another version than the one being worked on, opened to read.
  const [older, setOlder] = useState("")
  const versions = useQuery({
    queryKey: gameModeKeys.history(id),
    queryFn: ({ signal }) => gameModeApi.history(id, signal),
    enabled: sheet === "versions",
  })
  const past = useQuery({
    queryKey: gameModeKeys.revision(id, older),
    queryFn: ({ signal }) => gameModeApi.revision(id, older, signal),
    enabled: !!older,
  })
  const draft = useRevisionDraft<ModeContent, AdminMode>({
    name: `“${mode.content.name || code}”`,
    current: mode,
    calls: gameModeApi.modeRevisions(id),
    tidy: withoutBlanks,
    onSaved: (next) => {
      client.setQueryData(gameModeKeys.mode(id), next)
      void client.invalidateQueries({ queryKey: gameModeKeys.list })
      void client.invalidateQueries({ queryKey: gameModeKeys.history(id) })
    },
  })

  const shown = older ? past.data : mode
  const content = older ? past.data?.content : draft.content
  const kept = usePictures(shown?.images)
  const { pictureOf, keep } = kept
  const revision = shown?.revision ?? mode.revision
  const canEdit = canWrite && !older && !draft.busy
  const change = canEdit ? draft.patch : undefined
  const onWiki = mode.hasPublished && wikiPageUrl(WIKI_URL, wikiEntryPath("mode", code), "vi-VN")

  /** Brings a fact that is still missing to hand. */
  const go = (path: string) => {
    const place = root.current?.querySelector(`[data-spot="${SPOTS[path]}"]`)
    place?.scrollIntoView?.({ block: "center" })
    const control = place?.querySelector<HTMLElement>("input, select, button")
    control?.focus()
    if (control?.matches("button")) control.click()
  }
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code)
      toast.success(`Đã sao chép ${code}`)
    } catch {
      toast.error("Trình duyệt chặn sao chép.")
    }
  }
  const guided = draft.content.guideKind === "AUTO_CHESS"
  return (
    <div ref={root} className="contents">
      <EntryPage
        name={content?.name || code}
        onBack={onBack}
        actions={
          <>
            {onWiki && (
              <Button variant="outline" size="sm" asChild>
                <a href={onWiki} target="_blank" rel="noreferrer" title="Xem trên Wiki" aria-label="Xem trên Wiki">
                  <ExternalLink />
                  <span className="etp-wide">Xem trên Wiki</span>
                </a>
              </Button>
            )}
            <PageActionsMenu label="Thao tác khác với chế độ này">
              <DropdownMenuItem onSelect={() => void copyCode()}>
                <Copy /> <span className="truncate">Sao chép mã {code}</span>
              </DropdownMenuItem>
              <VersionMenuItem revision={revision} disabled={draft.busy} onOpen={() => setSheet("versions")} />
              <DropdownMenuItem onSelect={() => setSheet("slugs")}>
                <Link2 /> Đường dẫn trên Wiki
              </DropdownMenuItem>
              {change && (
                <DropdownMenuItem onSelect={() => change({ guideKind: guided ? "NONE" : "AUTO_CHESS" })}>
                  <BookOpen /> {guided ? "Bỏ cẩm nang cờ" : "Thêm cẩm nang cờ"}
                </DropdownMenuItem>
              )}
            </PageActionsMenu>
          </>
        }
        notice={
          older && (
            <>
              Đang xem bản #{revision.revisionNo}, không sửa được.
              <Button type="button" variant="outline" size="sm" onClick={() => setOlder("")}>
                Về bản đang làm
              </Button>
            </>
          )
        }
        bar={
          !older &&
          canWrite && (
            <RevisionBar
              current={mode}
              draft={draft}
              canPublish={capabilities.includes("gamemode:publish")}
              label={(path) => missingLabel(path)}
              onFix={go}
            />
          )
        }
      >
        {!content ? (
          past.error ? (
            <ErrorState error={past.error} onRetry={() => void past.refetch()} />
          ) : (
            <LoadingState>Đang mở phiên bản…</LoadingState>
          )
        ) : (
          // Another version, a saved one included, starts with every part closed.
          <Fragment key={`${revision.id}-${revision.version}`}>
            <div className="gmp-top">
              <div className="gmp-lead">
                <ModeArt
                  name={content.name}
                  src={pictureOf(content.artAssetId)}
                  onChange={
                    change &&
                    ((artAssetId, file) => {
                      keep(artAssetId, file)
                      change({ artAssetId })
                    })
                  }
                />
                <IntroPart
                  value={content.summary}
                  maxLength={1000}
                  onChange={change && ((summary) => change({ summary }))}
                />
              </div>
              <ModeFacts content={content} onChange={change} />
            </div>
            <ModeParts
              id={id}
              content={content}
              saved={shown?.content ?? content}
              pictures={modePictures(kept)}
              guide={summary?.guide}
              map={summary?.map}
              onChange={change}
            />
          </Fragment>
        )}
      </EntryPage>
      <VersionSheet
        open={sheet === "versions"}
        onOpenChange={(open) => setSheet(open ? "versions" : null)}
        revision={revision}
        revisions={versions.data?.map((version) => ({
          ...version,
          detail: (
            <>
              {formatInZone(version.updatedAt, timeZone, DATE_TIME_FORMAT)}
              {version.changeNote && <span className="block">{version.changeNote}</span>}
            </>
          ),
        }))}
        selectedId={older || revision.id}
        disabled={draft.busy}
        onChoose={(next) => setOlder(next === mode.revision.id ? "" : next)}
      />
      <ToolSheet title="Đường dẫn trên Wiki" open={sheet === "slugs"} onClose={() => setSheet(null)}>
        <PublicSlugsPanel kind="mode" id={id} bare />
      </ToolSheet>
    </div>
  )
}
