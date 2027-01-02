package com.wikiaov.build.internal.machine.persistence.entity;

import com.wikiaov.build.internal.machine.domain.BuildPlace;
import com.wikiaov.build.internal.machine.domain.DamageKind;
import com.wikiaov.build.internal.machine.domain.MadeBuild;
import com.wikiaov.build.internal.machine.domain.ReviewStatus;
import com.wikiaov.platform.AssignedIdentifierEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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

/** One way to play a hero in a run: what the machine made of it, and what an editor decided (V142). */
@Entity
@Table(schema = "build", name = "machine_build")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class MachineBuild extends AssignedIdentifierEntity<UUID> {
    @Id
    private UUID id;

    @Column(nullable = false, updatable = false)
    private UUID runId;

    @Column(nullable = false, updatable = false)
    private UUID heroId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false, length = 16)
    private DamageKind damageKind;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false, length = 16)
    private BuildPlace place;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private ReviewStatus status;

    /** The six items in buying order as they stand now; an editor may have changed the machine's choice. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private List<UUID> items;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, updatable = false, columnDefinition = "jsonb")
    private MadeBuild made;

    @Column(length = 1000)
    private @Nullable String note;

    private @Nullable Instant reviewedAt;
    private @Nullable String reviewedByIssuer;
    private @Nullable String reviewedBySubject;

    @Version
    @Column(nullable = false)
    private long version;

    @Column(nullable = false)
    private Instant updatedAt;

    public static MachineBuild waiting(UUID runId, UUID heroId, DamageKind damageKind, BuildPlace place, MadeBuild made,
            Instant now) {
        var build = new MachineBuild();
        build.id = UUID.randomUUID();
        build.runId = runId;
        build.heroId = heroId;
        build.damageKind = damageKind;
        build.place = place;
        build.status = ReviewStatus.WAITING;
        build.items = made.picks().stream().map(MadeBuild.Pick::itemId).toList();
        build.made = made;
        build.updatedAt = now;
        return build;
    }

    public void review(ReviewStatus decision, List<UUID> nextItems, @Nullable String nextNote, String issuer,
            String subject, Instant now) {
        status = decision;
        items = List.copyOf(nextItems);
        note = nextNote;
        reviewedAt = now;
        reviewedByIssuer = issuer;
        reviewedBySubject = subject;
        updatedAt = now;
    }

    public void approve(String issuer, String subject, Instant now) {
        review(ReviewStatus.APPROVED, items, note, issuer, subject, now);
    }
}
