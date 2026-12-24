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
        "Mọi ván đội đã đấu, và cách đội cùng khu vực đấu quốc tế. Thắng đội mạnh được cộng nhiều, ván cũ dần mất giá trị.",
        "Every game the team has played, and how teams of its region did abroad. Beating a strong team counts for more, and old games fade.",
      ),
    },
    FORM: {
      name: text("Phong độ", "Form"),
      about: text("Thắng thua trong khoảng một tháng gần đây.", "Wins and losses of about the last month."),
    },
    EXPERIENCE: {
      name: text("Kinh nghiệm", "Experience"),
      about: text(
        "Số ván các tuyển thủ đã đấu ở mọi giải, kể cả khi còn ở đội cũ.",
        "How many tournament games the players have behind them, also in teams they left.",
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
          <Tip key={factor} label={words[factor].name} line={words[factor].about}>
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
