package com.wikiaov.community.community.internal.social.persistence;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * An account that wrote as itself, with the public id of its member page. Rows are added by
 * {@link CommunityMemberRepository#enlist} so a second writer never fails.
 */
@Entity
@Table(schema = "community", name = "member")
public class CommunityMember {
    @Id
    private UUID id;
    private String actor;
    /** The name the account wrote under last. */
    private String name;
    private boolean hidden;
    /** An ISO 3166 country code the member chose, or null. */
    private String region;
    /** When the account first wrote as itself. */
    private Instant createdAt;

    protected CommunityMember() {
    }

    public UUID getId() {
        return id;
    }

    public String getActor() {
        return actor;
    }

    public String getName() {
        return name;
    }

    public boolean getHidden() {
        return hidden;
    }

    public void setHidden(boolean value) {
        this.hidden = value;
    }

    public @Nullable String getRegion() {
        return region;
    }

    public void setRegion(@Nullable String value) {
        this.region = value;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
