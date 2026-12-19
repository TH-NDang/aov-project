package com.wikiaov.community.tournament.internal.games.domain;

import com.wikiaov.community.tournament.internal.domain.SourceUrls;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Game;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.SourceCorrection;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.SourceFault;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/** What a game may say of the points on which a page it was taken from is wrong (ADR-063). */
public final class SourceCorrections {
    public static final int MAX_CORRECTIONS = 20;
    public static final int MAX_NOTE = 300;

    private SourceCorrections() {
    }

    /**
     * Field errors under {@code sourceCorrections}; empty when they can be kept. A correction names the page that is
     * wrong and says enough to be read without it: whose pick or ban and which hero, or a note.
     */
    static List<String> problems(Game game) {
        var corrections = game.sourceCorrections();
        var errors = new ArrayList<String>();
        if (corrections.size() > MAX_CORRECTIONS) {
            errors.add("sourceCorrections.maximum");
        }

        for (int index = 0; index < corrections.size(); index++) {
            String path = "sourceCorrections[" + index + "]";
            var correction = corrections.get(index);
            source(correction, path, errors);
            if (correction.fault() == SourceFault.PICK || correction.fault() == SourceFault.BAN) {
                turn(game, correction, path, errors);
            }
            evidence(correction, path, errors);
        }
        return List.copyOf(errors);
    }

    private static void source(SourceCorrection correction, String path, List<String> errors) {
        if (correction.sourceUrl() == null || correction.sourceUrl().isBlank()
                || !SourceUrls.valid(correction.sourceUrl())) {
            errors.add(path + ".sourceUrl");
        }
        if (correction.fault() == null) {
            errors.add(path + ".fault");
        }
        boolean wordless = correction.fault() == SourceFault.OTHER && correction.note() == null;
        if (wordless || correction.note() != null && correction.note().length() > MAX_NOTE) {
            errors.add(path + ".note");
        }
    }

    private static void turn(Game game, SourceCorrection correction, String path, List<String> errors) {
        if (correction.teamId() == null
                || game.sides().stream().noneMatch(side -> correction.teamId().equals(side.teamId()))) {
            errors.add(path + ".teamId");
        }
        if (Objects.equals(correction.written(), correction.correct())) {
            errors.add(path + ".hero");
        }
    }

    private static void evidence(SourceCorrection correction, String path, List<String> errors) {
        boolean secondless = correction.evidenceSecond() == null;
        if (!SourceUrls.valid(correction.evidenceUrl()) || !secondless && (correction.evidenceUrl() == null
                || correction.evidenceSecond() < 0 || correction.evidenceSecond() > GameRules.MAX_VIDEO_SECOND)) {
            errors.add(path + ".evidence");
        }
    }
}
