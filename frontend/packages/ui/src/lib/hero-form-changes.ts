/**
 * Heroes with forms (ADR-024) in a patch's notes. A hero such as Flowborn has forms (marksman, mage, tank…), each a hero
 * of its own in the data with its own change set per patch; lists show each form on its own.
 */

/** How a change set that brings a hero or a form into the game reads. */
export type LaunchKind = "RELEASE" | "NEW_FORM"

/**
 * Whether a form's arrival brings the hero itself or a new form of a hero readers already have. The hero comes out with
 * its first form; a form is new when another form of the same hero came out before it, or came out at all while this
 * one has no day yet (a form still on the test server). With no day for any form, every form reads as the hero's
 * release.
 */
export function formLaunchKind(
  formId: string,
  siblings: readonly string[],
  releasedOn: (heroId: string) => string | null | undefined,
): LaunchKind {
  const own = releasedOn(formId) ?? null
  const earlier = siblings.some((sibling) => {
    if (sibling === formId) return false
    const day = releasedOn(sibling)
    return !!day && (own === null || day < own)
  })
  return earlier ? "NEW_FORM" : "RELEASE"
}
