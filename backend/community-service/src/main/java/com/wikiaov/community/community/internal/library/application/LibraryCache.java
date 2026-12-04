package com.wikiaov.community.community.internal.library.application;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.wikiaov.community.community.internal.library.application.LibraryViews.LibraryChannel;
import com.wikiaov.community.community.internal.library.application.LibraryViews.Overview;
import java.time.Duration;
import java.util.Map;
import java.util.UUID;
import java.util.function.Supplier;

/**
 * Answers the Wiki asks for most, kept a short while in memory: the start of the library and the channels its videos
 * name. Reading new videos or an editor's change drops them.
 */
class LibraryCache {
    private static final String KEY = "library";
    private final Cache<String, Overview> overview;
    private final Cache<String, Map<UUID, LibraryChannel>> channels;

    LibraryCache(Duration lifetime) {
        overview = Caffeine.newBuilder().expireAfterWrite(lifetime).maximumSize(1).build();
        channels = Caffeine.newBuilder().expireAfterWrite(lifetime).maximumSize(1).build();
    }

    Overview overview(Supplier<Overview> load) {
        return overview.get(KEY, ignored -> load.get());
    }

    Map<UUID, LibraryChannel> channels(Supplier<Map<UUID, LibraryChannel>> load) {
        return channels.get(KEY, ignored -> load.get());
    }

    void changed() {
        overview.invalidateAll();
        channels.invalidateAll();
    }
}
