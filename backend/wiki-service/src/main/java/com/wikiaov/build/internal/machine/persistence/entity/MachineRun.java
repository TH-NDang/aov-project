package com.wikiaov.build.internal.machine.persistence.entity;

import com.wikiaov.build.internal.machine.domain.ItemNote;
import com.wikiaov.platform.AssignedIdentifierEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;

/** One calculation of builds for one version of the game (V142). */
@Entity
@Table(schema = "build", name = "machine_run")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class MachineRun extends AssignedIdentifierEntity<UUID> {
    @Id
    private UUID id;

    @Column(nullable = false, updatable = false, length = 120)
    private String code;

    @Column(nullable = false, updatable = false)
    private UUID patchVariantId;

    /** Which way of calculating made it, so runs of two methods can be told apart. */
    @Column(nullable = false, updatable = false, length = 64)
    private String method;

    @Column(nullable = false, updatable = false)
    private Instant madeAt;

    @Column(length = 2000)
    private @Nullable String note;

    /** What the items its builds name do at its version. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, updatable = false, columnDefinition = "jsonb")
    private List<ItemNote> items;

    @Version
    @Column(nullable = false)
    private long version;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column(nullable = false, updatable = false)
    private String createdByIssuer;

    @Column(nullable = false, updatable = false)
    private String createdBySubject;

    @Column(nullable = false)
    private Instant updatedAt;

    public static MachineRun imported(String code, UUID patchVariantId, String method, Instant madeAt,
            @Nullable String note, List<ItemNote> items, String issuer, String subject, Instant now) {
        var run = new MachineRun();
        run.id = UUID.randomUUID();
        run.code = code;
        run.patchVariantId = patchVariantId;
        run.method = method;
        run.madeAt = madeAt;
        run.note = note;
        run.items = List.copyOf(items);
        run.createdAt = now;
        run.createdByIssuer = issuer;
        run.createdBySubject = subject;
        run.updatedAt = now;
        return run;
    }

    /** Marks that a build of the run was reviewed, so a delete from a page read before that is refused. */
    public void buildsReviewed(Instant now) {
        updatedAt = now;
    }
}
