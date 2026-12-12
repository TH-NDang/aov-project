package com.wikiaov.media.internal.copies.application;

import com.wikiaov.media.internal.asset.persistence.MediaAssetVersionRepository;
import com.wikiaov.media.internal.asset.persistence.entity.MediaAssetVersion;
import com.wikiaov.media.internal.copies.domain.SizedPictures;
import com.wikiaov.media.internal.domain.model.MediaObjectKeys;
import com.wikiaov.media.internal.storage.application.port.ObjectStorage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Makes the copies of stored versions at the configured widths and keeps them beside the version in the bucket
 * (ADR-055). The worker calls it for new versions and, a batch at a time, for every older one.
 *
 * <p>Storage calls run outside any transaction. A failure is recorded on the version, which is tried again later; it
 * never touches the version itself, whose original keeps being served.
 */
@Service
public class MakeSizedCopies {

    private static final Logger log = LoggerFactory.getLogger(MakeSizedCopies.class);

    private final MediaAssetVersionRepository versions;
    private final ObjectStorage storage;
    private final SizedCopyFiles files;
    private final SizedCopyProperties properties;
    private final TransactionTemplate transaction;
    private final Clock clock;

    MakeSizedCopies(MediaAssetVersionRepository versions, ObjectStorage storage, SizedCopyFiles files,
            SizedCopyProperties properties, TransactionTemplate transaction, Clock clock) {
        this.versions = versions;
        this.storage = storage;
        this.files = files;
        this.properties = properties;
        this.transaction = transaction;
        this.clock = clock;
    }

    /** The next versions without copies at the configured widths, pictures shown now first. */
    public List<UUID> waiting() {
        return transaction.execute(status -> versions.findNeedingCopies(properties.recordedWidths(),
                properties.maxFailures(), clock.instant().minus(properties.retryAfter()),
                Limit.of(properties.batchSize())));
    }

    /** Makes and stores the copies of one version; returns whether they were made. */
    public boolean make(UUID versionId) {
        MediaAssetVersion version = transaction.execute(status -> versions.findById(versionId)
                .filter(found -> versions.isStored(found.getId())).orElse(null));
        if (version == null) {
            return false;
        }

        List<String> written = new ArrayList<>();
        try {
            List<SizedPictures.Copy> copies = SizedPictures.make(read(version.getObjectKey()), version.getMimeType(),
                    properties.widths(), properties.quality());
            long bytes = 0;
            for (SizedPictures.Copy copy : copies) {
                String key = MediaObjectKeys.sizedCopy(version.getObjectKey(), copy.width());
                storage.put(key, new ByteArrayInputStream(copy.bytes()), copy.bytes().length, copy.contentType(),
                        MediaObjectKeys.IMMUTABLE_CACHE_CONTROL);
                written.add(key);
                bytes += copy.bytes().length;
            }

            long total = bytes;
            boolean stored = Boolean.TRUE.equals(transaction.execute(status -> {
                if (!versions.isStored(versionId)) {
                    return false;
                }
                versions.recordCopies(versionId, properties.recordedWidths(), total);
                return true;
            }));
            if (!stored) {
                // Deleted while the copies were made: its deletion may have missed the files written after it.
                deleteQuietly(files.keys(version));
            }
            return stored;
        } catch (IOException | RuntimeException | LinkageError failure) {
            log.warn("Could not make the sized copies of media version {} ({} of {} written): {}", versionId,
                    written.size(), properties.widths().size(), failure.toString());
            transaction.executeWithoutResult(status -> versions.recordCopyFailure(versionId, clock.instant()));
            return false;
        }
    }

    private byte[] read(String key) throws IOException {
        try (InputStream content = storage.open(key)) {
            return content.readAllBytes();
        }
    }

    private void deleteQuietly(List<String> keys) {
        for (String key : keys) {
            try {
                storage.delete(key);
            } catch (RuntimeException ex) {
                log.warn("Could not delete the sized copy {} of a deleted version: {}", key, ex.getMessage());
            }
        }
    }
}
