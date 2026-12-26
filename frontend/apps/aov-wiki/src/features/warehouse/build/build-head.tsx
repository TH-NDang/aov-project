import type { SharedLink } from "@aov/ui/components/share-link"
import { VersionHead } from "../../../components/version-head"
import { WikiShareButton } from "../../../components/wiki-share-button"
import { WikiVersionPicker } from "../../../components/wiki-version-picker"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { CatalogHeading } from "../../../layout/catalog-heading"
import { sectionMeta, SITE_NAME } from "../../../lib/seo/page-meta"
import { SECTION_NAMES } from "../../../lib/wiki-sections"

/**
 * The Build page's head: its name, the data version and the share button of the page itself, whatever is on the board.
 * The build's hero and its own actions, sharing it among them, stand on the board (build-lead.tsx). A phone's header
 * names the page, so the button ends the version's line there.
 */
export function BuildHead({ wide }: { wide: boolean }) {
  const { link, locale } = useWikiContext()
  const text = useWikiText()

  // The document's head describes the build on the board, so the page's link is described here.
  function pageLink(): SharedLink {
    const { heading, description, path, card } = sectionMeta("builds", locale)
    const url = new URL(link(path), window.location.origin).href
    return { url, title: heading, description, image: card?.url, site: SITE_NAME }
  }

  // Builds are recorded at released versions only.
  if (wide)
    return (
      <CatalogHeading
        title={text(...SECTION_NAMES.builds!)}
        action={<WikiVersionPicker appearance="pill" />}
        shareLink={pageLink}
      />
    )
  return <VersionHead action={<WikiShareButton link={pageLink} size={20} />} />
}
