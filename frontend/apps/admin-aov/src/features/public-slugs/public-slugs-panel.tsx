import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ExternalLink } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { publicSiteUrl } from "@aov/ui/lib/public-site-url"
import { cn } from "@aov/ui/lib/utils"
import { wikiEntryPath, wikiPageUrl, type AddressLocale, type WikiSlugKind } from "@aov/ui/lib/wiki-routes"
import { useSession } from "@/app/auth/auth-gate"
import { publicSlugApi, publicSlugKeys, publicSlugsQuery, SLUG_PERMISSION, type PublicSlugRow } from "./public-slug-api"
import { SLUG_MAX_LENGTH, slugErrorMessage, slugProblem } from "./public-slug-model"

const WIKI_URL = publicSiteUrl(import.meta.env?.VITE_WIKI_URL, 5173, window.location.origin)

const LANGUAGES: Record<AddressLocale, string> = { "vi-VN": "Tiếng Việt", "en-US": "English" }

/**
 * The entry's address on the Wiki in each language (ADR-039). A change takes effect at once, with no draft; the
 * earlier slug keeps leading to the entry, and choosing it again brings it back.
 */
export function PublicSlugsPanel({
  kind,
  id,
  bare,
}: {
  kind: WikiSlugKind
  id: string
  /** It stands alone in a sheet that already carries its name. */
  bare?: boolean
}) {
  const canChange = useSession().actor?.capabilities.includes(SLUG_PERMISSION[kind]) ?? false
  const slugs = useQuery(publicSlugsQuery(kind, id))
  return (
    <section className={cn("space-y-3", !bare && "rounded-xl border p-4")} aria-label="Đường dẫn trên Wiki">
      <div className="space-y-0.5">
        {!bare && <h2 className="type-section-title">Đường dẫn trên Wiki</h2>}
        <p className="type-meta">Đổi là có hiệu lực ngay. Đường dẫn cũ vẫn dẫn về đây.</p>
      </div>
      {slugs.isPending ? (
        <p className="type-meta">Đang tải…</p>
      ) : slugs.isError ? (
        <p className="type-meta text-destructive">{slugErrorMessage(slugs.error)}</p>
      ) : (
        <div className="divide-y">
          {slugs.data.entries.map((row) => (
            // A new slug from the server starts the row's field again.
            <SlugRow key={`${row.locale}:${row.current}`} kind={kind} id={id} row={row} canChange={canChange} />
          ))}
        </div>
      )}
    </section>
  )
}

function SlugRow({
  kind,
  id,
  row,
  canChange,
}: {
  kind: WikiSlugKind
  id: string
  row: PublicSlugRow
  canChange: boolean
}) {
  const client = useQueryClient()
  const [draft, setDraft] = useState(row.current ?? "")
  const save = useMutation({
    mutationFn: (slug: string) => publicSlugApi.set(kind, id, row.locale, slug),
    // The row says what went wrong next to the field.
    meta: { silent: true, successMessage: "Đã đổi đường dẫn." },
    onSuccess: (slugs) => client.setQueryData(publicSlugKeys.of(kind, id), slugs),
  })
  const changed = draft !== (row.current ?? "")
  const problem = changed && draft ? slugProblem(draft) : undefined
  const language = LANGUAGES[row.locale] ?? row.locale
  const address = row.current ? wikiPageUrl(WIKI_URL, wikiEntryPath(kind, row.current), row.locale) : undefined
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (changed && draft && !problem) save.mutate(draft)
  }
  return (
    <div className="grid gap-2 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="type-label">{language}</span>
        {address ? (
          <a
            href={address}
            target="_blank"
            rel="noopener"
            className="type-meta inline-flex min-w-0 items-center gap-1 break-all hover:text-foreground hover:underline"
          >
            {new URL(address).pathname}
            <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
          </a>
        ) : (
          <span className="type-meta">Chưa có</span>
        )}
      </div>
      {canChange && (
        <form className="flex gap-2" onSubmit={submit}>
          <Input
            aria-label={`Đường dẫn ${language}`}
            value={draft}
            maxLength={SLUG_MAX_LENGTH}
            spellCheck={false}
            autoCapitalize="none"
            autoComplete="off"
            placeholder="vi-du-duong-dan"
            onChange={(event) => {
              setDraft(event.target.value.trim())
              save.reset()
            }}
          />
          <Button
            type="submit"
            size="sm"
            className="shrink-0"
            disabled={!changed || !draft || !!problem || save.isPending}
          >
            Lưu
          </Button>
        </form>
      )}
      {(problem || save.isError) && (
        <p className="type-meta text-destructive" role="alert">
          {problem ?? slugErrorMessage(save.error)}
        </p>
      )}
      {row.retired.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="type-meta">Đường dẫn cũ:</span>
          {row.retired.map(({ slug }) =>
            canChange ? (
              <button
                key={slug}
                type="button"
                title="Dùng lại"
                className="type-meta rounded-md border px-1.5 hover:bg-muted hover:text-foreground"
                onClick={() => setDraft(slug)}
              >
                {slug}
              </button>
            ) : (
              <span key={slug} className="type-meta rounded-md border px-1.5">
                {slug}
              </span>
            ),
          )}
        </div>
      )}
    </div>
  )
}
