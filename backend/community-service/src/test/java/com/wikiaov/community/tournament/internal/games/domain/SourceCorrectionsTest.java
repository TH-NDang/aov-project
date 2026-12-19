package com.wikiaov.community.tournament.internal.games.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.Game;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.GameSide;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Selection;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Side;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.SourceCorrection;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.SourceFault;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;

class SourceCorrectionsTest {
    private static final String PAGE = "https://liquipedia.net/arenaofvalor/Arena_of_Valor_World_Cup/2021";
    private static final String VIDEO = "https://www.youtube.com/watch?v=W-XllY3FG7Q";
    private static final UUID TEAM = new UUID(0, 1);
    private static final Selection HAYATE = new Selection(new UUID(0, 10), "Hayate");
    private static final Selection VALHEIN = new Selection(new UUID(0, 11), "Valhein");

    @Test
    void aPickTheSourceGivesAnotherHeroIsKept() {
        assertThat(problems(point(SourceFault.PICK, TEAM, HAYATE, VALHEIN, null))).isEmpty();
    }

    @Test
    void aTurnTheSourceLeavesOutOrNobodyCanSettleIsKept() {
        assertThat(problems(point(SourceFault.BAN, TEAM, null, HAYATE, null),
                point(SourceFault.PICK, TEAM, HAYATE, null, null))).isEmpty();
    }

    @Test
    void swappedTeamsNeedNoTeamAndNoHero() {
        assertThat(problems(point(SourceFault.TEAMS_SWAPPED, null, null, null, null))).isEmpty();
    }

    @Test
    void aPickOrABanNamesATeamOfTheGame() {
        assertThat(problems(point(SourceFault.PICK, null, HAYATE, VALHEIN, null),
                point(SourceFault.BAN, new UUID(0, 9), HAYATE, VALHEIN, null)))
                .containsExactly("sourceCorrections[0].teamId", "sourceCorrections[1].teamId");
    }

    @Test
    void aPickOrABanTellsWhatDiffers() {
        assertThat(problems(point(SourceFault.PICK, TEAM, HAYATE, HAYATE, null),
                point(SourceFault.BAN, TEAM, new Selection(null, " "), null, null)))
                .containsExactly("sourceCorrections[0].hero", "sourceCorrections[1].hero");
    }

    @Test
    void anyOtherFaultIsToldByItsNote() {
        assertThat(problems(point(SourceFault.OTHER, null, null, null, " "))).containsExactly(
                "sourceCorrections[0].note");
        assertThat(problems(point(SourceFault.OTHER, null, null, null, "Ghi sai đội thắng"))).isEmpty();
    }

    @Test
    void aNoteHasALength() {
        var note = "x".repeat(SourceCorrections.MAX_NOTE + 1);

        assertThat(problems(point(SourceFault.TEAMS_SWAPPED, null, null, null, note)))
                .containsExactly("sourceCorrections[0].note");
    }

    @Test
    void aCorrectionNamesThePageThatIsWrongAndHow() {
        assertThat(problems(new SourceCorrection(" ", null, null, null, null, null, null, null, null)))
                .containsExactly("sourceCorrections[0].sourceUrl", "sourceCorrections[0].fault");
    }

    @Test
    void aSecondIsOneOfAVideo() {
        assertThat(problems(seenAt(VIDEO, 8783))).isEmpty();
        assertThat(problems(seenAt(null, 8783))).containsExactly("sourceCorrections[0].evidence");
        assertThat(problems(seenAt(VIDEO, -1))).containsExactly("sourceCorrections[0].evidence");
        assertThat(problems(seenAt("javascript:alert(1)", null))).containsExactly("sourceCorrections[0].evidence");
    }

    @Test
    void aGameHoldsALimitedNumberOfCorrections() {
        var many = Collections.nCopies(SourceCorrections.MAX_CORRECTIONS + 1,
                point(SourceFault.TEAMS_SWAPPED, null, null, null, null));

        assertThat(SourceCorrections.problems(game(many))).containsExactly("sourceCorrections.maximum");
    }

    @Test
    void aTurnNobodyCouldVerifyNamesTheHeroOfTheSourceAndSaysWhy() {
        assertThat(problems(unsettled(SourceFault.PICK, HAYATE, null, "Không còn video"))).isEmpty();
        assertThat(problems(unsettled(SourceFault.BAN, HAYATE, null, " "))).containsExactly(
                "sourceCorrections[0].note");
        assertThat(problems(unsettled(SourceFault.PICK, HAYATE, VALHEIN, "Không còn video"))).containsExactly(
                "sourceCorrections[0].unsettled");
    }

    @Test
    void onlyAPickOrABanCanBeLeftUnverified() {
        assertThat(problems(unsettled(SourceFault.TEAMS_SWAPPED, HAYATE, null, "Không còn video"))).containsExactly(
                "sourceCorrections[0].unsettled");
    }

    @Test
    void anUnverifiedTurnIsOneOfItsTeamAndItsHero() {
        var points = List.of(unsettled(SourceFault.PICK, HAYATE, null, "Không còn video"));

        assertThat(SourceCorrections.unsettled(points, SourceFault.PICK, TEAM, HAYATE)).isTrue();
        assertThat(SourceCorrections.unsettled(points, SourceFault.PICK, TEAM, new Selection(null, " hayate")))
                .isTrue();
        assertThat(SourceCorrections.unsettled(points, SourceFault.BAN, TEAM, HAYATE)).isFalse();
        assertThat(SourceCorrections.unsettled(points, SourceFault.PICK, new UUID(0, 9), HAYATE)).isFalse();
        assertThat(SourceCorrections.unsettled(points, SourceFault.PICK, TEAM, VALHEIN)).isFalse();
    }

    @Test
    void aFaultThatIsSettledLeavesNothingUnverified() {
        var points = List.of(point(SourceFault.PICK, TEAM, HAYATE, null, null));

        assertThat(SourceCorrections.unsettled(points, SourceFault.PICK, TEAM, HAYATE)).isFalse();
    }

    @Test
    void theRulesOfAGameReportItsCorrections() {
        var game = game(List.of(point(SourceFault.OTHER, null, null, null, null)));

        assertThat(GameRules.violations(game, false, null)).containsExactly("sourceCorrections[0].note");
    }

    private static List<String> problems(SourceCorrection... corrections) {
        return SourceCorrections.problems(game(List.of(corrections)));
    }

    private static SourceCorrection point(SourceFault fault, @Nullable UUID team, @Nullable Selection written,
            @Nullable Selection correct, @Nullable String note) {
        return new SourceCorrection(PAGE, fault, team, written, correct, null, null, null, note);
    }

    private static SourceCorrection unsettled(SourceFault fault, Selection written, @Nullable Selection correct,
            String note) {
        return new SourceCorrection(PAGE, fault, TEAM, written, correct, null, null, null, note, true);
    }

    private static SourceCorrection seenAt(@Nullable String video, @Nullable Integer second) {
        return new SourceCorrection(PAGE, SourceFault.TEAMS_SWAPPED, null, null, null, video, second, null, null);
    }

    private static Game game(List<SourceCorrection> corrections) {
        return new Game(null, null, null, null, null, null, null, null, null, null, null, null,
                List.of(new GameSide(Side.BLUE, TEAM, List.of(), List.of())), false, null, null, null, null,
                corrections);
    }
}
