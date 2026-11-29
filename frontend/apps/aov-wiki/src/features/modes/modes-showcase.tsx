import { Link } from "react-router"
import { CatalogShowcase } from "../../components/catalog-showcase"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { sizedImageSources } from "../../lib/sized-image"
import type { ModeCard } from "./mode-api"
import "./modes-showcase.css"

/**
 * The head of the game modes, built like every catalog page's head: the title and the count over a scene. The scene
 * is the featured mode's art, its figure on the right and the left melting into the page for the title; on wide
 * screens a quiet line at the foot names the featured mode and opens it.
 */
export function ModesShowcase({ featured, count, wide }: { featured?: ModeCard; count: number; wide: boolean }) {
  const text = useWikiText()
  const { href } = useWikiContext()
  const art = featured?.art
  return (
    <CatalogShowcase
      title={text("Chế độ chơi", "Game modes")}
      count={count ? text(`${count} chế độ`, count === 1 ? "1 mode" : `${count} modes`) : undefined}
      wide={wide}
      align="bottom"
      scene={
        art && (
          <div className="wiki-modes-cover">
            <img
              className="wiki-modes-cover-art"
              {...sizedImageSources(art.url, wide ? 1100 : 480)}
              alt=""
              decoding="async"
              style={
                art.focalPoint ? { objectPosition: `${art.focalPoint.x * 100}% ${art.focalPoint.y * 100}%` } : undefined
              }
            />
          </div>
        )
      }
      note={
        featured && (
          <Link className="wiki-modes-cover-note" to={href(`/modes/${encodeURIComponent(featured.code)}`)}>
            <span>{featured.hasGuide ? text("Có cẩm nang", "With a guide") : text("Nổi bật", "Featured")}</span>
            <strong>{featured.name}</strong>
          </Link>
        )
      }
    />
  )
}
