import { useState } from "react"
import type { VideoLink } from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import { Checkbox } from "@aov/ui/components/checkbox"
import { Input } from "@aov/ui/components/input"
import { confirmAction } from "@/components/confirm-dialog"
import { Segmented } from "@/components/segmented"
import { OtherVideos, VideoOriginNote } from "../../components/video-links"
import { sameVideo, type VideoOrigin } from "../../model/video-links"
import { youtubeVideoId } from "../../model/vod"
import "./game-tool.css"

export type VideoScope = "match" | "game"
/** The main video a new one replaces stays among the other videos under this label; null drops it. */
export type KeptVideo = { label: string | null } | null

const SCOPES = [
  ["match", "Cho cả trận"],
  ["game", "Chỉ ván này"],
] as const

/**
 * The broadcast the game points to, whether the other games of the match point to it too, and the channel that published
 * it. Its other videos are links to watch beside it; one of them becomes the main video only when the editor says so.
 */
export function GameVideoRow({
  url,
  shared,
  origin,
  others,
  open,
  onOpen,
  onVideo,
  onOthers,
}: {
  url: string
  /** Null while the other games are not known. */
  shared: boolean | null
  /** Null while YouTube has not said who published the video. */
  origin: VideoOrigin | null
  others: VideoLink[]
  open: boolean
  onOpen: (open: boolean) => void
  onVideo: (url: string, scope: VideoScope, kept: KeptVideo) => void
  onOthers: (links: VideoLink[]) => void
}) {
  const id = youtubeVideoId(url)
  const of = shared === null ? "" : shared ? ", cả trận dùng" : ", chỉ ván này"
  const label = origin?.channelTitle ?? null
  return (
    <>
      <div className="esp-gt-row" role="group" aria-label="Video">
        <span>Video</span>
        <span className="esp-gt-value">
          {id ? `${id}${of}` : <span className="esp-gt-none">{url ? url : "Chưa có video"}</span>}
          {id && <VideoOriginNote origin={origin} className="basis-full" />}
        </span>
        <span className="esp-gt-acts">
          {!open && (
            <Button type="button" size="xs" variant="secondary" onClick={() => onOpen(true)}>
              {url ? "Đổi" : "Gắn"}
            </Button>
          )}
        </span>
        {open && (
          <VideoForm
            url={url}
            shared={shared}
            onCancel={() => onOpen(false)}
            onSave={(link, scope, keep) => {
              onOpen(false)
              onVideo(link, scope, keep ? { label } : null)
            }}
          />
        )}
      </div>
      <div className="esp-gt-row" role="group" aria-label="Video khác của ván">
        <span>Video khác</span>
        <span className="esp-gt-value">
          <OtherVideos
            links={others}
            main={url}
            onChange={onOthers}
            onMain={(link) => void makeMain(link, url, shared, label, onVideo)}
          />
        </span>
      </div>
    </>
  )
}

/**
 * One of the other videos becomes the main video of the game, the main one taking its place among them. The seconds
 * recorded on the video stay as they are, so the editor is told to check them on the new one.
 */
async function makeMain(
  link: VideoLink,
  url: string,
  shared: boolean | null,
  label: string | null,
  onVideo: (url: string, scope: VideoScope, kept: KeptVideo) => void,
) {
  const confirmed = await confirmAction({
    title: "Làm video chính của ván?",
    description: `Mốc trên video của ván (vào trận, cấm chọn) giữ nguyên số giây, xem lại trên video mới.${
      shared ? " Các ván khác của trận giữ video cũ." : ""
    }${url ? " Video chính hiện tại chuyển xuống Video khác." : ""}`,
    confirmLabel: "Làm video chính",
  })
  if (confirmed) onVideo(link.url, "game", { label })
}

/**
 * Asks before links are thrown away: an empty one, or one written over the videos of other games. A link of the whole
 * match has no way back, so the video it replaces is named while it can still be kept.
 */
function linkQuestion(typed: string, url: string, scope: VideoScope, shared: boolean | null) {
  if (!typed)
    return confirmAction({
      title: scope === "match" ? "Bỏ video của cả trận?" : "Bỏ video của ván này?",
      description:
        scope === "match" ? "Mọi ván của trận không còn liên kết video." : "Ván này không còn liên kết video.",
      confirmLabel: "Bỏ video",
    })
  if (scope === "game") return Promise.resolve(true)
  const before = youtubeVideoId(url)
  if (shared === false || (before && before !== youtubeVideoId(typed)))
    return confirmAction({
      title: "Đổi video của cả trận?",
      description:
        shared === false
          ? "Các ván đang có video riêng cũng dùng liên kết này."
          : `Mọi ván của trận sẽ dùng liên kết này thay cho video ${before}.`,
      confirmLabel: "Đổi video của cả trận",
    })
  return Promise.resolve(true)
}

function VideoForm({
  url,
  shared,
  onCancel,
  onSave,
}: {
  url: string
  shared: boolean | null
  onCancel: () => void
  onSave: (url: string, scope: VideoScope, keep: boolean) => void
}) {
  const [link, setLink] = useState(url)
  // A game whose video is its own is changed alone, unless the editor says the whole match.
  const [scope, setScope] = useState<VideoScope>(shared === false ? "game" : "match")
  const [keep, setKeep] = useState(true)
  const typed = link.trim()
  const valid = !typed || !!youtubeVideoId(typed)
  // Offered only where a video is replaced by another one, not where its link is written again.
  const replaces = !!url && !!typed && !sameVideo(url, typed)
  const save = async () => {
    if (valid && (await linkQuestion(typed, url, scope, shared))) onSave(typed, scope, replaces && keep)
  }
  return (
    <form
      className="esp-gt-under"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return
        event.stopPropagation()
        onCancel()
      }}
    >
      <Input
        autoFocus
        value={link}
        onChange={(event) => setLink(event.target.value)}
        className="h-8"
        placeholder="https://www.youtube.com/watch?v=…"
        aria-label="Liên kết video YouTube"
        aria-invalid={!valid}
      />
      {!valid && (
        <p className="text-xs text-destructive" role="alert">
          Chỉ nhận liên kết YouTube (watch, youtu.be, live).
        </p>
      )}
      {replaces && (
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={keep} onCheckedChange={(checked) => setKeep(checked === true)} />
          Giữ video cũ ở Video khác
        </label>
      )}
      <div className="esp-gt-line">
        <Segmented label="Ván dùng video này" value={scope} options={SCOPES} onChange={setScope} />
        <span className="ml-auto flex gap-1">
          <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
            Hủy
          </Button>
          <Button type="submit" size="sm" variant="outline" disabled={!valid || (typed === url && scope === "game")}>
            Lưu
          </Button>
        </span>
      </div>
    </form>
  )
}
