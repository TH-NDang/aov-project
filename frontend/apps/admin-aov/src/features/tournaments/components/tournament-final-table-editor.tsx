import { useState, type FormEvent } from "react"
import type {
  DocumentView,
  TournamentAward,
  TournamentContent,
  TournamentLink,
  TournamentPlacement,
} from "@aov/community-contracts"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Pencil, Plus, Save, UserRoundPlus, UsersRound, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@aov/ui/components/sheet"
import { confirmAction, confirmDiscard } from "@/components/confirm-dialog"
import { tournamentApi, tournamentError, tournamentKeys } from "../api/tournament-api"
import { championTeam, lineupHas, namesBestLineup, withBestLineup, withLineupPlayer } from "../model/best-lineup-model"
import {
  awardRecipient,
  awardTeam,
  finalTableToSave,
  placementTeam,
  withAwardRecipient,
  withAwardTeam,
  withNextRecipient,
  withPlacementTeam,
  type LinkedName,
} from "../model/final-table-model"
import { LineupRivals, type NamedRival } from "./lineup-rivals"
import { LinkedNameField } from "./linked-name-field"

/** What the matches and the rosters of a tournament tell its final table. */
type TableSources = {
  /** The team a player is rostered in at this tournament, filled in when they are picked for an award. */
  teamOfPlayer?: (playerId: string) => LinkedName | undefined
  /** The five players a team played the final with, in lane order; null while its games do not tell. */
  fiveOfFinal?: (teamId: string) => LinkedName[] | null
  /** The lanes on which the other finalist's player did better in the final than this team's. */
  rivalsOfFinal?: (teamId: string) => NamedRival[]
}

/** Opens the editor of a tournament's final table. */
export function FinalTableEditButton({
  tournament,
  ...sources
}: { tournament: DocumentView<TournamentContent> } & TableSources) {
  const [editing, setEditing] = useState(false)
  const { placements, awards, links } = tournament.content
  const empty = !placements?.length && !awards?.length && !links?.length
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
        <Pencil aria-hidden />
        {empty ? "Thêm" : "Sửa"}
      </Button>
      {editing && <FinalTableEditor tournament={tournament} {...sources} onClose={() => setEditing(false)} />}
    </>
  )
}

const numberOrNull = (value: string) => {
  const parsed = Number(value.replace(",", "."))
  return value.trim() && Number.isFinite(parsed) ? parsed : null
}
const text = (value: number | null | undefined) => (value == null ? "" : String(value))
const shownText = (...parts: (string | null | undefined)[]) =>
  parts
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ")

/**
 * Teams and recipients are picked from the records, so the table links them; a name with no record is written as
 * text, and writing another name over a linked one takes the link off.
 */
function FinalTableEditor({
  tournament,
  teamOfPlayer,
  fiveOfFinal,
  rivalsOfFinal,
  onClose,
}: { tournament: DocumentView<TournamentContent>; onClose: () => void } & TableSources) {
  const client = useQueryClient()
  const tournamentId = tournament.id
  const [placements, setPlacements] = useState<TournamentPlacement[]>(tournament.content.placements ?? [])
  const [awards, setAwards] = useState<TournamentAward[]>(tournament.content.awards ?? [])
  const [links, setLinks] = useState<TournamentLink[]>(tournament.content.links ?? [])
  const [currency, setCurrency] = useState(tournament.content.localCurrency ?? "")
  const [rivals, setRivals] = useState<NamedRival[]>([])
  const save = useMutation({
    mutationFn: () =>
      tournamentApi.save("tournaments", tournament, {
        ...tournament.content,
        localCurrency: currency.trim() || null,
        ...finalTableToSave(placements, awards, links),
      }),
    meta: { silent: true, successMessage: "Đã lưu bảng kết quả." },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: tournamentKeys.all })
      onClose()
    },
  })
  const dirty =
    JSON.stringify([placements, awards, links, currency]) !==
    JSON.stringify([
      tournament.content.placements ?? [],
      tournament.content.awards ?? [],
      tournament.content.links ?? [],
      tournament.content.localCurrency ?? "",
    ])
  const close = async () => {
    if (save.isPending) return
    const leave =
      !dirty ||
      (await confirmDiscard({
        title: "Bỏ thay đổi ở bảng kết quả?",
        description: "Thứ hạng, giải thưởng và liên kết vừa sửa chưa được ghi.",
      }))
    if (leave) onClose()
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    save.mutate()
  }
  const update = <T,>(rows: T[], index: number, change: (row: T) => T) =>
    rows.map((row, at) => (at === index ? change(row) : row))
  /** `shown` is what the line holds; an empty line goes at once, one with content only after a question. */
  const removeButton = (label: string, shown: string, remove: () => void) => (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      onClick={async () => {
        const confirmed =
          !shown ||
          (await confirmAction({
            title: `${label}?`,
            description: `${shown} → không còn trong bảng khi bạn bấm Lưu.`,
            confirmLabel: "Gỡ",
          }))
        if (confirmed) remove()
      }}
    >
      <X className="size-4" aria-hidden />
    </Button>
  )
  // The best line-up is usually the champion's five of the final, not always: it goes into the form to be checked first.
  const champion = namesBestLineup(awards) ? null : championTeam(placements)
  const five = champion?.id ? fiveOfFinal?.(champion.id) : null
  // Told only for a line-up filled in here, and only while the champion's player still stands in it.
  const openRivals = rivals.filter(({ champion: { playerId } }) => lineupHas(awards, playerId))
  const placedTeams = (index: number) =>
    placements.flatMap((line, at) => (line.teamId && at !== index ? [line.teamId] : []))
  return (
    <Sheet open onOpenChange={(open) => !open && void close()}>
      <SheetContent className="w-full gap-1 overflow-y-auto p-5 sm:max-w-3xl">
        <SheetTitle>Kết quả chung cuộc</SheetTitle>
        <SheetDescription>Bảng xếp hạng, giải thưởng và liên kết của {tournament.content.name}.</SheetDescription>
        <form className="mt-4 space-y-6" onSubmit={submit}>
          <fieldset className="space-y-2">
            <legend className="type-section-title">Bảng xếp hạng</legend>
            <label className="type-label block max-w-48 space-y-1">
              <span>Đơn vị nội tệ</span>
              <Input value={currency} onChange={(event) => setCurrency(event.target.value)} maxLength={30} />
            </label>
            {placements.map((line, index) => (
              <div key={index} className="grid grid-cols-[72px_minmax(0,1fr)_96px_96px_auto] items-center gap-2">
                <Input
                  aria-label="Hạng"
                  placeholder="Hạng"
                  value={line.place}
                  onChange={(event) =>
                    setPlacements(update(placements, index, (row) => ({ ...row, place: event.target.value })))
                  }
                />
                <LinkedNameField
                  kind="teams"
                  value={placementTeam(line)}
                  textLabel="Đội"
                  pickerLabel="Đội"
                  context={{ tournamentId }}
                  exclude={placedTeams(index)}
                  onChange={(team) => setPlacements(update(placements, index, (row) => withPlacementTeam(row, team)))}
                />
                <Input
                  aria-label="Tiền thưởng USD"
                  placeholder="USD"
                  inputMode="decimal"
                  value={text(line.prizeUsd)}
                  onChange={(event) =>
                    setPlacements(
                      update(placements, index, (row) => ({ ...row, prizeUsd: numberOrNull(event.target.value) })),
                    )
                  }
                />
                <Input
                  aria-label="Tiền thưởng nội tệ"
                  placeholder="Nội tệ"
                  inputMode="decimal"
                  value={text(line.prizeLocal)}
                  onChange={(event) =>
                    setPlacements(
                      update(placements, index, (row) => ({ ...row, prizeLocal: numberOrNull(event.target.value) })),
                    )
                  }
                />
                {removeButton(`Gỡ hạng ${line.place}`, shownText(line.place, line.teamName), () =>
                  setPlacements(placements.filter((_, at) => at !== index)),
                )}
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPlacements([...placements, { place: "", teamName: "" }])}
            >
              <Plus className="size-4" aria-hidden />
              Thêm hạng
            </Button>
          </fieldset>
          <fieldset className="space-y-2">
            <legend className="type-section-title">Giải thưởng</legend>
            {awards.map((award, index) => (
              <div key={index} className="space-y-2 rounded-lg border p-2">
                <div className="flex items-center gap-2">
                  <Input
                    aria-label="Tên giải thưởng"
                    placeholder="Giải thưởng"
                    value={award.title}
                    onChange={(event) =>
                      setAwards(update(awards, index, (row) => ({ ...row, title: event.target.value })))
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Thêm người nhận ${award.title || "giải thưởng"}`}
                    title="Thêm người nhận cùng giải"
                    disabled={!award.title.trim()}
                    onClick={() => setAwards(withNextRecipient(awards, index))}
                  >
                    <UserRoundPlus className="size-4" aria-hidden />
                  </Button>
                  {removeButton(`Gỡ ${award.title || "giải thưởng"}`, shownText(award.title, award.recipientName), () =>
                    setAwards(awards.filter((_, at) => at !== index)),
                  )}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <LinkedNameField
                    kind="players"
                    value={awardRecipient(award)}
                    textLabel="Người nhận"
                    pickerLabel="Tuyển thủ"
                    context={{ tournamentId, teamId: award.teamId || undefined }}
                    onChange={(recipient) =>
                      setAwards(
                        update(awards, index, (row) => {
                          const next = withAwardRecipient(row, recipient)
                          const rostered = !row.teamName && recipient.id ? teamOfPlayer?.(recipient.id) : undefined
                          return rostered ? withAwardTeam(next, rostered) : next
                        }),
                      )
                    }
                  />
                  <LinkedNameField
                    kind="teams"
                    value={awardTeam(award)}
                    textLabel="Đội của người nhận"
                    pickerLabel="Đội"
                    context={{ tournamentId }}
                    onChange={(team) => setAwards(update(awards, index, (row) => withAwardTeam(row, team)))}
                  />
                </div>
              </div>
            ))}
            {openRivals.length > 0 && (
              <LineupRivals
                rivals={openRivals}
                onPick={({ champion: { playerId }, team, rivalName }) =>
                  setAwards(withLineupPlayer(awards, playerId, team, rivalName))
                }
              />
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAwards([...awards, { title: "", recipientName: "" }])}
              >
                <Plus className="size-4" aria-hidden />
                Thêm giải thưởng
              </Button>
              {champion && five && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  title="Năm tuyển thủ của đội vô địch trong trận chung kết"
                  onClick={() => {
                    setAwards(withBestLineup(awards, champion, five))
                    setRivals(rivalsOfFinal?.(champion.id!) ?? [])
                  }}
                >
                  <UsersRound className="size-4" aria-hidden />
                  Điền Đội hình tiêu biểu từ {champion.name}
                </Button>
              )}
            </div>
          </fieldset>
          <fieldset className="space-y-2">
            <legend className="type-section-title">Liên kết</legend>
            {links.map((link, index) => (
              <div key={index} className="grid grid-cols-[160px_1fr_auto] items-center gap-2">
                <Input
                  aria-label="Tên liên kết"
                  placeholder="Tên"
                  value={link.label}
                  onChange={(event) => setLinks(update(links, index, (row) => ({ ...row, label: event.target.value })))}
                />
                <Input
                  aria-label="Địa chỉ liên kết"
                  placeholder="https://"
                  type="url"
                  value={link.url}
                  onChange={(event) => setLinks(update(links, index, (row) => ({ ...row, url: event.target.value })))}
                />
                {removeButton(`Gỡ ${link.label || "liên kết"}`, shownText(link.label, link.url), () =>
                  setLinks(links.filter((_, at) => at !== index)),
                )}
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setLinks([...links, { label: "", url: "" }])}
            >
              <Plus className="size-4" aria-hidden />
              Thêm liên kết
            </Button>
          </fieldset>
          {save.isError && (
            <p role="alert" className="type-body text-destructive">
              {tournamentError(save.error)}
            </p>
          )}
          <div className="sticky -bottom-5 -mx-5 flex justify-end border-t bg-background px-5 py-3">
            <Button type="submit" disabled={save.isPending}>
              <Save className="size-4" aria-hidden />
              Lưu
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
