package com.wikiaov.query.internal.application;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.platform.PublicSlugSource;
import com.wikiaov.platform.PublicSlugs;
import com.wikiaov.platform.ReadModelCache;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Supplier;
import org.junit.jupiter.api.Test;

class SlugIndexQueriesTest {
    private final RecordingCache cache = new RecordingCache();

    @Test
    void joinsTheEntriesOfEverySourceSortedByKindThenCode() {
        var wukong = entry(PublicSlugs.HERO, "wukong");
        var airi = entry(PublicSlugs.HERO, "airi");
        var sword = entry(PublicSlugs.ITEM, "sword");
        var term = new PublicSlugs.Entry(PublicSlugs.TERM, null, "cooldown", Map.of("vi-VN", "hoi-chieu"), Map.of(),
                List.of());
        PublicSlugSource heroes = () -> List.of(wukong, airi);
        PublicSlugSource others = () -> List.of(term, sword);

        var index = new SlugIndexQueries(List.of(heroes, others), cache).index();

        assertThat(index.entries()).containsExactly(airi, wukong, sword, term);
    }

    @Test
    void readsThroughThePublicCatalogCacheUnderOneKey() {
        PublicSlugSource heroes = () -> List.of(entry(PublicSlugs.HERO, "wukong"));

        new SlugIndexQueries(List.of(heroes), cache).index();

        assertThat(cache.keys).containsExactly(ReadModelCache.Area.PUBLIC_CATALOGS + "/slugs");
    }

    @Test
    void anEmptyCatalogGivesAnEmptyIndex() {
        PublicSlugSource none = () -> List.of();

        assertThat(new SlugIndexQueries(List.of(none), cache).index().entries()).isEmpty();
    }

    private static PublicSlugs.Entry entry(String kind, String code) {
        return new PublicSlugs.Entry(kind, UUID.randomUUID(), code, Map.of("en-US", code), Map.of(), List.of());
    }

    private static final class RecordingCache implements ReadModelCache {
        private final List<String> keys = new ArrayList<>();

        @Override
        public <T> T read(Area area, String context, Class<T> type, Supplier<T> loader) {
            keys.add(area + "/" + context);
            return loader.get();
        }
    }
}
