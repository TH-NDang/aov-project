import { useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { CheckCircle2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { backendRequest } from "@/app/auth/session"
import { errorMessage } from "@/lib/api/errors"
import { createPublishingApi, publishingKeys } from "@/lib/api/publishing-api"
import type { Revision } from "@/lib/hero-types"
import { heroChangesOptions, refreshHeroChanges, saveHeroChange } from "../../api/hero-changes-api"
import { changedParts, draftProblems, recordedDraft, type HeroDraft } from "../../model/patch-changes/hero-draft"
import { KIND_LABELS, suggestedRows } from "../../model/patch-changes/patch-change-model"
import { Box } from "../editing/fields"
import { HeroChangeFields } from "./hero-change-fields"
import { ChangeLines, SourceBadge } from "./patch-change-lines"

const api = createPublishingApi(backendRequest)
const KINDS = Object.keys(KIND_LABELS)

/**
 * Records the gameplay change of a published GAME_PATCH revision. Rows start from the differences between the source
 * and this snapshot; the editor only corrects a row's kind and removes cosmetic rows.
 */
export function PatchChangeForm({ revision, locale }: { revision: Revision; locale: string }) {
  const variantId = revision.effectiveFromPatchVariantId!
  const cache = useQueryClient()
  const [edited, setEdited] = useState<HeroDraft | null>(null)
  const changes = useQuery(heroChangesOptions(variantId, locale))
  const after = useQuery({
    queryKey: publishingKeys.preview(revision.heroId, revision.id),
    queryFn: () => api.read(revision.heroId, revision.id),
    staleTime: 60000,
  })
  const before = useQuery({
    queryKey: publishingKeys.preview(revision.heroId, revision.sourceRevisionId ?? ""),
    queryFn: () => api.read(revision.heroId, revision.sourceRevisionId!),
    enabled: !!revision.sourceRevisionId,
    staleTime: 60000,
  })
  const recorded = changes.data?.find((change) => change.heroId === revision.heroId)
  const rows = useMemo(
    () => (after.data ? suggestedRows(before.data?.content ?? null, after.data.content, locale) : []),
    [after.data, before.data, locale],
  )
  const draft = edited ?? { ...recordedDraft(undefined, locale), rows }
  const problems = draftProblems(draft, changedParts(undefined, draft, locale), "SNAPSHOT")
  const save = useMutation({
    mutationFn: () =>
      saveHeroChange(
        {
          variantId,
          heroId: revision.heroId,
          locale,
          snapshots: { from: revision.sourceRevisionId, to: revision.id },
        },
        draft,
      ),
    // A request that failed after the first one has still recorded the change.
    onSettled: () => refreshHeroChanges(cache, revision.heroId),
    meta: { silent: true },
  })
  const [tried, setTried] = useState(false)
  const loading = changes.isPending || after.isPending || (!!revision.sourceRevisionId && before.isPending)
  const failure = changes.error ?? after.error ?? before.error

  return (
    <Box title="Ghi lịch sử thay đổi gameplay">
      {loading ? (
        <p role="status" className="text-sm text-muted-foreground">
          Đang đối chiếu với bản nguồn…
        </p>
      ) : failure ? (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage(failure)}
        </p>
      ) : recorded ? (
        <div className="space-y-2">
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <CheckCircle2 className="size-4 text-(--aov-success)" />
            {save.isSuccess ? "Đã ghi lịch sử thay đổi." : "Patch này đã có lịch sử thay đổi của tướng."}
            <SourceBadge change={recorded} />
          </p>
          <ChangeLines
            changes={recorded.changes}
            content={after.data?.content}
            heroId={revision.heroId}
            locale={locale}
          />
        </div>
      ) : (
        <form
          noValidate
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            setTried(true)
            if (!problems) save.mutate()
          }}
        >
          <p className="text-sm text-muted-foreground">
            {rows.length
              ? `Đã lấy ${rows.length} khác biệt với bản nguồn. Bỏ dòng không phải thay đổi cân bằng.`
              : "Không thấy khác biệt chỉ số, vai trò hay mô tả kỹ năng. Thêm dòng nếu patch có thay đổi khác."}
          </p>
          <fieldset disabled={save.isPending} className="min-w-0">
            <HeroChangeFields
              draft={draft}
              onChange={setEdited}
              kinds={KINDS}
              source="SNAPSHOT"
              heroId={revision.heroId}
              locale={locale}
              reference={after.data?.content ?? null}
              problems={tried ? problems : null}
            />
          </fieldset>
          {save.isError && (
            <p role="alert" className="type-body text-destructive">
              {errorMessage(save.error)}
            </p>
          )}
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Đang lưu…" : "Lưu thay đổi"}
          </Button>
        </form>
      )}
    </Box>
  )
}
