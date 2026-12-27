package com.wikiaov.item.internal.change.persistence;

import com.wikiaov.item.internal.change.persistence.entity.ItemPatchChange;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ItemPatchChangeRepository extends JpaRepository<ItemPatchChange, UUID> {
    List<ItemPatchChange> findByRulesetId(UUID rulesetId);

    List<ItemPatchChange> findByRulesetIdAndPatchVariantId(UUID rulesetId, UUID patchVariantId);

    List<ItemPatchChange> findByOwnerId(UUID ownerId);

    Optional<ItemPatchChange> findByOwnerIdAndPatchVariantId(UUID ownerId, UUID patchVariantId);

    boolean existsByOwnerIdAndRulesetIdAndPatchVariantIdIsNull(UUID ownerId, UUID rulesetId);
}
