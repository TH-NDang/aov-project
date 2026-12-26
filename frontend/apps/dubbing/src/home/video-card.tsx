import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { MoreHorizontal } from "lucide-react"
import { Link } from "react-router"
import { toast } from "sonner"
import { Button } from "@aov/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/public-overlay"
import { Input } from "@aov/ui/components/input"
import { dubApi, dubKeys, mediaUrl } from "@/api/dubbing-api"
import { Panel } from "@/lib/panel"
import { shortName, type ProjectSummary } from "@/model/project"
import { clock, jobFailure, stage } from "@/model/words"

function status(project: ProjectSummary) {
  const failed = project.jobs.find((job) => job.state === "failed")
  if (failed) return jobFailure(failed)
  const running = project.jobs.find((job) => job.state === "running") ?? project.jobs[0]
  if (running) {
    const share = running.total ? ` ${Math.round((100 * running.done) / running.total)}%` : ""
    return stage(running) + share
  }
  return project.targets
    .map((lang) => {
      const said = project.said[lang] ?? 0
      const name = shortName(lang)
      return said === project.lines && said > 0 ? name : `${name} ${said}/${project.lines}`
    })
    .join(", ")
}

export function VideoCard({ project }: { project: ProjectSummary }) {
  const client = useQueryClient()
  const [renaming, setRenaming] = useState(false)
  const refresh = () => client.invalidateQueries({ queryKey: dubKeys.projects })
  const restore = useMutation({ mutationFn: dubApi.restore, onSettled: refresh })
  const remove = useMutation({
    mutationFn: dubApi.remove,
    onSuccess() {
      client.removeQueries({ queryKey: dubKeys.project(project.id) })
      toast(`Đã xóa ${project.name}`, {
        duration: 8000,
        action: { label: "Hoàn tác", onClick: () => restore.mutate(project.id) },
      })
    },
    onSettled: refresh,
  })
  return (
    <li className="dub-video">
      <div className="dub-video-poster">
        {project.poster && <img src={mediaUrl(project.id, "poster")} alt="" loading="lazy" />}
        {project.duration > 0 && <span className="dub-video-length">{clock(project.duration)}</span>}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-1">
        <div className="grid gap-0.5">
          <Link to={`/video/${project.id}`} className="dub-video-link truncate text-sm font-medium">
            {project.name}
          </Link>
          <span className="truncate text-sm text-muted-foreground">{status(project)}</span>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" className="relative z-1" aria-label={`Thêm cho ${project.name}`}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" drawerTitle={project.name}>
            <DropdownMenuItem onSelect={() => setRenaming(true)}>Đổi tên</DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={() => remove.mutate(project.id)}>
              Xóa
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {renaming && <Rename project={project} onClose={() => setRenaming(false)} />}
    </li>
  )
}

function Rename({ project, onClose }: { project: ProjectSummary; onClose: () => void }) {
  const client = useQueryClient()
  const rename = useMutation({
    mutationFn: (name: string) => dubApi.edit(project.id, [{ kind: "project", name }]),
    onSettled: () => client.invalidateQueries({ queryKey: dubKeys.projects }),
    onSuccess: onClose,
  })
  return (
    <Panel
      title="Đổi tên"
      open
      onClose={onClose}
      foot={
        <>
          <Button type="button" variant="ghost" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" form="dub-rename" disabled={rename.isPending}>
            Lưu
          </Button>
        </>
      }
    >
      <form
        id="dub-rename"
        onSubmit={(event) => {
          event.preventDefault()
          const name = String(new FormData(event.currentTarget).get("name")).trim()
          if (name) rename.mutate(name)
        }}
      >
        <Input name="name" aria-label="Tên video" defaultValue={project.name} maxLength={200} autoFocus required />
      </form>
    </Panel>
  )
}
