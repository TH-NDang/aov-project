import { useEffect, useId, useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router"
import { useInfiniteQuery } from "@tanstack/react-query"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { foldSearchText } from "@aov/ui/lib/search-text"
import { HeadingHelp } from "../../../components/heading-help"
import { PageBar } from "../../../components/page-bar"
import { PlaceTitle } from "../../../components/place-trail"
import { StreamHead } from "../../../components/stream-head"
import { channelsMeta } from "../../../lib/seo/page-meta"
import { StreamImage } from "../../../components/stream-image"
import { StreamShell } from "../../../components/stream-shell"
import { useStreamLocale } from "../../../components/stream-locale"
import { useFollowedPages } from "../../../lib/community-queries"
import { CHANNELS_NAME } from "../../../lib/people-lists"
import { PAGE_SCOPES, pageListQuery, type PageScope } from "../../../lib/search-queries"
import { useCommunitySession } from "../../../lib/stream-auth"
import { useNow } from "../../../lib/use-now"
import { ChannelCard } from "../components/channel-card"
import { useCreators, type Creator } from "../components/use-creators"
import { CHANNEL_ORDERS, channelList, creatorName, type ChannelOrder, type ListedChannel } from "../model/creator-model"
import "../components/community.css"
import "./channels-page.css"

/** How long the list waits for every channel before it is ordered with the ones that answered. */
const WAIT_MS = 6000

/**
 * Every page of one scope with its channel, read whole: they are a few dozen. The browser keeps both under the name
 * `kept`, so the next visit shows them at once and reads them again behind that.
 */
function useScope(scope: PageScope, kept: string) {
  const pages = useInfiniteQuery({
    ...pageListQuery(scope, "", 100),
    staleTime: 5 * 60_000,
    meta: { storedAnswer: `stream-${kept}-pages@1` },
  })
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = pages
  useEffect(() => {
    if (hasNextPage && !isFetching && !isFetchNextPageError) void fetchNextPage({ cancelRefetch: false })
  }, [hasNextPage, isFetching, isFetchNextPageError, fetchNextPage])
  const items = useMemo(() => pages.data?.pages.flatMap((page) => page.items) ?? [], [pages.data])
  const { creators, answered } = useCreators(items, `${kept}-channels`)
  return { pages, items, creators, answered, complete: !!pages.data && !hasNextPage }
}

/**
 * The channels that publish about the game, each as a card with the flag of its region, the way to its page and three
 * of its videos, in one of three orders: the hottest, the newest, the most trusted. Those the reader follows stand
 * before the others. Every channel is read from YouTube through the service; a creator with no video to show stands
 * last by name. Order and name live in the URL.
 */
export function ChannelsPage() {
  const { text, languageTag } = useStreamLocale()
  const now = useNow()
  const compact = usePageLayout() === "compact"
  const session = useCommunitySession().status
  const follows = useFollowedPages()
  const [params, setParams] = useSearchParams()
  const order = CHANNEL_ORDERS.find((one) => one === params.get("sort")) ?? CHANNEL_ORDERS[0]
  const name = params.get("name") || ""
  const organizations = useScope(PAGE_SCOPES[0]!, "organizers")
  const people = useScope(PAGE_SCOPES[2]!, "creators")
  const [waited, setWaited] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setWaited(true), WAIT_MS)
    return () => window.clearTimeout(timer)
  }, [])
  const both = [organizations, people]
  const ready =
    session !== "loading" &&
    !(session === "authenticated" && follows.isPending && !follows.failureCount) &&
    both.every((scope) => scope.pages.isError || (scope.complete && (scope.answered || waited)))

  const needle = foldSearchText(name.trim())
  const wanted = ({ page, channel }: Creator) =>
    !needle || [creatorName(page), channel?.title].some((value) => value && foldSearchText(value).includes(needle))
  const { following, others, quiet } = channelList(
    { organizers: organizations.creators.filter(wanted), creators: people.creators.filter(wanted) },
    { order, followed: new Set(follows.data?.items.map(({ id }) => id)), locale: languageTag, now },
  )
  const set = (key: string, value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true },
    )

  const orders = <Orders value={order} onChange={(next) => set("sort", next === CHANNEL_ORDERS[0] ? "" : next)} />
  return (
    <StreamShell
      bar={compact && <PageBar title={text(...CHANNELS_NAME)} />}
      search={{
        value: name,
        onChange: (value) => set("name", value),
        label: text("Tìm kênh", "Search channels"),
        placeholder: text("Tìm kênh…", "Search channels…"),
      }}
    >
      <StreamHead {...channelsMeta(text)} />
      <div className="cp-container nc-page">
        {compact ? (
          <header>
            <h1 className="sr-only">{text(...CHANNELS_NAME)}</h1>
            {orders}
          </header>
        ) : (
          <PlaceTitle name={text(...CHANNELS_NAME)}>{orders}</PlaceTitle>
        )}
        {both.every(({ pages }) => pages.isLoadingError) ? (
          <div className="hub-state" role="alert">
            <h2>{text("Chưa tải được danh sách", "The list could not be loaded")}</h2>
            <button
              type="button"
              className="cp-button"
              onClick={() => both.forEach(({ pages }) => void pages.refetch())}
            >
              {text("Thử lại", "Retry")}
            </button>
          </div>
        ) : !ready ? (
          <div className="nc-part" role="status" aria-label={text("Đang đọc các kênh", "Reading the channels")}>
            <div className="nc-cards">
              {Array.from({ length: 9 }, (_, at) => (
                <span key={at} className="hub-skeleton nc-ghost" />
              ))}
            </div>
          </div>
        ) : !following.length && !others.length && !quiet.length ? (
          <div className="hub-state">
            <h2>{text("Không có kênh nào tên như vậy", "No channel has such a name")}</h2>
            <button type="button" className="cp-button" onClick={() => set("name", "")}>
              {text("Xem tất cả kênh", "See all channels")}
            </button>
          </div>
        ) : (
          <>
            <Group name={text("Đang theo dõi", "Following")} channels={following} order={order} />
            <Group
              name={following.length ? text("Các kênh khác", "Other channels") : null}
              channels={others}
              order={order}
            />
            {quiet.length > 0 && <Quiet creators={quiet} />}
          </>
        )}
      </div>
    </StreamShell>
  )
}

/** The ways to order the list as chips, and an "i" that tells how the chosen one is made. */
function Orders({ value, onChange }: { value: ChannelOrder; onChange: (order: ChannelOrder) => void }) {
  const { text } = useStreamLocale()
  const words: Record<ChannelOrder, { name: string; how: string }> = {
    hot: {
      name: text("Hot nhất", "Hottest"),
      how: text(
        "Kênh có nhiều lượt xem nhất ở các video đăng trong 7 ngày qua đứng trước.",
        "The channels whose videos of the last 7 days were watched most come first.",
      ),
    },
    new: {
      name: text("Mới nhất", "Newest"),
      how: text(
        "Kênh đang phát trực tiếp đứng trước, rồi tới kênh vừa đăng gần nhất.",
        "Channels that are live come first, then those that posted last.",
      ),
    },
    trusted: {
      name: text("Uy tín", "Trusted"),
      how: text(
        "Kênh chính thức đứng trước. Các kênh khác xếp theo số người đăng ký cùng với lượt xem thường có của một video, nên kênh đông người đăng ký mà ít người xem sẽ đứng sau.",
        "Official channels come first. The others go by their subscribers together with the views a video of theirs usually gets, so a large channel that few people watch stands lower.",
      ),
    },
  }
  return (
    <div className="nc-orders">
      <div className="hub-pills" role="group" aria-label={text("Xếp theo", "Order by")} data-padded="">
        {CHANNEL_ORDERS.map((order) => (
          <button key={order} type="button" aria-pressed={order === value} onClick={() => onChange(order)}>
            {words[order].name}
          </button>
        ))}
      </div>
      <HeadingHelp label={words[value].name}>{words[value].how}</HeadingHelp>
    </div>
  )
}

/** A part of the list; without a name it is the whole of it, and the page's own name stands for it. */
function Group({
  name,
  channels,
  order,
}: {
  name: string | null
  channels: ListedChannel<Creator>[]
  order: ChannelOrder
}) {
  const title = useId()
  if (!channels.length) return null
  return (
    <section className="nc-part" aria-labelledby={name ? title : undefined}>
      {name && <h2 id={title}>{name}</h2>}
      <ul className="nc-cards" data-few={channels.length < 3 || undefined}>
        {channels.map((channel) => (
          <ChannelCard key={channel.creator.page.id} channel={channel} order={order} />
        ))}
      </ul>
    </section>
  )
}

/** The channels with no video to show, which only lead to their pages. */
function Quiet({ creators }: { creators: Creator[] }) {
  const { text } = useStreamLocale()
  return (
    <section className="nc-quiet" aria-labelledby="nc-quiet">
      <h2 id="nc-quiet">{text("Chưa có video", "No videos yet")}</h2>
      <ul>
        {creators.map(({ page, channel }) => (
          <li key={page.id}>
            <Link to={`/pages/${page.code}`}>
              <StreamImage src={channel?.avatarUrl ?? page.content?.avatarUrl} name={creatorName(page)} />
              {creatorName(page)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
