import { useEffect, useState } from "react"
import { FileUp, ListChecks, Plus } from "lucide-react"
import { Link, Navigate, Outlet, useNavigate, useParams, useSearchParams } from "react-router"
import { DropdownMenuItem } from "@aov/ui/components/dropdown-menu"
import { useSession } from "@/app/auth/auth-gate"
import { PageActionsMenu } from "@/components/page-actions-menu"
import { SplitPage, useSplit } from "@/components/split-page"
import { useHeroList } from "../api/use-hero-list"
import { HeroList } from "../components/library/hero-list"
import { heroLocationId, heroPageLocation, patchHeroLocation } from "../model/hero-location"

/** The heroes beside the one being worked on. */
export function HeroLibraryPage() {
  const { heroId } = useParams()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { root, split, fits } = useSplit()
  const asked = params.get("q") ?? ""
  const [search, setSearch] = useState(asked)
  const list = useHeroList(search)

  // A search from elsewhere, such as the command menu, arrives in the address; one typed here is kept in it.
  useEffect(() => setSearch(asked), [asked])
  useEffect(() => {
    if (search.trim() === asked) return
    const timer = setTimeout(
      () => setParams((now) => patchHeroLocation(now, { q: search.trim() }), { replace: true }),
      300,
    )
    return () => clearTimeout(timer)
  }, [search, asked, setParams])

  // Beside the list there is always a hero to read: the first one, until another is chosen.
  const first = list.shown[0]?.id
  const linked = heroLocationId(params.get("hero"))
  useEffect(() => {
    if (heroId || linked || !first || !fits()) return
    void navigate(heroPageLocation(first, params), { replace: true })
  }, [heroId, linked, first, fits, params, navigate])

  // Links from before heroes had a page of their own named the hero beside the list's filters.
  if (!heroId && linked) return <Navigate replace to={heroPageLocation(linked, params)} />
  return (
    <SplitPage
      root={root}
      split={split}
      title="Tướng"
      within="/hero"
      actions={<LibraryActions />}
      listLabel="Danh sách tướng"
      list={<HeroList list={list} current={heroId} search={search} onSearch={setSearch} />}
      open={!!heroId}
    >
      <Outlet />
    </SplitPage>
  )
}

function LibraryActions() {
  const canWrite = useSession().actor?.capabilities.includes("hero:write")
  return (
    <PageActionsMenu label="Tạo, nhập và kiểm tra tướng">
      {canWrite && (
        <>
          <DropdownMenuItem asChild>
            <Link to="/hero/new">
              <Plus /> Tạo tướng
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link to="/hero/import">
              <FileUp /> Nhập tướng
            </Link>
          </DropdownMenuItem>
        </>
      )}
      <DropdownMenuItem asChild>
        <Link to="/hero/publish-readiness">
          <ListChecks /> Sẵn sàng xuất bản
        </Link>
      </DropdownMenuItem>
    </PageActionsMenu>
  )
}
