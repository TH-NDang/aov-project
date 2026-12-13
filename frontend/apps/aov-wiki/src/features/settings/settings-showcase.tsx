import { GameIcon } from "@aov/ui/components/game-icons"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { CatalogShowcase } from "../../components/catalog-showcase"
import { useWikiText } from "../../context/wiki-context"
import "./settings-showcase.css"

/**
 * The head of the settings page: its title and the number of settings, over a scene of the game's own controls (a
 * stepped slider, a pair of round options and a switch) floating at different depths in front of two slowly turning
 * cogs. The scene has no words, so it reads the same in every language.
 */
export function SettingsShowcase({ count }: { count: number }) {
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  return (
    <CatalogShowcase
      title={text("Cài đặt game", "Game settings")}
      count={text(`${count} thiết lập`, `${count} settings`)}
      wide={wide}
      short
      scene={
        <div className="wiki-settings-scene">
          <GameIcon name="cog" className="wiki-settings-cog" data-size="large" />
          <GameIcon name="cog" className="wiki-settings-cog" data-size="small" />
          <span className="wiki-settings-prop" data-prop="rail" data-depth="near">
            {[0, 1, 2, 3, 4].map((stop) => (
              <i key={stop} data-on={stop <= 2 || undefined} />
            ))}
          </span>
          <span className="wiki-settings-prop" data-prop="radio" data-depth="mid">
            <i data-on="" />
            <i />
          </span>
          <span className="wiki-settings-prop" data-prop="switch" data-depth="far">
            <i />
            <i data-on="" />
          </span>
        </div>
      }
    >
      <p className="wiki-settings-lead">
        {text(
          "Từng mục trong Cài đặt Liên Quân, kèm lời game và giải thích ngắn. Chọn như trong game để chép hay chia sẻ bộ của bạn.",
          "Every part of the game's Settings, with the game's own words and short notes. Pick as in the game to copy or share your setup.",
        )}
      </p>
    </CatalogShowcase>
  )
}
