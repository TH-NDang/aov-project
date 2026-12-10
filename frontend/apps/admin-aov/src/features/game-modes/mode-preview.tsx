import type { ReactNode } from "react"
import { Clock3, Gamepad2, Users } from "lucide-react"
import { LocalTime } from "@aov/ui/components/local-time"
import {
  groupedRules,
  MODE_GROUP_NAMES,
  modeAvailability,
  modeMetaFacts,
  modeMissingParts,
  ruleBlocks,
  type ModeMissingPart,
} from "@aov/ui/lib/game-mode"
import { cn } from "@aov/ui/lib/utils"
import { headsByCode, usePublicHeroes } from "@/lib/public-heroes"
import type { AdminImage, ModeContent, RuleSection } from "./game-mode-api"
import { MetaFacts } from "@aov/ui/components/meta-facts"

const MISSING_WORDS: Record<ModeMissingPart, string> = {
  duration: "thời lượng trận",
  players: "số người chơi",
  schedule: "lịch mở",
  art: "hình ảnh",
  summary: "phần giới thiệu",
  rules: "luật chơi",
}

/** The dot before whether the mode is open: green while it can be played, faint while it cannot. */
const TONE_DOT = {
  open: "before:bg-(--aov-success)",
  closed: "before:bg-white/40",
  unknown: "before:bg-white/40",
}

/**
 * The mode as the Wiki shows it on its page, drawn from the content being edited: the banner with the art, the group,
 * the name and what a reader decides by, then the introduction beside the recorded facts, the rules, the heroes and the
 * special items. A guide's own tabs stay in their editor.
 */
export function ModePreview({
  content,
  images,
  hasGuide,
}: {
  content: ModeContent
  images: Record<string, AdminImage>
  hasGuide: boolean
}) {
  const art = content.artAssetId ? images[content.artAssetId] : undefined
  const missing = modeMissingParts(content, { art: !!art, hasGuide }).map((part) => MISSING_WORDS[part])
  const facts = modeFacts(content)
  return (
    <article aria-label="Xem như trên Wiki" className="@container/mode grid min-w-0 gap-5">
      <ModeBanner content={content} art={art} />
      <section
        aria-label="Thông tin chế độ"
        className={cn(
          "grid items-start gap-4",
          facts.length > 0 && "@min-[760px]/mode:grid-cols-[minmax(0,7fr)_minmax(240px,5fr)] @min-[760px]/mode:gap-8",
        )}
      >
        <div className="grid max-w-[72ch] min-w-0 gap-2">
          {content.summary && (
            <p className="text-base leading-7 whitespace-pre-line text-foreground">{content.summary}</p>
          )}
          {missing.length > 0 && <p className="type-meta">Wiki chưa ghi nhận {listText(missing)} của chế độ này.</p>}
          {content.sources.length > 0 && (
            <p className="type-meta">
              Nguồn: {content.sources.map((source) => source.label).join("; ")}. Hình ảnh: Garena / Liên Quân Mobile.
            </p>
          )}
        </div>
        {facts.length > 0 && <ModeFacts facts={facts} />}
      </section>
      {content.rules.length > 0 && (
        <PreviewSection title={hasGuide ? "Luật chơi đầy đủ" : "Luật chơi"}>
          <RuleList rules={content.rules} />
        </PreviewSection>
      )}
      {content.heroes.length > 0 && (
        <PreviewSection title="Tướng của chế độ" count={content.heroes.length}>
          <ModeHeroes heroes={content.heroes} />
        </PreviewSection>
      )}
      {content.specialItems.length > 0 && (
        <PreviewSection title="Vật phẩm riêng" count={content.specialItems.length}>
          <ul className="grid gap-2 @min-[640px]/mode:grid-cols-2">
            {content.specialItems.map((item, at) => {
              const icon = item.iconAssetId ? images[item.iconAssetId] : undefined
              return (
                <li key={`${item.name}-${at}`} className="flex min-w-0 items-start gap-3 rounded-xl border bg-card p-3">
                  {icon ? (
                    <img src={icon.url} alt="" loading="lazy" className="size-10 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <span aria-hidden className="size-10 shrink-0 rounded-lg border border-dashed bg-muted/40" />
                  )}
                  <div className="grid min-w-0 gap-0.5">
                    <h4 className="text-sm leading-5 font-semibold break-words">{item.name}</h4>
                    {item.description && <p className="type-meta whitespace-pre-line">{item.description}</p>}
                  </div>
                </li>
              )
            })}
          </ul>
        </PreviewSection>
      )}
    </article>
  )
}

/** Joins the parts with commas and the Vietnamese "and" before the last, as the Wiki names what it has not recorded. */
function listText(parts: string[]) {
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} và ${parts.at(-1)}` : parts[0]
}

/** The art as the scene, darkest where the text stands; without art, the mode emblem on the Wiki's dark gold. */
function ModeBanner({ content, art }: { content: ModeContent; art?: AdminImage }) {
  const meta = modeMetaFacts(content, "vi-VN")
  const availability = content.availability ? modeAvailability(content.availability) : null
  const shownAvailability = availability && availability.tone !== "unknown"
  return (
    <section
      aria-label="Ảnh bìa"
      className="relative isolate flex min-h-56 min-w-0 items-end overflow-hidden rounded-xl border bg-[radial-gradient(70%_90%_at_72%_46%,color-mix(in_srgb,var(--aov-game-gold)_16%,transparent),transparent_70%),linear-gradient(180deg,#141922,#0d1017)] p-5 @min-[760px]/mode:min-h-72 @min-[760px]/mode:p-8"
    >
      {art ? (
        <img
          src={art.url}
          alt=""
          width={art.width}
          height={art.height}
          className="absolute inset-0 -z-10 size-full object-cover"
        />
      ) : (
        <Gamepad2
          aria-hidden
          className="absolute top-1/2 right-[12%] -z-10 size-28 -translate-y-1/2 text-(--aov-game-gold)/30"
        />
      )}
      <span
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,rgb(8_10_14/0.88),transparent_62%),linear-gradient(90deg,rgb(8_10_14/0.7),transparent_55%)]"
      />
      <div className="grid max-w-full min-w-0 justify-items-start gap-1.5 text-white [text-shadow:0_1px_14px_rgb(0_0_0/0.6)] @min-[760px]/mode:max-w-[62%]">
        {content.group && (
          <span className="rounded-sm border border-(--aov-game-gold)/60 bg-black/40 px-2 py-0.5 text-xs font-bold tracking-widest text-(--aov-game-gold) uppercase [text-shadow:none]">
            {MODE_GROUP_NAMES[content.group][0]}
          </span>
        )}
        <h2 className="text-2xl leading-8 font-bold break-words">{content.name || "Chưa có tên"}</h2>
        {(meta.length > 0 || shownAvailability) && (
          <p className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-sm font-semibold text-white/85 [--aov-facts-icon:var(--aov-game-gold)]">
            <MetaFacts
              facts={meta.map((fact) => ({
                ...fact,
                icon: fact.key === "duration" ? <Clock3 className="size-3.5" /> : <Users className="size-3.5" />,
              }))}
            />
            {shownAvailability && (
              <span
                title={content.availability?.gameLabel ? availability.label : undefined}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full bg-black/45 px-2 py-0.5 text-xs text-white [text-shadow:none] before:size-1.5 before:rounded-full",
                  TONE_DOT[availability.tone],
                )}
              >
                {content.availability?.gameLabel || availability.label}
              </span>
            )}
          </p>
        )}
      </div>
    </section>
  )
}

/** What else is recorded: when the mode was seen, when it is open, and a note. The banner shows the rest. */
function modeFacts(content: ModeContent) {
  const availability = content.availability
  const facts: [string, ReactNode][] = []
  if (availability?.observedOn) facts.push(["Ghi nhận", <LocalTime key="seen" value={availability.observedOn} />])
  const { startsOn, endsOn } = availability ?? {}
  if (startsOn || endsOn)
    facts.push([
      "Thời gian mở",
      startsOn && endsOn ? (
        <>
          <LocalTime value={startsOn} /> – <LocalTime value={endsOn} />
        </>
      ) : startsOn ? (
        <>
          Từ <LocalTime value={startsOn} />
        </>
      ) : (
        <>
          Đến <LocalTime value={endsOn!} />
        </>
      ),
    ])
  if (availability?.note) facts.push(["Ghi chú", availability.note])
  return facts
}

/** The recorded facts on a quiet panel beside the introduction. */
function ModeFacts({ facts }: { facts: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-2.5 rounded-xl border bg-muted/30 p-4">
      {facts.map(([term, value]) => (
        <div key={term} className="grid gap-0.5">
          <dt className="type-meta">{term}</dt>
          <dd className="text-sm font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function PreviewSection({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <section aria-label={title} className="grid min-w-0 gap-3">
      <h3 className="flex items-baseline gap-2 border-b pb-2 text-base font-semibold">
        {title}
        {count !== undefined && <small className="text-xs font-normal text-muted-foreground">{count}</small>}
      </h3>
      {children}
    </section>
  )
}

/** Rules grouped the way the game groups them, each rule's paragraphs and lists as written. */
function RuleList({ rules }: { rules: RuleSection[] }) {
  return (
    <div className="grid gap-4">
      {groupedRules(rules).map(({ group, rules: entries }, index) => (
        <div key={group || index} className="grid gap-2">
          {group && <h4 className="text-sm font-bold tracking-wide text-(--aov-accent) uppercase">{group}</h4>}
          <div className="grid gap-2 @min-[760px]/mode:grid-cols-2">
            {entries.map((rule, at) => (
              <div key={`${rule.title}-${at}`} className="grid content-start gap-1.5 rounded-xl border bg-card p-3">
                <h5 className="text-sm leading-5 font-semibold break-words">{rule.title}</h5>
                {ruleBlocks(rule.body).map((block, blockAt) =>
                  block.kind === "text" ? (
                    <p key={blockAt} className="type-body text-foreground/85">
                      {block.text}
                    </p>
                  ) : (
                    <ul key={blockAt} className="type-body ml-4 list-disc space-y-0.5 text-foreground/85">
                      {block.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  ),
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/** The mode's heroes with the faces the Wiki lists; a hero not linked to the library keeps its initial. */
function ModeHeroes({ heroes }: { heroes: ModeContent["heroes"] }) {
  const heads = usePublicHeroes(headsByCode).data
  return (
    <ul className="flex flex-wrap gap-2">
      {heroes.map((hero, at) => {
        const head = hero.heroCode ? heads?.get(hero.heroCode) : undefined
        return (
          <li
            key={`${hero.name}-${at}`}
            className="flex min-w-0 items-center gap-2 rounded-full border bg-card py-1 pr-3 pl-1"
          >
            {head ? (
              <img src={head} alt="" loading="lazy" className="size-7 shrink-0 rounded-full object-cover" />
            ) : (
              <span
                aria-hidden
                className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold"
              >
                {hero.name.slice(0, 1)}
              </span>
            )}
            <span className="min-w-0 text-sm font-semibold">{hero.name}</span>
            {hero.note && <span className="type-meta">{hero.note}</span>}
          </li>
        )
      })}
    </ul>
  )
}
