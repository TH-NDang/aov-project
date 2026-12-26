import type { Ref } from "react"
import { useWikiText } from "../../../context/wiki-context"
import "./map-wait.css"

/** Says at the foot of the board that the map is on its way; its line grows with `--come`, which the board writes. */
export function MapWait({ ref }: { ref: Ref<HTMLParagraphElement> }) {
  const text = useWikiText()
  return (
    <p className="wiki-map-wait" role="status" ref={ref}>
      {text("Đang tải bản đồ", "Loading the map")}
      <i />
    </p>
  )
}
