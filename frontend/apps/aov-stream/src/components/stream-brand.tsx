import owlMark from "../assets/stream-owl.svg"
import { useStreamLocale } from "./stream-locale"
import { STREAM_SITE_NAME } from "../lib/stream-head"

/** The owl of the logo; the top bar sets the product name beside it through the app switcher. */
export function StreamBrand() {
  const { text } = useStreamLocale()
  return (
    <span className="stream-brand">
      <img
        src={owlMark}
        alt={text(`Cú quan sát — ${STREAM_SITE_NAME}`, `Watchful owl — ${STREAM_SITE_NAME}`)}
        width="36"
        height="36"
      />
    </span>
  )
}
