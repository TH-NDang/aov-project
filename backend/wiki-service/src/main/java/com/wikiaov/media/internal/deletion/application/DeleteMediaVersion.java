package com.wikiaov.media.internal.deletion.application;

import com.wikiaov.access.CurrentActor;
import com.wikiaov.media.internal.application.response.MediaAssetDetails;
import com.wikiaov.media.internal.deletion.application.port.CompetitionMediaGuard;
import com.wikiaov.media.internal.deletion.application.port.MediaCachePurge;
import com.wikiaov.media.internal.shared.application.MediaWritePolicy;
import com.wikiaov.media.internal.storage.application.port.ObjectStorage;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Deletes the bytes of one version the asset no longer shows, e.g. a wrong picture replaced by a corrected one, and
 * keeps the asset and the version it serves. Owners bind the asset, not a version, so no Wiki record loses its
 * picture. Competition records name versions by URL, so any competition use of the asset still refuses.
 */
@Service
public class DeleteMediaVersion {
    private final MediaVersionDeletionRecords records;
    private final ObjectStorage storage;
    private final MediaCachePurge cache;
    private final CompetitionMediaGuard competition;
    private final CurrentActor currentActor;

    DeleteMediaVersion(MediaVersionDeletionRecords records, ObjectStorage storage, MediaCachePurge cache,
            CompetitionMediaGuard competition, CurrentActor currentActor) {
        this.records = records;
        this.storage = storage;
        this.cache = cache;
        this.competition = competition;
        this.currentActor = currentActor;
    }

    @PreAuthorize(MediaWritePolicy.CAN_WRITE_MEDIA)
    @Transactional(propagation = Propagation.NEVER)
    public MediaAssetDetails execute(UUID assetId, UUID versionId, long expectedVersion, String reason) {
        var actor = currentActor.require();
        cache.requireConfigured();
        competition.requireUnused(assetId);

        var work = records.prepare(assetId, versionId, expectedVersion, reason, actor);
        for (String key : work.keys()) {
            storage.delete(key);
        }
        cache.purge(work.urls());
        return records.finish(assetId, versionId, actor);
    }
}
