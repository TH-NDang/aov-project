package com.wikiaov.hero.internal.traits.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import com.wikiaov.hero.internal.domain.HeroContent.TraitCode;
import com.wikiaov.hero.internal.traits.domain.TraitLadder.Entry;
import com.wikiaov.hero.internal.traits.domain.TraitLadder.Kit;
import com.wikiaov.hero.internal.traits.domain.TraitLadder.Standing;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class TraitLadderTest {

    @Test
    void onlyHeroesWithATierAreRankedAndTheTierComesBeforeTheKit() {
        var ladder = TraitLadder.rank(List.of(
                entry("nakroth", kit(3, false, null, "6"), 4),
                entry("florentino", kit(3, true, null, "2"), null),
                entry("murad", kit(2, false, null, "5"), 5),
                entry("zuka", kit(1, false, null, "8"), 4)));

        assertThat(ladder).extracting(standing -> standing.entry().heroCode(), Standing::rank)
                .containsExactly(tuple("murad", 1), tuple("nakroth", 2), tuple("zuka", 3), tuple("florentino", null));
    }

    @Test
    void heroesWithTheSameTierAndTheSameKitShareARank() {
        var ladder = TraitLadder.rank(List.of(
                entry("a", kit(1, false, null, "10"), 3),
                entry("b", kit(1, false, null, "10"), 3),
                entry("c", kit(1, false, null, "12"), 3)));

        assertThat(ladder).extracting(standing -> standing.entry().heroCode(), Standing::rank)
                .containsExactly(tuple("a", 1), tuple("b", 1), tuple("c", 3));
    }

    @Test
    void theKitOrdersMoreSkillsThenPassivesThenLongerControlThenShorterCooldowns() {
        var ladder = TraitLadder.rank(List.of(
                entry("cooldown-short", kit(1, false, null, "4"), 1),
                entry("no-cooldown", kit(1, false, null, null), 1),
                entry("passive", kit(1, true, null, "20"), 1),
                entry("two-skills", kit(2, false, null, "30"), 1),
                entry("control", new Kit(1, false, new BigDecimal("1.5"), new BigDecimal("30")), 1),
                entry("cooldown-long", kit(1, false, null, "9"), 1)));

        assertThat(ladder).extracting(standing -> standing.entry().heroCode()).containsExactly("two-skills",
                "passive", "control", "cooldown-short", "cooldown-long", "no-cooldown");
    }

    @Test
    void theSuggestedTierSplitsTheKitOrderIntoFiveBands() {
        var entries = new java.util.ArrayList<Entry>();
        for (int n = 0; n < 10; n++) {
            entries.add(entry("hero-" + n, kit(1, false, null, String.valueOf(n + 1)), null));
        }

        assertThat(TraitLadder.rank(entries)).extracting(Standing::suggested)
                .containsExactly(5, 5, 4, 4, 3, 3, 2, 2, 1, 1);
    }

    @Test
    void heroesWhoseKitsReadTheSameGetTheSameSuggestion() {
        var ladder = TraitLadder.rank(List.of(
                entry("a", kit(1, false, null, null), null),
                entry("b", kit(1, false, null, null), null),
                entry("c", kit(1, false, null, null), null)));

        assertThat(ladder).extracting(Standing::suggested).containsOnly(5);
    }

    @Test
    void theLongestControlOfAControlTraitIsReadFromItsDetailLine() {
        assertThat(TraitLadder.control(TraitCode.HARD_CC, "Hào hoa (choáng 0.75 giây); Tài hoa (hất tung 1,5 giây)"))
                .isEqualByComparingTo("1.5");
        assertThat(TraitLadder.control(TraitCode.SILENCE, "Silences for 2 seconds")).isEqualByComparingTo("2");
        assertThat(TraitLadder.control(TraitCode.HARD_CC, "Stun 1s, area")).isEqualByComparingTo("1");
        assertThat(TraitLadder.control(TraitCode.DASH, "Thưởng hoa (hồi chiêu 2 giây)")).isNull();
        assertThat(TraitLadder.control(TraitCode.HARD_CC, "Hào hoa")).isNull();
        assertThat(TraitLadder.control(TraitCode.HARD_CC, null)).isNull();
    }

    private static Entry entry(String code, Kit kit, Integer tier) {
        return new Entry(UUID.nameUUIDFromBytes(code.getBytes()), code, kit, tier);
    }

    private static Kit kit(int skills, boolean passive, String control, String cooldown) {
        return new Kit(skills, passive, control == null ? null : new BigDecimal(control),
                cooldown == null ? null : new BigDecimal(cooldown));
    }
}
