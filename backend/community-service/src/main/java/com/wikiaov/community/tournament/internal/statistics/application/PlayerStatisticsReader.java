package com.wikiaov.community.tournament.internal.statistics.application;

import com.wikiaov.community.tournament.internal.planning.persistence.CompetitionPlanRepository;
import com.wikiaov.community.tournament.internal.statistics.application.PlayerStatisticsViews.Peers;
import com.wikiaov.community.tournament.internal.statistics.application.PlayerStatisticsViews.PlayerStatistics;
import com.wikiaov.community.tournament.internal.statistics.domain.PublishedLineup;
import com.wikiaov.community.tournament.internal.statistics.persistence.PublishedLineups;
import com.wikiaov.community.tournament.internal.statistics.persistence.PublishedScores;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.DigestUtils;

/**
 * What the published games of published competitions tell about one player, in every competition. Reading them opens the
 * snapshot of every game the player sat in, so the last reading of each player is kept until a game or a competition is
 * published or withdrawn anywhere, which two queries that open none of them tell on each request. The averages of all
 * players, which each player is set against, open every snapshot there is, so they are read once for as long.
 */
@Service
public class PlayerStatisticsReader {
    /** How many players keep their last reading; the one asked for longest ago makes room. */
    static final int MAX_READINGS = 256;

    private final CompetitionPlanRepository plans;
    private final PublishedLineups games;
    private final PublishedScores scores;
    private final TransactionTemplate reads;
    private final Map<UUID, Reading> readings = Collections.synchronizedMap(new RecentReadings());
    private final Object fieldReading = new Object();
    private volatile @Nullable Field field;

    public PlayerStatisticsReader(CompetitionPlanRepository plans, PublishedLineups games,
            PublishedScores scores, PlatformTransactionManager transactions) {
        this.plans = plans;
        this.games = games;
        this.scores = scores;
        this.reads = new TransactionTemplate(transactions);
        this.reads.setReadOnly(true);
    }

    /** The same revision means the same games, published at the same moments, and the same standing among the peers. */
    public record Counted(
            String revision,
            PlayerStatistics statistics
    ) {
    }

    public Counted of(UUID playerId) {
        long asked = System.nanoTime();
        // Taken before the games are read: a game published in between is read once more, never missed.
        var publications = publications();
        var kept = readings.get(playerId);
        if (kept != null && kept.publications.equals(publications)) {
            return kept.counted;
        }

        var players = field(publications, asked);
        var counted = Objects.requireNonNull(reads.execute(status -> count(playerId, players)));
        readings.put(playerId, new Reading(publications, counted));
        return counted;
    }

    private String publications() {
        return Objects.requireNonNull(
                reads.execute(status -> games.publications() + "|" + plans.publications()));
    }

    private Counted count(UUID playerId, LaneField players) {
        var seated = games.ofPlayer(playerId);
        var competitions = seated.stream().map(PublishedLineup::competitionId).filter(Objects::nonNull)
                .collect(Collectors.toSet());
        var published = competitions.isEmpty()
                ? new HashSet<UUID>()
                : new HashSet<>(plans.publishedAmong(competitions));
        var counted = seated.stream()
                .filter(game -> game.competitionId() != null && published.contains(game.competitionId())).toList();

        var peers = players.peersOf(playerId);

        return new Counted(revision(counted, peers), PlayerTally.of(playerId, counted).among(peers));
    }

    /**
     * Requests that arrive during a reading wait, without a connection of their own. One that began after a request
     * arrived holds everything published before it, so those who waited together read the averages once more, not once
     * each, however many players are asked for.
     */
    private LaneField field(String publications, long asked) {
        var kept = field;
        if (kept != null && kept.publications.equals(publications)) {
            return kept.players;
        }

        synchronized (fieldReading) {
            kept = field;
            if (kept == null || !kept.publications.equals(publications) && kept.begun - asked < 0) {
                kept = readField();
                field = kept;
            }
            return kept.players;
        }
    }

    private Field readField() {
        long begun = System.nanoTime();
        var publications = publications();

        return new Field(begun, publications,
                Objects.requireNonNull(reads.execute(status -> LaneField.of(scores.all()))));
    }

    private static String revision(List<PublishedLineup> games, @Nullable Peers peers) {
        var published = games.stream().map(game -> game.id() + "@" + game.publishedAt())
                .collect(Collectors.joining(","));

        return DigestUtils.md5DigestAsHex((published + "|" + peers).getBytes(StandardCharsets.UTF_8));
    }

    private record Reading(
            String publications,
            Counted counted
    ) {
    }

    private record Field(
            long begun,
            String publications,
            LaneField players
    ) {
    }

    private static final class RecentReadings extends LinkedHashMap<UUID, Reading> {
        private RecentReadings() {
            super(16, 0.75f, true);
        }

        @Override
        protected boolean removeEldestEntry(Map.Entry<UUID, Reading> eldest) {
            return size() > MAX_READINGS;
        }
    }
}
