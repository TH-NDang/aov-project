package com.wikiaov.hero.internal.application.response;

import com.wikiaov.hero.internal.domain.SkillTextRewriter.Place;
import com.wikiaov.hero.internal.domain.SkillTextRewriter.Status;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * The recorded changes of the patches after a published revision that alter skill text, and what writing their numbers
 * into the revision's skills does (ADR-016, 2026-12-02 addendum).
 *
 * @param revisionId     the published revision whose text is compared
 * @param patchVariantId the patch the revision observed
 * @param newest         whether readers of the newest patch see this revision, so a draft can bring it forward
 * @param patches        later patches with skill or mechanic lines, oldest first
 */
public record HeroSkillTextView(
        UUID revisionId,
        UUID patchVariantId,
        String patchCode,
        boolean newest,
        List<Patch> patches
) {
    /** One later patch: its number lines in the order they apply, and the lines an editor writes by hand. */
    public record Patch(
            UUID patchVariantId,
            String patchCode,
            List<Line> lines,
            List<Mechanic> mechanics
    ) {
    }

    /**
     * One skill line and where its new value was written.
     *
     * @param places  where the old value was found and replaced; empty unless the status is APPLIED
     * @param locales the description languages that changed
     */
    public record Line(
            UUID changeId,
            UUID changeSetId,
            String skillKey,
            String fieldKey,
            String oldValue,
            String newValue,
            Status status,
            Set<Place> places,
            Set<String> locales
    ) {
    }

    /** A change told in words, such as a reworked effect, that no number rewrite covers. */
    public record Mechanic(
            UUID changeId,
            UUID changeSetId,
            String mechanicKey,
            String description
    ) {
    }

    /** The draft made for a later patch, with the same report as the preview up to that patch. */
    public record Draft(
            HeroRevisionView revision,
            List<Patch> patches
    ) {
    }
}
