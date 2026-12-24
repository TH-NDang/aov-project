package com.wikiaov.community.tournament.internal.web;

import java.time.Duration;
import java.util.function.Supplier;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.context.request.WebRequest;

/** Public answers a browser keeps, most of them for a few minutes, and then asks for again by their tag. */
final class TaggedAnswers {
    private static final CacheControl CACHE = CacheControl.maxAge(Duration.ofMinutes(5)).cachePublic();
    /** Kept, but never shown before its tag was asked for again. */
    private static final CacheControl LIVE = CacheControl.noCache().cachePublic();

    private TaggedAnswers() {
    }

    /** The answer named by {@code tag}, or that it has not changed when the browser still holds it. */
    static <T> ResponseEntity<T> answer(WebRequest web, String tag, Supplier<T> answer) {
        return answer(web, tag, answer, CACHE);
    }

    /** The same for an answer that follows a match being played, where minutes are too long to wait. */
    static <T> ResponseEntity<T> live(WebRequest web, String tag, Supplier<T> answer) {
        return answer(web, tag, answer, LIVE);
    }

    private static <T> ResponseEntity<T> answer(WebRequest web, String tag, Supplier<T> answer, CacheControl cache) {
        var quoted = "\"" + tag + "\"";
        if (web.checkNotModified(quoted)) {
            return ResponseEntity.status(HttpStatus.NOT_MODIFIED).eTag(quoted).cacheControl(cache).build();
        }

        return ResponseEntity.ok().eTag(quoted).cacheControl(cache).body(answer.get());
    }
}
