package com.wikiaov.query.internal.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.wikiaov.hero.HeroChangeQueries;
import com.wikiaov.item.ItemShopQueries;
import com.wikiaov.item.ItemShopQueries.ShopPlace;
import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.media.MediaAssetState;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.patch.PatchCatalog;
import com.wikiaov.patch.PublishedPatch;
import com.wikiaov.platform.CatalogChangeProvider;
import com.wikiaov.platform.CatalogChanges;
import com.wikiaov.spell.SpellChangeQueries;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class PatchPagesTest {
    private final UUID ruleset = UUID.randomUUID();
    private final UUID variant = UUID.randomUUID();
    private final PatchCatalog patches = mock(PatchCatalog.class);
    private final CatalogChangeProvider items = mock(CatalogChangeProvider.class);
    private final MediaAssets media = mock(MediaAssets.class);
    private final ItemShopQueries shop = mock(ItemShopQueries.class);

    private PatchPages pages() {
        when(items.domain()).thenReturn("ITEM");
        return new PatchPages(patches, mock(HeroChangeQueries.class), mock(SpellChangeQueries.class), List.of(items),
                media, shop);
    }

    @Test
    void anEntryOnTheTestServerCarriesItsIconOnlyWhenTheIconIsUsable() {
        var ready = asset(MediaAssetState.ACTIVE);
        var blocked = asset(MediaAssetState.BLOCKED);
        onTestServer();
        when(items.changes(ruleset, variant, "vi-VN")).thenReturn(List.of(entry("feather", ready.assetId()),
                entry("blocked", blocked.assetId()), entry("plain", null)));
        when(media.findAll(any())).thenReturn(Map.of(ready.assetId(), ready, blocked.assetId(), blocked));

        var rows = pages().testServerChanges(variant, "VN", "vi-VN", "ITEM", 0, 50).items();

        assertThat(rows).hasSize(3);
        assertThat(subject(rows.get(0))).extracting("icon").isEqualTo(ready);
        assertThat(subject(rows.get(1)).containsKey("icon")).isFalse();
        assertThat(subject(rows.get(2)).containsKey("icon")).isFalse();
    }

    @Test
    void anItemOnTheTestServerSaysWhereTheShopSellsIt() {
        var feather = entry("feather", null);
        var place = new ShopPlace("cong", 4, 0, null);
        onTestServer();
        when(items.changes(ruleset, variant, "vi-VN")).thenReturn(List.of(feather, entry("unplaced", null)));
        when(shop.ofPatch(ruleset, variant)).thenReturn(Map.of(feather.ownerId(), List.of(place)));

        var rows = pages().testServerChanges(variant, "VN", "vi-VN", "ITEM", 0, 50).items();

        assertThat(subject(rows.get(0))).extracting("shopPositions").isEqualTo(List.of(place));
        assertThat(subject(rows.get(1)).containsKey("shopPositions")).isFalse();
    }

    private void onTestServer() {
        when(patches.testServerPatch(variant, "VN", "vi-VN")).thenReturn(new PublishedPatch(UUID.randomUUID(), "next",
                1, null, "VN", "vi-VN", variant, ruleset, null, List.of(), List.of(), null));
    }

    private static Map<?, ?> subject(Object row) {
        return (Map<?, ?>) ((Map<?, ?>) row).get("subject");
    }

    private CatalogChanges.Entry entry(String code, UUID icon) {
        return new CatalogChanges.Entry(UUID.randomUUID(), "ITEM", UUID.randomUUID(), code, code, icon, ruleset,
                variant, null, UUID.randomUUID(), List.of(CatalogChanges.Kind.ADDED), null, null, null, true, null);
    }

    private static MediaAssetReference asset(MediaAssetState state) {
        var id = UUID.randomUUID();
        return new MediaAssetReference(id, MediaSemanticType.ITEM_ICON, state,
                new MediaAssetReference.CurrentVersion(UUID.randomUUID(), "image/png", 100, 100,
                        "/media/" + id + ".png"));
    }
}
