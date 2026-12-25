import { pageLink } from "@aov/ui/components/share-link"
import { WikiShareButton } from "../../components/wiki-share-button"
import "./exhibit-actions.css"

/**
 * The share button of a piece of the settings page: the Wiki's share panel, for the address of the piece's own place
 * on the page, previewed with its name, one line about it and its picture when it has one in Media.
 */
export function ExhibitActions({
  name,
  address,
  summary,
  picture,
}: {
  name: string
  /** The address of the piece's place on the page. */
  address: string
  /** One line about the piece, for the link's preview. */
  summary?: string
  /** The address of the piece's first picture in Media. */
  picture?: string
}) {
  return (
    <div className="wiki-exhibit-actions">
      <WikiShareButton
        className="wiki-exhibit-share"
        size={16}
        link={() => {
          const page = pageLink(new URL(address, window.location.origin).href)
          return { ...page, title: name, description: summary ?? page.description, image: picture ?? page.image }
        }}
      />
    </div>
  )
}
