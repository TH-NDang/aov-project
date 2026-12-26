import { useMemo, type ComponentProps, type ReactNode } from "react"
import { revisionSkillReferences } from "@/features/publishing/model/skills/revision-skill-references"
import { useHeroSkillImages } from "@/features/publishing/components/skills/skill-artwork"
import { Page } from "@/components/page-header"

import { type Content, type Revision } from "@/lib/hero-types"
import { ReferenceRulesetProvider } from "@/features/terminology/catalog"

/** The hero page around its content: the references every part reads, and the draft bar that stays under it. */
export function PublishingFrame({
  footer,
  revision,
  heroContent,
  ...props
}: ComponentProps<typeof Page> & {
  footer?: ReactNode
  revision?: Revision
  heroContent?: Content
}) {
  const images = useHeroSkillImages(
    heroContent?.SKILLS?.skills.some((skill) => !skill.iconAssetId) ? revision?.heroId : undefined,
  )
  const skills = useMemo(
    () => (revision && heroContent ? revisionSkillReferences(revision, heroContent, images.data ?? []) : []),
    [revision, heroContent, images.data],
  )
  return (
    <ReferenceRulesetProvider rulesetId={revision?.rulesetId} skills={skills}>
      <div className="@container flex h-full min-h-0 min-w-0 flex-1 flex-col">
        <div className="relative min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]">
          <Page {...props} />
        </div>
        {footer}
      </div>
    </ReferenceRulesetProvider>
  )
}
