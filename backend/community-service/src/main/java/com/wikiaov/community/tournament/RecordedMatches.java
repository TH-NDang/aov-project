package com.wikiaov.community.tournament;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * The matches whose games are recorded and published, cut down to who played which hero in each game, so that another
 * module can tell which of them something is about (ADR-111).
 */
public interface RecordedMatches {
    /**
     * A match with at least one published game, of a published competition. {@code games} are in the order they were
     * played, and {@code players} everyone who sat in one of them.
     */
    record Match(
            UUID seriesId,
            UUID competitionId,
            String competitionName,
            Instant playedAt,
            List<Team> teams,
            List<Player> players,
            List<Game> games
    ) {
        public Match {
            teams = List.copyOf(teams);
            players = List.copyOf(players);
            games = List.copyOf(games);
        }
    }

    /** {@code names} are every name the team goes by, its short ones among them. */
    record Team(
            UUID id,
            String name,
            @Nullable String shortName,
            @Nullable String logoUrl,
            @Nullable String logoDarkUrl,
            List<String> names
    ) {
        public Team {
            names = List.copyOf(names);
        }
    }

    /** {@code name} is the one the competition shows; {@code names} are every name the player goes by. */
    record Player(
            UUID id,
            String name,
            UUID teamId,
            List<String> names
    ) {
        public Player {
            names = List.copyOf(names);
        }
    }

    /** {@code heroes} holds the hero of each player; one whose hero nobody could verify is left out. */
    record Game(
            int number,
            Map<UUID, UUID> heroes
    ) {
        public Game {
            heroes = Map.copyOf(heroes);
        }
    }

    /** The matches scheduled from {@code from} until before {@code until}, the earliest first. */
    List<Match> playedBetween(Instant from, Instant until);

    /** Changes whenever a game or a competition is published or withdrawn; reading it opens none of them. */
    String revision();
}
