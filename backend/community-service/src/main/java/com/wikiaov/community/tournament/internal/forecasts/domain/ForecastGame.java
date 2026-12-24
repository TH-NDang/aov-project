package com.wikiaov.community.tournament.internal.forecasts.domain;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.Selection;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Side;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** A published game whose draft is done, cut down to what forecasts read: who played which heroes and who won. */
public record ForecastGame(
        UUID id,
        UUID seriesId,
        @Nullable Integer number,
        @Nullable Side winner,
        List<Lineup> sides
) {
    private static final int SEATS = 5;

    public ForecastGame {
        sides = sides == null ? List.of() : List.copyOf(sides);
    }

    /**
     * The heroes a team plays, each null while nobody could tell which hero it is, the heroes of the wiki it banned, and
     * the players that are known.
     */
    public record Lineup(
            Side side,
            UUID teamId,
            List<@Nullable Selection> heroes,
            List<UUID> bans,
            List<UUID> players
    ) {
        public Lineup {
            heroes = heroes == null ? List.of() : heroes;
            bans = bans == null ? List.of() : List.copyOf(bans);
            players = players == null ? List.of() : List.copyOf(players);
        }

        /** Every seat has a hero, also one the wiki does not know yet. */
        boolean complete() {
            return heroes.size() == SEATS && heroes.stream().allMatch(hero -> hero != null && hero.present());
        }

        /** The heroes of the wiki among them; nothing is known of the others. */
        List<UUID> known() {
            return heroes.stream().filter(Objects::nonNull).map(Selection::id).filter(Objects::nonNull).toList();
        }
    }

    @Nullable
    Lineup of(UUID teamId) {
        return sides.stream().filter(side -> teamId.equals(side.teamId())).findFirst().orElse(null);
    }

    @Nullable
    UUID winnerId() {
        return sides.stream().filter(side -> winner != null && side.side() == winner).map(Lineup::teamId).findFirst()
                .orElse(null);
    }
}
