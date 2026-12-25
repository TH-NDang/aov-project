import type { WikiIconName } from "../../components/wiki-icon"
import type { GuideTab } from "./auto-chess-model"

/** The mark of each part of the guide: on the phone's sheet of parts and on the mode's card in the list of modes. */
export const GUIDE_TAB_ICONS: Record<GuideTab, WikiIconName> = {
  overview: "info",
  units: "hero",
  traits: "badge",
  items: "items",
  blessings: "spark",
  quests: "clipboard",
  lineups: "chessboard",
  builder: "board",
  insights: "stats",
}
