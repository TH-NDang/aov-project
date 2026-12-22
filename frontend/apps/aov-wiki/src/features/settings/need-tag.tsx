import { Link } from "react-router"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { settingsPath } from "../../lib/game-settings/settings-catalog"
import { needOfSetting, type NeedKey } from "../../lib/game-settings/settings-needs"
import type { Words } from "../../lib/game-settings/settings-types"
import "./need-tag.css"

/** The tag of each need on a setting of a tab; a setting that is down to habit carries none. */
const TAGS: Partial<Record<NeedKey, Words>> = {
  first: ["Nên chỉnh", "Worth setting"],
  heroes: ["Hợp vài tướng", "For some heroes"],
  device: ["Theo máy", "By phone"],
}

/** A small tag on a setting of a tab that leads to its card among the settings sorted by need. */
export function NeedTag({ settingKey }: { settingKey: string }) {
  const text = useWikiText()
  const { href } = useWikiContext()
  const need = needOfSetting(settingKey)
  const words = need && TAGS[need.key]
  if (!need || !words) return null
  return (
    <Link className="wiki-need-tag" data-need={need.key} to={href(`${settingsPath()}#${settingKey}`)}>
      {text(...words)}
    </Link>
  )
}
