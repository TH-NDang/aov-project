import { localeText } from "@aov/ui/lib/locale-text"
import { HERO_RULES } from "../stat-limits/hero-rules.ts"
import { plainNamesIn, type NamedPiece } from "../stat-limits/piece-names.ts"
import { limitFigure, STAT_LIMITS, type LimitLine, type StatLimit } from "../stat-limits/stat-limits.ts"
import { STAT_SUMS } from "../stat-limits/stat-sums.ts"
import { escapeHtml, heading, link, list, paragraph } from "./static-html.ts"

/** The page on the limits of the stats in plain words, for readers without the app and for search engines. */
export function statLimitsBody(locale: string, pieces: ReadonlyMap<string, Pick<NamedPiece, "name">>) {
  const t = localeText(locale)
  const lines = (told: readonly LimitLine[]) =>
    told.length ? list(told.map(({ words }) => escapeHtml(plainNamesIn(t(...words), pieces)))) : ""
  const figure = ({ most, least, percent }: StatLimit) =>
    [
      most !== undefined && `${t("Tối đa", "Most")}: ${limitFigure(most, percent)}`,
      least !== undefined && `${t("Thấp nhất", "Least")}: ${limitFigure(least, percent)}`,
    ]
      .filter(Boolean)
      .join(", ")
  return [
    ...STAT_LIMITS.map(
      (limit) => heading(2, escapeHtml(t(...limit.name))) + paragraph(figure(limit)) + lines(limit.lines),
    ),
    ...STAT_SUMS.map((sum) => heading(2, escapeHtml(t(...sum.title))) + lines(sum.lines)),
    heading(2, escapeHtml(t("Tướng có luật riêng", "Heroes with their own rules"))),
    list(
      HERO_RULES.flatMap(({ hero, line }) => {
        const name = pieces.get(`hero:${hero}`)?.name
        return name ? [`${link(`/hero/${hero}`, name)}: ${escapeHtml(plainNamesIn(t(...line.words), pieces))}`] : []
      }),
    ),
  ].join("")
}
