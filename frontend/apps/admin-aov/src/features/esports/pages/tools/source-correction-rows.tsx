import { useMemo, useState } from "react"
import type { Reference, Selection, SourceCorrection, SourceFault } from "@aov/community-contracts"
import { correctionWords, sourceName } from "@aov/community-contracts/source-corrections"
import { ChevronDown, ExternalLink, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Checkbox } from "@aov/ui/components/checkbox"
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@aov/ui/components/command"
import { Input } from "@aov/ui/components/input"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/popover"
import { dayKeyInZone, useUserTimeZone } from "@aov/ui/lib/time-zone"
import { Segmented } from "@/components/segmented"
import { commandFilter } from "@/lib/text"
import { HeroIcon } from "../../components/primitives"
import { useTournamentSeries } from "../../data/use-esports-data"
import { atVideo } from "../../model/game-times"
import {
  correctionOf,
  correctionProblem,
  draftSecond,
  MAX_CORRECTION_NOTE,
  MAX_SOURCE_CORRECTIONS,
  sourceOfMatch,
  type CorrectionDraft,
} from "../../model/source-corrections"
import type { GameDesk } from "../game-desk"
import "./game-tool.css"

const FAULTS: readonly (readonly [SourceFault, string])[] = [
  ["PICK", "Lượt chọn"],
  ["BAN", "Lượt cấm"],
  ["TEAMS_SWAPPED", "Ngược hai đội"],
  ["OTHER", "Khác"],
]
const vietnamese = (vi: string) => vi

/**
 * The points on which a page the game was taken from is wrong. Stream shows them under its link to that page, so they
 * are added once the game itself holds what is right.
 */
export function SourceCorrectionRows({ desk }: { desk: GameDesk }) {
  const { entry, view, editable } = desk
  const [adding, setAdding] = useState(false)
  const points = entry.content.sourceCorrections ?? []
  const teams = useMemo(
    () => Object.fromEntries([view.sides.BLUE.team, view.sides.RED.team].map((team) => [team.id, team])),
    [view],
  )
  const write = (next: SourceCorrection[], text: string) =>
    void desk.record({
      text,
      apply: (content) => ({ ...content, sourceCorrections: next }),
      revert: (content) => ({ ...content, sourceCorrections: points }),
    })
  if (!editable && !points.length) return null
  return (
    <div className="esp-gt-row" role="group" aria-label="Nguồn ghi sai">
      <span>Nguồn ghi sai</span>
      {points.length ? (
        <ul className="esp-gt-points">
          {points.map((point, index) => {
            const words = correctionWords(point, teams, vietnamese)
            return (
              <li key={index}>
                <span>
                  {words}{" "}
                  <a href={point.sourceUrl} target="_blank" rel="noreferrer" title={point.sourceUrl}>
                    {sourceName(point.sourceUrl)}
                    <ExternalLink aria-hidden />
                  </a>
                </span>
                {editable && (
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    aria-label={`Bỏ điểm sai: ${words}`}
                    onClick={() =>
                      write(
                        points.filter((_, position) => position !== index),
                        `Đã bỏ một điểm nguồn ghi sai của ván ${view.number}`,
                      )
                    }
                  >
                    <X aria-hidden />
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <span className="esp-gt-value esp-gt-none">Chưa ghi</span>
      )}
      <span className="esp-gt-acts">
        {editable && !adding && points.length < MAX_SOURCE_CORRECTIONS && (
          <Button type="button" size="xs" variant="secondary" onClick={() => setAdding(true)}>
            Thêm
          </Button>
        )}
      </span>
      {adding && editable && (
        <CorrectionForm
          desk={desk}
          onCancel={() => setAdding(false)}
          onAdd={(point) => {
            setAdding(false)
            write([...points, point], `Đã ghi một điểm nguồn ghi sai của ván ${view.number}`)
          }}
        />
      )}
    </div>
  )
}

function CorrectionForm({
  desk,
  onCancel,
  onAdd,
}: {
  desk: GameDesk
  onCancel: () => void
  onAdd: (point: SourceCorrection) => void
}) {
  const { entry, view, heroes } = desk
  const zone = useUserTimeZone()
  const series = useTournamentSeries(desk.tournamentId)
  const page = sourceOfMatch(series.data?.find((row) => row.id === entry.content.seriesId)?.content)
  const sides = [view.sides.BLUE.team, view.sides.RED.team]
  const second = draftSecond(entry.content)
  // The page of the match may still be on its way; what the editor types stands over it.
  const [typed, setTyped] = useState<string | null>(null)
  const [draft, setDraft] = useState<Omit<CorrectionDraft, "sourceUrl">>({
    fault: "PICK",
    teamId: "",
    written: null,
    correct: null,
    note: "",
    seen: second != null,
    unsettled: false,
  })
  const whole: CorrectionDraft = { ...draft, sourceUrl: typed ?? page }
  const problem = correctionProblem(whole)
  const change = (next: Partial<typeof draft>) => setDraft({ ...draft, ...next })
  const turn = draft.fault === "PICK" || draft.fault === "BAN"
  const doubted = turn && draft.unsettled
  return (
    <form
      className="esp-gt-under"
      aria-label="Thêm điểm nguồn ghi sai"
      onSubmit={(event) => {
        event.preventDefault()
        if (!problem) onAdd(correctionOf(whole, entry.content, dayKeyInZone(Date.now(), zone)))
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return
        event.stopPropagation()
        onCancel()
      }}
    >
      <Input
        value={whole.sourceUrl}
        onChange={(event) => setTyped(event.target.value)}
        className="h-8"
        placeholder="https://liquipedia.net/arenaofvalor/…"
        aria-label="Trang ghi sai"
      />
      <div className="esp-gt-line">
        <Segmented label="Sai ở" value={draft.fault} options={FAULTS} onChange={(fault) => change({ fault })} />
      </div>
      {turn && (
        <div className="esp-gt-line">
          <Segmented
            label="Đội"
            value={draft.teamId}
            options={sides.map((team) => [team.id, team.shortName] as const)}
            onChange={(teamId) => change({ teamId })}
          />
          <HeroField
            label="Nguồn ghi"
            value={draft.written}
            heroes={heroes}
            onChange={(written) => change({ written })}
          />
          {!doubted && (
            <HeroField
              label="Đúng là"
              value={draft.correct}
              heroes={heroes}
              onChange={(correct) => change({ correct })}
            />
          )}
        </div>
      )}
      {turn && (
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={draft.unsettled}
            onCheckedChange={(checked) => change({ unsettled: checked === true, correct: null })}
          />
          Chưa xác minh được, không tính lượt này vào thống kê
        </label>
      )}
      <Input
        value={draft.note}
        maxLength={MAX_CORRECTION_NOTE}
        onChange={(event) => change({ note: event.target.value })}
        className="h-8"
        placeholder={
          doubted
            ? "Vì sao chưa xác minh được"
            : draft.fault === "OTHER"
              ? "Nguồn ghi sai điều gì"
              : "Ghi thêm (không bắt buộc)"
        }
        aria-label="Ghi thêm"
      />
      {second != null && !doubted && (
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={draft.seen} onCheckedChange={(checked) => change({ seen: checked === true })} />
          Kèm mốc cấm chọn trên video {atVideo(second)}
        </label>
      )}
      <div className="esp-gt-line">
        {problem && <span className="text-xs text-muted-foreground">{problem}</span>}
        <span className="ml-auto flex gap-1">
          <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
            Hủy
          </Button>
          <Button type="submit" size="sm" variant="outline" disabled={!!problem}>
            Thêm
          </Button>
        </span>
      </div>
    </form>
  )
}

/** A hero of the game's catalog, chosen by name; none while the source leaves the turn out or nobody knows it. */
function HeroField({
  label,
  value,
  heroes,
  onChange,
}: {
  label: string
  value: Selection | null
  heroes: Reference[]
  onChange: (hero: Selection | null) => void
}) {
  const [open, setOpen] = useState(false)
  const take = (hero: Selection | null) => {
    onChange(hero)
    setOpen(false)
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" size="sm" variant="outline" aria-label={`${label}: ${value?.name ?? "chưa chọn"}`}>
          <span className="text-muted-foreground">{label}</span> {value?.name ?? "—"} <ChevronDown aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-0">
        <Command filter={commandFilter}>
          <CommandInput aria-label="Tìm tướng" placeholder="Tìm tướng…" />
          <CommandList className="max-h-72 overscroll-contain">
            <CommandEmpty>Không có tướng này.</CommandEmpty>
            {value && <CommandItem onSelect={() => take(null)}>Bỏ chọn</CommandItem>}
            {heroes.map((hero) => (
              <CommandItem
                key={hero.id}
                value={`${hero.name} ${hero.code}`}
                onSelect={() => take({ id: hero.id, name: hero.name })}
              >
                <HeroIcon hero={hero} size={22} className="rounded-md" />
                <span className="min-w-0 flex-1 truncate">{hero.name}</span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
