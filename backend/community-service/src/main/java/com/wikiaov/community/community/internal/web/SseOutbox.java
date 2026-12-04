package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.livechat.application.ChatHub;
import com.wikiaov.community.community.internal.livechat.application.ChatHub.ChatEvent;
import java.io.IOException;
import java.util.Locale;
import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.http.MediaType;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * Hands a room's events to one viewer's stream (ADR-046). Events wait in a queue that a virtual thread empties in
 * order, so a slow connection holds up nobody else; a viewer who falls too far behind is let go and reconnects.
 */
final class SseOutbox implements ChatHub.Listener {
    /** Events a viewer may be behind before the stream is closed. */
    static final int MAX_WAITING = 500;
    private final SseEmitter emitter;
    private final Queue<ChatEvent> waiting = new ConcurrentLinkedQueue<>();
    private final AtomicInteger size = new AtomicInteger();
    private final AtomicBoolean draining = new AtomicBoolean();
    private final AtomicBoolean closed = new AtomicBoolean();
    private volatile Runnable onClose = () -> {
    };

    SseOutbox(SseEmitter emitter) {
        this.emitter = emitter;
    }

    void onClose(Runnable action) {
        this.onClose = action;
        if (closed.get()) {
            action.run();
        }
    }

    @Override
    public void deliver(ChatEvent event) {
        if (closed.get()) {
            return;
        }
        if (size.incrementAndGet() > MAX_WAITING) {
            close();
            return;
        }
        waiting.add(event);
        if (draining.compareAndSet(false, true)) {
            Thread.ofVirtual().name("live-chat-out").start(this::drain);
        }
    }

    private void drain() {
        while (true) {
            ChatEvent event;
            while ((event = waiting.poll()) != null) {
                size.decrementAndGet();
                if (!send(event)) {
                    close();
                    return;
                }
            }
            draining.set(false);
            // An event that came in after the queue was found empty, and before the flag dropped, is sent now.
            if (waiting.isEmpty() || !draining.compareAndSet(false, true)) {
                return;
            }
        }
    }

    private boolean send(ChatEvent event) {
        try {
            if (event instanceof ChatHub.Ping) {
                emitter.send(SseEmitter.event().comment("ping"));
            } else {
                emitter.send(SseEmitter.event().name(name(event)).data(event, MediaType.APPLICATION_JSON));
            }
            return true;
        } catch (IOException | IllegalStateException gone) {
            return false;
        }
    }

    static String name(ChatEvent event) {
        return event.getClass().getSimpleName().toLowerCase(Locale.ROOT);
    }

    private void close() {
        if (closed.compareAndSet(false, true)) {
            waiting.clear();
            onClose.run();
            try {
                emitter.complete();
            } catch (IllegalStateException alreadyDone) {
                // The connection ended first.
            }
        }
    }
}
