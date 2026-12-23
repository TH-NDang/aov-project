import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { FileUp, Plus, Tv } from "lucide-react"
import { Navigate, useNavigate, useSearchParams } from "react-router"
import { Button } from "@aov/ui/components/button"
import { DropdownMenuItem } from "@aov/ui/components/dropdown-menu"
import { useSession } from "@/app/auth/auth-gate"
import { PageActionsMenu } from "@/components/page-actions-menu"
import { PartedHead } from "@/components/parted-head"
import { ChannelsSheet } from "@/features/channel-videos/channels-sheet"
import { useChannelVideoAccess } from "@/features/channel-videos/use-channel-videos"
import { useDetailOpen } from "@/hooks/use-detail-open"
import { CrawlImportDialog } from "./crawl-import-dialog"
import { LiveVideos } from "./live-videos"
import { useVideoSubjects } from "./use-video-actions"
import { videoApi, videoKeys, WAITING_VIDEOS } from "./video-api"
import { VideoFormDialog } from "./video-form-dialog"
import { VideoSearch } from "./video-search"
import { WikiVideos } from "./wiki-videos"
import "./videos-page.css"

const WRITE_CAPABILITIES = ["hero:write", "item:write", "enchantment:write", "arcana:write", "spell:write"]
const NO_SUBJECTS: never[] = []

/** Videos on the Wiki: those that wait to go up, and those readers see, from the Wiki itself or an official channel. */
export function VideosPage({ part }: { part: "waiting" | "live" }) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { opened } = useDetailOpen()
  const channelAccess = useChannelVideoAccess()
  const capabilities = useSession().actor?.capabilities ?? []
  const canWrite = WRITE_CAPABILITIES.some((capability) => capabilities.includes(capability))
  const subjects = useVideoSubjects().data ?? NO_SUBJECTS
  const [open, setOpen] = useState<"video" | "import" | "channels" | null>(null)
  const close = () => setOpen(null)
  const waiting = useQuery({
    queryKey: videoKeys.list(WAITING_VIDEOS),
    queryFn: ({ signal }) => videoApi.list(WAITING_VIDEOS, signal),
    enabled: capabilities.includes("catalog:read"),
  })

  // Every status was a filter of one list before; the ones readers see are a part of their own now.
  const status = params.get("status")
  if (part === "waiting" && status) {
    const moved = new URLSearchParams(params)
    if (status !== "HIDDEN") moved.delete("status")
    return <Navigate to={`/videos${status === "DRAFT" ? "" : "/live"}?${moved}`} replace />
  }

  return (
    <div className="vdp" data-open={opened || undefined}>
      <PartedHead title="Video" counts={{ "/videos": waiting.data?.totalElements }}>
        <VideoSearch />
        {channelAccess.canRead && (
          <Button type="button" variant="outline" onClick={() => setOpen("channels")}>
            <Tv aria-hidden /> <span className="vdp-label">Kênh</span>
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          disabled={!canWrite || !subjects.length}
          onClick={() => setOpen("video")}
        >
          <Plus aria-hidden /> <span className="vdp-label">Thêm video</span>
        </Button>
        <PageActionsMenu label="Thao tác với video">
          <DropdownMenuItem disabled={!canWrite} onSelect={() => setOpen("import")}>
            <FileUp className="size-4" /> Nhập dữ liệu thu thập
          </DropdownMenuItem>
        </PageActionsMenu>
      </PartedHead>

      {part === "waiting" ? <WikiVideos waiting /> : <LiveVideos />}

      <VideoFormDialog
        open={open === "video"}
        video={null}
        subjects={subjects}
        initialSubject={null}
        onClose={close}
        showHero
      />
      <CrawlImportDialog open={open === "import"} onClose={close} subjects={subjects} />
      <ChannelsSheet
        open={open === "channels"}
        canPublish={channelAccess.canPublish}
        channel={part === "live" ? params.get("channel") : null}
        onChannel={(channel) => {
          close()
          void navigate(`/videos/live?${new URLSearchParams({ source: "channels", ...(channel && { channel }) })}`)
        }}
        onClose={close}
      />
    </div>
  )
}
