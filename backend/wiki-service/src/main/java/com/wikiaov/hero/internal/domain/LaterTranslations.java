package com.wikiaov.hero.internal.domain;

import com.wikiaov.hero.internal.domain.HeroContent.Profile;
import com.wikiaov.hero.internal.domain.HeroContent.ProfileTranslation;
import com.wikiaov.hero.internal.domain.HeroContent.Skill;
import com.wikiaov.hero.internal.domain.HeroContent.SkillTranslation;
import com.wikiaov.hero.internal.domain.HeroContent.Skills;
import com.wikiaov.platform.CatalogLocales;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/**
 * Lends an older revision the languages its hero was translated into later. A translation belongs to the Vietnamese
 * words it was made from (ADR-094), so the newest revision lends a text only where those words are still the same. Where
 * the rest of a text changed since, its name alone is lent, and the text stays in the language it was written in.
 */
public final class LaterTranslations {
    private LaterTranslations() {
    }

    /** The older skills as a reader of the locale sees them. */
    public static Skills skills(Skills older, @Nullable Skills newest, String locale) {
        if (newest == null) {
            return older;
        }
        Map<String, Skill> later = new HashMap<>();
        newest.skills().forEach(skill -> later.put(skill.skillKey(), skill));

        return new Skills(older.skills().stream().map(skill -> {
            var match = later.get(skill.skillKey());
            return match == null
                    ? skill
                    : skill.withTranslations(lend(skill.translations(), match.translations(), locale,
                            SkillTranslation::locale, LaterTranslations::named));
        }).toList(), older.sources(), older.traits());
    }

    /** The older profile as a reader of the locale sees it. */
    public static Profile profile(Profile older, @Nullable Profile newest, String locale) {
        return newest == null
                ? older
                : new Profile(lend(older.translations(), newest.translations(), locale, ProfileTranslation::locale,
                        LaterTranslations::named), older.roles(), older.positions(), older.sources());
    }

    private static <T> List<T> lend(List<T> older, List<T> newest, String locale, Function<T, String> localeOf,
            Names<T> names) {
        var written = in(older, CatalogLocales.DEFAULT, localeOf);
        var now = in(newest, CatalogLocales.DEFAULT, localeOf);
        var lent = in(newest, locale, localeOf);
        if (written == null || now == null || lent == null || in(older, locale, localeOf) != null) {
            return older;
        }
        if (written.equals(now)) {
            return Stream.concat(older.stream(), Stream.of(lent)).toList();
        }

        var shown = CatalogLocales.pick(older, locale, localeOf);
        return older.stream().map(text -> text == shown ? names.lend(text, written, now, lent) : text).toList();
    }

    private static <T> @Nullable T in(List<T> texts, String locale, Function<T, String> localeOf) {
        return texts.stream().filter(text -> localeOf.apply(text).equals(locale)).findFirst().orElse(null);
    }

    private static SkillTranslation named(SkillTranslation shown, SkillTranslation written, SkillTranslation now,
            SkillTranslation lent) {
        return new SkillTranslation(shown.locale(), same(written.name(), now.name(), lent.name(), shown.name()),
                shown.description(), shown.summary(), shown.condition());
    }

    private static ProfileTranslation named(ProfileTranslation shown, ProfileTranslation written,
            ProfileTranslation now, ProfileTranslation lent) {
        return new ProfileTranslation(shown.locale(), same(written.name(), now.name(), lent.name(), shown.name()),
                same(written.title(), now.title(), lent.title(), shown.title()), shown.summary(), shown.lore(),
                shown.strengths(), shown.weaknesses(), shown.counterTips());
    }

    private static @Nullable String same(@Nullable String written, @Nullable String now, @Nullable String lent,
            @Nullable String shown) {
        return lent != null && Objects.equals(written, now) ? lent : shown;
    }

    /** Lends the names of a text whose other words changed since it was written. */
    private interface Names<T> {
        T lend(T shown, T written, T now, T lent);
    }
}
