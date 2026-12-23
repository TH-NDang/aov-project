import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Radio } from "lucide-react"
import type { CommunityProfile } from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { LocalTime } from "@aov/ui/components/local-time"
import { pageApi, pageError, pageKeys } from "../api/page-api"

/** Editors can announce a page's broadcast while the page has no representative to do it. */
export function LiveBroadcast({ entry }: { entry: CommunityProfile }) {
  const client = useQueryClient()
  const [url, setUrl] = useState(entry.live?.url || "")
  const [title, setTitle] = useState(entry.live?.title || "")
  const start = useMutation({
    mutationFn: () => pageApi.startLive(entry.id, url, title),
    onSuccess: () => client.invalidateQueries({ queryKey: pageKeys.all }),
    meta: { silent: true },
  })
  const end = useMutation({
    mutationFn: () => pageApi.endLive(entry.id),
    onSuccess: () => client.invalidateQueries({ queryKey: pageKeys.all }),
    meta: { silent: true },
  })
  const failure = start.error || end.error
  return (
    <div className="space-y-4 pt-4">
      <p className="type-meta">Người theo dõi nhận thông báo khi bật. Tự tắt sau 12 giờ.</p>
      {entry.live && (
        <p className="type-body">
          Đang phát: <strong>{entry.live.title}</strong>, từ{" "}
          <LocalTime value={entry.live.startedAt} format={{ dateStyle: "short", timeStyle: "short" }} />
        </p>
      )}
      <form
        className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] sm:items-end"
        onSubmit={(event) => {
          event.preventDefault()
          start.mutate()
        }}
      >
        <label className="grid gap-1.5">
          <span className="type-label">Liên kết buổi phát</span>
          <Input
            required
            type="url"
            maxLength={2000}
            value={url}
            placeholder="https://www.youtube.com/live/…"
            onChange={(event) => setUrl(event.target.value)}
          />
        </label>
        <label className="grid gap-1.5">
          <span className="type-label">Tiêu đề</span>
          <Input
            required
            maxLength={200}
            value={title}
            placeholder="ĐTDV mùa Đông · Tuần 3"
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <div className="flex gap-2">
          <Button type="submit" disabled={start.isPending}>
            <Radio className="size-4" />
            {entry.live ? "Cập nhật" : "Bật trực tiếp"}
          </Button>
          {entry.live && (
            <Button type="button" variant="outline" disabled={end.isPending} onClick={() => end.mutate()}>
              Tắt
            </Button>
          )}
        </div>
      </form>
      {failure && (
        <p role="alert" className="type-body text-destructive">
          {pageError(failure)}
        </p>
      )}
    </div>
  )
}
