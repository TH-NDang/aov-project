package com.wikiaov.community.tournament.internal.statistics.application;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.PlayerStats;
import com.wikiaov.community.tournament.internal.statistics.application.HeroRoll.Hero;
import com.wikiaov.community.tournament.internal.statistics.application.PlayerStatisticsViews.CompetitionNumbers;
import com.wikiaov.community.tournament.internal.statistics.application.PlayerStatisticsViews.HeroNumbers;
import com.wikiaov.community.tournament.internal.statistics.application.PlayerStatisticsViews.Numbers;
import com.wikiaov.community.tournament.internal.statistics.application.PlayerStatisticsViews.PlayerStatistics;
import com.wikiaov.community.tournament.internal.statistics.domain.PublishedLineup;
import com.wikiaov.community.tournament.internal.statistics.domain.PublishedLineup.LineupSide;
import com.wikiaov.community.tournament.internal.statistics.domain.PublishedLineup.Seat;
import java.time.Instant;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Adds up the published games one player sat in. The games come newest first: a competition keeps the first name met,
 * and of heroes played as often, the one played last comes first. Competitions come by their last match the player
 * played, the latest first; a game whose match has no time counts when it was published.
 */
final class PlayerTally {
    private final UUID player;
    private final HeroRoll heroes;
    private final Tally total = new Tally();
    private final Map<Hero, Tally> byHero = new LinkedHashMap<>();
    private final Map<UUID, Tally> byCompetition = new LinkedHashMap<>();
    private final Map<UUID, @Nullable String> names = new LinkedHashMap<>();
    private final Map<UUID, Instant> lastPlayed = new LinkedHashMap<>();

    private PlayerTally(UUID player, HeroRoll heroes) {
        this.player = player;
        this.heroes = heroes;
    }

    /** {@code newestFirst} are games of published competitions; a game the player does not sit in is passed over. */
    static PlayerStatistics of(UUID player, List<PublishedLineup> newestFirst) {
        var tally = new PlayerTally(player, HeroRoll.of(newestFirst));
        newestFirst.forEach(tally::add);

        return tally.total();
    }

    private void add(PublishedLineup game) {
        for (var side : game.sides()) {
            for (var seat : side.seats()) {
                if (player.equals(seat.playerId())) {
                    add(game, side, seat);
                    return;
                }
            }
        }
    }

    private void add(PublishedLineup game, LineupSide side, Seat seat) {
        var won = game.winner() != null && game.winner() == side.side();

        total.add(won, seat.stats());
        if (HeroRoll.present(seat.hero()) && heroes.hero(seat.hero()) != null) {
            byHero.computeIfAbsent(heroes.hero(seat.hero()), first -> new Tally()).add(won, seat.stats());
        }
        if (game.competitionId() != null) {
            names.putIfAbsent(game.competitionId(), game.competitionName());
            var played = game.playedAt() == null ? game.publishedAt() : game.playedAt();
            lastPlayed.merge(game.competitionId(), played, (kept, other) -> kept.isAfter(other) ? kept : other);
            byCompetition.computeIfAbsent(game.competitionId(), first -> new Tally()).add(won, seat.stats());
        }
    }

    private PlayerStatistics total() {
        var mostPlayed = Comparator.comparingInt((Map.Entry<Hero, Tally> entry) -> entry.getValue().games).reversed();
        var latest = Comparator.comparing((Map.Entry<UUID, Tally> entry) -> lastPlayed.get(entry.getKey())).reversed();

        return new PlayerStatistics(total.numbers(),
                byHero.entrySet().stream().sorted(mostPlayed).map(entry -> {
                    var hero = entry.getKey();
                    return new HeroNumbers(hero.id(), hero.code(), hero.name(), hero.iconUrl(),
                            entry.getValue().numbers());
                }).toList(),
                byCompetition.entrySet().stream().sorted(latest).map(entry -> new CompetitionNumbers(entry.getKey(),
                        names.get(entry.getKey()), entry.getValue().numbers())).toList(),
                null);
    }

    private static final class Tally {
        private int games;
        private int wins;
        private int scored;
        private int kills;
        private int deaths;
        private int assists;
        private int dealtGames;
        private long damageDealt;
        private int takenGames;
        private long damageTaken;

        private void add(boolean won, @Nullable PlayerStats stats) {
            games++;
            if (won) {
                wins++;
            }
            if (stats == null) {
                return;
            }

            if (stats.kills() != null && stats.deaths() != null && stats.assists() != null) {
                scored++;
                kills += stats.kills();
                deaths += stats.deaths();
                assists += stats.assists();
            }
            if (stats.damageDealt() != null) {
                dealtGames++;
                damageDealt += stats.damageDealt();
            }
            if (stats.damageTaken() != null) {
                takenGames++;
                damageTaken += stats.damageTaken();
            }
        }

        private Numbers numbers() {
            return new Numbers(games, wins, scored, kills, deaths, assists, dealtGames, damageDealt, takenGames,
                    damageTaken);
        }
    }
}
