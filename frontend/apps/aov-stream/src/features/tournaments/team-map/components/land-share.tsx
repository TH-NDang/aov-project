import { Tip } from "../../../../components/stream-tip"
import { useStreamLocale } from "../../../../components/stream-locale"
import { sharePart } from "./team-row"
import "./land-share.css"

/** The part of its country a team holds, in the corner of its card; it leads to the team on the map. */
export function LandShare({ name, share, onShow }: { name: string; share: number; onShow: () => void }) {
  const { text } = useStreamLocale()
  return (
    <Tip label={text("Xem trên bản đồ", "Show on the map")}>
      <button
        type="button"
        className="tm-share"
        aria-label={text(
          `${name} giữ ${sharePart(share)} lãnh thổ, xem trên bản đồ`,
          `${name} holds ${sharePart(share)} of the land, show it on the map`,
        )}
        onClick={onShow}
      >
        <b>{sharePart(share)}</b>
        <small>{text("lãnh thổ", "of the land")}</small>
      </button>
    </Tip>
  )
}
