import { useEffect, useState } from "react"
import { Link } from "react-router"
import { PublicAppWordmark } from "@aov/ui/components/public-app-brand"
import { PerchedOwl } from "./perched-owl"
import { useStreamLocale } from "./stream-locale"
import { STREAM_SITE_NAME } from "../lib/stream-head"
import "./stream-footer.css"

/**
 * The end of every page: the owl sits on its line and takes the reader back up, over what the app is and whose the
 * logos, the game and the icons are. It repeats no section: the top bar, or the bar at the foot of a phone's screen,
 * stays in reach on every page.
 */
export function StreamFooter() {
  const { text } = useStreamLocale()
  return (
    <footer className="hub-footer">
      <BackToTop />
      <div className="hub-footer-about">
        <span className="public-app-theme" data-product="stream">
          <PublicAppWordmark product="stream" />
        </span>
        <p>
          {text(
            "Theo dõi giải đấu, trận đấu và đội tuyển Liên Quân Mobile. Dữ liệu được biên tập từ nguồn đối chiếu.",
            "Follow the tournaments, matches and teams of Arena of Valor. Data is compiled from reference sources.",
          )}
        </p>
      </div>
      <div className="hub-footer-rights">
        <p>
          {text(
            `Logo đội và giải đấu thuộc về chủ sở hữu tương ứng, dùng để nhận diện. Liên Quân Mobile thuộc Garena và các bên liên quan; ${STREAM_SITE_NAME} do người hâm mộ làm.`,
            `Team and tournament logos belong to their owners and are shown to identify them. Arena of Valor belongs to Garena and its partners; ${STREAM_SITE_NAME} is made by fans.`,
          )}{" "}
          <Link to="/credits" onClick={() => window.scrollTo(0, 0)}>
            {text("Bản quyền và nguồn", "Rights and sources")}
          </Link>
        </p>
        {/* The section marks are Game Icons, whose licence asks for this credit. */}
        <p>
          {text("Biểu tượng mục từ", "Section icons from")}{" "}
          <a href="https://game-icons.net" target="_blank" rel="noopener noreferrer">
            Game Icons
          </a>
          ,{" "}
          <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener noreferrer">
            CC BY 3.0
          </a>
        </p>
      </div>
    </footer>
  )
}

/** Whether the page runs to two windows or more: on a shorter one the top is a flick away and the owl is not needed. */
function useLongPage() {
  const [long, setLong] = useState(false)
  useEffect(() => {
    const read = () => setLong(document.documentElement.scrollHeight >= window.innerHeight * 2)
    read()
    const watch = new ResizeObserver(read)
    watch.observe(document.body)
    window.addEventListener("resize", read)
    return () => {
      watch.disconnect()
      window.removeEventListener("resize", read)
    }
  }, [])
  return long
}

function BackToTop() {
  const { text } = useStreamLocale()
  const long = useLongPage()
  return (
    <button
      type="button"
      hidden={!long}
      className="hub-footer-top"
      onClick={() => {
        const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        window.scrollTo({ top: 0, behavior: calm ? "instant" : "smooth" })
        document.getElementById("main")?.focus({ preventScroll: true })
      }}
    >
      <span>{text("Về đầu trang", "Back to top")}</span>
      <PerchedOwl />
    </button>
  )
}
