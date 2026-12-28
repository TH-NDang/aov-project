package com.wikiaov.hero.internal.skilldemo.persistence.entity;

import com.wikiaov.hero.internal.skilldemo.domain.SkillDemoCase;
import com.wikiaov.platform.AssignedIdentifierEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;

/** A clip filmed in the game that shows one ability of a hero in several situations, or a combo (ADR-095). */
@Entity
@Table(schema = "hero", name = "hero_skill_demo")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class SkillDemo extends AssignedIdentifierEntity<UUID> {
    @Id
    private UUID id;

    @Column(nullable = false, updatable = false)
    private UUID heroId;

    @Column(nullable = false, updatable = false, length = 64)
    private String demoKey;

    /** The ability in the hero's kit; null for a combo. */
    @Column(length = 64)
    private @Nullable String skillKey;

    @Column(nullable = false)
    private int position;

    @Column(nullable = false, precision = 6, scale = 2)
    private BigDecimal durationSeconds;

    @Column(nullable = false)
    private UUID videoAssetId;

    @Column(nullable = false)
    private UUID stillAssetId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private List<SkillDemoCase> cases;

    /** Optimistic lock, exposed to clients as {@code version} / {@code expectedVersion}. */
    @Version
    @Column(name = "lock_version", nullable = false)
    private long version;

    @Column(nullable = false)
    private Instant updatedAt;

    @Column(nullable = false, columnDefinition = "text")
    private String updatedByIssuer;

    @Column(nullable = false, columnDefinition = "text")
    private String updatedBySubject;

    public static SkillDemo of(UUID heroId, String demoKey) {
        var demo = new SkillDemo();
        demo.id = UUID.randomUUID();
        demo.heroId = heroId;
        demo.demoKey = demoKey;
        return demo;
    }

    /** What the clip is of and where it plays in the hero's film. */
    public void place(@Nullable String skill, int at) {
        skillKey = skill;
        position = at;
    }

    /** Replaces the files and everything the clip says. */
    public void show(UUID video, UUID still, BigDecimal seconds, List<SkillDemoCase> situations) {
        videoAssetId = video;
        stillAssetId = still;
        durationSeconds = seconds;
        cases = List.copyOf(situations);
    }

    public void savedBy(String issuer, String subject, Instant at) {
        updatedByIssuer = issuer;
        updatedBySubject = subject;
        updatedAt = at;
    }
}
