import { useState } from "react"
import { Button } from "@aov/ui/components/button"
import { Switch } from "@aov/ui/components/switch"
import { NativeSelect } from "@/components/native-select"
import { languageOptions } from "@/features/users/profile-preference-picker"
import type { Glossary } from "./use-glossary"

/** What holds for every description on the Wiki and in Admin, and seldom changes. */
export function RecognitionRules({ glossary, onDone }: { glossary: Glossary; onDone: () => void }) {
  const { settings, busy, mayEdit } = glossary
  const [autoRecognize, setAutoRecognize] = useState(settings.autoRecognize)
  const [fallbackLocale, setFallbackLocale] = useState(settings.fallbackLocale)
  const changed = autoRecognize !== settings.autoRecognize || fallbackLocale !== settings.fallbackLocale
  const disabled = busy || !mayEdit
  return (
    <form
      className="grid gap-5 pt-2"
      onSubmit={(event) => {
        event.preventDefault()
        glossary.saveRules({ autoRecognize, fallbackLocale }, onDone)
      }}
    >
      <label className="flex cursor-pointer items-center justify-between gap-4">
        <span className="type-label">Tự nhận ra tên trong mọi mô tả</span>
        <Switch checked={autoRecognize} disabled={disabled} onCheckedChange={setAutoRecognize} />
      </label>
      <label className="grid gap-1.5">
        <span className="type-label">Ngôn ngữ dùng khi chưa có bản dịch</span>
        <NativeSelect
          value={fallbackLocale}
          disabled={disabled}
          onChange={(event) => setFallbackLocale(event.target.value)}
        >
          {[...new Set([...languageOptions.map((option) => option.value), settings.fallbackLocale])].map((code) => (
            <option key={code} value={code}>
              {languageOptions.find((option) => option.value === code)?.label ?? code}
            </option>
          ))}
        </NativeSelect>
      </label>
      <Button type="submit" className="justify-self-end" disabled={disabled || !changed}>
        {busy ? "Đang đăng…" : "Đăng"}
      </Button>
    </form>
  )
}
