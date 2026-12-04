package com.wikiaov.community.tournament.internal.broadcasts.persistence;

import com.wikiaov.community.tournament.internal.broadcasts.domain.FollowReport;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;

/** How a tournament follows its broadcasts (ADR-049): on or off, the words that name it, the last reading. */
@Entity
@Table(schema = "tournament", name = "broadcast_follow")
public class BroadcastFollowRecord {
    @Id
    private UUID tournamentId;
    @Version
    private long version;
    private boolean enabled = true;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private List<String> tags = new ArrayList<>();
    private @Nullable Instant checkedAt;
    private @Nullable Instant changedAt;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private @Nullable FollowReport report;
    private Instant updatedAt;

    protected BroadcastFollowRecord() {
    }

    public BroadcastFollowRecord(UUID tournamentId) {
        this.tournamentId = tournamentId;
        this.updatedAt = Instant.now();
    }

    public UUID getTournamentId() {
        return tournamentId;
    }

    public long getVersion() {
        return version;
    }

    public boolean isEnabled() {
        return enabled;
    }

    public List<String> getTags() {
        return tags == null ? List.of() : List.copyOf(tags);
    }

    public @Nullable Instant getCheckedAt() {
        return checkedAt;
    }

    public @Nullable Instant getChangedAt() {
        return changedAt;
    }

    public @Nullable FollowReport getReport() {
        return report;
    }

    public void settle(boolean enabled, List<String> tags, Instant at) {
        this.enabled = enabled;
        this.tags = new ArrayList<>(tags);
        this.updatedAt = at;
    }

    public void read(FollowReport report, boolean changed, Instant at) {
        this.report = report;
        this.checkedAt = at;
        if (changed) {
            this.changedAt = at;
        }
        this.updatedAt = at;
    }
}
