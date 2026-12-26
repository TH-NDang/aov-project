package com.wikiaov.spell.internal.change.persistence;

import com.wikiaov.spell.internal.change.persistence.entity.SpellPatchChange;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SpellPatchChangeRepository extends JpaRepository<SpellPatchChange, UUID> {
    List<SpellPatchChange> findByRulesetId(UUID rulesetId);

    List<SpellPatchChange> findByRulesetIdAndPatchVariantId(UUID rulesetId, UUID patchVariantId);

    List<SpellPatchChange> findByOwnerId(UUID ownerId);

    Optional<SpellPatchChange> findByOwnerIdAndPatchVariantId(UUID ownerId, UUID patchVariantId);

    boolean existsByOwnerIdAndPatchVariantId(UUID ownerId, UUID patchVariantId);
}
