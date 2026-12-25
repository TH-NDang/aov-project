import type { LocaleText } from "@aov/ui/lib/locale-text"
import type { UnsoldState } from "../lib/hero-order"

/** What stands where a hero's price would, for each state of a hero the market does not sell. */
export const unsoldWords = (text: LocaleText): Record<UnsoldState, string> => ({
  NOT_OPEN: text("Chưa mở bán", "Not on sale"),
  COMING_SOON: text("Sắp ra mắt", "Coming soon"),
  NOT_RELEASED: text("Chưa ra mắt", "Not released"),
})
