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
 * What the published games of published competitions tell about one player, in every competition. Finding the games a
 * player sat in opens every snapshot, so the last reading of each player is kept until a game or a competition is
 * published or withdrawn anywhere, which two queries that open none of them tell on each request. The averages of all
 * players, which each player is set against, are read once for as long.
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
    private volatile Field field = new Field("", LaneField.EMPTY);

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
        // Taken before the games are read: a game published in between is read once more, never missed.
        var publications = reads.execute(status -> games.publications() + "|" + plans.publications());
        var kept = readings.get(playerId);
        if (kept != null && kept.publications.equals(publications)) {
            return kept.counted;
        }

        var counted = Objects.requireNonNull(reads.execute(status -> count(playerId, publications)));
        readings.put(playerId, new Reading(publications, counted));
        return counted;
    }

    private Counted count(UUID playerId, String publications) {
        var seated = games.ofPlayer(playerId);
        var competitions = seated.stream().map(PublishedLineup::competitionId).filter(Objects::nonNull)
                .collect(Collectors.toSet());
        var published = competitions.isEmpty()
                ? new HashSet<UUID>()
                : new HashSet<>(plans.publishedAmong(competitions));
        var counted = seated.stream()
                .filter(game -> game.competitionId() != null && published.contains(game.competitionId())).toList();

        var peers = field(publications).peersOf(playerId);

        return new Counted(revision(counted, peers), PlayerTally.of(playerId, counted).among(peers));
    }

    private LaneField field(String publications) {
        var kept = field;
        if (!kept.publications.equals(publications)) {
            kept = new Field(publications, LaneField.of(scores.all()));
            field = kept;
        }

        return kept.players;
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
