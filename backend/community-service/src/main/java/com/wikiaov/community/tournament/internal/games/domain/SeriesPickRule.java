package com.wikiaov.community.tournament.internal.games.domain;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.DraftKind;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Game;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Selection;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Side;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.SourceFault;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Collection;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

/**
 * Series pick rule: a team never picks the same hero twice in a series. Only a best-of-seven opens every hero again in
 * its last game (game seven); a best-of-three or best-of-five keeps every hero locked to its last game. Bans only apply
 * to their own game. A pick nobody could verify (ADR-063) holds nothing back: one of the two games is wrong, and no
 * video is left to tell which.
 */
public final class SeriesPickRule {
    /** The shortest series whose last game opens every hero again. */
    static final int OPEN_LAST_GAME_FROM = 7;

    private SeriesPickRule() {
    }

    /** Whether a game is the last of a series long enough to open every hero again. */
    static boolean opensEveryHero(Integer number, Integer bestOf) {
        return bestOf != null && number != null && bestOf >= OPEN_LAST_GAME_FROM && number >= bestOf;
    }

    public static List<String> violations(Game game, Integer bestOf, Collection<Game> others) {
        var errors = new ArrayList<String>();
        if (bestOf == null || game.number() == null || opensEveryHero(game.number(), bestOf)) {
            return errors;
        }

        var used = new HashMap<UUID, Set<String>>();
        for (var other : others) {
            var skipped = other.number() == null || opensEveryHero(other.number(), bestOf);
            if (skipped || other.number().equals(game.number())) {
                continue;
            }
            for (var side : other.sides()) {
                if (side.teamId() != null) {
                    used.computeIfAbsent(side.teamId(), ignored -> new HashSet<>())
                            .addAll(picks(other, side.side(), side.teamId()));
                }
            }
        }

        var teams = new EnumMap<Side, UUID>(Side.class);
        for (int sideIndex = 0; sideIndex < game.sides().size(); sideIndex++) {
            var side = game.sides().get(sideIndex);
            if (side.side() != null && side.teamId() != null) {
                teams.put(side.side(), side.teamId());
            }
            var taken = used.getOrDefault(side.teamId(), Set.of());
            for (int index = 0; index < side.participants().size(); index++) {
                var hero = side.participants().get(index).hero();
                if (reused(hero, taken) && !unsettled(game, side.teamId(), hero)) {
                    errors.add("sides[" + sideIndex + "].participants[" + index + "].hero.usedInSeries");
                }
            }
        }
        for (int index = 0; index < game.draft().turns().size(); index++) {
            var turn = game.draft().turns().get(index);
            if (turn.kind() != DraftKind.PICK || turn.side() == null) {
                continue;
            }
            var team = teams.get(turn.side());
            if (reused(turn.hero(), used.getOrDefault(team, Set.of())) && !unsettled(game, team, turn.hero())) {
                errors.add("draft.turns[" + index + "].hero.usedInSeries");
            }
        }
        return List.copyOf(errors);
    }

    private static Set<String> picks(Game game, Side side, UUID team) {
        var heroes = new HashSet<String>();
        for (var entry : game.sides()) {
            if (entry.side() == side) {
                for (var participant : entry.participants()) {
                    if (!unsettled(game, team, participant.hero())) {
                        heroes.addAll(keys(participant.hero()));
                    }
                }
            }
        }
        for (var turn : game.draft().turns()) {
            if (turn.side() == side && turn.kind() == DraftKind.PICK && !unsettled(game, team, turn.hero())) {
                heroes.addAll(keys(turn.hero()));
            }
        }
        return heroes;
    }

    private static boolean unsettled(Game game, UUID team, Selection hero) {
        return SourceCorrections.unsettled(game.sourceCorrections(), SourceFault.PICK, team, hero);
    }

    private static boolean reused(Selection hero, Set<String> taken) {
        return !taken.isEmpty() && keys(hero).stream().anyMatch(taken::contains);
    }

    /** A hero matches by catalogue id or by name, so observations recorded without an id still count. */
    private static List<String> keys(Selection hero) {
        if (hero == null) {
            return List.of();
        }
        var keys = new ArrayList<String>(2);
        if (hero.id() != null) {
            keys.add("id:" + hero.id());
        }
        if (hero.name() != null && !hero.name().isBlank()) {
            keys.add("name:" + Normalizer.normalize(hero.name().trim().toLowerCase(Locale.ROOT), Normalizer.Form.NFKC));
        }
        return keys;
    }
}
