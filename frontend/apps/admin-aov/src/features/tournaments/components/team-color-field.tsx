import type { BrandLogo } from "@aov/community-contracts"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { LoaderCircle, Sparkles, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { TeamPlate } from "@aov/ui/components/team-plate"
import { cn } from "@aov/ui/lib/utils"
import { Segmented } from "@/components/segmented"
import { tournamentApi, tournamentKeys } from "../api/tournament-api"
import { PlateLogoRedraw } from "./team-plate-logo"

const LOGO_STYLES = [
  ["SOLID", "Một màu"],
  ["CUTOUT", "Khoét nền"],
  ["ORIGINAL", "Giữ nguyên"],
] as const satisfies readonly (readonly [BrandLogo, string])[]

const HEX = /^#[0-9a-f]{6}$/i
const isLogo = (url?: string) => !!url && /^https?:\/\//i.test(url)

/**
 * A team's colour and how its logo stands on it (ADR-050): two plates facing each other as Stream draws them, the colours
 * read from the logo with the suggested one first, a free colour and the way the logo is drawn. Clearing the colour
 * clears the way too, so Stream shows the usual logo again. Below them the logo can be redrawn for the plate, keeping
 * the letters and light details that one ink would otherwise flatten.
 */
export function TeamColorField({
  name,
  logoUrl,
  logoDarkUrl,
  color,
  logo,
  plateLogo,
  onChange,
  onPlateLogoChange,
  onBusyChange,
}: {
  name: string
  logoUrl?: string
  logoDarkUrl?: string
  color: string
  logo: string
  plateLogo: string
  onChange: (color: string, logo: string) => void
  onPlateLogoChange: (url: string) => void
  onBusyChange: (busy: boolean) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const light = isLogo(logoUrl) ? logoUrl! : ""
  const dark = isLogo(logoDarkUrl) ? logoDarkUrl! : ""
  const reading = useQuery({
    queryKey: tournamentKeys.teamColors(light, dark),
    queryFn: ({ signal }) => tournamentApi.teamColors({ logoUrl: light, logoDarkUrl: dark }, signal),
    enabled: !!(light || dark),
    staleTime: Infinity,
    retry: false,
  })
  const suggestion = reading.data?.suggestion
  const swatches = (reading.data?.swatches ?? []).filter((swatch) => swatch.color !== suggestion?.color)
  const valid = HEX.test(color)
  const style = (valid && (logo as BrandLogo)) || "SOLID"
  const team = {
    brandColor: valid ? color : null,
    brandLogo: style,
    logoUrl: light,
    logoDarkUrl: dark,
    plateLogoUrl: draft ?? plateLogo,
  }
  const pick = (next: string, nextLogo: string = style) => onChange(next.toLowerCase(), nextLogo)

  return (
    <div className="grid gap-3 rounded-md border bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="type-label">Màu đội</span>
        {color && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange("", "")}>
            <X aria-hidden />
            Bỏ màu
          </Button>
        )}
      </div>
      {/* The form sits in a narrow sheet even on a wide screen, so the parts stack rather than share a row. */}
      <div className="grid min-w-0 gap-3">
        <div
          className="flex min-h-16 items-center justify-center gap-4 rounded-md bg-muted px-4 py-3 [--aov-plate-size:44px]"
          aria-label={`Xem trước khung logo ${name || "đội"}`}
          role="img"
        >
          {valid ? (
            <>
              <TeamPlate team={team} name={name} point="end" />
              <span className="type-meta">vs</span>
              <TeamPlate team={team} name={name} point="start" />
            </>
          ) : (
            <span className="type-meta">Chưa có màu: Stream hiện logo như cũ.</span>
          )}
        </div>
        <div className="grid min-w-0 gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {reading.isFetching && (
              <LoaderCircle size={16} className="animate-spin text-muted-foreground" aria-hidden />
            )}
            {suggestion && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-pressed={color === suggestion.color && style === suggestion.logo}
                onClick={() => pick(suggestion.color, suggestion.logo)}
              >
                <Swatch color={suggestion.color} />
                <Sparkles aria-hidden />
                Gợi ý
              </Button>
            )}
            {swatches.map((swatch) => (
              <button
                key={swatch.color}
                type="button"
                className={cn(
                  "grid size-8 place-items-center rounded-md border",
                  color === swatch.color && "ring-2 ring-ring ring-offset-1",
                )}
                title={`${swatch.color} · ${Math.round(swatch.share * 100)}% logo`}
                aria-label={`Màu ${swatch.color}`}
                aria-pressed={color === swatch.color}
                onClick={() => pick(swatch.color)}
              >
                <Swatch color={swatch.color} />
              </button>
            ))}
            <input
              type="color"
              className="size-8 cursor-pointer rounded-md border bg-transparent p-0.5"
              aria-label="Chọn màu khác"
              value={valid ? color : "#808080"}
              onChange={(event) => pick(event.target.value)}
            />
            <Input
              className="h-8 w-28 font-mono"
              aria-label="Mã màu"
              placeholder="#e3101a"
              maxLength={7}
              value={color}
              onChange={(event) => {
                const typed = event.target.value.trim()
                onChange(typed, typed ? logo || "SOLID" : "")
              }}
            />
          </div>
          {(reading.isError || (reading.data && !suggestion)) && (
            <p className="type-meta">Không đọc được màu từ logo này.</p>
          )}
          {valid && (
            <Segmented
              label="Logo trên nền màu"
              value={style}
              options={LOGO_STYLES}
              onChange={(next) => onChange(color, next)}
            />
          )}
        </div>
      </div>
      <PlateLogoRedraw
        name={name}
        logoUrl={light}
        logoDarkUrl={dark}
        color={valid ? color : ""}
        value={plateLogo}
        onChange={onPlateLogoChange}
        onDraftChange={setDraft}
        onBusyChange={onBusyChange}
      />
    </div>
  )
}

function Swatch({ color }: { color: string }) {
  return <span className="block size-5 rounded-sm border border-black/10" style={{ background: color }} aria-hidden />
}
