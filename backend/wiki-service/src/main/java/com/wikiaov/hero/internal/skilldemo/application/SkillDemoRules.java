package com.wikiaov.hero.internal.skilldemo.application;

import com.wikiaov.hero.internal.authoring.application.HeroValidation;
import com.wikiaov.hero.internal.skilldemo.domain.SkillDemoCase;
import com.wikiaov.hero.internal.skilldemo.domain.SkillDemoText;
import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** What the situations of a clip must agree on for the Wiki to find its way through them. */
final class SkillDemoRules {
    private SkillDemoRules() {
    }

    /**
     * The first situation starts with the clip and each later one after the one before; everything a situation points
     * out or slows down happens while it runs.
     */
    static void requireSituations(List<SkillDemoCase> cases, BigDecimal duration) {
        if (cases.getFirst().at().signum() != 0) {
            throw HeroValidation.invalid("The first situation starts at second 0.");
        }

        for (int index = 0; index < cases.size(); index++) {
            var shown = cases.get(index);
            var end = index + 1 < cases.size() ? cases.get(index + 1).at() : duration;
            if (shown.at().compareTo(end) >= 0) {
                throw HeroValidation.invalid("Each situation starts after the one before it and before the clip ends.");
            }

            requireWords(shown.names());
            for (var moment : shown.moments()) {
                requireWithin(shown.at(), moment.at(), moment.until(), end);
                requireWords(moment.texts());
                if ((moment.x() == null) != (moment.y() == null)) {
                    throw HeroValidation.invalid("A spot in the picture needs both x and y.");
                }
            }
            for (var range : shown.slow()) {
                requireWithin(shown.at(), range.from(), range.until(), end);
            }
        }
    }

    private static void requireWithin(BigDecimal start, BigDecimal from, BigDecimal until, BigDecimal end) {
        if (from.compareTo(start) < 0 || from.compareTo(until) >= 0 || until.compareTo(end) > 0) {
            throw HeroValidation.invalid("What a situation points out or slows down happens while it runs.");
        }
    }

    private static void requireWords(List<SkillDemoText> texts) {
        Set<String> locales = new HashSet<>();
        if (!texts.stream().allMatch(text -> locales.add(text.locale()))) {
            throw HeroValidation.invalid("Each locale has one text.");
        }
    }
}
