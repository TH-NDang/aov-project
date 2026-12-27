package com.wikiaov.hero;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wikiaov.hero.internal.domain.HeroChanges.ChangeSource;
import com.wikiaov.hero.internal.domain.HeroChanges.Kind;
import com.wikiaov.hero.internal.domain.HeroChanges.OverallKind;
import com.wikiaov.hero.internal.domain.HeroContent.MediaRole;
import com.wikiaov.hero.internal.domain.HeroContent.Role;
import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.patch.PublishedPatch;
import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * The changes one patch made to one hero, as the change history and the patch pages send them (03, hero changes;
 * ADR-016).
 *
 * @param overallKind       the editor's overall assessment, or {@code null} until one is recorded
 * @param assessmentVersion the version of that assessment, {@code 0} until one is recorded
 * @param actualLocale      the locale of the summary; left out with it when the change set has no summary
 * @param reason            the developer's reason from the official patch notes; left out when the notes give none
 * @param holderId          the hero that holds this hero as a form (ADR-024); left out for a hero without a holder
 * @param holderCode        the code of that holding hero; left out with it
 * @param formKey           the form this hero is on its holder; left out with it
 * @param patch             the patch the changes belong to; sent by the hero change history only
 * @param media             the pictures of a hero that is not out yet, by role; sent by the test server page only
 */
public record HeroChangeEntry(
        UUID id,
        @Nullable OverallKind overallKind,
        long assessmentVersion,
        UUID heroId,
        String heroCode,
        UUID patchVariantId,
        @Nullable UUID fromHeroRevisionId,
        @Nullable UUID toHeroRevisionId,
        ChangeSource sourceKind,
        boolean introducesHero,
        @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable String actualLocale,
        @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable String summary,
        @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable Reason reason,
        List<Line> changes,
        @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable UUID holderId,
        @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable String holderCode,
        @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable String formKey,
        @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable PublishedPatch patch,
        @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable Map<MediaRole, MediaAssetReference> media
) {

    /** The same entry naming the hero that holds this hero as a form. */
    public HeroChangeEntry withHolder(UUID id, String code, @Nullable String form) {
        return new HeroChangeEntry(this.id, overallKind, assessmentVersion, heroId, heroCode, patchVariantId,
                fromHeroRevisionId, toHeroRevisionId, sourceKind, introducesHero, actualLocale, summary,
                reason, changes, id, code, form, patch, media);
    }

    /** The same entry with the patch it belongs to. */
    public HeroChangeEntry withPatch(PublishedPatch value) {
        return new HeroChangeEntry(id, overallKind, assessmentVersion, heroId, heroCode, patchVariantId,
                fromHeroRevisionId, toHeroRevisionId, sourceKind, introducesHero, actualLocale, summary,
                reason, changes, holderId, holderCode, formKey, value, media);
    }

    /** The same entry with the pictures of its hero. */
    public HeroChangeEntry withMedia(Map<MediaRole, MediaAssetReference> value) {
        return new HeroChangeEntry(id, overallKind, assessmentVersion, heroId, heroCode, patchVariantId,
                fromHeroRevisionId, toHeroRevisionId, sourceKind, introducesHero, actualLocale, summary,
                reason, changes, holderId, holderCode, formKey, patch, value);
    }

    /** The same entry in a reader's words: its summary with the locale it is in, its reason, and its lines. */
    public HeroChangeEntry withTexts(@Nullable String locale, @Nullable String text, @Nullable Reason why,
            List<Line> lines) {
        return new HeroChangeEntry(id, overallKind, assessmentVersion, heroId, heroCode, patchVariantId,
                fromHeroRevisionId, toHeroRevisionId, sourceKind, introducesHero, locale, text, why, lines, holderId,
                holderCode, formKey, patch, media);
    }

    /**
     * Why the developer made the changes, in the words of the official patch notes.
     *
     * @param text    the reason
     * @param locale  the locale of the text, which may differ from the summary's when one of them falls back
     * @param version the version to send when an editor changes the reason of this locale; {@code 0} for a translation
     *                of the Vietnamese reason, which is not the reason of a locale of its own (ADR-094)
     */
    public record Reason(
            String text,
            String locale,
            long version
    ) {
    }

    /**
     * What the Vietnamese words of a line say in the reader's language (ADR-094). The line keeps its own words, which
     * tell what kind of change it is; readers see these where they are written.
     *
     * @param mechanicKey the name of the mechanic
     * @param description the sentence
     * @param oldValue    the worded value before
     * @param newValue    the worded value after
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record LineText(
            @Nullable String mechanicKey,
            @Nullable String description,
            @Nullable String oldValue,
            @Nullable String newValue
    ) {
    }

    /** One recorded change; {@code type} names the kind of line and which fields it carries. */
    @Schema(oneOf = {StatLine.class, SkillLine.class, RoleLine.class, VisualLine.class, MechanicLine.class,
            OtherLine.class})
    public sealed interface Line permits StatLine, SkillLine, RoleLine, VisualLine, MechanicLine, OtherLine {
        UUID id();

        Kind changeKind();

        int sortOrder();

        String type();
    }

    public record StatLine(
            UUID id,
            Kind changeKind,
            int sortOrder,
            String type,
            String statKey,
            @Nullable BigDecimal oldValue,
            @Nullable BigDecimal newValue,
            String unitCode
    ) implements Line {
        public static final String TYPE = "HERO_STAT_CHANGE";
    }

    public record SkillLine(
            UUID id,
            Kind changeKind,
            int sortOrder,
            String type,
            String skillKey,
            String fieldKey,
            @Nullable String oldValue,
            @Nullable String newValue,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable LineText translation
    ) implements Line {
        public static final String TYPE = "HERO_SKILL_CHANGE";
    }

    public record RoleLine(
            UUID id,
            Kind changeKind,
            int sortOrder,
            String type,
            Role roleCode,
            boolean added
    ) implements Line {
        public static final String TYPE = "HERO_ROLE_CHANGE";
    }

    public record VisualLine(
            UUID id,
            Kind changeKind,
            int sortOrder,
            String type,
            MediaRole mediaRole,
            @Nullable UUID oldAssetId,
            @Nullable UUID newAssetId
    ) implements Line {
        public static final String TYPE = "HERO_VISUAL_CHANGE";
    }

    /** @param previous what the mechanic did before its change, or {@code null} until an editor records it */
    public record MechanicLine(
            UUID id,
            Kind changeKind,
            int sortOrder,
            String type,
            String mechanicKey,
            String description,
            @Nullable Previous previous,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable LineText translation
    ) implements Line {
        public static final String TYPE = "HERO_MECHANIC_CHANGE";
    }

    public record OtherLine(
            UUID id,
            Kind changeKind,
            int sortOrder,
            String type,
            String description,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable LineText translation
    ) implements Line {
        public static final String TYPE = "HERO_OTHER_CHANGE";
    }

    /** What a mechanic did before its change, with the source it was written from. */
    public record Previous(
            String description,
            String sourceUrl,
            Instant recordedAt
    ) {
    }
}
