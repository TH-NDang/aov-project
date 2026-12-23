import { SocialPlatformIcon } from "@aov/ui/components/social-platform-icon"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useWikiText } from "../../context/wiki-context"
import { NEED_NAMES, type OfficialLink, type OfficialLinksStatus } from "../../lib/official-links"
import { CheckedDay } from "./checked-day"
import { LinkAddress } from "./link-address"
import { OfficialAnchor } from "./official-anchor"
import "./social-accounts.css"

/** The game's own accounts in a market, side by side: the network's mark, its name and, where there is room, the account's. */
export function SocialAccounts({
  links = [],
  status,
}: {
  links?: readonly OfficialLink[]
  status?: OfficialLinksStatus
}) {
  const text = useWikiText()
  const compact = usePageLayout() === "compact"
  return (
    <section className="wiki-social-accounts" aria-labelledby="wiki-social-accounts">
      <div className="wiki-social-accounts-head">
        <h2 id="wiki-social-accounts">{text(...NEED_NAMES.social)}</h2>
        <CheckedDay links={links} status={status} />
      </div>
      <ul>
        {links.map((link) => (
          <li key={link.url}>
            <OfficialAnchor link={link} status={status} className="wiki-social-account" brief={compact}>
              <SocialPlatformIcon url={link.url} size={24} />
              <span className="wiki-social-account-name">{text(...link.name)}</span>
              {!compact && <LinkAddress link={link} need="social" />}
            </OfficialAnchor>
          </li>
        ))}
      </ul>
    </section>
  )
}
