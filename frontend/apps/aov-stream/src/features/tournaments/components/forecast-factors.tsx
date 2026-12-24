import type { FactorPush } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { factorLean } from "../../../lib/forecast-model"
import type { Teams } from "./forecast-bar"
import "./forecast-factors.css"

function useFactorWords() {
  const { text } = useStreamLocale()
  return {
    RESULTS: {
      name: text("Thành tích", "Results"),
      about: text(
        "Mọi ván đã đấu, thắng đội mạnh được tính nhiều hơn.",
        "Every game played so far, where beating a strong team counts for more.",
      ),
    },
    FORM: {
      name: text("Phong độ", "Form"),
      about: text("Thắng thua trong khoảng một tháng gần đây.", "Wins and losses of about the last month."),
    },
    EXPERIENCE: {
      name: text("Kinh nghiệm", "Experience"),
      about: text(
        "Số ván các tuyển thủ đã đấu, kể cả ở đội cũ.",
        "Games the players have behind them, also in teams they left.",
      ),
    },
  } satisfies Record<FactorPush["factor"], { name: string; about: string }>
}

/** What the chance before a match rests on: which team each factor speaks for, and by how much. */
export function ForecastFactors({ teams, factors }: { teams: Teams; factors: FactorPush[] }) {
  const { text } = useStreamLocale()
  const words = useFactorWords()
  if (!factors.length) return null
  return (
    <dl className="tn-factors" aria-label={text("Máy dựa vào", "What it rests on")}>
      {factors.map(({ factor, push }) => {
        const lean = factorLean(push)
        return (
          <Tip key={factor} side="bottom" align="start" label={words[factor].name} line={words[factor].about}>
            <div tabIndex={0}>
              <dt>{words[factor].name}</dt>
              <dd data-even={!lean || undefined}>
                {lean ? `${teams[lean.side === "a" ? 0 : 1].name} +${lean.points}%` : text("Ngang nhau", "Even")}
              </dd>
            </div>
          </Tip>
        )
      })}
    </dl>
  )
}
