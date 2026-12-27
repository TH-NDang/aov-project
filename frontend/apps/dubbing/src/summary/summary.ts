import { LANGS, shortName, type ClaudeUse, type Spent } from "@/model/project"
import { voiceName } from "@/settings/voices"

export type Sum = { seconds: number; tokens: number; usd: number | null }
export type Row = Sum & { id: string; name: string }

export const tokensOf = (uses: ClaudeUse[]) => uses.reduce((sum, { asked, answered }) => sum + asked + answered, 0)

/** Without a known price for each part there is none for the whole. */
export const addUp = (sums: Sum[]): Sum =>
  sums.reduce(
    (whole, one) => ({
      seconds: whole.seconds + one.seconds,
      tokens: whole.tokens + one.tokens,
      usd: whole.usd === null || one.usd === null ? null : whole.usd + one.usd,
    }),
    { seconds: 0, tokens: 0, usd: 0 },
  )

const STEPS = ["open", "separate", "listen", "sentences", "translate", "speak", "export"]

function stepName({ stage, lang, voice }: Spent) {
  const tongue = lang && shortName(lang)
  switch (stage) {
    case "open":
      return "Mở video"
    case "separate":
      return "Tách giọng khỏi nền"
    case "listen":
      return "Ghi lời"
    case "sentences":
      return "Chia câu"
    case "translate":
      return `Dịch sang tiếng ${tongue}`
    case "speak":
      return `Giọng ${tongue}: ${voiceName(voice)}`
    case "export":
      return `Xuất tiếng ${tongue}`
    default:
      return stage
  }
}

/** The steps in the order they are done: first those of the video, then all of one language after the other. */
export function stepRows(spent: Spent[]): Row[] {
  const place = ({ stage, lang }: Spent) => (lang ? 100 * (1 + LANGS.indexOf(lang)) : 0) + STEPS.indexOf(stage)
  return spent
    .filter(({ seconds, claude }) => seconds >= 1 || claude.length > 0)
    .sort((one, other) => place(one) - place(other))
    .map((row) => ({
      id: [row.stage, row.lang, row.voice].join("/"),
      name: stepName(row),
      seconds: row.seconds,
      tokens: tokensOf(row.claude),
      usd: addUp(row.claude.map(({ usd }) => ({ seconds: 0, tokens: 0, usd }))).usd,
    }))
}

/** How much each model read and wrote, over all steps. */
export function modelsOf(spent: Spent[]) {
  const models = new Map<string, { asked: number; answered: number }>()
  for (const { model, asked, answered } of spent.flatMap(({ claude }) => claude)) {
    const sum = models.get(model) ?? { asked: 0, answered: 0 }
    models.set(model, { asked: sum.asked + asked, answered: sum.answered + answered })
  }
  return [...models]
}
