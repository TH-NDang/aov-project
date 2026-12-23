package com.wikiaov.media.internal.provenance.application;

import com.wikiaov.access.Actor;
import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.media.internal.application.SourceInput;
import com.wikiaov.media.internal.owner.application.MediaOwners;
import com.wikiaov.media.internal.provenance.persistence.MediaProvenanceRepository;
import com.wikiaov.media.internal.provenance.persistence.entity.MediaProvenance;
import com.wikiaov.media.internal.shared.application.MediaWritePolicy;
import java.time.Clock;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Writes one source of one version, once: repeating an identical one changes nothing. Runs in the caller's transaction. */
@Component
class MediaSourceRecords {
    private final MediaProvenanceRepository provenance;
    private final MediaOwners owners;
    private final AuditLog audit;
    private final Clock clock;

    MediaSourceRecords(MediaProvenanceRepository provenance, MediaOwners owners, AuditLog audit, Clock clock) {
        this.provenance = provenance;
        this.owners = owners;
        this.audit = audit;
        this.clock = clock;
    }

    List<MediaProvenance> of(UUID assetId) {
        return provenance.findByAssetIdOrderByCreatedAtAscIdAsc(assetId);
    }

    void add(Actor actor, UUID assetId, UUID versionId, SourceInput requested) {
        SourceInput source = owners.attach(requested);
        if (of(assetId).stream().anyMatch(record -> same(record, versionId, source))) {
            return;
        }

        var saved = provenance.save(source.toProvenance(assetId, versionId, clock.instant()));
        audit.record(new AuditEntry(actor, "MEDIA_SOURCE_ADDED", MediaWritePolicy.AUDIT_AGGREGATE, assetId, null, null,
                null, null, MediaWritePolicy.metadata("versionId", versionId.toString(), "sourceId",
                        saved.getId().toString())));
    }

    private static boolean same(MediaProvenance record, UUID versionId, SourceInput source) {
        return versionId.equals(record.getAssetVersionId())
                && source.type() == record.getSourceType()
                && source.label().equals(record.getSourceLabel())
                && Objects.equals(source.url(), record.getSourceUrl())
                && Objects.equals(source.note(), record.getNote())
                && Objects.equals(source.observedAt(), record.getObservedAt())
                && Objects.equals(source.ownerName(), record.getOwnerName())
                && Objects.equals(source.contactUrl(), record.getContactUrl())
                && Objects.equals(source.ownerPageId(), record.getOwnerPageId())
                && Objects.equals(source.relatedPageId(), record.getRelatedPageId());
    }
}
