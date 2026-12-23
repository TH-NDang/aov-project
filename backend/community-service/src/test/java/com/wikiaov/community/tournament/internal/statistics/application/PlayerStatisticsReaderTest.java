package com.wikiaov.community.tournament.internal.statistics.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.wikiaov.community.tournament.internal.planning.persistence.CompetitionPlanRepository;
import com.wikiaov.community.tournament.internal.statistics.persistence.PublishedLineups;
import com.wikiaov.community.tournament.internal.statistics.persistence.PublishedScores;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.PlatformTransactionManager;

class PlayerStatisticsReaderTest {
    private static final int WAITING = 8;

    private final CompetitionPlanRepository plans = mock(CompetitionPlanRepository.class);
    private final PublishedLineups games = mock(PublishedLineups.class);
    private final PublishedScores scores = mock(PublishedScores.class);
    private final PlayerStatisticsReader statistics = new PlayerStatisticsReader(plans, games, scores,
            mock(PlatformTransactionManager.class));

    @BeforeEach
    void published() {
        when(plans.publications()).thenReturn("plans");
        when(games.publications()).thenReturn("first");
        when(games.ofPlayer(any())).thenReturn(List.of());
        when(scores.all()).thenReturn(List.of());
    }

    @Test
    void theAveragesOfAllPlayersAreReadOnceUntilSomethingIsPublished() {
        statistics.of(UUID.randomUUID());
        statistics.of(UUID.randomUUID());
        verify(scores, times(1)).all();

        when(games.publications()).thenReturn("second");
        statistics.of(UUID.randomUUID());
        statistics.of(UUID.randomUUID());

        verify(scores, times(2)).all();
    }

    @Test
    void requestsForDifferentPlayersShareOneReadingOfTheAverages() throws Exception {
        // Games are published all the time: every look at the publications finds another one.
        var publications = new AtomicInteger();
        when(games.publications()).thenAnswer(call -> "publication " + publications.incrementAndGet());
        var reading = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        var readings = new AtomicInteger();
        when(scores.all()).thenAnswer(call -> {
            if (readings.incrementAndGet() == 1) {
                reading.countDown();
                release.await();
            }
            return List.of();
        });

        try (var requests = Executors.newFixedThreadPool(WAITING + 1)) {
            try {
                var first = requests.submit(() -> statistics.of(UUID.randomUUID()));
                assertThat(reading.await(10, TimeUnit.SECONDS)).isTrue();
                var waiting = IntStream.range(0, WAITING)
                        .mapToObj(number -> requests.submit(() -> statistics.of(UUID.randomUUID()))).toList();
                // Every waiting request has looked at the publications once; the other two are those of the reading.
                await().until(() -> publications.get() == WAITING + 2);
                release.countDown();

                first.get();
                for (var request : waiting) {
                    request.get();
                }
            } finally {
                // Closing the pool waits for the first reading, also when an expectation above did not hold.
                release.countDown();
            }
        }

        assertThat(readings).hasValue(2);
    }
}
