import { useId, type ReactNode } from "react"
import { Textarea } from "@aov/ui/components/textarea"
import type { ChangeSource, Content } from "@/lib/hero-types"
import { draftKind, type DraftProblems, type HeroDraft } from "../../model/patch-changes/hero-draft"
import { ChangeLinesEditor } from "./change-lines-editor"
import { KindChips } from "./kind-chips"
import type { RecordedChangeSet } from "./patch-change-lines"
import "./hero-change-fields.css"

/** A text of the change that only another language has, shown for reference under this language's empty field. */
function OtherLanguage({ text, language, locale }: { text?: string; language?: string; locale: string }) {
  if (!text || !language || language === locale) return null
  return (
    <p className="type-meta" lang={language}>
      Bản {language}: {text}
    </p>
  )
}

function Field({ id, label, problem, children }: { id: string; label: string; problem?: string; children: ReactNode }) {
  return (
    <div className="hcf-field">
      <label htmlFor={id} className="type-label">
        {label}
      </label>
      {children}
      {problem && (
        <p id={`${id}-problem`} role="alert" className="type-meta text-destructive">
          {problem}
        </p>
      )}
    </div>
  )
}

/**
 * What a patch did to one hero: the assessment, one sentence, each change and the developer's reason, all in one form
 * that its page saves at once.
 */
export function HeroChangeFields({
  draft,
  onChange,
  change,
  kinds,
  source,
  heroId,
  locale,
  reference,
  problems,
}: {
  draft: HeroDraft
  onChange: (draft: HeroDraft) => void
  /** What is recorded now, for the texts another language holds. */
  change?: RecordedChangeSet
  /** The assessments this hero can take. */
  kinds: readonly string[]
  source: ChangeSource
  heroId: string
  locale: string
  reference: Content | null
  /** What keeps the draft from being saved, once the editor tried. */
  problems: DraftProblems | null
}) {
  const id = useId()
  const put = (patch: Partial<HeroDraft>) => onChange({ ...draft, ...patch })
  return (
    <div className="hcf-fields">
      <KindChips label="Đánh giá chung" kinds={kinds} value={draftKind(draft)} onChange={(kind) => put({ kind })} />
      <Field id={`${id}-summary`} label="Tóm tắt" problem={problems?.summary}>
        <Textarea
          id={`${id}-summary`}
          rows={1}
          placeholder="Một câu cho người đọc"
          value={draft.summary}
          aria-invalid={!!problems?.summary}
          aria-describedby={problems?.summary && `${id}-summary-problem`}
          onChange={(event) => put({ summary: event.target.value })}
        />
        {!draft.summary && <OtherLanguage text={change?.summary} language={change?.actualLocale} locale={locale} />}
      </Field>
      <div className="hcf-field">
        <p className="type-label">Thay đổi</p>
        <ChangeLinesEditor
          rows={draft.rows}
          heroKind={draft.kind}
          heroId={heroId}
          locale={locale}
          reference={reference}
          source={source}
          problems={problems?.rows}
          onChange={(rows) => put({ rows })}
        />
        {problems?.lines && (
          <p role="alert" className="type-meta text-destructive">
            {problems.lines}
          </p>
        )}
      </div>
      <Field id={`${id}-reason`} label="Lý do của nhà phát triển" problem={problems?.reason}>
        <Textarea
          id={`${id}-reason`}
          rows={1}
          placeholder="Để trống nếu bài không ghi"
          value={draft.reason}
          aria-invalid={!!problems?.reason}
          aria-describedby={problems?.reason && `${id}-reason-problem`}
          onChange={(event) => put({ reason: event.target.value })}
        />
        {!draft.reason && (
          <OtherLanguage text={change?.reason?.text} language={change?.reason?.locale} locale={locale} />
        )}
      </Field>
    </div>
  )
}
