package com.wikiaov.community.tournament.internal.formats.domain;

import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.DraftRule;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.SideSelection;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Stage;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * The rules of one stage that a shared format keeps (spec 04, shared formats): how it is played, scored and left.
 * Its teams, days, game updates and sources belong to each tournament, so a format never holds them.
 */
public record FormatStage(
        String code,
        String name,
        String format,
        int bestOf,
        int legs,
        int winPoints,
        int lossPoints,
        int advance,
        List<String> tieBreakers,
        @Nullable DraftRule draftRule,
        @Nullable SideSelection sideSelection,
        @Nullable String rulesNote
) {
    public FormatStage {
        tieBreakers = tieBreakers == null ? List.of("GAME_DIFF", "GAME_WINS") : List.copyOf(tieBreakers);
        rulesNote = rulesNote == null || rulesNote.isBlank() ? null : rulesNote;
    }

    /** The rules of a tournament's stage, without what belongs to that tournament alone. */
    public static FormatStage of(Stage stage) {
        return new FormatStage(stage.code(), stage.name(), stage.format(), stage.bestOf(), stage.legs(),
                stage.winPoints(), stage.lossPoints(), stage.advance(), stage.tieBreakers(), stage.draftRule(),
                stage.sideSelection(), stage.rulesNote());
    }

    /** The rules alone, without the stage's name and code, to compare one stage with another. */
    public FormatStage rules() {
        return new FormatStage("", "", format, bestOf, legs, winPoints, lossPoints, advance, tieBreakers, draftRule,
                sideSelection, rulesNote);
    }

    /** The stage a tournament gets from these rules, before its own teams, days, updates and sources. */
    public Stage stage() {
        return new Stage(code, name, format, bestOf, legs, winPoints, lossPoints, advance, tieBreakers, "", draftRule,
                sideSelection, rulesNote, List.of(), List.of());
    }
}
