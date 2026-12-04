import { Award, Plus, Trash2 } from "lucide-react"
import type { CompetitionPlan, PrizeLine, PrizeShare } from "@aov/community-contracts"
import { placeSpan, prizeTotal } from "@aov/community-contracts/prize-lines"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { NativeSelect } from "@/components/native-select"
import { Section } from "@/features/community/components/profile-form-primitives"
import { formatNumber } from "@/lib/text"

const MAX_PRIZES = 40
const SHARE_LABELS: Record<PrizeShare, string> = { ROLE: "mỗi vị trí", PLAYER: "mỗi tuyển thủ" }
const money = (value: number, currency: string) => `${formatNumber(value)}${currency ? ` ${currency}` : ""}`

/**
 * The prize money as the organizer announced it, line by line: a place or a range of places ("5-6"), or an award such
 * as the final's MVP. Usually told in the first day's broadcast; Stream shows it with the teams once they are placed.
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
  const total = prizeTotal(lines)
  const set = (index: number, patch: Partial<PrizeLine>) =>
    onChange(lines.map((line, i) => (i === index ? { ...line, ...patch } : line)))
  const add = (line: PrizeLine) => onChange([...lines, line])
  const lastPlace = Math.max(0, ...lines.map((line) => placeSpan(line.place)?.[1] ?? 0))
  return (
    <Section
      title="Tiền thưởng"
      icon={Award}
      description={`Theo từng hạng và giải cá nhân, tính bằng ${plan.currency || "đơn vị tiền của giải"}.`}
    >
      {lines.length > 0 && (
        <div className="grid gap-2">
          {lines.map((line, index) => {
            const award = line.place == null
            return (
              <div key={index} className="flex flex-wrap items-center gap-2">
                {award ? (
                  <Input
                    aria-label={`Tên giải thưởng dòng ${index + 1}`}
                    className="min-w-0 flex-1 basis-40"
                    placeholder="Như: MVP chung kết"
                    maxLength={200}
                    disabled={disabled}
                    value={line.award ?? ""}
                    onChange={(event) => set(index, { award: event.target.value })}
                  />
                ) : (
                  <Input
                    aria-label={`Hạng dòng ${index + 1}`}
                    className="w-28"
                    placeholder="Như: 5-6"
                    maxLength={7}
                    disabled={disabled}
                    aria-invalid={!placeSpan(line.place) || undefined}
                    value={line.place ?? ""}
                    onChange={(event) => set(index, { place: event.target.value })}
                  />
                )}
                <Input
                  aria-label={`Số tiền dòng ${index + 1}`}
                  className="w-40"
                  type="number"
                  min={0}
                  step={1}
                  disabled={disabled}
                  value={line.amount}
                  onChange={(event) => set(index, { amount: Math.max(0, Math.round(Number(event.target.value) || 0)) })}
                />
                {award && (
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
                )}
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={disabled}
                  aria-label={`Bỏ dòng tiền thưởng ${index + 1}`}
                  title="Bỏ dòng"
                  onClick={() => onChange(lines.filter((_, i) => i !== index))}
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            )
          })}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={disabled || lines.length >= MAX_PRIZES}
          onClick={() => add({ place: String(lastPlace + 1), amount: 0 })}
        >
          <Plus aria-hidden /> Thêm hạng
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={disabled || lines.length >= MAX_PRIZES}
          onClick={() => add({ place: null, award: "", amount: 0 })}
        >
          <Plus aria-hidden /> Thêm giải cá nhân
        </Button>
        {lines.length > 0 && (
          <span className="type-meta ml-auto">
            Cộng các dòng: {money(total.sum, plan.currency)}
            {!total.whole && " (chưa tính giải trả cho mỗi tuyển thủ)"}
          </span>
        )}
      </div>
    </Section>
  )
}
