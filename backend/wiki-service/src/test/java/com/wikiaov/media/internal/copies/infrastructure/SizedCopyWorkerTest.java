package com.wikiaov.media.internal.copies.infrastructure;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.wikiaov.media.internal.copies.application.MakeSizedCopies;
import com.wikiaov.media.internal.copies.application.SizedCopyProperties;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class SizedCopyWorkerTest {

    private final MakeSizedCopies copies = mock(MakeSizedCopies.class);

    private SizedCopyWorker worker(boolean enabled) {
        return new SizedCopyWorker(copies, new SizedCopyProperties(enabled, List.of(128, 256), 0.82f, 20,
                Duration.ZERO, Duration.ofMinutes(30), 5));
    }

    @Test
    void aRequestMakesEveryWaitingVersionBatchAfterBatchUntilNoneIsLeft() {
        UUID first = UUID.randomUUID();
        UUID second = UUID.randomUUID();
        when(copies.waiting()).thenReturn(List.of(first), List.of(second), List.of());
        SizedCopyWorker worker = worker(true);

        worker.requestSoon();

        verify(copies, timeout(5_000)).make(second);
        verify(copies).make(first);
        worker.stop();
    }

    @Test
    void aWorkerTurnedOffMakesNothing() {
        worker(false).requestSoon();

        verifyNoInteractions(copies);
    }
}
