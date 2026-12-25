package com.wikiaov.community.tournament.internal.tiers.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.TournamentTier;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.DraftRule;
import com.wikiaov.community.tournament.internal.tiers.domain.EventRole;
import com.wikiaov.community.tournament.internal.tiers.domain.TierCriterion;
import com.wikiaov.community.tournament.internal.tiers.domain.TierMethod;
import com.wikiaov.community.tournament.internal.tiers.domain.TierRules;
import com.wikiaov.community.tournament.internal.tiers.persistence.TierRuleRecord;
import com.wikiaov.community.tournament.internal.tiers.persistence.TierRuleRepository;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class TierRuleBookTest {
    private static final Instant BEFORE = Instant.parse("2026-12-24T14:42:21Z");
    private static final Instant NOW = Instant.parse("2027-08-01T00:00:00Z");

    private final TierRuleRepository repository = mock(TierRuleRepository.class);
    private final TierRuleBook book = new TierRuleBook(repository);

    @Test
    void aMeasureThatMovedIsANewLineAndTheOldOneStays() {
        var last = new TierRuleRecord(TierMethod.POINTS, rules(500_000, UUID.randomUUID()), 90, BEFORE);
        when(repository.newestFirst()).thenReturn(List.of(last));

        book.keep(rules(800_000, UUID.randomUUID()), 12, NOW);

        var added = ArgumentCaptor.forClass(TierRuleRecord.class);
        verify(repository).save(added.capture());
        assertThat(added.getValue().getRules().usual().prizeUsd()).isEqualTo(800_000);
        assertThat(added.getValue().getMoved()).isEqualTo(12);
        assertThat(added.getValue().getAppliedAt()).isEqualTo(NOW);
        assertThat(last.getRules().usual().prizeUsd()).isEqualTo(500_000);
    }

    @Test
    void theSameMeasureReadFromOtherEventsStaysOnItsLine() {
        var last = new TierRuleRecord(TierMethod.POINTS, rules(500_000, UUID.randomUUID()), 90, BEFORE);
        when(repository.newestFirst()).thenReturn(List.of(last));
        var next = rules(500_000, UUID.randomUUID());

        book.keep(next, 3, NOW);

        verify(repository, never()).save(any());
        assertThat(last.getRules()).isEqualTo(next);
        assertThat(last.getAppliedAt()).isEqualTo(BEFORE);
        assertThat(last.getMoved()).isEqualTo(90);
    }

    private static TierRules rules(long prize, UUID event) {
        return new TierRules(Map.of(TierCriterion.PRIZE, 20), Map.of(EventRole.INTERNATIONAL, 30),
                Map.of(TournamentTier.S, 85), new TierRules.Measure(3, 3, 12, 0.4, 0.5, 2, 0.01, 0.6),
                new TierRules.Usual(prize, DraftRule.GLOBAL, 4), List.of(event));
    }
}
