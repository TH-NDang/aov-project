package com.wikiaov.community.community.internal.library.infrastructure;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.wikiaov.community.community.internal.library.application.LibrarySync;
import com.wikiaov.community.community.internal.library.application.LibraryViews.RetagResult;
import com.wikiaov.community.community.internal.library.application.MatchLinking;
import com.wikiaov.community.community.internal.library.application.TitleRereading;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class LibraryWorkerTest {
    private final LibrarySync sync = mock(LibrarySync.class);
    private final TitleRereading rereading = mock(TitleRereading.class);
    private final MatchLinking linking = mock(MatchLinking.class);
    private final LibraryWorker worker = new LibraryWorker(sync, rereading, linking);

    @Test
    void theFirstRunReadsTheStoredTitlesAgainOnce() {
        when(rereading.run()).thenReturn(Optional.of(new RetagResult(3, 1)));
        when(sync.runAll()).thenReturn(List.of());

        worker.read();
        worker.read();

        verify(rereading, times(1)).run();
        verify(sync, times(2)).runAll();
    }

    @Test
    void titlesAreReadAgainOnALaterRunWhenTheWikiCouldNotBeRead() {
        when(rereading.run()).thenReturn(Optional.empty(), Optional.of(new RetagResult(3, 0)));
        when(sync.runAll()).thenReturn(List.of());

        worker.read();
        worker.read();
        worker.read();

        verify(rereading, times(2)).run();
    }

    @Test
    void videosAreLinkedToMatchesAfterEachReadingAlsoWhenYouTubeFailed() {
        when(rereading.run()).thenReturn(Optional.of(new RetagResult(0, 0)));
        when(sync.runAll()).thenThrow(new IllegalStateException("YouTube is away")).thenReturn(List.of());

        worker.read();
        worker.read();

        verify(linking, times(2)).run();
    }
}
