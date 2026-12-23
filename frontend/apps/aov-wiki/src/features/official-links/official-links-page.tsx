import { useQuery } from "@tanstack/react-query"
import { useNavigate, useParams } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { marketName } from "@aov/ui/lib/locale-text"
import { ViewSwitch } from "../../components/view-switch"
import { WikiHeader } from "../../components/wiki-header"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { CatalogHeading } from "../../layout/catalog-heading"
import { LINK_MARKETS, linkMarket, MAIN_NEEDS, OFFICIAL_LINKS, officialLinksPath } from "../../lib/official-links"
import { officialLinksMeta } from "../../lib/seo/page-meta"
import { usePageHead } from "../../lib/seo/use-page-head"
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
  usePageHead(officialLinksMeta(locale))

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

  return (
    <>
      <WikiHeader />
      <main id="main" tabIndex={-1} className="wiki-links-page">
        <CatalogHeading
          title={text("Link chính thức", "Official links")}
          lead={text(
            "Xem kỹ tên miền trước khi đăng nhập hoặc nạp tiền. Dấu ✓ là ngày kiểm tra gần nhất.",
            "Check the domain before you sign in or pay. The ✓ is the day each link was last checked.",
          )}
          tools={compact ? undefined : markets}
          compact
        />
        {compact ? (
          <>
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
      </main>
    </>
  )
}
