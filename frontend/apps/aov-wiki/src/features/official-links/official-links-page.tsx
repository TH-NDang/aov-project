import { useQuery } from "@tanstack/react-query"
import { useNavigate, useParams } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { marketName } from "@aov/ui/lib/locale-text"
import { ViewSwitch } from "../../components/view-switch"
import { WikiShareButton } from "../../components/wiki-share-button"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { CatalogHeading } from "../../layout/catalog-heading"
import { LINK_MARKETS, linkMarket, MAIN_NEEDS, OFFICIAL_LINKS, officialLinksPath } from "../../lib/official-links"
import { SECTION_NAMES } from "../../lib/wiki-sections"
import { FromVietnam } from "./from-vietnam"
import { LinkList } from "./link-list"
import { NeedRow, StoreButtons } from "./need-row"
import { NeedTile } from "./need-tile"
import { officialLinksStatusQuery } from "./official-links-api"
import { SocialAccounts } from "./social-accounts"
import "./official-links-page.css"

/** The lists under the main needs, for reading rather than doing. */
const READING = ["news", "esports", "testServer"] as const

/** The game's official pages in one market, by what the reader comes to do, each with the day it last opened. */
export function OfficialLinksPage() {
  const { market: inAddress } = useParams()
  const { locale, region, href } = useWikiContext()
  const text = useWikiText()
  const navigate = useNavigate()
  const compact = usePageLayout() === "compact"
  const status = useQuery(officialLinksStatusQuery).data

  const market = linkMarket(inAddress, region)
  const links = OFFICIAL_LINKS[market]
  const markets = (
    <ViewSwitch
      label={text("Khu vực", "Region")}
      options={LINK_MARKETS.map((code) => ({ value: code, label: marketName(code, locale) }))}
      value={market}
      onChange={(next) => void navigate(href(officialLinksPath(next)), { replace: true })}
    />
  )
  const lead = text(
    "Xem kỹ tên miền trước khi đăng nhập hoặc nạp tiền. Dấu ✓ là ngày kiểm tra gần nhất.",
    "Check the domain before you sign in or pay. The ✓ is the day each link was last checked.",
  )

  return (
    <div className="wiki-links-page">
      {compact ? (
        <>
          <div className="wiki-links-head">
            <p>{lead}</p>
            <WikiShareButton />
          </div>
          {markets}
          <StoreButtons links={links.download} status={status} />
          <FromVietnam market={market} status={status} />
          <ul className="wiki-links-rows">
            {MAIN_NEEDS.filter((need) => need !== "download").map((need) => (
              <NeedRow key={need} need={need} links={links[need]} status={status} />
            ))}
          </ul>
        </>
      ) : (
        <>
          <CatalogHeading title={text(...SECTION_NAMES.officialLinks!)} lead={lead} tools={markets} />
          <ul className="wiki-links-tiles">
            {MAIN_NEEDS.map((need) => (
              <NeedTile key={need} need={need} links={links[need]} status={status} />
            ))}
          </ul>
          <FromVietnam market={market} status={status} />
        </>
      )}
      <SocialAccounts links={links.social} status={status} />
      <div className="wiki-links-reading">
        {READING.map((need) => (
          <LinkList key={need} need={need} links={links[need]} status={status} />
        ))}
      </div>
    </div>
  )
}
