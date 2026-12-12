package com.wikiaov.media.internal.copies.application;

import com.wikiaov.media.internal.asset.persistence.MediaAssetVersionRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** How far the copies of the stored versions are (ADR-055), for Admin and for checking a backfill. */
@Service
public class SizedCopyProgress {

    private final MediaAssetVersionRepository versions;
    private final SizedCopyProperties properties;

    SizedCopyProgress(MediaAssetVersionRepository versions, SizedCopyProperties properties) {
        this.versions = versions;
        this.properties = properties;
    }

    /**
     * @param enabled  whether the worker runs
     * @param widths   the widths every version should have
     * @param versions versions that still have their bytes
     * @param done     versions with copies at exactly these widths
     * @param waiting  versions the worker has still to make, or try again
     * @param failed   versions the worker gave up on after repeated failures
     * @param files    copies stored for versions that have any, counted at the current widths
     * @param bytes    bytes of all stored copies
     */
    public record View(
            boolean enabled,
            List<Integer> widths,
            long versions,
            long done,
            long waiting,
            long failed,
            long files,
            long bytes
    ) {
    }

    @Transactional(readOnly = true)
    public View read() {
        var totals = versions.copyTotals(properties.recordedWidths(), properties.maxFailures());
        return new View(properties.enabled(), properties.widths(), totals.getVersions(), totals.getDone(),
                totals.getVersions() - totals.getDone() - totals.getFailed(), totals.getFailed(),
                totals.getWithCopies() * properties.widths().size(), totals.getBytes());
    }
}
