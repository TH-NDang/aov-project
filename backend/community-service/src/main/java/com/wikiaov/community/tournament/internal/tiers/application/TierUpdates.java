package com.wikiaov.community.tournament.internal.tiers.application;

import com.wikiaov.community.currency.DailyRates;
import com.wikiaov.community.tournament.internal.domain.VideoLinks;
import com.wikiaov.community.tournament.internal.tiers.domain.PrizeMoney;
import com.wikiaov.community.tournament.internal.tiers.domain.RatedEvent;
import com.wikiaov.community.tournament.internal.tiers.domain.RecordedGames;
import com.wikiaov.community.tournament.internal.tiers.domain.TierScore;
import com.wikiaov.community.tournament.internal.tiers.domain.TierScoring;
import com.wikiaov.community.tournament.internal.tiers.persistence.PublishedEvents;
import com.wikiaov.community.tournament.internal.tiers.persistence.TierAssessmentRecord;
import com.wikiaov.community.tournament.internal.tiers.persistence.TierAssessmentRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Keeps the tier of every published tournament at what its points say (ADR-078). The points are worked out again when
 * a tournament or a game is published or withdrawn, and once a day, since years and exchange rates move too.
 */
@Service
public class TierUpdates {
    private final PublishedEvents events;
    private final TierAssessmentRepository assessments;
    private final TierRuleBook rules;
    private final DailyRates rates;
    private final TransactionTemplate transactions;
    private volatile @Nullable String assessed;

    public TierUpdates(PublishedEvents events, TierAssessmentRepository assessments, TierRuleBook rules,
            DailyRates rates, PlatformTransactionManager transactions) {
        this.events = events;
        this.assessments = assessments;
        this.rules = rules;
        this.rates = rates;
        this.transactions = new TransactionTemplate(transactions);
    }

    /** Works the points out again when something they come from changed; answers how many published tiers moved. */
    public synchronized int run() {
        var today = LocalDate.now(ZoneOffset.UTC);
        // Taken before the reading: what is published in between is read again, never missed.
        var state = today + "|" + transactions.execute(status -> events.revision());
        var result = state.equals(assessed) ? null : result(today);

        int moved = Objects.requireNonNull(transactions.execute(status -> {
            var now = Instant.now();
            if (result != null) {
                store(result.scores(), now);
            }
            // Also without new points: a save that was under way while the tiers were written is put right here.
            assessments.writeTiers();
            int published = assessments.publishTiers(now);
            if (result != null) {
                rules.keep(result.rules(), published, now);
            }
            return published;
        }));
        assessed = state;
        return moved;
    }

    private TierScoring.Result result(LocalDate today) {
        return Objects.requireNonNull(transactions.execute(status -> {
            var published = events.all();
            var games = new RecordedGames(gameVideos(published), events.bans());

            return TierScoring.of(published, games, rates.unitsPerUsd(PrizeMoney.rateDays(published)), today);
        }));
    }

    /** The games that have a video of their own, in the matches without one of the whole match. */
    private Map<UUID, Integer> gameVideos(List<RatedEvent> published) {
        var unseen = published.stream().flatMap(event -> event.matchesWithoutVideo().stream()).toList();
        var videos = new HashMap<UUID, Integer>();
        events.gameVideos(unseen).forEach((match, links) -> videos.put(match,
                (int) links.stream().filter(VideoLinks::playable).count()));

        return videos;
    }

    private void store(Map<UUID, TierScore> scores, Instant now) {
        var known = assessments.findAll().stream()
                .collect(Collectors.toMap(TierAssessmentRecord::getId, Function.identity()));
        assessments.deleteAll(known.values().stream().filter(row -> !scores.containsKey(row.getId())).toList());

        scores.forEach((id, score) -> {
            var row = known.get(id);
            if (row == null) {
                assessments.save(new TierAssessmentRecord(id, score, now));
            } else {
                row.assess(score, now);
            }
        });
    }
}
