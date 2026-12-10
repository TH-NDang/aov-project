import { useState } from "react"
import type { VideoLink } from "@aov/community-contracts"
import { BadgeCheck, ExternalLink, Plus, TriangleAlert, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { cn } from "@aov/ui/lib/utils"
import { MAX_OTHER_VIDEOS, otherVideoProblem, type VideoOrigin } from "../model/video-links"
import { youtubeVideoId } from "../model/vod"

/** A link as a line names it: its label, else the YouTube video or the site it points to. */
export function videoLinkName(link: VideoLink) {
  if (link.label) return link.label
  const id = youtubeVideoId(link.url)
  if (id) return `YouTube ${id}`
  try {
    return new URL(link.url).host.replace(/^www\./, "")
  } catch {
    return link.url
  }
}

/**
 * The channel that published the main video. A channel that is none of the tournament's own is said plainly: every
 * second recorded for the games is a second of the main video, so it should be the organizer's own broadcast.
 */
export function VideoOriginNote({ origin, className }: { origin: VideoOrigin | null; className?: string }) {
  if (!origin) return null
  const name = origin.channelTitle ?? "Kênh không rõ tên"
  if (origin.official === false)
    return (
      <p className={cn("flex gap-1.5 text-xs text-(--aov-warning)", className)}>
        <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
        <span>
          {name} không phải kênh của giải. Video chính nên là bản phát của kênh chính thức; bản này để ở Video khác.
        </span>
      </p>
    )
  return (
    <p className={cn("flex items-center gap-1.5 text-xs text-muted-foreground", className)}>
      {origin.official && <BadgeCheck className="size-3.5 shrink-0 text-primary" aria-hidden />}
      <span>{origin.official ? `${name} (kênh của giải)` : name}</span>
    </p>
  )
}

/**
 * Other videos of a match or a game, such as a re-stream with commentators of another language. They are links to watch,
 * never the video the game's seconds are counted on: one of them becomes the main video only when the editor says so.
 */
export function OtherVideos({
  links,
  main,
  disabled,
  onChange,
  onMain,
}: {
  links: VideoLink[]
  /** The main video, which is never listed again. */
  main?: string | null
  disabled?: boolean
  onChange: (links: VideoLink[]) => void
  /** Makes one of them the main video; absent where the main video is changed elsewhere. */
  onMain?: (link: VideoLink) => void
}) {
  const [adding, setAdding] = useState(false)
  return (
    <div className="grid gap-1.5" role="group" aria-label="Video khác">
      {links.length > 0 && (
        <ul className="grid gap-1">
          {links.map((link) => (
            <li key={link.url} className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <a
                className="inline-flex min-w-0 items-center gap-1 underline underline-offset-2"
                href={link.url}
                target="_blank"
                rel="noreferrer"
                title={link.url}
              >
                <span className="truncate">{videoLinkName(link)}</span>
                <ExternalLink className="size-3 shrink-0" aria-hidden />
              </a>
              <span className="ml-auto flex gap-1">
                {onMain && youtubeVideoId(link.url) && (
                  <Button type="button" size="xs" variant="ghost" disabled={disabled} onClick={() => onMain(link)}>
                    Làm video chính
                  </Button>
                )}
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  disabled={disabled}
                  aria-label={`Bỏ ${videoLinkName(link)}`}
                  onClick={() => onChange(links.filter((other) => other.url !== link.url))}
                >
                  <X aria-hidden />
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {adding ? (
        <OtherVideoForm
          main={main}
          links={links}
          onCancel={() => setAdding(false)}
          onAdd={(link) => {
            setAdding(false)
            onChange([...links, link])
          }}
        />
      ) : (
        links.length < MAX_OTHER_VIDEOS && (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            className="justify-self-start"
            disabled={disabled}
            onClick={() => setAdding(true)}
          >
            <Plus aria-hidden /> Thêm video khác
          </Button>
        )
      )}
    </div>
  )
}

/** A link and the words that tell it apart, such as the commentators or the language of the re-stream. */
function OtherVideoForm({
  main,
  links,
  onCancel,
  onAdd,
}: {
  main?: string | null
  links: VideoLink[]
  onCancel: () => void
  onAdd: (link: VideoLink) => void
}) {
  const [url, setUrl] = useState("")
  const [label, setLabel] = useState("")
  const [problem, setProblem] = useState<string | null>(null)
  const add = () => {
    const found = otherVideoProblem(url, label, main, links)
    setProblem(found)
    if (!found) onAdd({ url: url.trim(), label: label.trim() || null })
  }
  // No form of its own: it may sit inside the form of the main video, and Enter adds the link without saving that one.
  return (
    <div
      className="grid gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,12rem)_auto]"
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault()
          add()
        }
        if (event.key === "Escape") {
          event.stopPropagation()
          onCancel()
        }
      }}
    >
      <Input
        autoFocus
        className="h-8"
        value={url}
        onChange={(event) => setUrl(event.target.value)}
        placeholder="https://www.youtube.com/watch?v=…"
        aria-label="Link video khác"
        aria-invalid={!!problem}
      />
      <Input
        className="h-8"
        value={label}
        onChange={(event) => setLabel(event.target.value)}
        placeholder="Tên, như BLV hoặc ngôn ngữ"
        aria-label="Tên video khác"
      />
      <span className="flex gap-1">
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Hủy
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={add}>
          Thêm
        </Button>
      </span>
      {problem && (
        <p className="text-xs text-destructive sm:col-span-3" role="alert">
          {problem}
        </p>
      )}
    </div>
  )
}
