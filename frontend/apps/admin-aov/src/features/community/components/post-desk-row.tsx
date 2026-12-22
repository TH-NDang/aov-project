import { useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query"
import { Clock, ExternalLink, Eye, EyeOff, FileText, Newspaper, User, Video } from "lucide-react"
import type { FeedPost, PageSlice } from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import { LocalTime } from "@aov/ui/components/local-time"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { readVideoLink, videoThumbnail } from "@aov/ui/lib/video-playback"
import { confirmAction } from "@/components/confirm-dialog"
import { publicSite } from "../api/page-api"
import { postDeskApi, postDeskError, postDeskKeys } from "../api/post-desk-api"
import { PostTags } from "./post-tags"
import type { PostNames } from "./use-post-names"

const kindIcons = { TEXT: FileText, NEWS: Newspaper, VIDEO: Video }

/** The picture a post leads with: its first image, the still of its video, or the mark of its kind. */
function PostThumb({ item: { post } }: { item: FeedPost }) {
  const video = post.videoUrl ? readVideoLink(post.videoUrl) : null
  const src = post.imageUrls?.[0] ?? (video && videoThumbnail(video, "mq"))
  const Mark = kindIcons[post.kind ?? "TEXT"]
  return (
    <span className="grid aspect-video w-20 shrink-0 place-items-center overflow-hidden rounded-md bg-muted sm:w-28">
      {src ? (
        <img src={src} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        <Mark aria-hidden className="size-5 text-muted-foreground" />
      )}
    </span>
  )
}

/**
 * One post on the desk: what it is and who wrote it, what it is about, and the ways to hide it or open it on Stream. A
 * change keeps the post in its place until the list is read again, so a post just tagged does not jump off the untagged shelf
 * while the next tag is chosen.
 */
export function PostDeskRow({
  item,
  names,
  actorKey,
  canWrite,
  canPublish,
}: {
  item: FeedPost
  names: PostNames
  actorKey: string
  canWrite: boolean
  canPublish: boolean
}) {
  const { post, page } = item
  const client = useQueryClient()
  const settle = (next: FeedPost) => {
    client.setQueriesData<InfiniteData<PageSlice<FeedPost>>>({ queryKey: postDeskKeys.lists(actorKey) }, (data) =>
      data
        ? {
            ...data,
            pages: data.pages.map((slice) => ({
              ...slice,
              items: slice.items.map((entry) => (entry.post.id === next.post.id ? next : entry)),
            })),
          }
        : data,
    )
    void client.invalidateQueries({ queryKey: postDeskKeys.allCounts(actorKey) })
  }
  const tags = useMutation({
    mutationFn: (subjects: string[]) => postDeskApi.subjects(post.id, subjects),
    meta: { silent: true },
    onSuccess: settle,
  })
  const visibility = useMutation({
    mutationFn: (hidden: boolean) => postDeskApi.visibility(post.id, hidden),
    meta: { silent: true },
    onSuccess: settle,
  })
  const hidden = post.status === "HIDDEN"
  const subjects = tags.isPending ? tags.variables : (post.subjects ?? [])
  const title = post.title?.trim() || post.body.split("\n")[0]?.trim() || "Bài không có chữ"
  const error = tags.error ?? visibility.error
  const hide = async () => {
    const accepted = await confirmAction({
      title: "Ẩn bài này?",
      description:
        "Bài biến khỏi Stream và khỏi mọi trang nó được gắn. Người viết vẫn thấy bài, bạn hiện lại được bất cứ lúc nào.",
      confirmLabel: "Ẩn bài",
    })
    if (accepted) visibility.mutate(true)
  }
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 px-3 py-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_auto] lg:items-center">
      <div className="flex min-w-0 items-start gap-3">
        <PostThumb item={item} />
        <div className="grid min-w-0 gap-1">
          <p className="line-clamp-2 text-sm leading-5 font-semibold">{title}</p>
          <div className="type-meta text-muted-foreground">
            <MetaFacts
              facts={[
                { key: "author", icon: <User />, label: "Người đăng", value: post.authorName },
                page && page.name !== post.authorName && { key: "page", label: "Trang", value: page.name },
                {
                  key: "time",
                  icon: <Clock />,
                  label: "Đăng lúc",
                  value: <LocalTime value={post.createdAt} format={{ dateStyle: "short" }} />,
                },
              ]}
            />
          </div>
          {(hidden || !subjects.length) && (
            <MetaFacts
              look="chips"
              facts={[
                hidden && { key: "hidden", value: "Đã ẩn", tone: "bad" },
                !hidden && !subjects.length && { key: "untagged", value: "Chưa gắn", tone: "warn" },
              ]}
            />
          )}
        </div>
      </div>
      {/* On a narrow screen the actions stand beside the title and the tags take the whole width under them. */}
      <div className="min-w-0 max-lg:col-span-2">
        <PostTags
          post={post}
          value={subjects}
          names={names}
          canWrite={canWrite}
          saving={tags.isPending}
          onSave={(next) => tags.mutate(next)}
        />
      </div>
      <div className="flex items-center gap-1 justify-self-end max-lg:col-start-2 max-lg:row-start-1 max-lg:self-start">
        {canPublish && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={hidden ? "Hiện lại bài" : "Ẩn bài"}
            title={hidden ? "Hiện lại bài" : "Ẩn bài"}
            disabled={visibility.isPending}
            onClick={() => (hidden ? visibility.mutate(false) : void hide())}
          >
            {hidden ? <Eye /> : <EyeOff />}
          </Button>
        )}
        {!hidden && (
          <Button variant="ghost" size="icon-sm" asChild>
            <a
              href={`${publicSite}/posts/${encodeURIComponent(post.id)}`}
              target="_blank"
              rel="noreferrer"
              aria-label="Mở trên Stream"
              title="Mở trên Stream"
            >
              <ExternalLink />
            </a>
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="type-meta col-span-2 text-destructive lg:col-span-3">
          {postDeskError(error)}
        </p>
      )}
    </li>
  )
}
