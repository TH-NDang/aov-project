package com.wikiaov.hero.internal.reference.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.wikiaov.hero.internal.application.response.HeroNamesView.Entry;
import com.wikiaov.hero.internal.application.response.HeroNamesView.Name;
import com.wikiaov.hero.internal.reference.persistence.HeroReferenceRepository;
import com.wikiaov.patch.GameplayContext;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.patch.PatchVariantReference;
import com.wikiaov.terminology.AdminReferenceProvider.Row;
import com.wikiaov.terminology.CatalogNameOverlays;
import com.wikiaov.terminology.CatalogNameOverlays.StoredName;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class HeroNamesTest {
    private static final Instant AT = Instant.parse("2026-12-25T00:00:00Z");

    private final HeroReferenceRepository references = mock(HeroReferenceRepository.class);
    private final CatalogNameOverlays stored = mock(CatalogNameOverlays.class);
    private final GameplayContexts contexts = mock(GameplayContexts.class);
    private final HeroNames names = new HeroNames(references, stored, contexts, Clock.fixed(AT, ZoneOffset.UTC));

    @Test
    void listsTheProfileNamesThenTheOtherMarketsAndKeepsTheProfilesOwnName() {
        UUID kaine = UUID.randomUUID();
        UUID airi = UUID.randomUUID();
        publish(row(kaine, "en-US", "Kaine"), row(kaine, "vi-VN", "Kaine"), row(airi, "vi-VN", "Airi"));
        when(stored.storedNames("hero")).thenReturn(Map.of(
                kaine, List.of(new StoredName("vi-VN", "Batman", List.of("Batman")),
                        new StoredName("zh-TW", "凱恩", List.of()), new StoredName("th-TH", "Kaine", List.of())),
                UUID.randomUUID(), List.of(new StoredName("zh-TW", "未知", List.of()))));

        var view = names.published("VN");

        assertThat(view.region()).isEqualTo("VN");
        assertThat(view.heroes()).containsExactly(
                new Entry(kaine, List.of(new Name("vi-VN", "Kaine", List.of("Batman")),
                        new Name("en-US", "Kaine", List.of()), new Name("th-TH", "Kaine", List.of()),
                        new Name("zh-TW", "凱恩", List.of()))),
                new Entry(airi, List.of(new Name("vi-VN", "Airi", List.of()))));
    }

    private void publish(Row... rows) {
        UUID rulesetId = UUID.randomUUID();
        UUID patchId = UUID.randomUUID();
        var context = new GameplayContext(UUID.randomUUID(), "VN", rulesetId, "standard", UUID.randomUUID(), "test",
                patchId, 1, AT);
        when(contexts.resolve("VN", AT)).thenReturn(context);
        when(contexts.rulesetVariants(rulesetId)).thenReturn(
                List.of(new PatchVariantReference(patchId, context.patchId(), rulesetId, null, 1, true)));
        when(references.published(context, Map.of(patchId, 1L), AT)).thenReturn(List.of(rows));
    }

    private static Row row(UUID heroId, String locale, String name) {
        return new Row(heroId, UUID.randomUUID(), null, locale, name, null);
    }
}
