import type { TournamentLink } from "@aov/community-contracts"
import { SocialPlatformIcon, socialPlatformName } from "@aov/ui/components/social-platform-icon"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import "./competition-links.css"

/**
 * A competition's links, by what they are: its pages, each a chip with the mark of its platform, then the channels
 * that air it, one a line under their own heading, so a channel's long name does not wrap among the pages.
 */
export function CompetitionLinks({ links }: { links: TournamentLink[] }) {
  const { text } = useStreamLocale()
  // A link named after its platform is a page of the competition there; one named otherwise is a channel on it.
  const channel = (link: TournamentLink) => {
    const platform = socialPlatformName(link.url)
    return !!platform && platform.toLowerCase() !== link.label.trim().toLowerCase()
  }
  const pages = links.filter((link) => !channel(link))
  const channels = links.filter(channel)
  if (!links.length) return null
  return (
    <div className="tn-link-groups">
      {pages.length > 0 && (
        <ul className="tn-link-chips">
          {pages.map((link) => (
            <li key={link.url}>
              <a href={link.url} target="_blank" rel="noreferrer noopener">
                <SocialPlatformIcon url={link.url} size={15} />
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      )}
      {channels.length > 0 && (
        <div className="tn-link-channels">
          <h3>{text("Kênh phát sóng", "Broadcast channels")}</h3>
          <ul>
            {channels.map((link) => (
              <li key={link.url}>
                <a href={link.url} target="_blank" rel="noreferrer noopener">
                  <SocialPlatformIcon url={link.url} size={16} />
                  <span>{link.label}</span>
                  <StreamIcon name="external" size={13} />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
