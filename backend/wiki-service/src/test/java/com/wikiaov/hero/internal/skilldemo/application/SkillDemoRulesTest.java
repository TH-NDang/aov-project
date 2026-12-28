package com.wikiaov.hero.internal.skilldemo.application;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.wikiaov.hero.internal.skilldemo.domain.SkillDemoCase;
import com.wikiaov.hero.internal.skilldemo.domain.SkillDemoCase.Moment;
import com.wikiaov.hero.internal.skilldemo.domain.SkillDemoCase.Range;
import com.wikiaov.hero.internal.skilldemo.domain.SkillDemoText;
import com.wikiaov.platform.ApiException;
import java.math.BigDecimal;
import java.util.List;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;

class SkillDemoRulesTest {
    private static final List<SkillDemoText> WORDS = List.of(new SkillDemoText("vi-VN", "Trúng địch"),
            new SkillDemoText("en-US", "Hits an enemy"));

    @Test
    void situationsThatFollowOneAnotherAreAccepted() {
        assertThatCode(() -> check(
                situation("0", List.of(moment("1", "4", "40", "60")), List.of()),
                situation("4", List.of(moment("4", "10", null, null)), List.of(new Range(at("5"), at("10"))))))
                .doesNotThrowAnyException();
    }

    @Test
    void theFirstSituationStartsWithTheClip() {
        refused(situation("0.5", List.of(), List.of()));
    }

    @Test
    void aSituationStartsAfterTheOneBeforeItAndBeforeTheClipEnds() {
        refused(situation("0", List.of(), List.of()), situation("0", List.of(), List.of()));
        refused(situation("0", List.of(), List.of()), situation("10", List.of(), List.of()));
    }

    @Test
    void whatASituationPointsOutOrSlowsDownStaysInsideIt() {
        var next = situation("4", List.of(), List.of());

        refused(situation("0", List.of(moment("3", "4.5", null, null)), List.of()), next);
        refused(situation("0", List.of(moment("3", "3", null, null)), List.of()), next);
        refused(situation("0", List.of(), List.of(new Range(at("1"), at("5")))), next);
        refused(situation("0", List.of(), List.of()), situation("4", List.of(moment("3", "5", null, null)), List.of()));
    }

    @Test
    void aSpotNeedsBothOfItsCoordinates() {
        refused(situation("0", List.of(moment("1", "2", "40", null)), List.of()));
    }

    @Test
    void aLocaleHasOneText() {
        var twice = List.of(new SkillDemoText("vi-VN", "Một"), new SkillDemoText("vi-VN", "Hai"));

        refused(new SkillDemoCase(at("0"), twice, List.of(), List.of()));
        refused(situation("0", List.of(new Moment(at("1"), at("2"), null, null, twice)), List.of()));
    }

    private static void refused(SkillDemoCase... cases) {
        assertThatThrownBy(() -> check(cases)).isInstanceOf(ApiException.class);
    }

    private static void check(SkillDemoCase... cases) {
        SkillDemoRules.requireSituations(List.of(cases), at("10"));
    }

    private static SkillDemoCase situation(String at, List<Moment> moments, List<Range> slow) {
        return new SkillDemoCase(at(at), WORDS, moments, slow);
    }

    private static Moment moment(String from, String until, @Nullable String x, @Nullable String y) {
        return new Moment(at(from), at(until), x == null ? null : at(x), y == null ? null : at(y), WORDS);
    }

    private static BigDecimal at(String value) {
        return new BigDecimal(value);
    }
}
