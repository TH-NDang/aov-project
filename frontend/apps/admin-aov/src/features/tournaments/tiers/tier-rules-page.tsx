import type { ReactNode } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { TierRules } from "@aov/community-contracts"
import { TIER_FLOORS } from "@aov/community-contracts/tier-points"
import { ChevronDown } from "lucide-react"
import { LocalTime } from "@aov/ui/components/local-time"
import { TierEmblem } from "@aov/ui/components/tier-emblem"
import { formatInZone, useDateFormat, useUserTimeZone } from "@aov/ui/lib/time-zone"
import { PageHeader } from "@/components/page-header"
import { ErrorState, LoadingState } from "@/components/query-state"
import { Panel } from "@/features/competition/workspace/parts"
import { useRecords } from "@/features/esports/data/use-esports-data"
import { TIER_LABELS } from "@/features/esports/model/labels"
import { AccessGate, EsportsPage } from "@/features/esports/pages/esports-shell"
import { tournamentApi, tournamentKeys } from "../api/tournament-api"
import {
  criterionRules,
  DRAFT_RULES,
  METHOD_NAMES,
  PAST_METHODS,
  ruleHistory,
  usd,
  type PastRule,
} from "../model/tier-rules"

/** What a tournament is put in a tier by: the rule in force with its numbers, and every rule before it (ADR-080). */
export function TierRulesPage() {
  return <AccessGate>{(access) => <Rules actorKey={access.actorKey} />}</AccessGate>
}

function Rules({ actorKey }: { actorKey: string }) {
  const lines = useQuery({
    queryKey: tournamentKeys.tierRules(actorKey),
    queryFn: ({ signal }) => tournamentApi.tierRules(signal),
  })
  const history = ruleHistory(lines.data ?? [])
  const now = history[0]
  return (
    <EsportsPage>
      <PageHeader title="Cách tính hạng giải" back={{ to: "/tournaments", title: "Giải đấu" }} />
      {lines.isPending ? (
        <LoadingState />
      ) : lines.isLoadingError ? (
        <ErrorState error={lines.error} onRetry={() => void lines.refetch()} />
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="grid gap-5">
            {now?.rules && <InForce rule={now} rules={now.rules} />}
            <History history={history} />
          </div>
          {now?.rules && (
            <div className="grid gap-5">
              <HeldAgainst rules={now.rules} />
              <SpecialCases />
            </div>
          )}
        </div>
      )}
    </EsportsPage>
  )
}

const MOMENT = { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" } as const
/** Plain text: a `LocalTime` answers a tap itself, and here the tap opens the row it stands in. */
function When({ at }: { at: string }) {
  const timeZone = useUserTimeZone()
  useDateFormat()
  return <time dateTime={at}>{formatInZone(new Date(at), timeZone, MOMENT)}</time>
}

function InForce({ rule, rules }: { rule: PastRule; rules: TierRules }) {
  return (
    <Panel
      title="Đang dùng"
      label="Luật đang dùng"
      meta={
        rule.appliedAt && (
          <>
            từ <LocalTime value={rule.appliedAt} format={MOMENT} />
          </>
        )
      }
    >
      <ul className="grid grid-cols-5 gap-2 px-4 pt-4" aria-label="Điểm của từng hạng">
        {TIER_FLOORS.map(([tier], index) => (
          <li key={tier} className="flex flex-col items-center gap-1.5 sm:flex-row sm:gap-2.5">
            <TierEmblem tier={tier} size={28} label={TIER_LABELS[tier]} />
            <span className="type-body whitespace-nowrap tabular-nums">
              {rules.floors[tier] > 0 ? (
                <>
                  từ <b>{rules.floors[tier]}</b>
                </>
              ) : (
                <>
                  dưới <b>{rules.floors[TIER_FLOORS[index - 1]![0]]}</b>
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
      <dl className="grid gap-4 px-4 py-5">
        {criterionRules(rules).map(({ criterion, name, most, how, roles }) => (
          <div key={criterion} className="type-body grid gap-x-4 gap-y-0.5 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
            <dt className="flex items-baseline justify-between gap-3 sm:grid sm:content-start sm:gap-0">
              <span className="font-semibold">{name}</span>
              <span className="type-meta tabular-nums">{most} điểm</span>
            </dt>
            <dd className="text-muted-foreground">
              {how}
              {roles && (
                <ul className="mt-1 grid gap-0.5">
                  {roles.map((role) => (
                    <li key={role.name} className="flex max-w-md justify-between gap-4 text-foreground">
                      {role.name}
                      <span className="tabular-nums">{role.points}</span>
                    </li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  )
}

/** The international events of today, which every event is held against: they move the rule without anyone's hand. */
function HeldAgainst({ rules: { usual, measure, events } }: { rules: TierRules }) {
  const tournaments = useRecords("tournaments")
  const named = events.flatMap((id) => tournaments.data?.find((row) => row.id === id) ?? [])
  return (
    <Panel title="Mốc so sánh" label="Mốc so sánh">
      <div className="grid gap-4 p-4">
        <p className="type-body text-muted-foreground">
          Lấy từ giải quốc tế {measure.yearsToday} năm gần nhất. Giải mới khác đi thì mốc tự đổi và ghi vào lịch sử.
        </p>
        <dl className="grid gap-1.5">
          <Fact name="Tiền thưởng">{usual.prizeUsd == null ? "Chưa rõ" : usd(usual.prizeUsd)}</Fact>
          <Fact name="Luật">{DRAFT_RULES[usual.draftRule]}</Fact>
          <Fact name="Lượt cấm mỗi đội">{usual.bans}</Fact>
        </dl>
        {named.length > 0 && (
          <ul className="type-body grid gap-1" aria-label="Giải quốc tế đem so">
            {named.map((row) => (
              <li key={row.id}>
                <Link to={`/tournaments/${row.id}`} className="hover:underline">
                  {row.content.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  )
}

const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="type-body flex justify-between gap-4">
    <dt className="text-muted-foreground">{name}</dt>
    <dd className="text-right font-semibold tabular-nums">{children}</dd>
  </div>
)

const CASES: [string, string][] = [
  ["Wildcard, giải phụ", "Chấm theo số liệu của chính nó, không theo hạng giải chính."],
  ["Giải bị hủy", "Điểm nhân với phần số trận đã đấu."],
  ["Giao hữu, biểu diễn", "Luôn hạng D."],
  ["Solo 1v1", "Không xếp hạng."],
  ["Chưa ghi luật cấm chọn", "Bỏ mục này, các mục còn lại chia đủ 100."],
  ["Chưa ghi tiền thưởng", "Mục này 0 điểm."],
  ["Giải chưa bắt đầu", "Giữ hạng dự kiến chọn lúc tạo."],
  ["Hạng ghim", "Dùng thay cho điểm, người đọc thấy lý do."],
]

const SpecialCases = () => (
  <Panel title="Trường hợp riêng" label="Trường hợp riêng">
    <dl className="grid gap-3 p-4">
      {CASES.map(([name, rule]) => (
        <div key={name} className="type-body">
          <dt className="font-semibold">{name}</dt>
          <dd className="text-muted-foreground">{rule}</dd>
        </div>
      ))}
    </dl>
  </Panel>
)

function History({ history }: { history: PastRule[] }) {
  return (
    <Panel title="Các luật đã dùng" label="Các luật đã dùng">
      <ol className="grid gap-1 p-2">
        {history.map((rule, index) => {
          const key = rule.appliedAt ?? rule.method
          // The page already says the rule in force; its line opens only where it tells what moved.
          if (index === 0 && !rule.changes?.length)
            return (
              <li key={key} className="flex items-start gap-3 px-2 py-2.5 pr-9">
                <Line rule={rule} />
              </li>
            )
          return (
            <li key={key}>
              <details className="group rounded-lg open:bg-muted/40">
                <summary className="flex cursor-pointer list-none items-start gap-3 rounded-lg px-2 py-2.5 hover:bg-muted/40 [&::-webkit-details-marker]:hidden">
                  <Line rule={rule} />
                  <ChevronDown
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground group-open:rotate-180"
                  />
                </summary>
                <div className="type-body grid gap-2 px-2 pb-3 text-muted-foreground">
                  <Detail rule={rule} />
                </div>
              </details>
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}

const Line = ({ rule }: { rule: PastRule }) => (
  <span className="type-body grid min-w-0 flex-1 gap-x-3 gap-y-0.5 sm:grid-cols-[minmax(0,1fr)_auto]">
    <span className="font-semibold">
      {rule.changes?.length ? `${METHOD_NAMES[rule.method]}, đổi mốc` : METHOD_NAMES[rule.method]}
    </span>
    <span className="type-meta sm:col-start-1">
      <Span rule={rule} />
    </span>
    {rule.moved != null && <span className="type-meta sm:col-start-2 sm:row-start-1">{rule.moved} giải đổi hạng</span>}
  </span>
)

function Span({ rule: { appliedAt, until } }: { rule: PastRule }) {
  if (appliedAt && until)
    return (
      <>
        <When at={appliedAt} /> đến <When at={until} />
      </>
    )
  if (appliedAt)
    return (
      <>
        Từ <When at={appliedAt} />, đang dùng
      </>
    )
  return until ? (
    <>
      Đến <When at={until} />
    </>
  ) : null
}

function Detail({ rule }: { rule: PastRule }) {
  if (rule.changes?.length)
    return (
      <ul className="grid gap-1">
        {rule.changes.map(({ name, from, to }) => (
          <li key={name}>
            {name}: {from} thành <b className="text-foreground">{to}</b>
          </li>
        ))}
      </ul>
    )
  if (rule.method === "POINTS")
    return rule.rules ? (
      <ul className="grid gap-1">
        {criterionRules(rule.rules).map(({ criterion, name, most, how }) => (
          <li key={criterion}>
            <b className="text-foreground">
              {name} {most}
            </b>
            : {how}
          </li>
        ))}
      </ul>
    ) : null
  const { how, tiers, left } = PAST_METHODS[rule.method]
  return (
    <>
      <p>{how}</p>
      {tiers && (
        <ul className="grid gap-1.5">
          {tiers.map(([tier, meaning]) => (
            <li key={tier} className="flex items-start gap-2.5 text-foreground">
              <TierEmblem tier={tier} size={20} label={TIER_LABELS[tier]} />
              {meaning}
            </li>
          ))}
        </ul>
      )}
      <p>
        <b className="text-foreground">Vì sao thôi dùng:</b> {left}
      </p>
    </>
  )
}
