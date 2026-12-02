package com.wikiaov.hero.internal.change.application;

import com.wikiaov.hero.internal.change.persistence.HeroPatchHistory;
import com.wikiaov.hero.internal.change.persistence.HeroPatchHistory.Entry;
import com.wikiaov.hero.internal.change.persistence.entity.HeroChangeClassification;
import com.wikiaov.hero.internal.change.persistence.entity.MechanicChangeClassification;
import com.wikiaov.hero.internal.change.persistence.entity.SkillChangeClassification;
import com.wikiaov.hero.internal.domain.HeroContent.Skills;
import com.wikiaov.hero.internal.domain.SkillTextRewriter;
import com.wikiaov.hero.internal.domain.SkillTextRewriter.Line;
import com.wikiaov.hero.internal.domain.SkillTextRewriter.Status;
import com.wikiaov.platform.CatalogLocales;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Component;

/**
 * Skill text at a patch other than the one a revision observed, put together from the recorded skill changes between
 * the two (ADR-016, 2026-12-02 addendum). Nothing is stored: a reader sees the derived text marked as derived, and an
 * editor confirms a new patch's text through a draft.
 */
@Component
public class HeroSkillTextReading {
    private final HeroPatchHistory history;

    public HeroSkillTextReading(HeroPatchHistory history) {
        this.history = history;
    }

    /**
     * Skills taken back to an earlier patch.
     *
     * @param applied   changes written into the text
     * @param unapplied changes of numbers that could not be placed; the text still shows their later value
     * @param mechanics changes told in words, which no text reflects
     */
    public record Derived(
            Skills skills,
            int applied,
            int unapplied,
            int mechanics
    ) {
    }

    /**
     * The text of a revision at an earlier patch: every change set after that patch up to the revision's own is undone,
     * newest first. Empty when none of them changes skill text.
     */
    public Optional<Derived> earlier(UUID heroId, Skills skills, long revisionOrdinal, long target,
            Map<UUID, Long> ordinals) {
        var entries = between(heroId, target, revisionOrdinal, ordinals);
        if (entries.stream().noneMatch(HeroSkillTextReading::touchesText)) {
            return Optional.empty();
        }
        List<Line> lines = new ArrayList<>();
        int mechanics = 0;
        for (var entry : entries.reversed()) {
            lines.addAll(lines(entry, false));
            mechanics += (int) entry.changes().stream().filter(MechanicChangeClassification.class::isInstance)
                    .count();
        }
        var result = SkillTextRewriter.apply(skills.skills(), lines);
        int applied = (int) result.outcomes().stream().filter(o -> o.status() == Status.APPLIED).count();
        int unapplied = (int) result.outcomes().stream().filter(o -> o.status() != Status.APPLIED
                && o.status() != Status.UNCHANGED).count();
        return Optional.of(new Derived(new Skills(result.skills(), skills.sources(), skills.traits()), applied,
                unapplied, mechanics));
    }

    /**
     * The latest patch after a revision's, up to the one read, whose recorded changes alter skill text the revision
     * does not hold yet.
     */
    public Optional<UUID> behind(UUID heroId, long revisionOrdinal, long target, Map<UUID, Long> ordinals) {
        return between(heroId, revisionOrdinal, target, ordinals).stream()
                .filter(HeroSkillTextReading::touchesText)
                .map(entry -> entry.header().getPatchVariantId())
                .reduce((first, second) -> second);
    }

    /** Change sets of patches after {@code after} up to and including {@code upTo}, oldest patch first. */
    List<Entry> between(UUID heroId, long after, long upTo, Map<UUID, Long> ordinals) {
        if (upTo <= after) {
            return List.of();
        }
        return history.forHero(heroId, CatalogLocales.DEFAULT).stream().filter(entry -> {
            Long ordinal = ordinals.get(entry.header().getPatchVariantId());
            return ordinal != null && ordinal > after && ordinal <= upTo;
        }).sorted(Comparator.comparingLong(entry -> ordinals.get(entry.header().getPatchVariantId()))).toList();
    }

    /** Whether a change set holds lines that alter what a skill's text says. */
    static boolean touchesText(Entry entry) {
        return entry.changes().stream().anyMatch(change -> change instanceof SkillChangeClassification
                || change instanceof MechanicChangeClassification);
    }

    /** A change set's skill lines in recorded order; backward lines go from the new value to the old one. */
    static List<Line> lines(Entry entry, boolean forward) {
        return entry.changes().stream().sorted(Comparator.comparingInt(HeroChangeClassification::getSortOrder))
                .filter(SkillChangeClassification.class::isInstance).map(SkillChangeClassification.class::cast)
                .map(skill -> new Line(skill.getId(), skill.getSkillKey(), skill.getFieldKey(),
                        forward ? skill.getOldValue() : skill.getNewValue(),
                        forward ? skill.getNewValue() : skill.getOldValue()))
                .toList();
    }
}
