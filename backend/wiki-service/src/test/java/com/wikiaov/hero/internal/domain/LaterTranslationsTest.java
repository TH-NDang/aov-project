package com.wikiaov.hero.internal.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.hero.internal.domain.HeroContent.Profile;
import com.wikiaov.hero.internal.domain.HeroContent.ProfileTranslation;
import com.wikiaov.hero.internal.domain.HeroContent.Role;
import com.wikiaov.hero.internal.domain.HeroContent.Skill;
import com.wikiaov.hero.internal.domain.HeroContent.SkillKind;
import com.wikiaov.hero.internal.domain.HeroContent.SkillTranslation;
import com.wikiaov.hero.internal.domain.HeroContent.Skills;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

class LaterTranslationsTest {
    private static final SkillTranslation VIETNAMESE = new SkillTranslation("vi-VN", "Ba lô lửa",
            "Gây 100 sát thương.");
    private static final SkillTranslation INDONESIAN = new SkillTranslation("id-ID", "Blazing Shield",
            "Memberi 100 damage.");

    @Test
    void aTextThatSaysTheSameInVietnameseIsLentWhole() {
        var older = skills(VIETNAMESE);

        assertThat(only(LaterTranslations.skills(older, skills(VIETNAMESE, INDONESIAN), "id-ID")))
                .containsExactly(VIETNAMESE, INDONESIAN);
    }

    @Test
    void aTextThatChangedSinceIsLentItsNameAloneAndStaysInItsLanguage() {
        var now = new SkillTranslation("vi-VN", "Ba lô lửa", "Gây 180 sát thương.");

        assertThat(only(LaterTranslations.skills(skills(VIETNAMESE), skills(now, INDONESIAN), "id-ID")))
                .containsExactly(new SkillTranslation("vi-VN", "Blazing Shield", "Gây 100 sát thương."));
    }

    @Test
    void theNameIsLentToTheTextTheReaderFallsBackTo() {
        var english = new SkillTranslation("en-US", "Flame Pack", "Deals 100 damage.");
        var now = new SkillTranslation("vi-VN", "Ba lô lửa", "Gây 180 sát thương.");

        assertThat(only(LaterTranslations.skills(skills(VIETNAMESE, english), skills(now, INDONESIAN), "id-ID")))
                .containsExactly(VIETNAMESE, new SkillTranslation("en-US", "Blazing Shield", "Deals 100 damage."));
    }

    @Test
    void aSkillThatWasRenamedOrThatTheReaderAlreadyReadsIsLeftAlone() {
        var renamed = new SkillTranslation("vi-VN", "Khiên lửa", "Tạo khiên.");
        var own = new SkillTranslation("id-ID", "Ransel Api", "Memberi 100 damage.");

        var older = skills(VIETNAMESE);
        assertThat(only(LaterTranslations.skills(older, skills(renamed, INDONESIAN), "id-ID")))
                .containsExactly(VIETNAMESE);
        assertThat(only(LaterTranslations.skills(older, skills(VIETNAMESE), "id-ID"))).containsExactly(VIETNAMESE);
        assertThat(LaterTranslations.skills(older, null, "id-ID")).isSameAs(older);
        assertThat(only(LaterTranslations.skills(skills(VIETNAMESE, own), skills(VIETNAMESE, INDONESIAN), "id-ID")))
                .containsExactly(VIETNAMESE, own);
    }

    @Test
    void aProfileIsLentItsNameAndTitleEachWhereItStillSaysTheSame() {
        var older = profile(new ProfileTranslation("vi-VN", "Triệu Vân", "Long Kỵ Sĩ", "Đấu sĩ.", null));
        var newest = profile(new ProfileTranslation("vi-VN", "Triệu Vân", "Dũng Tướng", "Đấu sĩ cơ động.", null),
                new ProfileTranslation("zh-TW", "趙雲", "勇將", "靈活的戰士。", null));

        var lent = LaterTranslations.profile(older, newest, "zh-TW");

        assertThat(lent.translations())
                .containsExactly(new ProfileTranslation("vi-VN", "趙雲", "Long Kỵ Sĩ", "Đấu sĩ.", null));
        assertThat(lent.roles()).isEqualTo(older.roles());
    }

    private static List<SkillTranslation> only(Skills skills) {
        assertThat(skills.skills()).hasSize(1);
        return skills.skills().getFirst().translations();
    }

    private static Skills skills(SkillTranslation... texts) {
        return new Skills(List.of(new Skill("skill-2-1", SkillKind.ACTIVE, null, 1, null, List.of(texts), List.of())),
                List.of());
    }

    private static Profile profile(ProfileTranslation... texts) {
        return new Profile(List.of(texts), Set.of(Role.WARRIOR), List.of());
    }
}
