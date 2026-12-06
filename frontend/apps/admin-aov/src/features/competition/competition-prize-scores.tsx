import { Fragment } from "react"
import { Trash2 } from "lucide-react"
import { legName, stageLegs, type CompetitionPlan, type PrizeLine } from "@aov/community-contracts"
import type { PaidTable } from "@aov/community-contracts/prize-money"
import { Button } from "@aov/ui/components/button"
import { NativeSelect } from "@/components/native-select"
import { AmountInput } from "./amount-input"
import {
  inTable,
  scoreAmount,
  scorePairs,
  stageBestOfs,
  tableLines,
  withScore,
  withTable,
  type ScoreTableKey,
} from "./model/prize-scores"

const vietnamese = (text: string) => text
const dash = (score: string) => score.replace("-", "–")
const playedTo = (bestOfs: number[]) => bestOfs.map((bestOf) => `BO${bestOf}`).join("/")

/**
 * One table of prize money by the score of a match: its stage, one leg of it or every leg, and for each score a match
 * of the stage ends with, what the winner and the loser take, with what the match pays both. The matches of the plan it
 * pays for, and their sum, show under it.
 */
export function PrizeScoreTable({
  plan,
  table,
  paid,
  taken,
  money,
  disabled,
  onChange,
}: {
  plan: CompetitionPlan
  table: ScoreTableKey
  /** The table as the ledger works it out from the plan's matches. */
  paid?: PaidTable
  /** Whether another table pays this stage and leg. */
  taken: (key: ScoreTableKey) => boolean
  money: (amount: number) => string
  disabled: boolean
  onChange: (prizes: PrizeLine[]) => void
}) {
  const lines = plan.prizes ?? []
  const stage = plan.stages.find((item) => item.code === table.stageCode)
  const bestOfs = stageBestOfs(plan, table.stageCode)
  const legs = stage ? stageLegs(stage, plan.matches).count : 1
  const own = lines.filter((line) => inTable(line, table))
  const amount = (score: string) => scoreAmount(lines, table, score)
  // Moving the table keeps what it pays for the scores the other stage's matches also end with.
  const move = (key: ScoreTableKey) =>
    onChange(withTable(lines, table, tableLines(key, stageBestOfs(plan, key.stageCode), own)))
  const where = table.leg == null ? "mọi lượt" : legName(table.leg, legs, vietnamese).toLocaleLowerCase("vi")
  // Scores a match of the stage no longer ends with, as after its best-of changed.
  const scores = bestOfs.flatMap(scorePairs).flat()
  const stale = own.filter((line) => !scores.includes(line.score ?? ""))
  const sum = paid && (paid.least === paid.most ? money(paid.most) : `${money(paid.least)} – ${money(paid.most)}`)
  return (
    <div className="grid gap-3 rounded-lg border p-3">
      <div className="flex items-center gap-2">
        <NativeSelect
          aria-label="Giai đoạn của bảng tiền theo kết quả trận"
          className="min-w-0 flex-1 truncate"
          disabled={disabled}
          value={table.stageCode}
          onChange={(event) => move({ stageCode: event.target.value, leg: null })}
        >
          {plan.stages.map((item) => (
            <option
              key={item.code}
              value={item.code}
              disabled={item.code !== table.stageCode && taken({ stageCode: item.code, leg: null })}
            >
              {item.name || item.code} · {playedTo(stageBestOfs(plan, item.code))}
            </option>
          ))}
        </NativeSelect>
        {(legs > 1 || table.leg != null) && (
          <NativeSelect
            aria-label="Lượt của bảng tiền theo kết quả trận"
            className="w-28 shrink-0 sm:w-36"
            disabled={disabled}
            value={table.leg ?? ""}
            onChange={(event) =>
              move({ stageCode: table.stageCode, leg: event.target.value ? Number(event.target.value) : null })
            }
          >
            <option value="" disabled={table.leg != null && taken({ stageCode: table.stageCode, leg: null })}>
              Mọi lượt
            </option>
            {Array.from({ length: Math.max(legs, table.leg ?? 0) }, (_, index) => index + 1).map((leg) => (
              <option key={leg} value={leg} disabled={leg !== table.leg && taken({ stageCode: table.stageCode, leg })}>
                {legName(leg, legs, vietnamese)}
              </option>
            ))}
          </NativeSelect>
        )}
        <Button
          type="button"
          size="icon"
          variant="ghost"
          disabled={disabled}
          aria-label={`Bỏ bảng tiền theo kết quả trận của ${stage?.name || table.stageCode}, ${where}`}
          title="Bỏ bảng"
          onClick={() => onChange(withTable(lines, table, []))}
        >
          <Trash2 size={16} />
        </Button>
      </div>
      <div className="grid grid-cols-[auto_minmax(0,11rem)_minmax(0,11rem)] items-center sm:grid-cols-[auto_minmax(0,11rem)_minmax(0,11rem)_auto] justify-start gap-x-2 sm:gap-x-3 gap-y-1.5">
        <span className="type-meta">Tỉ số</span>
        <span className="type-meta">Đội thắng nhận</span>
        <span className="type-meta">Đội thua nhận</span>
        <span className="type-meta hidden text-right sm:block">Cả trận</span>
        {bestOfs.flatMap((bestOf) => [
          bestOfs.length > 1 && (
            <span key={bestOf} className="type-label col-span-full pt-1 text-muted-foreground">
              Trận BO{bestOf}
            </span>
          ),
          ...scorePairs(bestOf).map(([won, lost]) => (
            <Fragment key={won}>
              <span className="type-label tabular-nums">{dash(won)}</span>
              {[won, lost].map((score) => (
                <AmountInput
                  key={score}
                  className="px-2 sm:px-3"
                  aria-label={`Đội ${score === won ? "thắng" : "thua"} ${dash(score)} nhận`}
                  disabled={disabled}
                  value={amount(score)}
                  onValue={(value) => onChange(withScore(lines, table, score, value))}
                />
              ))}
              <span className="type-meta hidden text-right tabular-nums sm:block">
                {money(amount(won) + amount(lost))}
              </span>
            </Fragment>
          )),
        ])}
      </div>
      {stale.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="type-meta text-destructive">
            Có tỉ số không còn ở {playedTo(bestOfs)}: {stale.map((line) => dash(line.score ?? "")).join(", ")}.
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled}
            onClick={() => onChange(withTable(lines, table, tableLines(table, bestOfs, own)))}
          >
            Bỏ các tỉ số này
          </Button>
        </div>
      )}
      <p className="type-meta">
        {paid?.matches
          ? `${paid.matches} trận trong lịch · cả bảng ${sum}`
          : `Lịch chưa có trận nào của ${stage?.name || table.stageCode}, ${where}.`}
      </p>
    </div>
  )
}
