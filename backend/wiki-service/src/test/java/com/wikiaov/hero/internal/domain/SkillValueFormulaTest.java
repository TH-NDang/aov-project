package com.wikiaov.hero.internal.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.hero.internal.domain.SkillValueFormula.Stat;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;

class SkillValueFormulaTest {

    @Test
    void readsTheCodedFormOfARankedValueWithARatio() {
        var value = SkillValueFormula.read("360 + 16*(rank-1) + 1.0*physicalAttack").orElseThrow();

        assertThat(value.first()).isEqualByComparingTo("360");
        assertThat(value.step()).isEqualByComparingTo("16");
        assertThat(value.ratios()).containsOnlyKeys(Stat.PHYSICAL_ATTACK);
        assertThat(value.ratios().get(Stat.PHYSICAL_ATTACK)).isEqualByComparingTo("1.0");
        assertThat(numbers(value.values(3).orElseThrow())).containsExactly("360", "376", "392");
    }

    @Test
    void readsAFallingCooldown() {
        var value = SkillValueFormula.read("40 - 5*(rank-1)").orElseThrow();

        assertThat(numbers(value.values(3).orElseThrow())).containsExactly("40", "35", "30");
    }

    @Test
    void readsTheWordedFormWithAStepPerRankAndPerHeroLevel() {
        var ranked = SkillValueFormula.read("180 + 60/cấp chiêu + 0.35 công phép").orElseThrow();
        var levelled = SkillValueFormula.read("120 + 10/cấp + 110% công vật lý").orElseThrow();

        assertThat(ranked.step()).isEqualByComparingTo("60");
        assertThat(ranked.ratios().get(Stat.MAGIC_ATTACK)).isEqualByComparingTo("0.35");
        assertThat(levelled.step()).isNull();
        assertThat(levelled.perHeroLevel()).isEqualByComparingTo("10");
        assertThat(levelled.ratios().get(Stat.PHYSICAL_ATTACK)).isEqualByComparingTo("1.10");
    }

    @Test
    void readsARangeAndAListOfEveryRank() {
        var range = SkillValueFormula.read("150–275 + 0.5 công vật lý").orElseThrow();
        var list = SkillValueFormula.read("20%/22%/24%/26%/28%/30%").orElseThrow();
        var bracketed = SkillValueFormula.read("180–405 (+0.4 công phép)").orElseThrow();

        assertThat(numbers(range.values(6).orElseThrow())).containsExactly("150", "175", "200", "225", "250", "275");
        assertThat(range.ratios().get(Stat.PHYSICAL_ATTACK)).isEqualByComparingTo("0.5");
        assertThat(list.unit()).isEqualTo("%");
        assertThat(list.values(6)).isPresent();
        assertThat(list.values(3)).isEmpty();
        assertThat(bracketed.ratios().get(Stat.MAGIC_ATTACK)).isEqualByComparingTo("0.4");
    }

    @Test
    void readsPlainValuesWithTheirUnit() {
        assertThat(SkillValueFormula.read("0.75").orElseThrow().first()).isEqualByComparingTo("0.75");
        assertThat(SkillValueFormula.read("80%").orElseThrow().unit()).isEqualTo("%");
        assertThat(SkillValueFormula.read("1.5*physicalAttack").orElseThrow().first()).isNull();
    }

    @Test
    void leavesWordsItDoesNotKnowUnread() {
        assertThat(SkillValueFormula.read("Chưa có cơ chế nổ đồng bộ mới.")).isEmpty();
        assertThat(SkillValueFormula.read("12% máu của Zip, kéo dài 3 giây")).isEmpty();
        assertThat(SkillValueFormula.read("6% (+1% mỗi cấp tướng)")).isEmpty();
        assertThat(SkillValueFormula.read(null)).isEmpty();
    }

    @Test
    void comparesTheNumbersTextWouldShow() {
        var a = SkillValueFormula.read("300 + 60*(rank-1) + 1.45*physicalAttack").orElseThrow();
        var b = SkillValueFormula.read("300 + 60/cấp chiêu + 145% công vật lý").orElseThrow();
        var c = SkillValueFormula.read("300 + 40*(rank-1) + 1.45*physicalAttack").orElseThrow();

        assertThat(a.sameNumbers(b)).isTrue();
        assertThat(a.sameNumbers(c)).isFalse();
        assertThat(SkillValueFormula.format(new BigDecimal("7.50"))).isEqualTo("7.5");
        assertThat(SkillValueFormula.format(new BigDecimal("1E+2"))).isEqualTo("100");
    }

    private static List<String> numbers(List<BigDecimal> values) {
        return values.stream().map(SkillValueFormula::format).toList();
    }
}
