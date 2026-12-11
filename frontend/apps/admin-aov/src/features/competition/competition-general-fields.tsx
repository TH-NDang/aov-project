import { Banknote, Clock3 } from "lucide-react"
import type { CompetitionPlan } from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import { Textarea } from "@aov/ui/components/textarea"
import { Field } from "@/features/community/components/profile-form-primitives"
import { PageReferencePicker } from "@/features/community/components/page-reference-picker"
import { CompetitionChoiceField } from "./competition-choice-field"
import { circuitOptions, competitionTimezoneOptions, currencyOptions } from "./competition-field-options"
import { OrganizationPicker } from "./organization-picker"

/** Who runs the tournament, the circuit it is a season of, its prize pool, its clock and where its facts come from. */
export function CompetitionGeneralFields({
  plan,
  sourceUrl,
  disabled,
  actorKey,
  onChange,
}: {
  plan: CompetitionPlan
  /** The source on the tournament's own record, offered where the plan names another. */
  sourceUrl?: string | null
  disabled: boolean
  actorKey: string
  onChange: <K extends keyof CompetitionPlan>(key: K, value: CompetitionPlan[K]) => void
}) {
  const circuit = circuitOptions.find((option) => option.value === plan.circuit)?.label || plan.circuit
  return (
    <div className="space-y-5">
      <OrganizationPicker
        value={plan.organizerPageId}
        actorKey={actorKey}
        canWrite={!disabled}
        onSelect={(profile) => {
          onChange("organizerPageId", profile?.id || null)
          onChange("organizer", profile?.content?.name || "")
        }}
      />
      <PageReferencePicker
        kind="CIRCUIT"
        label="Hệ thống giải"
        value={plan.circuitPageId}
        fallbackName={circuit}
        actorKey={actorKey}
        canWrite={!disabled}
        onSelect={(profile) => {
          onChange("circuitPageId", profile?.id || null)
          onChange("circuit", profile?.content?.name || "")
        }}
      />
      <fieldset disabled={disabled} className="space-y-5 border-t pt-5">
        <div className="space-y-2">
          <Field
            label="Nguồn kiểm chứng"
            type="url"
            placeholder="https://…"
            maxLength={2000}
            value={plan.sourceUrl}
            onChange={(event) => onChange("sourceUrl", event.target.value)}
          />
          {sourceUrl && sourceUrl !== plan.sourceUrl && (
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange("sourceUrl", sourceUrl)}>
              Dùng nguồn từ thông tin giải
            </Button>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Quỹ giải thưởng"
            inputMode="decimal"
            placeholder="Ví dụ: 6650000000"
            maxLength={300}
            value={plan.prizePool}
            onChange={(event) => onChange("prizePool", event.target.value)}
          />
          <CompetitionChoiceField
            label="Đơn vị tiền tệ"
            icon={Banknote}
            value={plan.currency}
            options={currencyOptions}
            clearable
            disabled={disabled}
            onChange={(value) => onChange("currency", value)}
          />
        </div>
        <CompetitionChoiceField
          label="Múi giờ của giải"
          icon={Clock3}
          value={plan.timezone}
          options={competitionTimezoneOptions}
          disabled={disabled}
          onChange={(value) => onChange("timezone", value)}
        />
        <label className="grid gap-2">
          <span className="type-label">Giới thiệu và quy định bổ sung</span>
          <Textarea
            rows={5}
            maxLength={20000}
            value={plan.notes}
            onChange={(event) => onChange("notes", event.target.value)}
          />
        </label>
      </fieldset>
    </div>
  )
}
