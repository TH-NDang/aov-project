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
                {channel.avatarUrl ? (
                  <img src={channel.avatarUrl} alt="" loading="lazy" />
                ) : (
                  <span className="wiki-vids-seal-blank" aria-hidden="true" />
                )}
                <span>{channel.title}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </header>
  )
}
