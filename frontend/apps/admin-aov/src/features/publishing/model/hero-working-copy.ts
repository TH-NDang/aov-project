import { z } from "zod"
import { sameDraftValue } from "@/app/drafts/draft-store"
import { reconcileDraft } from "@/app/drafts/draft-merge"
import { SECTIONS, type Content, type Section } from "@/lib/hero-types"

/** A hero as edited on this device, with the note its next version will carry. */
export type HeroWorkingCopy = { content: Content; notes: { HERO?: string } }
const text = z.string()
const nullableText = text.nullable()
const number = z.union([z.number(), z.nan()])
const source = z.object({
  label: text,
  sourceUrl: nullableText,
  observedAt: nullableText,
  verificationState: z.enum(["VERIFIED", "UNVERIFIED"]),
  note: nullableText,
})
const translation = z.object({ locale: text, name: text })
const imageOptions = z.partialRecord(
  z.enum(["HEAD", "PORTRAIT", "SPLASH"]),
  z.array(z.object({ assetId: text, label: nullableText })),
)
const contentSchema = z.object({
  PROFILE: z
    .object({
      // The notes are saved on their own (ADR-029) but stay in the working copy, so it keeps matching the server.
      translations: z.array(
        translation.extend({
          title: nullableText,
          summary: nullableText,
          lore: nullableText,
          strengths: nullableText.optional(),
          weaknesses: nullableText.optional(),
          counterTips: nullableText.optional(),
        }),
      ),
      roles: z.array(z.enum(["TANK", "WARRIOR", "ASSASSIN", "MAGE", "MARKSMAN", "SUPPORT"])),
      positions: z.array(z.enum(["TOP", "MID", "JUNGLE", "DRAGON", "SUPPORT"])).optional(),
      sources: z.array(source),
    })
    .nullable(),
  OVERVIEW_RATINGS: z
    .object({
      scaleCode: nullableText,
      survivability: number.nullable(),
      attackDamage: number.nullable(),
      skillEffects: number.nullable(),
      difficulty: number.nullable(),
      derived: z.boolean(),
      sources: z.array(source),
    })
    .nullable(),
  COMBAT_STATS: z
    .object({
      values: z.array(
        z.object({
          statKey: text,
          baseValue: number.nullable(),
          percentValue: number.nullable().optional(),
          growthPerLevel: number.nullable(),
          unit: text,
        }),
      ),
      sources: z.array(source),
    })
    .nullable(),
  SKILLS: z
    .object({
      skills: z.array(
        z.object({
          skillKey: text,
          kind: z.enum(["PASSIVE", "ACTIVE", "OTHER"]),
          formKey: nullableText,
          displayOrder: number,
          iconAssetId: nullableText,
          // Without a field here a restored copy would drop it and the next save would erase it on the server.
          translations: z.array(
            translation.extend({
              description: text,
              summary: nullableText.optional(),
              condition: nullableText.optional(),
            }),
          ),
          effects: z.array(z.object({ effectType: text, metadata: z.record(text, z.unknown()) })),
          // A label may be empty while it is being typed; the server checks it on save.
          stateIcons: z
            .array(
              z.object({
                assetId: nullableText,
                label: z.string(),
                translations: z
                  .array(
                    z.object({ locale: text, condition: nullableText.optional(), effect: nullableText.optional() }),
                  )
                  .optional(),
              }),
            )
            .optional(),
          variantKind: z.enum(["FORM", "ENHANCED", "RECAST"]).nullable().optional(),
        }),
      ),
      sources: z.array(source),
      traits: z
        .array(
          z.object({
            code: text,
            skillKeys: z.array(text),
            translations: z.array(z.object({ locale: text, detail: text })),
          }),
        )
        .optional(),
    })
    .nullable(),
  SKINS: z
    .object({
      skins: z.array(
        z.object({
          skinKey: text,
          displayOrder: number,
          artAssetId: nullableText,
          headAssetId: nullableText.optional(),
          portraitAssetId: nullableText.optional(),
          images: imageOptions.optional(),
          rarityCode: nullableText,
          translations: z.array(
            translation.extend({
              description: nullableText,
              acquisitionNote: nullableText,
              translatedFrom: nullableText.optional(),
            }),
          ),
        }),
      ),
      sources: z.array(source),
    })
    .nullable(),
  MEDIA_BINDINGS: z
    .object({
      bindings: z.partialRecord(z.enum(["HEAD", "PORTRAIT", "SPLASH"]), text),
      images: imageOptions.optional(),
      sources: z.array(source),
    })
    .nullable(),
})
export const heroWorkingSchema = z.object({
  content: contentSchema,
  // Notes used to be kept for each part; an older copy still reads, without them.
  notes: z.object({ HERO: z.string().optional() }),
}) as unknown as z.ZodType<HeroWorkingCopy>

export const emptyHeroContent: Content = {
  PROFILE: null,
  OVERVIEW_RATINGS: null,
  COMBAT_STATS: null,
  SKILLS: null,
  SKINS: null,
  MEDIA_BINDINGS: null,
}

/** Roles and positions are sets, so listing them in another order changes nothing that could be saved. */
export function comparableSection(section: Section, value: Content[Section] | undefined) {
  if (section !== "PROFILE" || !value) return value
  const profile = value as NonNullable<Content["PROFILE"]>
  return { ...profile, roles: [...profile.roles].sort(), positions: [...(profile.positions ?? [])].sort() }
}

export const sameHeroSection = (
  section: Section,
  left: Content[Section] | undefined,
  right: Content[Section] | undefined,
) => sameDraftValue(comparableSection(section, left), comparableSection(section, right))

export function dirtyHeroSections(value: HeroWorkingCopy, base: HeroWorkingCopy): Section[] {
  return SECTIONS.map(([key]) => key).filter((key) => !sameHeroSection(key, value.content[key], base.content[key]))
}
export function heroWorkingConflict(base: HeroWorkingCopy, value: HeroWorkingCopy, current: HeroWorkingCopy) {
  return reconcileDraft(base, value, current).conflict
}

export function mergeHeroWorkingCopy(
  base: HeroWorkingCopy,
  value: HeroWorkingCopy,
  current: HeroWorkingCopy,
): HeroWorkingCopy {
  return reconcileDraft(base, value, current).value as HeroWorkingCopy
}
