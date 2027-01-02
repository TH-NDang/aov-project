import { useState } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import type { LibraryChannel } from "@aov/ui/lib/video-library"
import { useWikiText } from "../../context/wiki-context"

/**
 * The page's heading and the channels the library reads, each a round seal with its name, leading to its Stream page or
 * to YouTube. On a phone the header above already names the page.
 */
export function VideosLead({ channels }: { channels: readonly LibraryChannel[] }) {
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  return (
    <header className="wiki-vids-lead">
      <div className="wiki-vids-lead-title">
        {wide && <h1>{text("Video", "Videos")}</h1>}
        <p>{text("Mới nhất từ kênh chính thức.", "The latest from the official channels.")}</p>
      </div>
      {channels.length > 0 && (
        <ul>
          {channels.map((channel) => (
            <li key={channel.id}>
              <a
                href={channel.pageCode ? `/stream/pages/${encodeURIComponent(channel.pageCode)}` : channel.url}
                {...(channel.pageCode ? {} : { target: "_blank", rel: "noreferrer" })}
              >
                <ChannelSeal url={channel.avatarUrl} />
                <span>{channel.title}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </header>
  )
}

/** The channel's picture, and a plain seal while it has none or YouTube does not give it. */
function ChannelSeal({ url }: { url: string | null }) {
  const [failed, setFailed] = useState<string | null>(null)
  return url && url !== failed ? (
    <img src={url} alt="" loading="lazy" onError={() => setFailed(url)} />
  ) : (
    <span className="wiki-vids-seal-blank" aria-hidden="true" />
  )
}
