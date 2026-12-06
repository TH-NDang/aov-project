import type { ReactNode } from "react"
import { Award, Plus, Trash2 } from "lucide-react"
import type { CompetitionPlan, PrizeLine, PrizeShare } from "@aov/community-contracts"
import { placeSpan } from "@aov/community-contracts/prize-lines"
import { prizeLedger } from "@aov/community-contracts/prize-money"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { NativeSelect } from "@/components/native-select"
import { Section } from "@/features/community/components/profile-form-primitives"
import { formatNumber } from "@/lib/text"
import { AmountInput } from "./amount-input"
import { PrizeScoreTable } from "./competition-prize-scores"
import {
  isScoreLine,
  nextTableKey,
  scoreTableKeys,
  stageBestOfs,
  tableLines,
  type ScoreTableKey,
} from "./model/prize-scores"

/** Prize lines the server takes: places, awards and the scores of matches together. */
const MAX_PRIZES = 80
const SHARE_LABELS: Record<PrizeShare, string> = { ROLE: "mỗi vị trí", PLAYER: "mỗi tuyển thủ" }

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid gap-2">
      <h3 className="type-label text-muted-foreground">{title}</h3>
      {children}
    </div>
  )
}

/**
 * The prize money as the organizer announced it, entered once: what each place or range of places ("5-6") pays, what
 * each score a match of a stage, or of one leg of it, ends with pays each side, and the awards such as the final's
 * MVP. Usually told in the first day's broadcast; Stream works out each team's money from it and the results.
 */
export function CompetitionPrizesFields({
  plan,
  disabled,
  onChange,
}: {
  plan: CompetitionPlan
  disabled: boolean
  onChange: (prizes: PrizeLine[]) => void
}) {
  const lines = plan.prizes ?? []
  const currency = plan.currency
  const money = (value: number) => formatNumber(value)
  // Without results, the ledger counts every match of the plan as still to play: the sums the rules promise.
  const ledger = prizeLedger(plan, [])
  const set = (index: number, patch: Partial<PrizeLine>) =>
    onChange(lines.map((line, i) => (i === index ? { ...line, ...patch } : line)))
  const remove = (index: number) => onChange(lines.filter((_, i) => i !== index))
  const indexed = lines.map((line, index) => ({ line, index }))
  const places = indexed.filter(({ line }) => !isScoreLine(line) && line.place != null)
  const awards = indexed.filter(({ line }) => !isScoreLine(line) && line.place == null)
  const tables = scoreTableKeys(lines)
  const taken = (key: ScoreTableKey) =>
    tables.some((table) => table.stageCode === key.stageCode && table.leg === key.leg)
  const fresh = nextTableKey(plan.stages, tables)
  const freshLines = fresh ? tableLines(fresh, stageBestOfs(plan, fresh.stageCode)) : []
  const lastPlace = Math.max(0, ...lines.map((line) => placeSpan(line.place)?.[1] ?? 0))
  const full = lines.length >= MAX_PRIZES
  const amountInput = (line: PrizeLine, index: number) => (
    <AmountInput
      aria-label={`Số tiền dòng ${index + 1}`}
      className="w-40 min-w-0 shrink"
      disabled={disabled}
      value={line.amount}
      onValue={(amount) => set(index, { amount })}
    />
  )
  const removeButton = (index: number) => (
    <Button
      type="button"
      size="icon"
      variant="ghost"
      disabled={disabled}
      aria-label={`Bỏ dòng tiền thưởng ${index + 1}`}
      title="Bỏ dòng"
      onClick={() => remove(index)}
    >
      <Trash2 size={16} />
    </Button>
  )
  // The sum the rules add up to, part by part; the matches' part is a range where scores do not split one amount.
  const byMatch =
    ledger.matches.least === ledger.matches.most
      ? money(ledger.matches.most)
      : `${money(ledger.matches.least)}–${money(ledger.matches.most)}`
  const parts = [
    ledger.places.total > 0 && `theo hạng ${money(ledger.places.total)}`,
    ledger.matches.most > 0 && `theo kết quả trận ${byMatch}`,
    ledger.awards.total > 0 && `giải cá nhân ${money(ledger.awards.total)}`,
  ].filter(Boolean)
  const { least, most } = ledger.total
  const total = least === most ? money(least) : `${money(least)}–${money(most)}`
  return (
    <Section
      title="Tiền thưởng"
      icon={Award}
      description={`Theo hạng, theo kết quả trận và giải cá nhân, tính bằng ${currency || "đơn vị tiền của giải"}.`}
    >
      {places.length > 0 && (
        <Group title="Theo hạng">
          {places.map(({ line, index }) => (
            <div key={index} className="flex items-center gap-2">
              <Input
                aria-label={`Hạng dòng ${index + 1}`}
                className="w-20 shrink-0 sm:w-28"
                placeholder="Như: 5-6"
                maxLength={7}
                disabled={disabled}
                aria-invalid={!placeSpan(line.place) || undefined}
                value={line.place ?? ""}
                onChange={(event) => set(index, { place: event.target.value })}
              />
              {amountInput(line, index)}
              <span className="type-meta w-14 shrink-0">
                {(placeSpan(line.place)?.[1] ?? 0) > (placeSpan(line.place)?.[0] ?? 0) && "mỗi đội"}
              </span>
              {removeButton(index)}
            </div>
          ))}
        </Group>
      )}
      {tables.length > 0 && (
        <Group title="Theo kết quả trận">
          {tables.map((table) => (
            <PrizeScoreTable
              key={`${table.stageCode}:${table.leg ?? ""}`}
              plan={plan}
              table={table}
              paid={ledger.tables.find((item) => item.stageCode === table.stageCode && item.leg === table.leg)}
              taken={taken}
              money={money}
              disabled={disabled}
              onChange={onChange}
            />
          ))}
        </Group>
      )}
      {awards.length > 0 && (
        <Group title="Giải cá nhân">
          {awards.map(({ line, index }) => (
            <div key={index} className="flex flex-wrap items-center gap-2">
              <Input
                aria-label={`Tên giải thưởng dòng ${index + 1}`}
                className="min-w-0 flex-1 basis-40"
                placeholder="Như: MVP chung kết"
                maxLength={200}
                disabled={disabled}
                value={line.award ?? ""}
                onChange={(event) => set(index, { award: event.target.value })}
              />
              {amountInput(line, index)}
              <NativeSelect
                aria-label={`Trả cho ai, dòng ${index + 1}`}
                className="w-36"
                disabled={disabled}
                value={line.each ?? ""}
                onChange={(event) => set(index, { each: (event.target.value || null) as PrizeShare | null })}
              >
                <option value="">một lần</option>
                {Object.entries(SHARE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
              {removeButton(index)}
            </div>
          ))}
        </Group>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={disabled || full}
          onClick={() => onChange([...lines, { place: String(lastPlace + 1), amount: 0 }])}
        >
          <Plus aria-hidden /> Thêm hạng
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={disabled || !fresh || lines.length + freshLines.length > MAX_PRIZES}
          title={plan.stages.length ? undefined : "Thêm giai đoạn ở bước Thể thức trước"}
          onClick={() => onChange([...lines, ...freshLines])}
        >
          <Plus aria-hidden /> Thêm bảng theo kết quả trận
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={disabled || full}
          onClick={() => onChange([...lines, { place: null, award: "", amount: 0 }])}
        >
          <Plus aria-hidden /> Thêm giải cá nhân
        </Button>
      </div>
      {lines.length > 0 && (
        <p className="type-meta">
          Cộng: {parts.length > 1 && `${parts.join(" + ")} = `}
          <b className="text-foreground">{total}</b> {currency}
          {!ledger.awards.whole && " (chưa tính giải trả cho mỗi tuyển thủ)"}
        </p>
      )}
    </Section>
  )
}
