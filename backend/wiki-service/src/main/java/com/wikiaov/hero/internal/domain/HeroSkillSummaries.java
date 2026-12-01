package com.wikiaov.hero.internal.domain;

import com.wikiaov.hero.internal.domain.HeroContent.Skill;
import com.wikiaov.hero.internal.domain.HeroContent.SkillTranslation;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Keeps what editors wrote about skills (summaries, variant kinds and variant conditions) when skills are replaced by
 * text that carries none, such as the game's own.
 */
public final class HeroSkillSummaries {
    private HeroSkillSummaries() {
    }

    /**
     * Each incoming skill without a variant kind takes the one it already had, and each incoming translation without a
     * summary or condition takes the one its skill already had in the same locale. Incoming skills may not be validated
     * yet, so an incomplete entry is passed on unchanged for validation to refuse.
     */
    public static List<Skill> retain(List<Skill> previous, List<Skill> incoming) {
        Map<String, Skill> existing = new HashMap<>();
        previous.forEach(skill -> existing.put(skill.skillKey(), skill));

        List<Skill> result = new ArrayList<>();
        for (var skill : incoming) {
            var prior = skill == null ? null : existing.get(skill.skillKey());
            result.add(prior == null || skill.translations() == null ? skill : retain(prior, skill));
        }
        return Collections.unmodifiableList(result);
    }

    /** True when the text kept the summary written for a description it no longer has. */
    public static boolean outlivedDescription(SkillTranslation previous, SkillTranslation current) {
        return previous != null && current.summary() != null && current.summary().equals(previous.summary())
                && !Objects.equals(previous.description(), current.description());
    }

    private static Skill retain(Skill prior, Skill skill) {
        var result = skill.variantKind() == null && prior.variantKind() != null
                ? skill.withVariantKind(prior.variantKind())
                : skill;

        Map<String, SkillTranslation> written = new HashMap<>();
        prior.translations().stream().filter(text -> text.summary() != null || text.condition() != null)
                .forEach(text -> written.put(text.locale(), text));
        if (written.isEmpty()) {
            return result;
        }

        List<SkillTranslation> translations = new ArrayList<>();
        for (var text : skill.translations()) {
            var old = text == null ? null : written.get(text.locale());
            translations.add(old == null
                    ? text
                    : new SkillTranslation(text.locale(), text.name(), text.description(),
                            text.summary() != null ? text.summary() : old.summary(),
                            text.condition() != null ? text.condition() : old.condition()));
        }
        return result.withTranslations(Collections.unmodifiableList(translations));
    }
}
