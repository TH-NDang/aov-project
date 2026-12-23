import { useState } from "react"
import { Link } from "react-router"
import { ArrowRight, ExternalLink } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Checkbox } from "@aov/ui/components/checkbox"
import { LocalTime } from "@aov/ui/components/local-time"
import { postTitle, REGION_CODES, REGION_LABELS } from "@/features/patch-watch/patch-watch-model"
import { usePatchWatchAccess } from "@/features/patch-watch/use-patch-watch"
import { usePublicationOverview } from "@/features/publishing/api/publication-overview"
import { patchOfGroup, type PostGroup } from "./post-groups"
import { movePosts, recordPosts } from "./post-steps"
import { PostTarget } from "./post-target"
import { QueueFoot } from "@/components/work-queue/queue-foot"
import type { QueueStep } from "@/components/work-queue/use-work-queue"
import "./post-detail.css"

const DAY: Intl.DateTimeFormatOptions = { day: "numeric", month: "numeric" }

/**
 * The posts of one entry and the patch they are recorded in. The patch going live that day is already picked, so most
 * entries take one press; a post that does not belong is unticked and stays in the inbox.
 */
export function PostDetail({
  group,
  name,
  onStep,
}: {
  group: PostGroup
  name: string
  onStep: (step: QueueStep<PostGroup>) => void
}) {
  const { canWrite } = usePatchWatchAccess()
  const overview = usePublicationOverview()
  const suggested = overview.data && patchOfGroup(group, overview.data)
  const [picked, setPicked] = useState<string | null>(null)
  const target = picked ?? suggested?.id ?? (group.kind === "PATCH" ? null : "")
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set())
  const posts = group.posts.filter((post) => !left.has(post.id))
  const patch = overview.data?.variants.find((variant) => variant.id === target)
  const count = group.posts.length > 1 ? ` ${posts.length} bài` : ""

  const toggle = (id: string) =>
    setLeft((current) => {
      const next = new Set(current)
      if (!next.delete(id)) next.add(id)
      return next
    })
  const record = () =>
    onStep(
      patch
        ? {
            items: [group],
            done: `Đã ghi nguồn vào ${patch.patchTitle || patch.patchCode}`,
            write: () => recordPosts(patch.id, posts),
          }
        : { items: [group], done: `Đã xem ${name}`, write: () => movePosts(posts, "DONE") },
    )

  return (
    <>
      <div className="que-detail-body">
        <h2 className="type-page-title text-balance">{name}</h2>
        <ul className="tdy-posts">
          {group.posts.map((post) => (
            <li key={post.id}>
              {group.posts.length > 1 && (
                <Checkbox
                  checked={!left.has(post.id)}
                  disabled={!canWrite}
                  aria-label={`Gồm bài ${postTitle(post)}`}
                  onCheckedChange={() => toggle(post.id)}
                />
              )}
              <span className="tdy-region" title={REGION_LABELS[post.region]}>
                {REGION_CODES[post.region]}
              </span>
              <a href={post.url} target="_blank" rel="noreferrer" className="tdy-post-link">
                <span className="type-body">{postTitle(post)}</span>
                <ExternalLink aria-hidden className="size-4" />
              </a>
              <span className="type-meta tabular-nums">
                <LocalTime value={post.publishedAt ?? post.firstSeenAt} format={DAY} />
              </span>
            </li>
          ))}
        </ul>
        {canWrite && overview.data && (
          <PostTarget overview={overview.data} suggested={suggested} value={target} onChange={setPicked} />
        )}
      </div>
      {canWrite && (
        <QueueFoot
          main={{
            label: patch ? `Ghi nguồn${count}` : `Đã xem${count}`,
            disabled: !posts.length || target === null || !overview.data,
            onClick: record,
          }}
          skip={{
            label: "Bỏ qua",
            disabled: !posts.length,
            onClick: () =>
              onStep({ items: [group], done: `Đã bỏ qua ${name}`, write: () => movePosts(posts, "DISMISSED") }),
          }}
        >
          {patch && (
            <Button asChild variant="ghost">
              <Link to={`/game-configuration?season=${patch.seasonId ?? ""}&patch=${patch.id}`}>
                Mở patch <ArrowRight aria-hidden />
              </Link>
            </Button>
          )}
        </QueueFoot>
      )}
    </>
  )
}
