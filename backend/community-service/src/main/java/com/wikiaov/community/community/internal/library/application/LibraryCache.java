package com.wikiaov.community.community.internal.library.application;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.wikiaov.community.community.internal.library.application.LibraryViews.LibraryChannel;
import com.wikiaov.community.community.internal.library.application.LibraryViews.LibraryVideo;
import com.wikiaov.community.community.internal.library.application.LibraryViews.Overview;
import com.wikiaov.community.community.internal.library.domain.VideoForm;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Supplier;

/**
 * Answers asked for most, kept a short while in memory: the start of the library, the channels its videos name, and the
 * newest videos the Stream feed is made of. Reading new videos or an editor's change drops them.
 */
class LibraryCache {
    private static final String KEY = "library";
    private final Cache<String, Overview> overview;
    private final Cache<String, Map<UUID, LibraryChannel>> channels;
    private final Cache<VideoForm, List<LibraryVideo>> newest;

    LibraryCache(Duration lifetime) {
        overview = Caffeine.newBuilder().expireAfterWrite(lifetime).maximumSize(1).build();
        channels = Caffeine.newBuilder().expireAfterWrite(lifetime).maximumSize(1).build();
        newest = Caffeine.newBuilder().expireAfterWrite(lifetime).maximumSize(VideoForm.values().length).build();
    }

    Overview overview(Supplier<Overview> load) {
        return overview.get(KEY, ignored -> load.get());
    }

    Map<UUID, LibraryChannel> channels(Supplier<Map<UUID, LibraryChannel>> load) {
        return channels.get(KEY, ignored -> load.get());
    }

    List<LibraryVideo> newest(VideoForm form, Supplier<List<LibraryVideo>> load) {
        return newest.get(form, ignored -> load.get());
    }

    void changed() {
        overview.invalidateAll();
        channels.invalidateAll();
        newest.invalidateAll();
    }
}
