package com.wikiaov.hero.internal.traits.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import com.wikiaov.hero.internal.domain.HeroContent.TraitCode;
import com.wikiaov.hero.internal.traits.domain.TraitLadder.Entry;
import com.wikiaov.hero.internal.traits.domain.TraitLadder.Kit;
import com.wikiaov.hero.internal.traits.domain.TraitLadder.Standing;
import com.wikiaov.hero.internal.traits.domain.TraitLadder.TraitSkill;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class TraitLadderTest {

    @Test
    void onlyPlacedHeroesAreRankedInTheEditorsOrderWithoutGaps() {
        var ladder = TraitLadder.rank(List.of(
                entry("nakroth", kit(3, false, null, "6"), 7),
                entry("florentino", kit(3, true, null, "2"), null),
                entry("murad", kit(2, false, null, "5"), 2),
                entry("zuka", kit(1, false, null, "8"), 4)));

        assertThat(ladder).extracting(standing -> standing.entry().heroCode(), Standing::rank)
                .containsExactly(tuple("murad", 1), tuple("zuka", 2), tuple("nakroth", 3), tuple("florentino", null));
    }

    @Test
    void theKitLinesUpTheUnplacedHeroesByMoreSkillsThenPassivesThenLongerControlThenShorterCooldowns() {
        var ladder = TraitLadder.rank(List.of(
                entry("cooldown-short", kit(1, false, null, "4"), null),
                entry("no-cooldown", kit(1, false, null, null), null),
                entry("passive", kit(1, true, null, "20"), null),
                entry("two-skills", kit(2, false, null, "30"), null),
                entry("control", kit(1, false, "1.5", "30"), null),
                entry("cooldown-long", kit(1, false, null, "9"), null),
                entry("placed", kit(1, false, null, null), 9)));

        assertThat(ladder).extracting(standing -> standing.entry().heroCode()).containsExactly("placed",
                "two-skills", "passive", "control", "cooldown-short", "cooldown-long", "no-cooldown");
    }

    @Test
    void heroesWhoseKitsReadTheSameWaitInCodeOrder() {
        var ladder = TraitLadder.rank(List.of(
                entry("c", kit(1, false, null, null), null),
                entry("a", kit(1, false, null, null), null),
                entry("b", kit(1, false, null, null), null)));

        assertThat(ladder).extracting(standing -> standing.entry().heroCode()).containsExactly("a", "b", "c");
        assertThat(ladder).extracting(Standing::rank).containsOnlyNulls();
    }

    @Test
    void theLongestControlOfAControlTraitIsReadFromItsDetailLine() {
        assertThat(TraitLadder.control(TraitCode.HARD_CC, "Hào hoa (choáng 0.75 giây); Tài hoa (hất tung 1,5 giây)"))
                .isEqualByComparingTo("1.5");
        assertThat(TraitLadder.control(TraitCode.SILENCE, "Silences for 2 seconds")).isEqualByComparingTo("2");
        assertThat(TraitLadder.control(TraitCode.SUPPRESS, "Giam cầm (áp chế 2.5 giây)")).isEqualByComparingTo("2.5");
        assertThat(TraitLadder.control(TraitCode.HARD_CC, "Stun 1s, area")).isEqualByComparingTo("1");
        assertThat(TraitLadder.control(TraitCode.DASH, "Thưởng hoa (hồi chiêu 2 giây)")).isNull();
        assertThat(TraitLadder.control(TraitCode.HARD_CC, "Hào hoa")).isNull();
        assertThat(TraitLadder.control(TraitCode.HARD_CC, null)).isNull();
    }

    private static Entry entry(String code, Kit kit, Integer position) {
        return new Entry(UUID.nameUUIDFromBytes(code.getBytes()), code, kit, position);
    }

    private static Kit kit(int skills, boolean passive, String control, String cooldown) {
        var given = IntStream.rangeClosed(1, skills)
                .mapToObj(slot -> new TraitSkill("skill-" + slot + "-1", passive && slot == 1, slot, null)).toList();
        return new Kit(given, control == null ? null : new BigDecimal(control),
                cooldown == null ? null : new BigDecimal(cooldown));
    }
}
