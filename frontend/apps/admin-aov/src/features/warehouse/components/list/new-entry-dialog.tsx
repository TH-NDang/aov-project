import { useId, useState, type FormEvent } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Button } from "@aov/ui/components/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@aov/ui/components/dialog"
import { warehouseText, type EnchantmentContent, type WarehouseContents } from "@aov/ui/lib/warehouse-content"
import type { WarehouseKind } from "@aov/ui/lib/warehouse-content"
import { NativeSelect } from "@/components/native-select"
import { errorMessage } from "@/lib/api/errors"
import { slugify } from "@/lib/text"
import { Field } from "../../../publishing/components/editing/fields"
import type { Armory } from "../../api/use-armory"
import { invalidateWarehouseCatalogs, warehouseApi } from "../../api/warehouse-api"
import { KIND_NAMES } from "../../model/armory-kinds"
import { newContent } from "../../model/secondary-content"

const CODE = "[a-z0-9]+(?:-[a-z0-9]+)*"

/** Starts an entry with what it cannot do without: its name, its code, and the branch of an enchantment. */
export function NewEntryDialog<K extends WarehouseKind>({
  armory: { kind, rulesetId, locale, metadata, rows },
  onClose,
  onCreated,
}: {
  armory: Armory<K>
  onClose: () => void
  onCreated: (id: string) => void
}) {
  const client = useQueryClient()
  const branchId = useId()
  const [name, setName] = useState("")
  // The code follows the name until it is written by hand.
  const [typedCode, setTypedCode] = useState<string | null>(null)
  const [branch, setBranch] = useState("")
  const branchCode = branch || (metadata[0]?.code ?? "")
  const code = typedCode ?? slugify(name)
  const create = useMutation({
    mutationFn: async () => {
      const content = newContent(kind, locale, name.trim())
      if (kind === "enchantments") {
        const places = rows
          .map((row) => row.entry.content as EnchantmentContent)
          .filter((other) => other.branchCode === branchCode && other.tier === 1)
          .map((other) => other.position ?? 0)
        Object.assign(content, { branchCode, position: Math.max(-1, ...places) + 1 })
      }
      const entry = await warehouseApi.create(kind, {
        code,
        name: name.trim(),
        rulesetId,
        initialLocale: locale,
        content: content as WarehouseContents[K],
      })
      await invalidateWarehouseCatalogs(client)
      return entry
    },
    meta: { silent: true },
    onSuccess: ({ id }) => onCreated(id),
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    create.mutate()
  }
  return (
    <Dialog open onOpenChange={(open) => !open && !create.isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tạo {KIND_NAMES[kind]}</DialogTitle>
          <DialogDescription>Bản nháp mở ra ngay để điền tiếp.</DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={submit}>
          <Field label="Tên" value={name} onChange={setName} />
          <Field label="Mã" value={code} onChange={setTypedCode} pattern={CODE} />
          {kind === "enchantments" && (
            <div className="grid gap-1.5">
              <label htmlFor={branchId} className="type-label">
                Hệ phù hiệu
              </label>
              <NativeSelect id={branchId} value={branchCode} onChange={(event) => setBranch(event.target.value)}>
                {metadata.map((entry) => (
                  <option key={entry.code} value={entry.code}>
                    {warehouseText(entry.translations, locale)?.name ?? entry.code}
                  </option>
                ))}
              </NativeSelect>
            </div>
          )}
          {create.error && (
            <p role="alert" className="text-sm text-destructive">
              {errorMessage(create.error)}
            </p>
          )}
          <Button type="submit" className="justify-self-end" disabled={create.isPending || !name.trim() || !code}>
            {create.isPending ? "Đang tạo…" : "Tạo bản nháp"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
