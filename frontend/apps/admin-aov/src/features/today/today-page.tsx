import { useState } from "react"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { Kbd } from "@aov/ui/components/kbd"
import { useHotkeys } from "@/app/hotkeys"
import { LoadingState } from "@/components/query-state"
import { useTournamentAccess } from "@/features/esports/data/use-esports-data"
import { WikiVideos } from "@/features/videos/wiki-videos"
import { useSearchParams } from "react-router"
import { DatesQueue } from "./dates-queue"
import { NamesQueue } from "./names-queue"
import { OtherWorkList } from "./other-work"
import { PostsQueue } from "./posts-queue"
import { useTodayCounts, type QueueKey } from "./use-today-counts"
import "./today-page.css"

/**
 * What waits for an editor, done where it is listed: one queue at a time, the open entry beside its list, and the next
 * one opening by itself. The page starts on the first queue that has something in it and stays there once it is empty.
 */
export function TodayPage() {
  const access = useTournamentAccess()
  const { queues, other } = useTodayCounts(access)
  const { enabled: hotkeys } = useHotkeys()
  const [params, setParams] = useSearchParams()
  const [first, setFirst] = useState<QueueKey | null>(null)
  if (!first && !access.me.isPending) {
    const unknown = queues.findIndex((queue) => queue.count === undefined)
    const found = queues.slice(0, unknown < 0 ? undefined : unknown).find((queue) => queue.count)
    if (found) setFirst(found.key)
    else if (unknown < 0) setFirst(queues[0]!.key)
  }
  const active = queues.find((queue) => queue.key === params.get("queue"))?.key ?? first
  const opened = params.has("open")

  return (
    <div className="tdy-page">
      <header className="tdy-head" data-opened={opened || undefined}>
        <h1 className="type-page-title">Hôm nay</h1>
        <FilterTabs label="Việc đang chờ" className="tdy-queues">
          {queues.map((queue) => (
            <FilterTab
              key={queue.key}
              active={queue.key === active}
              count={queue.count}
              // The filters of one queue mean nothing in another, so the address starts afresh.
              onClick={() => setParams({ queue: queue.key }, { replace: true })}
            >
              {queue.title}
            </FilterTab>
          ))}
        </FilterTabs>
        {hotkeys && active !== "other" && (
          <p className="tdy-keys type-meta" aria-label="Phím tắt">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> chọn
            <Kbd className="ml-3">Ctrl Z</Kbd> hoàn tác
          </p>
        )}
      </header>
      {active === null && <LoadingState className="que-note" />}
      {active === "posts" && <PostsQueue />}
      {active === "videos" && <WikiVideos waiting />}
      {active === "dates" && <DatesQueue />}
      {active === "names" && <NamesQueue access={access} />}
      {active === "other" && <OtherWorkList work={other} />}
    </div>
  )
}
