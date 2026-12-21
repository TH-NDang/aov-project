package com.wikiaov.community.tournament.internal.games.domain;

import com.wikiaov.community.tournament.internal.domain.SourceUrls;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Game;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Selection;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.SourceCorrection;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.SourceFault;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** What a game may say of the points on which a page it was taken from is wrong (ADR-063). */
public final class SourceCorrections {
    public static final int MAX_CORRECTIONS = 20;
    public static final int MAX_NOTE = 300;

    private SourceCorrections() {
    }

    /**
     * Whether the pick or the ban ({@code fault}) of a hero by a team is one nobody could verify. A hero matches by id,
     * or by name where one of the two was recorded without an id.
     */
    public static boolean unsettled(List<SourceCorrection> corrections, SourceFault fault, @Nullable UUID teamId,
            @Nullable Selection hero) {
        return teamId != null && hero != null && corrections.stream()
                .anyMatch(point -> point.unsettled() != null && point.fault() == fault && teamId.equals(point.teamId())
                        && point.written() != null && same(point.written(), hero));
    }

    private static boolean same(Selection first, Selection second) {
        if (first.id() != null && second.id() != null) {
            return first.id().equals(second.id());
        }
        return first.name() != null && second.name() != null && first.name().strip().toLowerCase(Locale.ROOT)
                .equals(second.name().strip().toLowerCase(Locale.ROOT));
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
            if (correction.unsettled() != null) {
                open(correction, path, errors);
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

    /** A turn nobody could verify names the hero the source writes and says why it is in doubt. */
    private static void open(SourceCorrection correction, String path, List<String> errors) {
        boolean turn = correction.fault() == SourceFault.PICK || correction.fault() == SourceFault.BAN;
        if (!turn || correction.written() == null || correction.correct() != null) {
            errors.add(path + ".unsettled");
        }
        if (correction.note() == null) {
            errors.add(path + ".note");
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
