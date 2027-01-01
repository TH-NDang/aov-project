package com.wikiaov.hero.internal.domain;

import com.wikiaov.hero.internal.domain.HeroContent.Bindings;
import com.wikiaov.hero.internal.domain.HeroContent.Profile;
import com.wikiaov.hero.internal.domain.HeroContent.ProfileTranslation;
import com.wikiaov.hero.internal.domain.HeroContent.Skill;
import com.wikiaov.hero.internal.domain.HeroContent.SkillTranslation;
import com.wikiaov.hero.internal.domain.HeroContent.Skills;
import com.wikiaov.hero.internal.domain.HeroContent.Skin;
import com.wikiaov.hero.internal.domain.HeroContent.Skins;
import com.wikiaov.hero.internal.domain.HeroContent.Source;
import com.wikiaov.hero.internal.domain.HeroContent.Stat;
import com.wikiaov.hero.internal.domain.HeroContent.Stats;
import com.wikiaov.hero.internal.domain.HeroContent.Trait;
import java.util.Collection;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.IntStream;
import org.jspecify.annotations.Nullable;

/**
 * Brings a correction of one version of a hero into another version that started from the same content (ADR-101). What
 * the correction changed is taken where the other version still has the old value; where it has a value of its own, such
 * as the new damage of a test build, that value stays. Parts are compared as small as they are edited: one number of a
 * stat, one language of a skill's text.
 */
public final class HeroContentMerge {
    /** Merges one part that both versions still have. */
    private interface Each<T> {
        T merge(T base, T own, T corrected);
    }

    private HeroContentMerge() {
    }

    /**
     * The section of a version after the correction.
     *
     * @param base      the section both started from
     * @param own       the section of the version to bring up to date
     * @param corrected the section the correction was published with
     */
    public static Object merge(Object base, Object own, Object corrected) {
        if (base instanceof Profile b && own instanceof Profile o && corrected instanceof Profile c) {
            return new Profile(byKey(b.translations(), o.translations(), c.translations(), ProfileTranslation::locale,
                    HeroContentMerge::text), pick(b.roles(), o.roles(), c.roles()),
                    pick(b.positions(), o.positions(), c.positions()), sources(b.sources(), o.sources(), c.sources()));
        }
        if (base instanceof Stats b && own instanceof Stats o && corrected instanceof Stats c) {
            return new Stats(byKey(b.values(), o.values(), c.values(), Stat::statKey, HeroContentMerge::stat),
                    sources(b.sources(), o.sources(), c.sources()));
        }
        if (base instanceof Skills b && own instanceof Skills o && corrected instanceof Skills c) {
            var skills = new Skills(
                    inOrder(byKey(b.skills(), o.skills(), c.skills(), Skill::skillKey, HeroContentMerge::skill),
                            Skill::displayOrder, HeroContentMerge::at),
                    sources(b.sources(), o.sources(), c.sources()));
            var traits = byKey(orEmpty(b.traits()), orEmpty(o.traits()), orEmpty(c.traits()), Trait::code,
                    HeroContentMerge::pick);
            // Retaining them also drops the skills this version no longer has.
            return HeroEvaluations.retain(new Skills(List.of(), List.of(), traits), skills);
        }
        if (base instanceof Skins b && own instanceof Skins o && corrected instanceof Skins c) {
            return new Skins(inOrder(byKey(b.skins(), o.skins(), c.skins(), Skin::skinKey, HeroContentMerge::skin),
                    Skin::displayOrder, HeroContentMerge::at), sources(b.sources(), o.sources(), c.sources()));
        }
        if (base instanceof Bindings b && own instanceof Bindings o && corrected instanceof Bindings c) {
            return new Bindings(byKey(b.bindings(), o.bindings(), c.bindings()),
                    sources(b.sources(), o.sources(), c.sources()), byKey(b.images(), o.images(), c.images()));
        }
        return pick(base, own, corrected);
    }

    private static <T> @Nullable T pick(@Nullable T base, @Nullable T own, @Nullable T corrected) {
        return Objects.equals(base, own) ? corrected : own;
    }

    /**
     * Merges lists of named parts. A part the correction adds or removes is added or removed here too, unless this
     * version changed or removed it itself.
     */
    private static <K, T> List<T> byKey(List<T> base, List<T> own, List<T> corrected, Function<T, K> key,
            Each<T> each) {
        return List.copyOf(merged(index(base, key), index(own, key), index(corrected, key), each).values());
    }

    private static <K extends Enum<K>, T> Map<K, T> byKey(Map<K, T> base, Map<K, T> own, Map<K, T> corrected) {
        var merged = merged(base, own, corrected, HeroContentMerge::<T>pick);
        return merged.isEmpty() ? Map.of() : new EnumMap<>(merged);
    }

    private static <K, T> Map<K, T> merged(Map<K, T> base, Map<K, T> own, Map<K, T> corrected, Each<T> each) {
        Map<K, T> result = new LinkedHashMap<>();
        own.forEach((key, value) -> {
            var old = base.get(key);
            var next = corrected.get(key);
            if (old != null && next != null) {
                result.put(key, each.merge(old, value, next));
            } else if (old == null || !old.equals(value)) {
                result.put(key, value);
            }
        });
        corrected.forEach((key, value) -> {
            if (!base.containsKey(key)) {
                result.putIfAbsent(key, value);
            }
        });
        return result;
    }

    private static <K, T> Map<K, T> index(Collection<T> parts, Function<T, K> key) {
        Map<K, T> result = new LinkedHashMap<>();
        parts.forEach(part -> result.put(key.apply(part), part));
        return result;
    }

    private static List<Source> sources(List<Source> base, List<Source> own, List<Source> corrected) {
        return byKey(base, own, corrected, Function.identity(), HeroContentMerge::pick);
    }

    private static <T> List<T> orEmpty(@Nullable List<T> values) {
        return values == null ? List.of() : values;
    }

    private static ProfileTranslation text(ProfileTranslation base, ProfileTranslation own,
            ProfileTranslation corrected) {
        return new ProfileTranslation(own.locale(), pick(base.name(), own.name(), corrected.name()),
                pick(base.title(), own.title(), corrected.title()),
                pick(base.summary(), own.summary(), corrected.summary()),
                pick(base.lore(), own.lore(), corrected.lore()),
                pick(base.strengths(), own.strengths(), corrected.strengths()),
                pick(base.weaknesses(), own.weaknesses(), corrected.weaknesses()),
                pick(base.counterTips(), own.counterTips(), corrected.counterTips()));
    }

    private static Stat stat(Stat base, Stat own, Stat corrected) {
        return new Stat(own.statKey(), pick(base.baseValue(), own.baseValue(), corrected.baseValue()),
                pick(base.percentValue(), own.percentValue(), corrected.percentValue()),
                pick(base.growthPerLevel(), own.growthPerLevel(), corrected.growthPerLevel()),
                pick(base.unit(), own.unit(), corrected.unit()));
    }

    private static Skill skill(Skill base, Skill own, Skill corrected) {
        return new Skill(own.skillKey(), pick(base.kind(), own.kind(), corrected.kind()),
                pick(base.formKey(), own.formKey(), corrected.formKey()),
                pick(base.displayOrder(), own.displayOrder(), corrected.displayOrder()),
                pick(base.iconAssetId(), own.iconAssetId(), corrected.iconAssetId()),
                byKey(base.translations(), own.translations(), corrected.translations(), SkillTranslation::locale,
                        HeroContentMerge::text),
                pick(base.effects(), own.effects(), corrected.effects()),
                pick(base.stateIcons(), own.stateIcons(), corrected.stateIcons()),
                pick(base.variantKind(), own.variantKind(), corrected.variantKind()));
    }

    private static SkillTranslation text(SkillTranslation base, SkillTranslation own, SkillTranslation corrected) {
        return new SkillTranslation(own.locale(), pick(base.name(), own.name(), corrected.name()),
                pick(base.description(), own.description(), corrected.description()),
                pick(base.summary(), own.summary(), corrected.summary()),
                pick(base.condition(), own.condition(), corrected.condition()));
    }

    private static Skin skin(Skin base, Skin own, Skin corrected) {
        return new Skin(own.skinKey(), pick(base.displayOrder(), own.displayOrder(), corrected.displayOrder()),
                pick(base.artAssetId(), own.artAssetId(), corrected.artAssetId()),
                pick(base.rarityCode(), own.rarityCode(), corrected.rarityCode()),
                byKey(base.translations(), own.translations(), corrected.translations(),
                        HeroContent.SkinTranslation::locale, HeroContentMerge::pick),
                pick(base.headAssetId(), own.headAssetId(), corrected.headAssetId()),
                pick(base.portraitAssetId(), own.portraitAssetId(), corrected.portraitAssetId()),
                pick(base.images(), own.images(), corrected.images()));
    }

    /** Both versions may have put a part of their own at one place, which a section does not store; they move apart. */
    private static <T> List<T> inOrder(List<T> parts, Function<T, Integer> order, Move<T> at) {
        var sorted = parts.stream().sorted(Comparator.comparing(order)).toList();
        if (sorted.stream().map(order).distinct().count() == sorted.size()) {
            return sorted;
        }
        int first = order.apply(sorted.getFirst());
        return IntStream.range(0, sorted.size()).mapToObj(place -> at.move(sorted.get(place), first + place)).toList();
    }

    private interface Move<T> {
        T move(T part, int displayOrder);
    }

    private static Skill at(Skill skill, int displayOrder) {
        return new Skill(skill.skillKey(), skill.kind(), skill.formKey(), displayOrder, skill.iconAssetId(),
                skill.translations(), skill.effects(), skill.stateIcons(), skill.variantKind());
    }

    private static Skin at(Skin skin, int displayOrder) {
        return new Skin(skin.skinKey(), displayOrder, skin.artAssetId(), skin.rarityCode(), skin.translations(),
                skin.headAssetId(), skin.portraitAssetId(), skin.images());
    }
}
