package com.wikiaov.item.internal.change.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.wikiaov.item.ItemShopQueries.ShopPlace;
import com.wikiaov.item.internal.catalog.persistence.ItemRevisionRepository;
import com.wikiaov.item.internal.catalog.persistence.entity.ItemRevision;
import com.wikiaov.item.internal.domain.ItemContent;
import com.wikiaov.item.internal.domain.ItemContent.ShopPosition;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class ItemPatchShopTest {
    private final UUID ruleset = UUID.randomUUID();
    private final UUID variant = UUID.randomUUID();
    private final UUID item = UUID.randomUUID();
    private final ItemRevisionRepository revisions = mock(ItemRevisionRepository.class);
    private final ItemPatchShop shop = new ItemPatchShop(revisions);

    @Test
    void anItemStandsWhereItsNewestSnapshotOfThePatchPutsIt() {
        recorded(revision(1, variant, new ShopPosition("cong", 0, 0, null)),
                revision(3, variant, new ShopPosition("cong", 4, 0, null)),
                revision(2, variant, new ShopPosition("thu", 1, 1, null)));

        assertThat(shop.ofPatch(ruleset, variant)).containsOnlyKeys(item).containsEntry(item,
                List.of(new ShopPlace("cong", 4, 0, null)));
    }

    @Test
    void anItemWithoutARecordedPlaceIsLeftOut() {
        recorded(revision(1, variant));

        assertThat(shop.ofPatch(ruleset, variant)).isEmpty();
    }

    @Test
    void anItemThePatchRemovesHasNoPlaceInIt() {
        recorded(revision(1, UUID.randomUUID(), new ShopPosition("thu", 3, 0, null)));

        assertThat(shop.ofPatch(ruleset, variant)).isEmpty();
    }

    private void recorded(ItemRevision... published) {
        when(revisions.publishedForChanges(ruleset, variant)).thenReturn(List.of(published));
    }

    private ItemRevision revision(long number, UUID patch, ShopPosition... places) {
        var revision = new ItemRevision();
        revision.setOwnerId(item);
        revision.setRevisionNo(number);
        revision.setEffectiveFromPatchVariantId(patch);
        revision.setGameplay(new ItemContent(null, 1, 300, "cong", List.of(places), "NONE", null, null, null, null,
                null));
        return revision;
    }
}
