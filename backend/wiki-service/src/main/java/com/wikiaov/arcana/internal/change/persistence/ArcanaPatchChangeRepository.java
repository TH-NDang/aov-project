package com.wikiaov.arcana.internal.change.persistence;

import com.wikiaov.arcana.internal.change.persistence.entity.ArcanaPatchChange;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ArcanaPatchChangeRepository extends JpaRepository<ArcanaPatchChange, UUID> {
    List<ArcanaPatchChange> findByRulesetId(UUID rulesetId);

    List<ArcanaPatchChange> findByRulesetIdAndPatchVariantId(UUID rulesetId, UUID patchVariantId);

    List<ArcanaPatchChange> findByOwnerId(UUID ownerId);

    Optional<ArcanaPatchChange> findByOwnerIdAndPatchVariantId(UUID ownerId, UUID patchVariantId);
}
