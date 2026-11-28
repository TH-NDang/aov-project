package com.wikiaov.query.internal.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.wikiaov.patch.GameplayContext;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.platform.PublicSlugSource;
import com.wikiaov.platform.PublicSlugs;
import com.wikiaov.platform.ReadModelCache;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Supplier;
import org.junit.jupiter.api.Test;

class SlugIndexQueriesTest {
    private static final Instant NOW = Instant.parse("2026-11-28T12:00:00Z");
    private static final UUID RULESET = UUID.fromString("00000000-0000-0000-0000-0000000000a1");

    private final RecordingCache cache = new RecordingCache();
    private final GameplayContexts contexts = mock(GameplayContexts.class);

    @Test
    void joinsTheEntriesOfEverySourceSortedByKindThenCode() {
        var wukong = entry(PublicSlugs.HERO, "wukong");
        var airi = entry(PublicSlugs.HERO, "airi");
        var sword = entry(PublicSlugs.ITEM, "sword");
        var term = new PublicSlugs.Entry(PublicSlugs.TERM, null, "cooldown", Map.of("vi-VN", "hoi-chieu"), Map.of(),
                List.of());
        PublicSlugSource heroes = () -> List.of(wukong, airi);
        PublicSlugSource others = () -> List.of(term, sword);

        var index = queries(heroes, others).index();

        assertThat(index.entries()).containsExactly(airi, wukong, sword, term);
    }

    @Test
    void readsThroughThePublicCatalogCacheUnderAKeyThatNamesThePatchInEffect() {
        PublicSlugSource heroes = () -> List.of(entry(PublicSlugs.HERO, "wukong"));
        UUID current = UUID.fromString("00000000-0000-0000-0000-0000000000b1");
        open(current);

        queries(heroes).index();

        assertThat(cache.keys).containsExactly(ReadModelCache.Area.PUBLIC_CATALOGS + "/slugs:" + RULESET + ":"
                + current);
    }

    @Test
    void aReleaseThatComesDueIsReadUnderANewKey() {
        PublicSlugSource heroes = () -> List.of(entry(PublicSlugs.HERO, "wukong"));
        var queries = queries(heroes);
        open(UUID.fromString("00000000-0000-0000-0000-0000000000b1"));
        queries.index();

        open(UUID.fromString("00000000-0000-0000-0000-0000000000b2"));
        queries.index();

        assertThat(cache.keys).doesNotHaveDuplicates().hasSize(2);
    }

    @Test
    void anEmptyCatalogGivesAnEmptyIndex() {
        PublicSlugSource none = () -> List.of();

        assertThat(queries(none).index().entries()).isEmpty();
    }

    private SlugIndexQueries queries(PublicSlugSource... sources) {
        return new SlugIndexQueries(List.of(sources), cache, contexts, Clock.fixed(NOW, ZoneOffset.UTC));
    }

    /** Opens one region whose catalog stands at this patch variant of the ruleset. */
    private void open(UUID variant) {
        when(contexts.active(NOW)).thenReturn(List.of(new GameplayContext(UUID.randomUUID(), "VN", RULESET,
                "standard", UUID.randomUUID(), "patch", variant, 1, NOW)));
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
