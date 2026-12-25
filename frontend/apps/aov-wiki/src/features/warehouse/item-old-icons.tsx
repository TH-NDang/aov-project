import { useQuery } from "@tanstack/react-query"
import { GearFrame } from "@aov/ui/components/gear-frame"
import { WikiImage } from "../../components/wiki-image"
import { WikiImageCredit } from "../../components/wiki-image-credit"
import { useWikiText } from "../../context/wiki-context"
import { itemOldIconsQuery } from "../../lib/warehouse-api"

/**
 * The pictures an item had before the game drew it anew (ADR-085), for readers who still know it by the old one. Each
 * has its credit beside it, so nothing covers the picture.
 */
export function ItemOldIcons({ id, name }: { id: string; name: string }) {
  const { data } = useQuery(itemOldIconsQuery())
  const t = useWikiText()
  const images = data?.items.find(({ itemId }) => itemId === id)?.images ?? []
  if (!images.length) return null
  return (
    <section>
      <h3>{t("Hình cũ", "Old picture")}</h3>
      <ul className="wiki-item-old-icons">
        {images.map(
          ({ assetId, currentVersion }) =>
            currentVersion && (
              <li key={assetId}>
                <GearFrame kind="item" className="wiki-warehouse-art">
                  <WikiImage
                    src={currentVersion.url}
                    alt={t(`Hình cũ của ${name}`, `Old picture of ${name}`)}
                    width="80"
                    height="80"
                  />
                </GearFrame>
                <WikiImageCredit
                  className="wiki-warehouse-detail-tool"
                  sources={currentVersion.sources}
                  contactHref={`/contact?assetId=${encodeURIComponent(assetId)}&versionId=${encodeURIComponent(currentVersion.versionId)}`}
                />
              </li>
            ),
        )}
      </ul>
    </section>
  )
}
