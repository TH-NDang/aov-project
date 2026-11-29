package com.wikiaov.community.tournament.internal.formats.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.assertj.core.api.Assertions.assertThatNoException;

import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.DraftRule;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.PatchLine;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Stage;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class FormatRulesTest {
    private static final FormatStage LEAGUE = new FormatStage("GROUP", "Vòng bảng", "ROUND_ROBIN", 5, 2, 1, 0, 6,
            List.of("GAME_DIFF", "GAME_WINS"), DraftRule.GLOBAL, null, null);

    @Test
    void aTournamentStageMatchesItsFormatWhateverItsTeamsDaysUpdatesAndSources() {
        var patch = new PatchLine("1.60", LocalDate.of(2026, 9, 1), null, null, null, null, null, null);
        var stage = new Stage("GROUP", "Vòng bảng", "ROUND_ROBIN", 5, 2, 1, 0, 6, List.of("GAME_DIFF", "GAME_WINS"),
                "https://example.com", DraftRule.GLOBAL, null, "", List.of(patch), List.of(UUID.randomUUID()));

        assertThat(FormatRules.same(List.of(LEAGUE), List.of(stage))).isTrue();
        assertThat(FormatStage.of(stage).stage().teamIds()).isEmpty();
    }

    @Test
    void aRuleOrAStageThatDiffersMakesTheTournamentItsOwnButANameDoesNot() {
        var oneLeg = new FormatStage("GROUP", "Vòng bảng", "ROUND_ROBIN", 5, 1, 1, 0, 6,
                List.of("GAME_DIFF", "GAME_WINS"), DraftRule.GLOBAL, null, null);

        var renamed = new FormatStage("REGULAR", "Mùa giải chính", "ROUND_ROBIN", 5, 2, 1, 0, 6,
                List.of("GAME_DIFF", "GAME_WINS"), DraftRule.GLOBAL, null, null);

        assertThat(FormatRules.same(List.of(LEAGUE), List.of(renamed.stage()))).as("names are the tournament's")
                .isTrue();
        assertThat(FormatRules.same(List.of(LEAGUE), List.of(oneLeg.stage()))).isFalse();
        assertThat(FormatRules.same(List.of(LEAGUE), List.of(LEAGUE.stage(), LEAGUE.stage()))).isFalse();
        assertThat(FormatRules.same(List.of(LEAGUE), List.of())).isFalse();
    }

    @Test
    void aFormatFollowsTheStageRulesOfAPlan() {
        assertThatNoException().isThrownBy(() -> FormatRules.check("AOG", null, List.of(LEAGUE)));
        assertThatIllegalArgumentException().isThrownBy(() -> FormatRules.check(" ", null, List.of(LEAGUE)));
        assertThatIllegalArgumentException().isThrownBy(() -> FormatRules.check("AOG", null, List.of()));
        assertThatIllegalArgumentException().isThrownBy(() -> FormatRules.check("AOG", null, List.of(LEAGUE, LEAGUE)));
        var bestOfSix = new FormatStage("GROUP", "Vòng bảng", "ROUND_ROBIN", 6, 1, 1, 0, 0, null, null, null, null);
        assertThatIllegalArgumentException().isThrownBy(() -> FormatRules.check("AOG", null, List.of(bestOfSix)));
    }
}
