package com.wikiaov.media.internal.copies.infrastructure;

import com.wikiaov.media.internal.copies.application.MakeSizedCopies;
import com.wikiaov.media.internal.copies.application.SizedCopyProperties;
import com.wikiaov.media.internal.copies.application.port.SizedCopyRequests;
import jakarta.annotation.PreDestroy;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

/**
 * Makes the copies of stored pictures on one thread of its own (ADR-055): right after a version is stored, and every
 * minute for whatever is still waiting, which is how the versions stored before the copies existed get theirs. One
 * picture at a time with a short rest in between, so the memory a picture takes is bounded and readers keep the
 * processor. A request that comes while the worker runs makes it look again before it stops.
 */
@Configuration
@EnableScheduling
public class SizedCopyWorker implements SizedCopyRequests {

    private static final Logger log = LoggerFactory.getLogger(SizedCopyWorker.class);

    private final MakeSizedCopies copies;
    private final SizedCopyProperties properties;
    private final ExecutorService executor = Executors
            .newSingleThreadExecutor(Thread.ofVirtual().name("media-copies").factory());
    private final AtomicBoolean running = new AtomicBoolean();
    private final AtomicBoolean requested = new AtomicBoolean();

    public SizedCopyWorker(MakeSizedCopies copies, SizedCopyProperties properties) {
        this.copies = copies;
        this.properties = properties;
    }

    @Scheduled(fixedDelayString = "${wiki.media.copies.tick-ms:60000}", initialDelayString = "${wiki.media.copies.initial-delay-ms:60000}")
    public void tick() {
        requestSoon();
    }

    @Override
    public void requestSoon() {
        if (!properties.enabled()) {
            return;
        }

        requested.set(true);
        if (running.compareAndSet(false, true)) {
            try {
                executor.execute(this::drain);
            } catch (RuntimeException rejected) {
                running.set(false);
            }
        }
    }

    private void drain() {
        try {
            while (requested.getAndSet(false)) {
                for (List<UUID> batch = copies.waiting(); !batch.isEmpty(); batch = copies.waiting()) {
                    for (UUID versionId : batch) {
                        copies.make(versionId);
                        rest();
                    }
                }
            }
        } catch (InterruptedException stopping) {
            Thread.currentThread().interrupt();
        } catch (RuntimeException failure) {
            log.error("Making the sized copies of media stopped; the next tick starts again", failure);
        } finally {
            running.set(false);
        }
    }

    private void rest() throws InterruptedException {
        if (!properties.pause().isZero()) {
            Thread.sleep(properties.pause());
        }
    }

    @PreDestroy
    void stop() {
        executor.shutdownNow();
    }
}
