package com.wikiaov.patch.internal.authoring.persistence.entity;

import com.wikiaov.patch.internal.domain.PatchVariantStatus;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.Formula;

@Entity
@Getter
@Setter
@Table(schema = "patch", name = "patch_variant")
public class PatchVariant {
    /** Added to the place of a test build that is not out, so it stands after every patch of its ruleset. */
    private static final long NOT_OUT = 1_000_000_000L;

    @Id
    private UUID id;

    private UUID patchId;

    private UUID rulesetId;
    private UUID seasonId;

    private String variantCode;

    private long rulesetOrdinal;

    @Enumerated(EnumType.STRING)
    private PatchVariantStatus status;

    private Instant publishedAt;

    /** The day the game's test server opened this patch, or {@code null} when it was not shown there (ADR-052). */
    private LocalDate testOpenedOn;

    private Instant createdAt;

    /** When the first open market got this patch, a moment still to come included; {@code null} without a release. */
    @Formula("(select min(rel.effective_at) from patch.patch_release rel join patch.region market "
            + "on market.id=rel.region_id where rel.patch_variant_id=id and rel.status='SCHEDULED' "
            + "and market.lifecycle_state='ACTIVE')")
    private Instant outAt;

    /** Whether this is a build of the test server that no open market has got at {@code at} (ADR-091). */
    public boolean isTestBuildNotOut(Instant at) {
        return testOpenedOn != null && (outAt == null || outAt.isAfter(at));
    }

    /**
     * Where readers place this patch in its ruleset at {@code at}. A test build that is not out comes after every other
     * patch, whatever its {@code rulesetOrdinal}, so a patch that comes out in between never inherits its values.
     */
    public long readingOrdinal(Instant at) {
        return isTestBuildNotOut(at) ? NOT_OUT + rulesetOrdinal : rulesetOrdinal;
    }
}
