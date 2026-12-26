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
import { changeProject } from "@/model/edits"
import { LANG_NAMES, LANGS, shortName, speaks } from "@/model/project"
import { useEditor } from "./use-editor"

/** The languages of the video. One that is not all said yet tells how far it is. */
export function LanguageTabs() {
  const { project, lang, setLang, change } = useEditor()
  const { data: program } = useQuery({ queryKey: dubKeys.state, queryFn: dubApi.state })
  const compact = usePageLayout() === "compact"
  const others = LANGS.filter((one) => one !== project.spoken && !project.targets.includes(one))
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
                disabled={!speaks(program, project.engine, one)}
                onSelect={() => {
                  change(changeProject(project, { targets: [...project.targets, one] }))
                  setLang(one)
                }}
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
