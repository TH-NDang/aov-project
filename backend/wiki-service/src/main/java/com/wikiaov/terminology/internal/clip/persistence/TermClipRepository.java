package com.wikiaov.terminology.internal.clip.persistence;

import com.wikiaov.terminology.internal.clip.persistence.entity.TermClip;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

/** The clips of glossary terms. */
public interface TermClipRepository extends JpaRepository<TermClip, UUID> {
    Optional<TermClip> findByReferenceKey(String referenceKey);

    @Query("select c from TermClip c where c.videoAssetId = :assetId or c.stillAssetId = :assetId")
    List<TermClip> findByAsset(UUID assetId);
}
