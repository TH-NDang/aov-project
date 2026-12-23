import { useSearchParams } from "react-router"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { useSession } from "@/app/auth/auth-gate"
import { EmptyState } from "@/components/query-state"
import { ChannelVideos } from "@/features/channel-videos/channel-videos"
import { useChannelVideoAccess, useChannelVideoCount } from "@/features/channel-videos/use-channel-videos"
import { WikiVideos } from "./wiki-videos"

/** The address of each source. The filters of one mean nothing in another; what is being looked for stays. */
const SOURCES = {
  wiki: {},
  channels: { source: "channels" },
  untagged: { source: "channels", untagged: "1" },
} as const

type Source = keyof typeof SOURCES

const UNTAGGED = { status: "PUBLISHED", untagged: true } as const

/** What readers see, one source at a time: the Wiki's own videos, those of the channels, or those without a hero. */
export function LiveVideos() {
  const [params, setParams] = useSearchParams()
  const readsWiki = useSession().actor?.capabilities.includes("catalog:read") ?? false
  const { canRead: readsChannels } = useChannelVideoAccess()
  const untagged = useChannelVideoCount(UNTAGGED, readsChannels)
  const asked: Source =
    params.get("source") !== "channels" ? "wiki" : params.get("untagged") === "1" ? "untagged" : "channels"
  const source = asked === "wiki" && !readsWiki ? "channels" : asked
  if (source === "wiki" ? !readsWiki : !readsChannels)
    return <EmptyState className="p-6">Tài khoản này không xem được video ở đây.</EmptyState>

  const choices: [Source, string, number?][] = [
    ...(readsWiki ? [["wiki", "Của Wiki"] as [Source, string]] : []),
    ...(readsChannels
      ? [
          ["channels", "Kênh chính thức"] as [Source, string],
          ["untagged", "Chưa gắn tướng", untagged] as [Source, string, number?],
        ]
      : []),
  ]
  const sources = (
    <FilterTabs label="Nguồn" className="vdp-sources">
      {choices.map(([key, label, count]) => (
        <FilterTab
          key={key}
          active={key === source}
          count={count}
          onClick={() =>
            setParams((now) => new URLSearchParams({ ...SOURCES[key], ...(now.get("q") && { q: now.get("q")! }) }), {
              replace: true,
            })
          }
        >
          {label}
        </FilterTab>
      ))}
    </FilterTabs>
  )
  return source === "wiki" ? <WikiVideos sources={sources} /> : <ChannelVideos sources={sources} />
}
