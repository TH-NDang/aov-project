import { ArrowUpRight } from "lucide-react"
import { Link } from "react-router"
import { ErrorState } from "@/components/query-state"
import { formatNumber } from "@/lib/text"
import { usagePlaces, usageStateLabels, type UsagePlace } from "../../model/media-usage"
import { usePictureUses, useTournamentUses } from "./use-picture"

/** Every place that names the image, each a way to where it is changed. */
export function PicturePlaces({ assetId, known }: { assetId: string; known?: number | null }) {
  const wiki = usePictureUses(assetId)
  const tournament = useTournamentUses(assetId, known)
  const places = usagePlaces(wiki.data?.items ?? [])
  const checking = wiki.isPending || tournament.checking
  const none = !places.length && !tournament.uses.length && !tournament.others
  return (
    <section className="pcd-part" aria-label="Nơi dùng">
      <h3 className="type-label">Dùng ở</h3>
      {wiki.isError && <ErrorState error={wiki.error} onRetry={() => void wiki.refetch()} />}
      <ul className="pcd-places">
        {places.map((place) => (
          <Place key={place.key} place={place} />
        ))}
        {tournament.uses.map((use) => (
          <li key={use.id}>
            <Link to={use.to} className="pcd-place">
              <span className="type-body min-w-0 flex-1 break-words">{use.label}</span>
              <ArrowUpRight aria-hidden />
            </Link>
          </li>
        ))}
        {tournament.others > 0 && (
          <li className="pcd-place type-body">
            {formatNumber(tournament.others)} mục khác ở giải đấu hoặc trang cộng đồng
          </li>
        )}
      </ul>
      {checking ? (
        <p role="status" className="type-meta">
          Đang tìm…
        </p>
      ) : (
        none &&
        !wiki.isError && (
          <p className="type-meta">
            Chưa dùng ở đâu.{!tournament.checked && " Chưa đọc được giải đấu và trang cộng đồng."}
          </p>
        )
      )}
    </section>
  )
}

function Place({ place }: { place: UsagePlace }) {
  const more = [place.draft && `${place.draft} bản nháp`, place.historical && `${place.historical} bản cũ`]
    .filter(Boolean)
    .join(", ")
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className="type-body block break-words">{place.title}</span>
        <span className="type-meta block">
          {place.detail}
          {more && `, thêm ${more}`}
        </span>
        {place.note && <span className="type-meta block">{place.note}</span>}
      </span>
      {place.state !== "SHOWN" && <span className="type-meta shrink-0">{usageStateLabels[place.state]}</span>}
      {place.href && <ArrowUpRight aria-hidden />}
    </>
  )
  return (
    <li>
      {place.href ? (
        <Link to={place.href} className="pcd-place">
          {body}
        </Link>
      ) : (
        <span className="pcd-place">{body}</span>
      )}
    </li>
  )
}
