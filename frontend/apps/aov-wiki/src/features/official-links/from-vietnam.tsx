import { marketName } from "@aov/ui/lib/locale-text"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { linkAddress, OUTSIDE_STORE, type LinkMarket, type OfficialLinksStatus } from "../../lib/official-links"
import { CheckedDay } from "./checked-day"
import { ListedAnchor } from "./listed-anchor"
import "./from-vietnam.css"

/**
 * How a reader in Vietnam gets another market's build. The store is not Garena's, so the note says so and has a frame
 * of its own, apart from the official pages. Only Taiwan's game is known to need a VPN to get in.
 */
export function FromVietnam({ market, status }: { market: LinkMarket; status?: OfficialLinksStatus }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const store = OUTSIDE_STORE[market]
  if (!store) return null
  const name = marketName(market, locale)
  return (
    <section className="wiki-from-vietnam" aria-labelledby="wiki-from-vietnam">
      <div className="wiki-from-vietnam-words">
        <h2 id="wiki-from-vietnam">{text("Tải từ Việt Nam", "Downloading from Vietnam")}</h2>
        <p>
          {text(
            `Máy Android tải được bản ${name} qua QooApp, kho ứng dụng bên thứ ba, không phải của Garena.`,
            `Android phones can get the ${name} version from QooApp, a third-party store that Garena does not run.`,
          )}
        </p>
        {market === "TW" && (
          <p>
            <b>{text("Cần bật VPN để vào game.", "Turn on a VPN to get into the game.")}</b>{" "}
            {text("Vào sảnh rồi có thể tắt.", "Once you are in the lobby you can turn it off.")}
          </p>
        )}
      </div>
      <ListedAnchor link={store} status={status} className="wiki-from-vietnam-store">
        <span className="wiki-from-vietnam-name">
          <b>{text(...store.name)}</b>
          <small>{linkAddress(store, "download").own}</small>
        </span>
        <CheckedDay links={[store]} status={status} />
        <WikiIcon name="external" size={14} />
      </ListedAnchor>
    </section>
  )
}
