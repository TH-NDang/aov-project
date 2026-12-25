package com.wikiaov.community.tournament.internal.forecasts.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.wikiaov.community.tournament.internal.forecasts.domain.ForecastGame;
import com.wikiaov.community.tournament.internal.forecasts.persistence.PublishedMatches;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class PublishedArchiveTest {
    private static final UUID FIRST = UUID.randomUUID();
    private static final UUID SECOND = UUID.randomUUID();

    private final PublishedMatches matches = mock(PublishedMatches.class);
    private final PublishedArchive archive = new PublishedArchive(matches);

    @BeforeEach
    void published() {
        when(matches.competitionVersions()).thenReturn(Map.of());
        when(matches.games(any())).thenAnswer(call -> call.<Collection<UUID>>getArgument(0).stream()
                .map(PublishedArchiveTest::game).toList());
        when(matches.gameVersions()).thenReturn(Map.of(FIRST, "1", SECOND, "1"));
        archive.renew();
        clearInvocations(matches);
    }

    @Test
    void onlyWhatWasPublishedSinceIsOpenedAgain() {
        when(matches.gameVersions()).thenReturn(Map.of(FIRST, "1", SECOND, "2"));
        archive.renew();

        verify(matches).games(List.of(SECOND));
        verify(matches, never()).competitions(any());
        assertThat(archive.games()).extracting(ForecastGame::id).containsExactlyInAnyOrder(FIRST, SECOND);
    }

    @Test
    void aWithdrawnGameIsForgotten() {
        when(matches.gameVersions()).thenReturn(Map.of(FIRST, "1"));
        archive.renew();

        verify(matches, never()).games(any());
        assertThat(archive.games()).extracting(ForecastGame::id).containsExactly(FIRST);
    }

    @Test
    void aReadingThatFailsIsDoneAgain() {
        when(matches.gameVersions()).thenReturn(Map.of(FIRST, "2", SECOND, "1"));
        when(matches.games(List.of(FIRST))).thenThrow(new IllegalStateException("gone"))
                .thenReturn(List.of(game(FIRST)));

        assertThatThrownBy(archive::renew).isInstanceOf(IllegalStateException.class);
        archive.renew();

        assertThat(archive.games()).extracting(ForecastGame::id).containsExactlyInAnyOrder(FIRST, SECOND);
    }

    private static ForecastGame game(UUID id) {
        return new ForecastGame(id, UUID.randomUUID(), 1, null, List.of());
    }
}
