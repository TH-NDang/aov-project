package com.wikiaov.hero.internal.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.hero.internal.domain.HeroContent.Bindings;
import com.wikiaov.hero.internal.domain.HeroContent.MediaRole;
import com.wikiaov.hero.internal.domain.HeroContent.Profile;
import com.wikiaov.hero.internal.domain.HeroContent.ProfileTranslation;
import com.wikiaov.hero.internal.domain.HeroContent.Role;
import com.wikiaov.hero.internal.domain.HeroContent.Skill;
import com.wikiaov.hero.internal.domain.HeroContent.SkillKind;
import com.wikiaov.hero.internal.domain.HeroContent.SkillTranslation;
import com.wikiaov.hero.internal.domain.HeroContent.Skills;
import com.wikiaov.hero.internal.domain.HeroContent.Skin;
import com.wikiaov.hero.internal.domain.HeroContent.SkinTranslation;
import com.wikiaov.hero.internal.domain.HeroContent.Skins;
import com.wikiaov.hero.internal.domain.HeroContent.Stat;
import com.wikiaov.hero.internal.domain.HeroContent.Stats;
import com.wikiaov.hero.internal.domain.HeroContent.Trait;
import com.wikiaov.hero.internal.domain.HeroContent.TraitCode;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class HeroContentMergeTest {
    private static final UUID ICON = UUID.randomUUID();

    private static Skill skill(String key, int order, SkillTranslation... texts) {
        return new Skill(key, SkillKind.ACTIVE, null, order, ICON, List.of(texts), List.of());
    }

    private static SkillTranslation text(String locale, String name, String description) {
        return new SkillTranslation(locale, name, description);
    }

    private static Trait trait(TraitCode code, String... skillKeys) {
        return new Trait(code, List.of(skillKeys), List.of());
    }

    private static Skin skin(String key, int order, String name) {
        return new Skin(key, order, null, null, List.of(new SkinTranslation("vi-VN", name, null, null)));
    }

    private static Stat stat(String key, int value, Integer growth) {
        return new Stat(key, BigDecimal.valueOf(value), null, growth == null ? null : BigDecimal.valueOf(growth),
                "POINT");
    }

    @Test
    void aCorrectedTextReachesEverySkillAndLanguageTheBuildLeftAlone() {
        var base = new Skills(List.of(
                skill("skill-1-1", 0, text("vi-VN", "Chém", "Gây 100"), text("en-US", "Slsh", "Deals 100")),
                skill("skill-2-1", 1, text("vi-VN", "Lướt", "Luot"))), List.of(), List.of());
        var build = new Skills(List.of(
                skill("skill-1-1", 0, text("vi-VN", "Chém", "Gây 120"), text("en-US", "Slsh", "Deals 120")),
                skill("skill-2-1", 1, text("vi-VN", "Lướt", "Luot"))), List.of(), List.of());
        var corrected = new Skills(List.of(
                skill("skill-1-1", 0, text("vi-VN", "Chém", "Gây 100 sát thương"),
                        text("en-US", "Slash", "Deals 100"), text("th-TH", "ฟัน", "100")),
                skill("skill-2-1", 1, text("vi-VN", "Lướt", "Lướt tới"))), List.of(),
                List.of(trait(TraitCode.DASH, "skill-2-1")));

        var merged = (Skills) HeroContentMerge.merge(base, build, corrected);

        assertThat(merged.skills().get(0).translations()).containsExactly(text("vi-VN", "Chém", "Gây 120"),
                text("en-US", "Slash", "Deals 120"), text("th-TH", "ฟัน", "100"));
        assertThat(merged.skills().get(1).translations()).containsExactly(text("vi-VN", "Lướt", "Lướt tới"));
        assertThat(merged.traits()).extracting(Trait::code).containsExactly(TraitCode.DASH);
    }

    @Test
    void aStatKeepsTheNumberTheBuildChangedAndTakesTheOther() {
        var base = new Stats(List.of(stat("HP", 3200, 180), stat("ARMOR", 90, null)), List.of());
        var build = new Stats(List.of(stat("HP", 3200, 180), stat("ARMOR", 110, null), stat("MAX_RESOURCE", 640, 46)),
                List.of());
        var corrected = new Stats(List.of(stat("HP", 3250, 180), stat("ARMOR", 90, 12), stat("ATTACK", 165, 14)),
                List.of());

        assertThat(((Stats) HeroContentMerge.merge(base, build, corrected)).values()).containsExactly(
                stat("HP", 3250, 180), stat("ARMOR", 110, 12), stat("MAX_RESOURCE", 640, 46), stat("ATTACK", 165, 14));
    }

    @Test
    void newSkinsOfBothVersionsStandBesideEachOther() {
        var base = new Skins(List.of(skin("a", 0, "Mặc định"), skin("b", 1, "Cũ")), List.of());
        var build = new Skins(List.of(skin("a", 0, "Mặc định"), skin("b", 1, "Cũ"), skin("c", 2, "Của bản thử")),
                List.of());
        var corrected = new Skins(List.of(skin("a", 0, "Mặc định"), skin("d", 2, "Mới ra")), List.of());

        assertThat(((Skins) HeroContentMerge.merge(base, build, corrected)).skins()).containsExactly(
                skin("a", 0, "Mặc định"), skin("c", 1, "Của bản thử"), skin("d", 2, "Mới ra"));
    }

    @Test
    void aPartTheBuildChangedStaysWhenTheCorrectionRemovesIt() {
        var base = new Skins(List.of(skin("a", 0, "Một"), skin("b", 1, "Hai")), List.of());
        var build = new Skins(List.of(skin("a", 0, "Một mới")), List.of());
        var corrected = new Skins(List.of(skin("b", 1, "Hai sửa")), List.of());

        assertThat(((Skins) HeroContentMerge.merge(base, build, corrected)).skins())
                .containsExactly(skin("a", 0, "Một mới"));
    }

    @Test
    void profilesAndPicturesMergeByLanguageAndRole() {
        UUID oldHead = UUID.randomUUID(), newHead = UUID.randomUUID(), splash = UUID.randomUUID();
        UUID buildSplash = UUID.randomUUID();
        var base = new Profile(List.of(new ProfileTranslation("vi-VN", "Yan", null, null, null)), Set.of(Role.MAGE),
                List.of());
        var build = new Profile(List.of(new ProfileTranslation("vi-VN", "Yan", "Kiếm sĩ", null, null)),
                Set.of(Role.MAGE), List.of());
        var corrected = new Profile(List.of(new ProfileTranslation("vi-VN", "Yan", null, "Tóm tắt", null)),
                Set.of(Role.MAGE, Role.WARRIOR), List.of());

        assertThat(HeroContentMerge.merge(base, build, corrected)).isEqualTo(new Profile(
                List.of(new ProfileTranslation("vi-VN", "Yan", "Kiếm sĩ", "Tóm tắt", null)),
                Set.of(Role.MAGE, Role.WARRIOR), List.of()));
        assertThat(HeroContentMerge.merge(
                new Bindings(Map.of(MediaRole.HEAD, oldHead, MediaRole.SPLASH, splash), List.of()),
                new Bindings(Map.of(MediaRole.HEAD, oldHead, MediaRole.SPLASH, buildSplash), List.of()),
                new Bindings(Map.of(MediaRole.HEAD, newHead, MediaRole.SPLASH, splash), List.of())))
                .isEqualTo(new Bindings(Map.of(MediaRole.HEAD, newHead, MediaRole.SPLASH, buildSplash), List.of()));
    }
}
