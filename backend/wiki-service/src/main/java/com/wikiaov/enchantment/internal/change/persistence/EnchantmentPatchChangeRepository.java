package com.wikiaov.enchantment.internal.change.persistence;

import com.wikiaov.enchantment.internal.change.persistence.entity.EnchantmentPatchChange;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EnchantmentPatchChangeRepository extends JpaRepository<EnchantmentPatchChange, UUID> {
    List<EnchantmentPatchChange> findByRulesetId(UUID rulesetId);

    List<EnchantmentPatchChange> findByRulesetIdAndPatchVariantId(UUID rulesetId, UUID patchVariantId);

    List<EnchantmentPatchChange> findByOwnerId(UUID ownerId);

    Optional<EnchantmentPatchChange> findByOwnerIdAndPatchVariantId(UUID ownerId, UUID patchVariantId);
}
