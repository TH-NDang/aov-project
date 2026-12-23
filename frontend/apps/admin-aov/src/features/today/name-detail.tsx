import { useState } from "react"
import { Link } from "react-router"
import { useQueryClient } from "@tanstack/react-query"
import type { LinkMention } from "@aov/community-contracts"
import { ArrowUpRight, UserRoundSearch } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Checkbox } from "@aov/ui/components/checkbox"
import { pageKeys } from "@/features/community/api/page-api"
import { PageSearchDialog } from "@/features/community/components/page-search-dialog"
import type { PickerContext } from "@/features/tournaments/api/tournament-api"
import { mentionPath } from "@/features/tournaments/components/mention-path"
import { RecordPicker } from "@/features/tournaments/components/record-picker"
import {
  LINK_MENTION_ACTIONS,
  mentionPlace,
  mentionsByTournament,
} from "@/features/tournaments/model/link-review-model"
import type { LinkChoice, LinkJob } from "@/features/tournaments/model/link-review-runner"
import { formatNumber } from "@/lib/text"
import { NameChoices } from "./name-choices"
import { sureCandidate, type NameGroup, type NameSlot } from "./name-groups"
import { QueueFoot } from "@/components/work-queue/queue-foot"
import "./name-detail.css"

/**
 * Who a written name is, chosen once for every place that writes it. A place where somebody else of that name plays is
 * unticked and stays in the list.
 */
export function NameDetail({
  group,
  slots,
  actorKey,
  canWrite,
  context,
  onLink,
  onLater,
}: {
  group: NameGroup
  slots: readonly NameSlot[]
  actorKey: string
  canWrite: boolean
  context: PickerContext
  onLink: (jobs: LinkJob[], names: string) => void
  onLater?: () => void
}) {
  const client = useQueryClient()
  const casters = group.kind === "SERIES_BROADCAST"
  const [picked, setPicked] = useState<Record<string, LinkChoice>>({})
  const [searching, setSearching] = useState<string | null>(null)
  // What the editor ticked or unticked; every other place follows the chosen record.
  const [set, setSet] = useState<ReadonlyMap<LinkMention, boolean>>(new Map())
  const choices = slots.map((slot) => picked[slot.name] ?? sureCandidate(slot))
  const ready = choices.length > 0 && choices.every((choice) => choice !== null)
  /** A place belongs to the choice unless another record is the sure one there. */
  const fits = (mention: LinkMention) =>
    slots.every((slot, at) => slot.candidates.every((row) => row.id === choices[at]?.id || !row.sureFor.has(mention)))
  const isTicked = (mention: LinkMention) => set.get(mention) ?? fits(mention)
  const ticked = group.mentions.filter(isTicked)
  const choose = (slot: string, choice: LinkChoice) => setPicked((current) => ({ ...current, [slot]: choice }))

  return (
    <>
      <div className="que-detail-body">
        <h2 className="type-page-title break-words">{group.name}</h2>
        {canWrite &&
          slots.map((slot, at) => (
            <NameChoices
              key={slot.name}
              label={slots.length > 1 ? slot.name : "Là ai"}
              team={group.kind === "AWARD_TEAM"}
              candidates={slot.candidates}
              chosen={choices[at] ?? null}
              onChoose={(choice) => choose(slot.name, choice)}
            >
              {casters ? (
                <Button type="button" variant="outline" onClick={() => setSearching(slot.name)}>
                  <UserRoundSearch aria-hidden /> Tìm hồ sơ khác
                </Button>
              ) : (
                <RecordPicker
                  kind={group.kind === "AWARD_TEAM" ? "teams" : "players"}
                  label={group.kind === "AWARD_TEAM" ? "Đội" : "Tuyển thủ"}
                  placeholder="Tìm hồ sơ khác"
                  value=""
                  context={context}
                  onChange={(id, name) => id && choose(slot.name, { id, name })}
                />
              )}
            </NameChoices>
          ))}
        <section aria-label="Các chỗ ghi tên này" className="tdy-places">
          <h3 className="type-label">{formatNumber(group.mentions.length)} chỗ ghi tên này</h3>
          {mentionsByTournament(group.mentions).map((part) => (
            <div key={part.tournamentId}>
              <p className="type-meta">{part.tournamentName}</p>
              <ul>
                {part.mentions.map((mention, index) => (
                  <li key={index}>
                    <label className="type-body">
                      {canWrite && group.mentions.length > 1 && (
                        <Checkbox
                          checked={isTicked(mention)}
                          onCheckedChange={(on) => setSet((current) => new Map(current).set(mention, on === true))}
                        />
                      )}
                      {mentionPlace(mention)}
                    </label>
                    <Button asChild variant="ghost" size="icon">
                      <Link
                        to={mentionPath(mention)}
                        aria-label={`${LINK_MENTION_ACTIONS[mention.kind]}: ${mentionPlace(mention)}`}
                        title={LINK_MENTION_ACTIONS[mention.kind]}
                      >
                        <ArrowUpRight aria-hidden />
                      </Link>
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      </div>
      {canWrite && (
        <QueueFoot
          main={{
            label: ticked.length > 1 ? `Nối ${formatNumber(ticked.length)} chỗ` : "Nối",
            disabled: !ready || !ticked.length,
            onClick: () => {
              const people = choices.filter((choice) => choice !== null)
              onLink(
                ticked.map((mention) => ({ mention, choices: people })),
                people.map((person) => person.name).join(", "),
              )
            },
          }}
          skip={{ label: "Để sau", disabled: !onLater, onClick: () => onLater?.() }}
        />
      )}
      <PageSearchDialog
        open={searching !== null}
        onOpenChange={(open) => !open && setSearching(null)}
        label={`Hồ sơ của ${searching ?? group.name}`}
        kinds={["PERSON", "PLAYER"]}
        actorKey={actorKey}
        canCreate
        initialName={searching ?? undefined}
        createRoles={["CASTER"]}
        onSelect={(profile) => {
          if (!profile || searching === null) return
          client.setQueryData(pageKeys.page(actorKey, profile.id), profile)
          choose(searching, {
            id: profile.id,
            name: profile.content?.name ?? profile.code,
            imageUrl: profile.content?.avatarUrl,
          })
        }}
      />
    </>
  )
}
