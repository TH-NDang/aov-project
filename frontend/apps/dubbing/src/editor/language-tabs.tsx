import { useQuery } from "@tanstack/react-query"
import { Plus } from "lucide-react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { cn } from "@aov/ui/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/public-overlay"
import { Button } from "@aov/ui/components/button"
import { dubApi, dubKeys } from "@/api/dubbing-api"
import { voicedCount } from "@/model/line-state"
import { changeProject, changeVoice } from "@/model/edits"
import { ENGINES, follows, LANG_NAMES, LANGS, shortName, speaks, type EngineId, type Lang } from "@/model/project"
import { useEditor } from "./use-editor"

/** The languages of the video. One that is not all said yet tells how far it is. */
export function LanguageTabs() {
  const { project, lang, setLang, change } = useEditor()
  const { data: program } = useQuery({ queryKey: dubKeys.state, queryFn: dubApi.state })
  const compact = usePageLayout() === "compact"
  const others = LANGS.filter((one) => one !== project.spoken && !project.targets.includes(one))

  function add(one: Lang) {
    const targets = changeProject(project, { targets: [...project.targets, one] })
    // The voice of the video may not speak it. Another one that may be used without asking does then.
    const may = (id: EngineId) => speaks(program, id, one) && (!follows(id) || Boolean(project.consent))
    const other = may(project.engine) ? undefined : ENGINES.find(may)
    const voice = other && changeVoice(project, one, { engine: other, speaker: project.speaker })
    change({ forth: [...targets.forth, ...(voice?.forth ?? [])], back: targets.back })
    setLang(one)
  }

  return (
    <nav className="dub-langs" role="tablist" aria-label="Tiếng lồng">
      {project.targets.map((one) => {
        const said = voicedCount(project, one)
        const whole = said === project.lines.length
        return (
          <button
            key={one}
            type="button"
            role="tab"
            aria-selected={one === lang}
            className={cn("dub-tab", one === lang && "tab-line")}
            onClick={() => setLang(one)}
          >
            {compact ? shortName(one) : LANG_NAMES[one]}
            {!whole && (
              <span className="ml-1.5 text-xs font-normal tabular-nums">{`${said}/${project.lines.length}`}</span>
            )}
          </button>
        )
      })}
      {others.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Thêm tiếng">
              <Plus />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="center" drawerTitle="Thêm tiếng">
            {others.map((one) => (
              <DropdownMenuItem
                key={one}
                disabled={!ENGINES.some((id) => speaks(program, id, one))}
                onSelect={() => add(one)}
              >
                {LANG_NAMES[one]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </nav>
  )
}
