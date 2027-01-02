import type { PublishedGame } from "@aov/community-contracts"
import type { SharedLink } from "@aov/ui/components/share-link"
import { useGrown } from "../../../components/objective-mark"
import { useStreamLocale } from "../../../components/stream-locale"
import { StreamShareButton, streamLink } from "../../../components/stream-share-button"
import { momentMeta, sharedGame } from "../../../lib/seo/moment-meta"
import { STREAM_SITE_NAME } from "../../../lib/stream-head"
import type { WatchAddress } from "../../../lib/watch-routes"

/** The link to a game, or to one player or one teamfight of it, with the preview a chat app will draw for it. */
export function useMomentLink() {
  const { languageTag: locale } = useStreamLocale()
  const grown = useGrown()
  return (game: PublishedGame, address: Partial<WatchAddress> = {}): SharedLink => {
    const { title, description, image, sharedPath, path } = momentMeta(sharedGame(game, address, locale), {
      locale,
      grown,
    })
    return { url: streamLink(sharedPath ?? path), title, description, image: image?.url, site: STREAM_SITE_NAME }
  }
}

/** Shares one thing of a game: what `address` names of it. `label` says what, for its tip and for a screen reader. */
export function MomentShare({
  game,
  address,
  label,
  className,
  size,
}: {
  game: PublishedGame
  address: Partial<WatchAddress>
  label: string
  className?: string
  size?: number
}) {
  const linkTo = useMomentLink()
  return <StreamShareButton link={() => linkTo(game, address)} label={label} className={className} size={size} />
}
