package com.wikiaov.item.internal.oldicon.persistence;

import com.wikiaov.item.internal.oldicon.persistence.entity.ItemOldIcon;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ItemOldIconRepository extends JpaRepository<ItemOldIcon, UUID> {
    List<ItemOldIcon> findByItemIdOrderByAddedAtAscIdAsc(UUID itemId);

    Optional<ItemOldIcon> findByItemIdAndAssetId(UUID itemId, UUID assetId);

    List<ItemOldIcon> findByAssetId(UUID assetId);

    /** The old icons of every item with a published version, item by item, each in the order they were added. */
    @Query("""
            select i from ItemOldIcon i where exists (
                select r.id from ItemRevision r
                where r.ownerId = i.itemId and r.state = com.wikiaov.platform.RevisionState.PUBLISHED)
            order by i.itemId, i.addedAt, i.id
            """)
    List<ItemOldIcon> ofPublishedItems();
}
