import { useState } from "react"
import { Link } from "react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Check, Copy, KeyRound } from "lucide-react"
import type { CommunityProfile, PageManager } from "@aov/community-contracts"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { LocalTime } from "@aov/ui/components/local-time"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { confirmAction } from "@/components/confirm-dialog"
import { pageApi, pageError, pageKeys, publicSite } from "../api/page-api"

/** Who manages a page for its team, player or organization, and how the page is handed to them. */
export function Representatives({ entry }: { entry: CommunityProfile }) {
  const client = useQueryClient()
  const members = useQuery({ queryKey: pageKeys.members(entry.id), queryFn: () => pageApi.members(entry.id) })
  const revoke = useMutation({
    mutationFn: (id: string) => pageApi.revoke(entry.id, id),
    onSuccess: () => client.invalidateQueries({ queryKey: pageKeys.all }),
    meta: { silent: true },
  })
  const askRevoke = async ({ id, name, role }: PageManager) => {
    const sure = await confirmAction({
      title: `Thu hồi quyền của ${name}?`,
      description:
        role === "OWNER"
          ? "Đây là quản trị chính: thu hồi sẽ gỡ toàn bộ nhóm đại diện."
          : "Người này không còn quản lý được hoạt động của trang.",
      confirmLabel: "Thu hồi quyền",
    })
    if (sure) revoke.mutate(id)
  }
  const owned = members.data?.some((member) => member.role === "OWNER")
  return (
    <>
      <section className="space-y-4 pt-4">
        {members.isError ? (
          <p role="alert" className="type-body">
            {pageError(members.error)}
          </p>
        ) : !members.data?.length ? (
          <p className="type-body text-muted-foreground">Chưa có người đại diện.</p>
        ) : (
          members.data.map((member) => (
            <div key={member.id} className="flex flex-wrap items-center gap-3 rounded-lg border p-4">
              <span className="type-body flex-1">
                {member.name}{" "}
                <MetaFacts
                  look="chips"
                  facts={[
                    {
                      key: "role",
                      value:
                        member.role === "OWNER"
                          ? "Quản trị chính"
                          : member.role === "EDITOR"
                            ? "Biên tập viên"
                            : "Kiểm duyệt viên",
                    },
                  ]}
                />
              </span>
              <Button variant="outline" disabled={revoke.isPending} onClick={() => void askRevoke(member)}>
                Thu hồi quyền
              </Button>
            </div>
          ))
        )}
        {revoke.isError && <p className="type-body text-destructive">{pageError(revoke.error)}</p>}
        <Button variant="outline" asChild>
          <Link to="/community?kind=claim">Xem yêu cầu nhận trang</Link>
        </Button>
      </section>
      {members.isSuccess && !owned && <Handover entry={entry} />}
    </>
  )
}

/**
 * Hands an ownerless page to its real organization, team or player: AthaHub manages the page until they contact us,
 * then they accept a one-time link with their own account. No shared account or password is involved.
 */
function Handover({ entry }: { entry: CommunityProfile }) {
  const client = useQueryClient()
  const key = pageKeys.handover(entry.id)
  const status = useQuery({ queryKey: key, queryFn: () => pageApi.handover(entry.id), enabled: entry.published })
  const [link, setLink] = useState("")
  const [copied, setCopied] = useState(false)
  const issue = useMutation({
    mutationFn: () => pageApi.issueHandover(entry.id),
    onSuccess: async (issued) => {
      setLink(`${publicSite}/invitations#${issued.token}`)
      setCopied(false)
      await client.invalidateQueries({ queryKey: key })
    },
    meta: { silent: true },
  })
  const cancel = useMutation({
    mutationFn: () => pageApi.cancelHandover(entry.id),
    onSuccess: async () => {
      setLink("")
      await client.invalidateQueries({ queryKey: key })
    },
    meta: { silent: true },
  })
  const busy = issue.isPending || cancel.isPending
  const failure = issue.error ?? cancel.error ?? status.error
  const pending = status.data?.pending ?? false

  return (
    <section className="space-y-4 border-t pt-4" aria-labelledby="handover">
      <h2 id="handover" className="type-section-title">
        Bàn giao cho chủ trang
      </h2>
      <p className="type-meta">Khi chủ trang đã được xác minh, gửi họ liên kết này để tự nhận quyền quản trị.</p>
      {!entry.published ? (
        <p className="type-body text-muted-foreground">Xuất bản hồ sơ trước khi bàn giao.</p>
      ) : link ? (
        <div className="grid gap-2 rounded-lg border border-primary/30 bg-primary/5 p-4">
          <span className="type-label">Liên kết bàn giao (dùng một lần, hết hạn sau 7 ngày)</span>
          <div className="flex gap-2">
            <Input readOnly value={link} aria-label="Liên kết bàn giao" onFocus={(event) => event.target.select()} />
            <Button
              variant="outline"
              onClick={() =>
                void navigator.clipboard
                  .writeText(link)
                  .then(() => setCopied(true))
                  .catch(() => setCopied(false))
              }
            >
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copied ? "Đã chép" : "Chép"}
            </Button>
          </div>
          <p className="type-meta">
            Liên kết chỉ hiển thị lần này. Gửi riêng cho người đại diện đã xác minh; họ đăng nhập AthaHub bằng tài khoản
            của mình rồi mở liên kết để nhận quyền.
          </p>
        </div>
      ) : pending && status.data?.expiresAt ? (
        <p className="type-body">
          Đang có một liên kết bàn giao chưa dùng, hết hạn{" "}
          <LocalTime value={status.data.expiresAt} format={{ dateStyle: "short", timeStyle: "short" }} />. Tạo liên kết
          mới sẽ vô hiệu liên kết cũ.
        </p>
      ) : (
        <p className="type-body text-muted-foreground">Chưa có liên kết bàn giao nào đang hiệu lực.</p>
      )}
      {entry.published && (
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy || status.isPending} onClick={() => issue.mutate()}>
            <KeyRound className="size-4" />
            {pending || link ? "Tạo liên kết mới" : "Tạo liên kết bàn giao"}
          </Button>
          {(pending || link) && (
            <Button variant="ghost" disabled={busy} onClick={() => cancel.mutate()}>
              Hủy liên kết
            </Button>
          )}
        </div>
      )}
      {failure && (
        <p role="alert" className="type-body text-destructive">
          {pageError(failure, "Trang đã có chủ hoặc chưa xuất bản. Tải lại để xem trạng thái mới.")}
        </p>
      )}
    </section>
  )
}
