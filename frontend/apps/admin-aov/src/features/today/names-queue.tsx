import { useMemo } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import type { LinkMentionKind } from "@aov/community-contracts"
import { Link2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { useRevealedRows } from "@aov/ui/hooks/use-revealed-rows"
import { NativeSelect } from "@/components/native-select"
import type { Access } from "@/features/esports/pages/esports-shell"
import { refreshLinkReview } from "@/features/tournaments/api/refresh-link-review"
import { tournamentApi, tournamentKeys } from "@/features/tournaments/api/tournament-api"
import { useLinkSuggestions } from "@/features/tournaments/api/use-link-suggestions"
import { CandidatePicture } from "@/features/tournaments/components/candidate-picture"
import { LINK_MENTION_KINDS, LINK_MENTION_LABELS } from "@/features/tournaments/model/link-review-model"
import type { LinkJob } from "@/features/tournaments/model/link-review-runner"
import { useSearchParam } from "@/hooks/use-search-param"
import { formatNumber } from "@/lib/text"
import { NameDetail } from "./name-detail"
import { groupNames, nameSlots, sureChoices, type NameGroup } from "./name-groups"
import { linkNames, nameError } from "./name-steps"
import { QueuePanes } from "@/components/work-queue/queue-panes"
import { useDetailOpen } from "@/hooks/use-detail-open"
import { useWorkQueue } from "@/components/work-queue/use-work-queue"

/** How many names are drawn at a time: each one asks for the line-ups of its tournaments. */
const STEP = 20
const keyOf = (group: NameGroup) => group.key

/** Names written as text where a profile could be linked, gathered so one choice settles every place of a name. */
export function NamesQueue({ access }: { access: Access }) {
  const { actorKey, canWrite } = access
  const client = useQueryClient()
  const facets = useQuery({
    queryKey: tournamentKeys.linkReviewFacets(actorKey),
    queryFn: ({ signal }) => tournamentApi.linkReviewFacets(signal),
    staleTime: 60_000,
  })
  const count = (kind: LinkMentionKind) => facets.data?.find((facet) => facet.kind === kind)?.count ?? 0
  const [picked, setPicked] = useSearchParam("kind")
  const kind =
    LINK_MENTION_KINDS.find((value) => value === picked) ??
    LINK_MENTION_KINDS.find((value) => count(value) > 0) ??
    LINK_MENTION_KINDS[0]!
  const mentions = useQuery({
    queryKey: tournamentKeys.linkReview(actorKey, kind),
    queryFn: ({ signal }) => tournamentApi.linkReview(kind, signal),
    enabled: !facets.isPending,
  })
  const groups = useMemo(() => groupNames(mentions.data ?? []), [mentions.data])
  const view = useDetailOpen()
  const queue = useWorkQueue({
    rows: groups,
    keyOf,
    refresh: () => refreshLinkReview(client, actorKey, LINK_MENTION_KINDS),
    errorText: nameError,
  })
  const { rows: shown, loader } = useRevealedRows(queue.items, kind, STEP, queue.at + 1)
  const drawn = useMemo(() => shown.flatMap((group) => group.mentions), [shown])
  const suggestions = useLinkSuggestions(drawn, actorKey)
  const slots = useMemo(
    () => new Map(shown.map((group) => [group.key, nameSlots(group, suggestions.of)])),
    [shown, suggestions],
  )
  const sureOf = (group: NameGroup) => sureChoices(group, slots.get(group.key) ?? [])
  const sure = shown.flatMap((group) => {
    const choices = sureOf(group)
    return choices ? [{ group, choices }] : []
  })
  const link = (items: NameGroup[], jobs: LinkJob[], done: string) =>
    queue.run({ items, done, write: () => linkNames(jobs) })

  return (
    <QueuePanes
      queue={queue}
      view={view}
      read={mentions}
      label="Nối tên"
      empty="Loại này hết tên chờ nối"
      shown={shown.length}
      loader={loader}
      lead={
        <>
          <NativeSelect aria-label="Loại tên" value={kind} onChange={(event) => setPicked(event.target.value)}>
            {LINK_MENTION_KINDS.map((value) => (
              <option key={value} value={value}>
                {LINK_MENTION_LABELS[value]} ({formatNumber(count(value))})
              </option>
            ))}
          </NativeSelect>
          {canWrite && sure.length > 1 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="ml-auto"
              title="Tên khớp đúng một người trong đội hình của trận"
              onClick={() =>
                link(
                  sure.map(({ group }) => group),
                  sure.flatMap(({ group, choices }) => group.mentions.map((mention) => ({ mention, choices }))),
                  `Đã nối ${formatNumber(sure.length)} tên`,
                )
              }
            >
              <Link2 aria-hidden /> Nối {formatNumber(sure.length)} tên chắc chắn
            </Button>
          )}
        </>
      }
      row={(group) => {
        const choices = sureOf(group)
        return (
          <>
            <span className="min-w-0 flex-1">
              <span className="type-body que-name">{group.name}</span>
              {choices && (
                <span className="type-meta que-line">
                  {choices.map((choice) => (
                    <span key={choice.id} className="inline-flex items-center gap-1.5">
                      <CandidatePicture candidate={choice} team={kind === "AWARD_TEAM"} size={20} />
                      {choice.name}, {choice.detail}
                    </span>
                  ))}
                </span>
              )}
            </span>
            <span className="type-meta tabular-nums">{formatNumber(group.mentions.length)} chỗ</span>
          </>
        )
      }}
      detail={(group) => (
        <NameDetail
          group={group}
          slots={slots.get(group.key) ?? []}
          actorKey={actorKey}
          canWrite={canWrite}
          context={{
            tournamentId: group.mentions[0]!.tournamentId,
            teamId: kind === "AWARD_TEAM" ? undefined : suggestions.series(group.mentions[0]!)?.teamAId,
          }}
          onLink={(jobs, names) => link([group], jobs, `Đã nối ${group.name} với ${names}`)}
          onLater={queue.at < queue.items.length - 1 ? () => queue.open(queue.at + 1) : undefined}
        />
      )}
    />
  )
}
